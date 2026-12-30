import { Router, type Request, type Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { CharacterState, ItemInstance, MailboxEntry, MarketListing, PetInstance } from '../../../shared/types';
import { getAuctionListingFee, getAuctionSellerProceeds, getNpcBuyPrice } from '../../../shared/economyConfig';
import { computeDerivedStats } from '../../../shared/stats';
import { MARKET_STALL_METAS, resolveMarketStallMeta, STREET_STALL_KINDS } from '../../../shared/zones';
import {
  buildItemInstanceFromCatalog,
  canInventoryFitItem,
  consumeRegionalStock,
  findStallCatalogItem,
  getBlackMarketState,
  getNpcMarketState,
  getRegionalRemainingStock,
  getStallCatalog,
  MAX_INVENTORY_SLOTS,
  MAX_PURCHASE_QUANTITY,
  refreshBlackMarket,
  refreshNpcMarket,
} from '../economy';

export interface MarketBroadcaster {
  broadcastMarketUpdate: () => void;
  notifyMailbox: (recipientId: string, title: string) => void;
}

export function createMarketRouter(db: DatabaseSync, broadcaster: MarketBroadcaster): Router {
  const router = Router();

  db.exec(`
    CREATE TABLE IF NOT EXISTS market_idempotency (
      key TEXT NOT NULL,
      char_id TEXT NOT NULL,
      action TEXT NOT NULL,
      response_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (key, char_id, action)
    );
  `);

  const readIdempotency = (key: string | null, charId: string, action: string): Record<string, unknown> | null => {
    if (!key) return null;
    const row = db
      .prepare('SELECT response_json FROM market_idempotency WHERE key = ? AND char_id = ? AND action = ?')
      .get(key, charId, action) as { response_json?: string } | undefined;
    if (!row?.response_json) return null;
    try {
      return JSON.parse(String(row.response_json)) as Record<string, unknown>;
    } catch {
      return null;
    }
  };

  const writeIdempotency = (key: string | null, charId: string, action: string, payload: unknown): void => {
    if (!key) return;
    db.prepare(
      `INSERT OR IGNORE INTO market_idempotency (key, char_id, action, response_json, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(key, charId, action, JSON.stringify(payload), Date.now());
  };

  const extractIdempotencyKey = (req: Request, bodyKey?: unknown): string | null => {
    const raw =
      typeof bodyKey === 'string'
        ? bodyKey
        : typeof req.headers['idempotency-key'] === 'string'
          ? req.headers['idempotency-key']
          : '';
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed.slice(0, 128) : null;
  };

  router.get('/stalls', (req, res) => {
    const zone = typeof req.query.zone === 'string' && req.query.zone.trim() ? req.query.zone.trim() : 'open_world';
    const stalls = [...STREET_STALL_KINDS, 'general' as const].map((kind) => ({
      stall: MARKET_STALL_METAS[kind],
      items: getStallCatalog(kind).map((it) => {
        const st = getRegionalRemainingStock(zone, it.itemId);
        return { ...it, remainingStock: st.remaining, dailyLimit: st.limit };
      }),
    }));
    res.json({
      zone,
      stalls,
      maxInventorySlots: MAX_INVENTORY_SLOTS,
    });
  });

  router.get('/stalls/:stallKind', (req, res) => {
    const zone = typeof req.query.zone === 'string' && req.query.zone.trim() ? req.query.zone.trim() : 'open_world';
    const paramStallKind = typeof req.params.stallKind === 'string' ? req.params.stallKind : undefined;
    const stallMeta = resolveMarketStallMeta({
      stallKind: paramStallKind,
      stallId: typeof req.query.stallId === 'string' ? req.query.stallId : undefined,
    });
    res.json({
      zone,
      stall: stallMeta,
      items: getStallCatalog(stallMeta.stallKind).map((it) => {
        const st = getRegionalRemainingStock(zone, it.itemId);
        return { ...it, remainingStock: st.remaining, dailyLimit: st.limit };
      }),
      maxInventorySlots: MAX_INVENTORY_SLOTS,
    });
  });

  const handleNpcOrStallBuy = (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      charId?: string;
      itemId?: string;
      quantity?: number;
      stallKind?: string;
      stallId?: string;
      mode?: 'fixed' | 'dynamic';
      expectedUnitPrice?: number;
      idempotencyKey?: string;
    };

    const charId = typeof body.charId === 'string' ? body.charId.trim() : '';
    const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
    if (!charId || !itemId) {
      res.status(400).json({ error: 'Thiếu charId hoặc itemId.' });
      return;
    }

    const rawQty = body.quantity ?? 1;
    const quantity = Number(rawQty);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_PURCHASE_QUANTITY) {
      res.status(400).json({ error: `Số lượng mua phải là số nguyên từ 1 đến ${MAX_PURCHASE_QUANTITY}.` });
      return;
    }

    const paramStallKind = typeof req.params.stallKind === 'string' ? req.params.stallKind : undefined;
    const stallMeta = resolveMarketStallMeta({
      stallId: body.stallId,
      stallKind: body.stallKind ?? paramStallKind,
    });
    const mode: 'fixed' | 'dynamic' =
      stallMeta.stallKind === 'general' && body.mode === 'dynamic' ? 'dynamic' : 'fixed';

    const itemDef = findStallCatalogItem(stallMeta.stallKind, itemId, mode);
    if (!itemDef) {
      res.status(404).json({ error: `Mặt hàng "${itemId}" không được bày bán tại ${stallMeta.label}.` });
      return;
    }

    const idempotencyKey = extractIdempotencyKey(req, body.idempotencyKey);

    try {
      db.exec('BEGIN IMMEDIATE');

      const cached = readIdempotency(idempotencyKey, charId, 'npc_buy');
      if (cached) {
        db.exec('COMMIT');
        res.json({ ...cached, duplicate: true });
        return;
      }

      const charRow = db
        .prepare('SELECT id, gold, state_json FROM characters WHERE id = ?')
        .get(charId);
      if (!charRow) {
        db.exec('ROLLBACK');
        res.status(404).json({ error: 'Không tìm thấy nhân vật.' });
        return;
      }

      const charState = JSON.parse(String(charRow.state_json)) as CharacterState;
      if (charState.isDead) {
        db.exec('ROLLBACK');
        res.status(400).json({ error: 'Nhân vật đã tử vong, không thể giao dịch.' });
        return;
      }

      const marketZone = charState.currentZone || 'open_world';
      const stockCheck = getRegionalRemainingStock(marketZone, itemDef.itemId);
      if (stockCheck.remaining < quantity) {
        db.exec('ROLLBACK');
        res.status(409).json({
          error: `Chợ khu vực này chỉ còn ${stockCheck.remaining}/${stockCheck.limit} "${itemDef.name}" hôm nay. Hãy đổi vùng hoặc chờ ngày mới!`,
          remainingStock: stockCheck.remaining,
          dailyLimit: stockCheck.limit,
        });
        return;
      }

      const derived = computeDerivedStats(charState);
      const marketMult =
        mode === 'dynamic' && stallMeta.stallKind === 'general'
          ? (getNpcMarketState().priceMultipliers[itemDef.itemId] ?? 1)
          : 1;
      const unitPrice = getNpcBuyPrice(itemDef.basePrice, derived.tradeBuyMult, marketMult);

      if (
        typeof body.expectedUnitPrice === 'number' &&
        (!Number.isFinite(body.expectedUnitPrice) || Math.round(body.expectedUnitPrice) !== unitPrice)
      ) {
        db.exec('ROLLBACK');
        res.status(409).json({
          error: `Giá "${itemDef.name}" vừa cập nhật thành ${unitPrice.toLocaleString()} LT/món. Vui lòng xác nhận lại!`,
          currentUnitPrice: unitPrice,
        });
        return;
      }

      const totalPrice = unitPrice * quantity;
      const currentInventory = Array.isArray(charState.inventory) ? charState.inventory : [];
      const fit = canInventoryFitItem(
        currentInventory,
        { templateId: itemDef.itemId, category: itemDef.category },
        quantity
      );
      if (!fit.ok) {
        db.exec('ROLLBACK');
        res.status(400).json({
          error: fit.reason ?? 'Túi đồ không đủ chỗ trống!',
          slotsUsed: fit.slotsUsed,
          maxSlots: fit.maxSlots,
        });
        return;
      }

      const charGold = Number(charRow.gold ?? 0);
      if (!Number.isFinite(charGold) || charGold < totalPrice) {
        db.exec('ROLLBACK');
        res.status(400).json({
          error: `Không đủ Linh Thạch! Cần ${totalPrice.toLocaleString()} LT (${quantity} × ${unitPrice.toLocaleString()} LT), hiện có ${Math.max(0, charGold).toLocaleString()} LT.`,
        });
        return;
      }

      const newGold = charGold - totalPrice;
      const nextInventory = [...currentInventory];
      const addedItems: ItemInstance[] = [];

      if (itemDef.category === 'equipment') {
        for (let i = 0; i < quantity; i++) {
          const inst = buildItemInstanceFromCatalog(itemDef, 1);
          nextInventory.unshift(inst);
          addedItems.push(inst);
        }
      } else {
        const existingIdx = nextInventory.findIndex((it) => it.templateId === itemDef.itemId);
        if (existingIdx >= 0) {
          const updated = {
            ...nextInventory[existingIdx],
            quantity: nextInventory[existingIdx].quantity + quantity,
          };
          nextInventory[existingIdx] = updated;
          addedItems.push(updated);
        } else {
          const inst = buildItemInstanceFromCatalog(itemDef, quantity);
          nextInventory.unshift(inst);
          addedItems.push(inst);
        }
      }

      charState.gold = newGold;
      charState.inventory = nextInventory;
      if (charState.systemState) {
        charState.systemState = {
          ...charState.systemState,
          totalGoldSpent: (charState.systemState.totalGoldSpent ?? 0) + totalPrice,
        };
      }

      db.prepare('UPDATE characters SET gold = ?, state_json = ?, updated_at = ? WHERE id = ?').run(
        newGold,
        JSON.stringify(charState),
        Date.now(),
        charId
      );

      const stockAfter = consumeRegionalStock(marketZone, itemDef.itemId, quantity);

      const responsePayload = {
        ok: true,
        zone: marketZone,
        remainingStock: stockAfter.remaining,
        dailyLimit: stockAfter.limit,
        stallId: stallMeta.stallId,
        stallKind: stallMeta.stallKind,
        stallLabel: stallMeta.label,
        itemId: itemDef.itemId,
        itemName: itemDef.name,
        quantity,
        unitPrice,
        totalPrice,
        gold: newGold,
        remainingGold: newGold,
        inventory: nextInventory,
        slotsUsed: nextInventory.length,
        maxSlots: MAX_INVENTORY_SLOTS,
        purchasedItems: addedItems,
        duplicate: false,
      };

      writeIdempotency(idempotencyKey, charId, 'npc_buy', responsePayload);
      db.exec('COMMIT');
      res.json(responsePayload);
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Purchase failed' });
    }
  };

  router.post('/npc/buy', handleNpcOrStallBuy);
  router.post('/stalls/:stallKind/buy', handleNpcOrStallBuy);

  router.get('/npc', (req, res) => {
    if (req.query.refresh === '1') {
      res.json(refreshNpcMarket());
      return;
    }
    res.json(getNpcMarketState());
  });

  router.get('/black-market', (req, res) => {
    if (req.query.refresh === '1') {
      res.json(refreshBlackMarket());
      return;
    }
    res.json(getBlackMarketState());
  });

  router.get('/listings', (req, res) => {
    const typeFilter = typeof req.query.type === 'string' ? req.query.type : '';
    const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const rows = db
      .prepare(
        `SELECT * FROM market_listings
         WHERE status = 'active'
         ORDER BY created_at DESC
         LIMIT 100`
      )
      .all();

    let listings: MarketListing[] = rows.map((r) => ({
      id: String(r.id),
      sellerId: String(r.seller_id),
      sellerName: String(r.seller_name),
      listingType: String(r.listing_type) as 'item' | 'pet',
      title: String(r.title),
      rarity: String(r.rarity) as MarketListing['rarity'],
      payload: JSON.parse(String(r.payload_json)),
      price: Number(r.price),
      status: String(r.status) as MarketListing['status'],
      buyerId: r.buyer_id ? String(r.buyer_id) : null,
      createdAt: Number(r.created_at),
    }));

    if (typeFilter === 'item' || typeFilter === 'pet') {
      listings = listings.filter((l) => l.listingType === typeFilter);
    }
    if (query) {
      listings = listings.filter(
        (l) => l.title.toLowerCase().includes(query) || l.sellerName.toLowerCase().includes(query)
      );
    }

    res.json(listings);
  });

  router.post('/listings', (req, res) => {
    const body = req.body as {
      sellerId?: string;
      listingType?: 'item' | 'pet';
      payload?: ItemInstance | PetInstance;
      price?: number;
    };

    if (!body?.sellerId || !body.payload || (body.listingType !== 'item' && body.listingType !== 'pet')) {
      res.status(400).json({ error: 'Thông tin đăng bán không hợp lệ.' });
      return;
    }

    const price = Math.floor(Number(body.price));
    if (!Number.isFinite(price) || price < 1 || price > 9_999_999) {
      res.status(400).json({ error: 'Giá bán phải từ 1 đến 9,999,999 Linh Thạch.' });
      return;
    }

    const listingFee = getAuctionListingFee(price);
    try {
      db.exec('BEGIN IMMEDIATE');
      const seller = db
        .prepare('SELECT id, name, gold, state_json FROM characters WHERE id = ?')
        .get(body.sellerId);
      if (!seller) {
        db.exec('ROLLBACK');
        res.status(404).json({ error: 'Không tìm thấy nhân vật đăng bán.' });
        return;
      }

      const sellerGold = Number(seller.gold ?? 0);
      if (sellerGold < listingFee) {
        db.exec('ROLLBACK');
        res.status(400).json({
          error: `Không đủ phí ký gửi ${listingFee} LT (5% giá niêm yết, tối thiểu 10 LT)! Hiện có ${sellerGold} LT.`,
        });
        return;
      }

      const newSellerGold = sellerGold - listingFee;
      const sellerState = JSON.parse(String(seller.state_json)) as CharacterState;
      sellerState.gold = newSellerGold;

      const now = Date.now();
      const id = `lst_${now}_${Math.random().toString(36).slice(2, 8)}`;
      const title =
        body.listingType === 'pet'
          ? `${(body.payload as PetInstance).name} (Lv.${(body.payload as PetInstance).level})`
          : (body.payload as ItemInstance).quantity > 1
            ? `${(body.payload as ItemInstance).name} x${(body.payload as ItemInstance).quantity}`
            : (body.payload as ItemInstance).name;

      db.prepare('UPDATE characters SET gold = ?, state_json = ?, updated_at = ? WHERE id = ?').run(
        newSellerGold,
        JSON.stringify(sellerState),
        now,
        String(seller.id)
      );

      db.prepare(
        `INSERT INTO market_listings (
          id, seller_id, seller_name, listing_type, title, rarity, payload_json, price, status, buyer_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', NULL, ?)`
      ).run(
        id,
        String(seller.id),
        String(seller.name),
        body.listingType,
        title,
        body.payload.rarity,
        JSON.stringify(body.payload),
        price,
        now
      );

      db.exec('COMMIT');
      broadcaster.broadcastMarketUpdate();
      res.status(201).json({ id, title, price, listingFee, sellerGold: newSellerGold });
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Listing failed' });
    }
  });

  router.post('/listings/:id/buy', (req, res) => {
    const { buyerId, idempotencyKey: bodyKey } = req.body as { buyerId?: string; idempotencyKey?: string };
    if (!buyerId) {
      res.status(400).json({ error: 'Thiếu buyerId.' });
      return;
    }

    const idempotencyKey = extractIdempotencyKey(req, bodyKey);
    const idempAction = `listing_buy:${req.params.id}`;

    try {
      db.exec('BEGIN IMMEDIATE');

      const cached = readIdempotency(idempotencyKey, buyerId, idempAction);
      if (cached) {
        db.exec('COMMIT');
        res.json({ ...cached, duplicate: true });
        return;
      }

      const listing = db
        .prepare('SELECT * FROM market_listings WHERE id = ?')
        .get(req.params.id);

      if (!listing) {
        db.exec('ROLLBACK');
        res.status(404).json({ error: 'Tin rao bán không tồn tại.' });
        return;
      }

      if (String(listing.status) !== 'active') {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'Món hàng này đã được mua hoặc hủy trước đó!' });
        return;
      }

      if (String(listing.seller_id) === buyerId) {
        db.exec('ROLLBACK');
        res.status(400).json({ error: 'Không thể tự mua hàng của chính mình.' });
        return;
      }

      const buyerRow = db
        .prepare('SELECT id, name, gold, state_json FROM characters WHERE id = ?')
        .get(buyerId);
      if (!buyerRow) {
        db.exec('ROLLBACK');
        res.status(404).json({ error: 'Không tìm thấy người mua.' });
        return;
      }

      const buyerState = JSON.parse(String(buyerRow.state_json)) as CharacterState;
      const payload = JSON.parse(String(listing.payload_json));
      if (String(listing.listing_type) === 'item') {
        const itemPayload = payload as ItemInstance;
        const fit = canInventoryFitItem(
          buyerState.inventory ?? [],
          { templateId: itemPayload.templateId, category: itemPayload.category },
          1
        );
        if (!fit.ok) {
          db.exec('ROLLBACK');
          res.status(400).json({ error: fit.reason ?? 'Túi đồ không đủ chỗ trống!' });
          return;
        }
      }

      const price = Number(listing.price);
      const buyerGold = Number(buyerRow.gold);
      if (buyerGold < price) {
        db.exec('ROLLBACK');
        res.status(400).json({ error: `Không đủ Linh Thạch! Cần ${price}, hiện có ${buyerGold}.` });
        return;
      }

      const newBuyerGold = buyerGold - price;
      buyerState.gold = newBuyerGold;

      const updateResult = db
        .prepare("UPDATE market_listings SET status = 'sold', buyer_id = ? WHERE id = ? AND status = 'active'")
        .run(buyerId, req.params.id);

      if (updateResult.changes === 0) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'Món hàng vừa được người khác mua mất!' });
        return;
      }

      db.prepare('UPDATE characters SET gold = ?, state_json = ?, updated_at = ? WHERE id = ?').run(
        newBuyerGold,
        JSON.stringify(buyerState),
        Date.now(),
        buyerId
      );

      // Deliver sale proceeds to seller's mailbox (85% after strict 15% Thương Hội tax)
      const { proceeds, tax } = getAuctionSellerProceeds(price);
      const mailId = `mail_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const mailTitle = `${String(buyerRow.name)} đã mua "${String(listing.title)}" (+${proceeds} LT, -${tax} LT thuế 15%)`;

      db.prepare(
        `INSERT INTO mailbox (id, recipient_id, title, gold, item_json, pet_json, claimed, created_at)
         VALUES (?, ?, ?, ?, NULL, NULL, 0, ?)`
      ).run(mailId, String(listing.seller_id), mailTitle, proceeds, Date.now());

      const responsePayload = {
        ok: true,
        gold: newBuyerGold,
        listingType: String(listing.listing_type),
        item: listing.listing_type === 'item' ? payload : null,
        pet: listing.listing_type === 'pet' ? payload : null,
      };
      writeIdempotency(idempotencyKey, buyerId, idempAction, responsePayload);

      db.exec('COMMIT');

      broadcaster.broadcastMarketUpdate();
      broadcaster.notifyMailbox(String(listing.seller_id), mailTitle);

      res.json(responsePayload);
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Transaction failed' });
    }
  });

  router.post('/listings/:id/cancel', (req, res) => {
    const { sellerId } = req.body as { sellerId?: string };
    if (!sellerId) {
      res.status(400).json({ error: 'Thiếu sellerId.' });
      return;
    }

    try {
      db.exec('BEGIN IMMEDIATE');
      const listing = db.prepare('SELECT * FROM market_listings WHERE id = ?').get(req.params.id);
      if (!listing) {
        db.exec('ROLLBACK');
        res.status(404).json({ error: 'Không tìm thấy tin rao.' });
        return;
      }
      if (String(listing.seller_id) !== sellerId) {
        db.exec('ROLLBACK');
        res.status(403).json({ error: 'Bạn không phải chủ sở hữu tin rao này.' });
        return;
      }
      if (String(listing.status) !== 'active') {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'Tin rao không còn hoạt động.' });
        return;
      }

      db.prepare("UPDATE market_listings SET status = 'cancelled' WHERE id = ?").run(req.params.id);
      db.exec('COMMIT');

      broadcaster.broadcastMarketUpdate();
      const payload = JSON.parse(String(listing.payload_json));
      res.json({
        ok: true,
        listingType: String(listing.listing_type),
        item: listing.listing_type === 'item' ? payload : null,
        pet: listing.listing_type === 'pet' ? payload : null,
      });
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Cancel failed' });
    }
  });

  router.get('/mailbox/:charId', (req, res) => {
    const rows = db
      .prepare('SELECT * FROM mailbox WHERE recipient_id = ? AND claimed = 0 ORDER BY created_at DESC')
      .all(req.params.charId);

    const list: MailboxEntry[] = rows.map((r) => ({
      id: String(r.id),
      recipientId: String(r.recipient_id),
      title: String(r.title),
      gold: Number(r.gold),
      item: r.item_json ? (JSON.parse(String(r.item_json)) as ItemInstance) : null,
      pet: r.pet_json ? (JSON.parse(String(r.pet_json)) as PetInstance) : null,
      claimed: Boolean(r.claimed),
      createdAt: Number(r.created_at),
    }));
    res.json(list);
  });

  router.post('/mailbox/:charId/claim', (req, res) => {
    try {
      db.exec('BEGIN IMMEDIATE');
      const charRow = db
        .prepare('SELECT id, gold, state_json FROM characters WHERE id = ?')
        .get(req.params.charId);
      if (!charRow) {
        db.exec('ROLLBACK');
        res.status(404).json({ error: 'Không tìm thấy nhân vật.' });
        return;
      }

      const rows = db
        .prepare('SELECT * FROM mailbox WHERE recipient_id = ? AND claimed = 0')
        .all(req.params.charId);

      if (rows.length === 0) {
        db.exec('COMMIT');
        res.json({ claimedCount: 0, goldAdded: 0, gold: Number(charRow.gold), items: [], pets: [] });
        return;
      }

      let goldAdded = 0;
      const items: ItemInstance[] = [];
      const pets: PetInstance[] = [];

      for (const r of rows) {
        goldAdded += Number(r.gold);
        if (r.item_json) items.push(JSON.parse(String(r.item_json)));
        if (r.pet_json) pets.push(JSON.parse(String(r.pet_json)));
      }

      db.prepare('UPDATE mailbox SET claimed = 1 WHERE recipient_id = ? AND claimed = 0').run(req.params.charId);

      const newGold = Number(charRow.gold) + goldAdded;
      const state = JSON.parse(String(charRow.state_json)) as CharacterState;
      state.gold = newGold;
      db.prepare('UPDATE characters SET gold = ?, state_json = ?, updated_at = ? WHERE id = ?').run(
        newGold,
        JSON.stringify(state),
        Date.now(),
        req.params.charId
      );

      db.exec('COMMIT');

      res.json({
        claimedCount: rows.length,
        goldAdded,
        gold: newGold,
        items,
        pets,
      });
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Claim failed' });
    }
  });

  return router;
}
