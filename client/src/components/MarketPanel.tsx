import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Globe,
  Mail,
  Map as MapIcon,
  Minus,
  Plus,
  Store,
  Tag,
  Ticket,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import type { ItemCategory, ItemInstance, MailboxEntry, MarketListing, RankTier, Rarity } from '../../../shared/types';
import { getSystemOfficialPrice } from '../../../shared/fishing';
import { getMapItemIdForZone, REALMS, WORLD_MAP_ITEMS } from '../../../shared/realms';
import { PASS_ITEMS } from '../../../shared/races';
import {
  MARKET_STALL_METAS,
  resolveMarketStallMeta,
  STREET_STALL_KINDS,
  ZONES,
  type MarketStallId,
  type MarketStallKind,
  type MarketStallMeta,
} from '../../../shared/zones';
import { openBlindBox, SEEDS, STARTER_TOOL_IDS, STATIC_ITEMS } from '../../../shared/items';
import { getCharacterCapabilities, getToolUnlockLabel } from '../../../shared/capabilities';
import {
  formatSpiritStones,
  getAuctionListingFee,
  getBlackMarketSellUnitPrice,
  getNpcBuyPrice,
  getNpcSellPrice,
  getSystemSellAfterTax,
  scaleStrictGoldReward,
} from '../../../shared/economyConfig';
import { ItemCategoryIcon } from './ItemCategoryIcon';
import { RankBadge } from './RankBadge';
import { api, getStoredAuthToken } from '../api/http';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { CurrencyBadge } from './CurrencyBadge';
import { sysTipHandlers } from './SystemTooltip';
import { buildItemTooltip } from '../utils/tooltipBuilders';

export interface MarketPanelProps {
  stallId?: MarketStallId;
  stallKind?: MarketStallKind;
}

interface StallCatalogEntry {
  itemId: string;
  stallKind: MarketStallKind;
  name: string;
  category: ItemCategory;
  rarity: Rarity;
  rank: RankTier;
  icon: string;
  color: string;
  basePrice: number;
  description: string;
  effect?: ItemInstance['effect'];
  remainingStock?: number;
  dailyLimit?: number;
}

interface StallsApiResponse {
  zone?: string;
  stalls: Array<{
    stall: MarketStallMeta;
    items: StallCatalogEntry[];
  }>;
  maxInventorySlots: number;
}

interface NpcBuyApiResponse {
  ok: boolean;
  stallId: MarketStallId;
  stallKind: MarketStallKind;
  stallLabel: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  gold: number;
  remainingGold: number;
  inventory: ItemInstance[];
  slotsUsed: number;
  maxSlots: number;
  purchasedItems: ItemInstance[];
  duplicate?: boolean;
}

const DEFAULT_MAX_INVENTORY_SLOTS = 60;
const MAX_PURCHASE_QTY = 99;

const CATEGORY_LABEL: Record<string, string> = {
  fish: 'Cá hiếm',
  equipment: 'Trang bị',
  crop: 'Cây và quả',
  material: 'Nguyên liệu',
};

const STALL_SELL_CATEGORIES: Record<Exclude<MarketStallKind, 'general'>, ItemCategory[]> = {
  fruit: ['crop', 'seed'],
  fabric: ['equipment', 'material', 'artifact'],
  herb: ['crop', 'material', 'consumable', 'pill', 'bait'],
  bakery: ['dish', 'fish', 'consumable'],
};

const SYSTEM_QUICK_BUY_IDS = [
  'pot_hp_small',
  'pot_mp_small',
  'pot_hp_medium',
  'pot_mp_medium',
  'pot_detox',
  'food_ration',
  'water_flask',
  'orb_basic',
  'orb_rare',
  'bait_worm',
  'bait_herb',
  'bait_meat',
  'lure_spoon',
  'lure_minnow',
  'lure_crank',
  'lure_dragon',
  'pet_kibble',
  'pet_elixir_treat',
  ...SEEDS.map((s) => s.id),
];

const TOOL_UNLOCK_ENTRIES = [
  { id: 'tool_fishing_rod', capKey: 'fishing', tag: 'Mở Câu cá [N]' },
  { id: 'tool_smith_hammer', capKey: 'forging', tag: 'Mở Rèn [K]' },
  { id: 'tool_alchemy_cauldron', capKey: 'alchemy', tag: 'Mở Luyện đan [K]' },
  { id: 'tool_farm_hoe', capKey: 'farming', tag: 'Mở Linh điền [G]' },
  { id: 'orb_basic', capKey: 'pets', tag: 'Mở Bắt thú [P/C]' },
  { id: 'book_appraisal', capKey: 'appraisal', tag: 'Mở Thẩm Định [Tab]' },
] as const;

async function marketFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getStoredAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `HTTP ${res.status}`);
  }
  return data as T;
}

function makeIdempotencyKey(charId: string, scope: string): string {
  return `idem_${charId}_${scope}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const MarketPanel: React.FC<MarketPanelProps> = ({ stallId, stallKind }) => {
  const char = useGameStore((s) => s.character);
  const adminGodMode = useGameStore((s) => s.adminGodMode);
  const derived = useGameStore((s) => s.derived);
  const npcMarket = useGameStore((s) => s.npcMarket);
  const blackMarket = useGameStore((s) => s.blackMarket);
  const nearbyInteraction = useGameStore((s) => s.nearbyInteraction);
  const store = useGameStore();
  const showFull = useShowFullDetails();

  const resolvedStall = useMemo(
    () =>
      resolveMarketStallMeta({
        stallId,
        stallKind,
        label: nearbyInteraction.services.market?.sourceName,
      }),
    [stallId, stallKind, nearbyInteraction.services.market?.sourceName]
  );

  const [activeStallKind, setActiveStallKind] = useState<MarketStallKind>(resolvedStall.stallKind);
  const [tab, setTab] = useState<'shop' | 'black_market' | 'auction' | 'mail'>('shop');
  const [shopSub, setShopSub] = useState<'buy_sell' | 'maps' | 'passes' | 'npc_dynamic'>('buy_sell');
  const [auctionSub, setAuctionSub] = useState<'browse' | 'sell'>('browse');
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [mailbox, setMailbox] = useState<MailboxEntry[]>([]);
  const [stallCatalogs, setStallCatalogs] = useState<Partial<Record<MarketStallKind, StallCatalogEntry[]>>>({});
  const [maxInventorySlots, setMaxInventorySlots] = useState<number>(DEFAULT_MAX_INVENTORY_SLOTS);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [showAllBagInStall, setShowAllBagInStall] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'item' | 'pet'>('all');
  const [sellPrice, setSellPrice] = useState<Record<string, string>>({});
  const [lastBmResult, setLastBmResult] = useState<{
    caught: boolean;
    goldEarned: number;
    roll: number;
    needed: number;
    fine: number;
    itemName: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showLedger, setShowLedger] = useState(false);
  const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);
  const currencyLedger = useGameStore((s) => s.currencyLedger);

  const txInFlightRef = useRef(false);

  useEffect(() => {
    setActiveStallKind(resolvedStall.stallKind);
    setTab('shop');
  }, [resolvedStall.stallKind]);

  const loadMarketData = async (refreshBm = false) => {
    if (!char) return;
    try {
      const [npc, bm, lst, mail, stallsRes] = await Promise.all([
        api.getNpcMarket(),
        api.getBlackMarket(refreshBm),
        api.getListings(filterType === 'all' ? undefined : filterType, search),
        api.getMailbox(char.id),
        marketFetch<StallsApiResponse>(`/api/market/stalls?zone=${encodeURIComponent(char.currentZone)}`),
      ]);
      store.setNpcMarket(npc);
      store.setBlackMarket(bm);
      setListings(lst);
      setMailbox(mail);
      store.setUnclaimedMailCount(mail.length);

      const mapped: Partial<Record<MarketStallKind, StallCatalogEntry[]>> = {};
      for (const entry of stallsRes.stalls) {
        mapped[entry.stall.stallKind] = entry.items;
      }
      setStallCatalogs(mapped);
      if (Number.isFinite(stallsRes.maxInventorySlots) && stallsRes.maxInventorySlots > 0) {
        setMaxInventorySlots(stallsRes.maxInventorySlots);
      }
    } catch {
      // ignore transient load failure
    }
  };

  useEffect(() => {
    loadMarketData();
    const unsub = wsClient.subscribe((msg) => {
      if (msg.type === 'market:update' || msg.type === 'mailbox:new') {
        loadMarketData();
      }
    });
    return unsub;
  }, [char?.id, char?.currentZone, filterType]);

  if (!char || !derived) return null;

  const activeStallMeta = MARKET_STALL_METAS[activeStallKind] ?? MARKET_STALL_METAS.general;
  const slotsUsed = char.inventory.length;

  const getQty = (key: string): number => {
    const raw = quantities[key] ?? 1;
    if (!Number.isFinite(raw)) return 1;
    return Math.max(1, Math.min(MAX_PURCHASE_QTY, Math.floor(raw)));
  };

  const setQty = (key: string, next: number) => {
    const clamped = Math.max(1, Math.min(MAX_PURCHASE_QTY, Math.floor(Number.isFinite(next) ? next : 1)));
    setQuantities((prev) => ({ ...prev, [key]: clamped }));
  };

  const checkBagCapacity = (
    templateId: string,
    category: ItemCategory,
    qty: number
  ): { ok: boolean; slotsNeeded: number; reason?: string } => {
    const slotsNeeded =
      category === 'equipment'
        ? qty
        : char.inventory.some((it) => it.templateId === templateId)
          ? 0
          : 1;
    const ok = slotsUsed + slotsNeeded <= maxInventorySlots;
    return {
      ok,
      slotsNeeded,
      reason: ok
        ? undefined
        : `Túi đồ đã đầy (${slotsUsed}/${maxInventorySlots} ô, cần thêm ${slotsNeeded} ô trống)!`,
    };
  };

  const handleServerPurchase = async (params: {
    actionKey: string;
    stallKind: MarketStallKind;
    stallId: MarketStallId;
    itemId: string;
    itemName: string;
    category: ItemCategory;
    unitPrice: number;
    quantity: number;
    mode: 'fixed' | 'dynamic';
  }) => {
    if (txInFlightRef.current || busy) return;

    const qty = Math.max(1, Math.min(MAX_PURCHASE_QTY, Math.floor(params.quantity)));
    const totalPrice = params.unitPrice * qty;
    const bagCheck = checkBagCapacity(params.itemId, params.category, qty);
    if (!bagCheck.ok) {
      store.pushToast('Túi đồ không đủ chỗ', bagCheck.reason ?? 'Hãy dọn bớt túi đồ trước khi mua.', 'warn');
      return;
    }
    if (char.gold < totalPrice) {
      store.pushToast(
        'Không đủ Linh Thạch',
        `Cần ${totalPrice.toLocaleString()} LT (${qty} × ${params.unitPrice.toLocaleString()} LT), hiện có ${char.gold.toLocaleString()} LT.`,
        'warn'
      );
      return;
    }

    txInFlightRef.current = true;
    setBusy(true);
    setPendingActionKey(params.actionKey);
    const idempotencyKey = makeIdempotencyKey(char.id, `${params.stallKind}_${params.itemId}_${qty}`);

    try {
      // Flush latest client state before pausing autosave so server checks fresh gold & inventory
      await store.saveNow();
      store.setAutosavePaused(true);

      const res = await marketFetch<NpcBuyApiResponse>('/api/market/npc/buy', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          charId: char.id,
          itemId: params.itemId,
          quantity: qty,
          stallKind: params.stallKind,
          stallId: params.stallId,
          mode: params.mode,
          expectedUnitPrice: params.unitPrice,
          idempotencyKey,
        }),
      });

      store.updateCharacter((c) => ({
        ...c,
        gold: res.gold,
        inventory: res.inventory,
        systemState: {
          ...c.systemState,
          totalGoldSpent: (c.systemState?.totalGoldSpent ?? 0) + (res.duplicate ? 0 : res.totalPrice),
        },
      }));
      store.completeTutorialStep('tut_market_trade');

      if (res.duplicate) {
        store.pushToast('Đã xử lý trước đó', `Đơn ${res.quantity}x ${res.itemName} đã được ghi nhận (chống mua đúp).`, 'system');
      } else {
        const unlockLabel = getToolUnlockLabel(params.itemId);
        if (STARTER_TOOL_IDS.includes(params.itemId as (typeof STARTER_TOOL_IDS)[number]) && unlockLabel) {
          sfx.playSystemDing();
          store.pushToast(
            `Mở khóa ${unlockLabel}`,
            `Đã mua ${res.quantity}x ${res.itemName} (-${res.totalPrice.toLocaleString()} LT · Còn ${res.remainingGold.toLocaleString()} LT)`,
            'system'
          );
        } else {
          sfx.playTrade();
          store.pushToast(
            `Mua thành công tại ${res.stallLabel}`,
            `Đã nhận ${res.quantity}x ${res.itemName} (-${res.totalPrice.toLocaleString()} LT · Còn ${res.remainingGold.toLocaleString()} LT)`,
            'loot'
          );
        }
      }
      await loadMarketData();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Lỗi giao dịch';
      store.pushToast('Mua thất bại', msg, 'warn');
      if (msg.includes('vừa cập nhật') || msg.includes('vừa thay đổi')) {
        await loadMarketData();
      }
    } finally {
      store.setAutosavePaused(false);
      setBusy(false);
      setPendingActionKey(null);
      txInFlightRef.current = false;
    }
  };

  const handleSellNpc = (uid: string) => {
    const item = char.inventory.find((i) => i.uid === uid);
    if (!item || !npcMarket) return;
    const mult = npcMarket.priceMultipliers[item.templateId] ?? 1;
    const unitPrice = getNpcSellPrice(item.basePrice, derived.tradeSellMult, mult);
    if (store.removeItemFromInventory(uid, 1)) {
      const gained = store.grantGold(unitPrice, `Bán ${item.name}`);
      sfx.playTrade();
      store.pushToast('Đã bán cho Thương hội', `+${gained} LT (hệ số x${mult})`, 'loot');
    }
  };

  const handleBlindBox = () => {
    if (txInFlightRef.current || busy) return;
    const cost = getNpcBuyPrice(110, derived.tradeBuyMult);
    const bagCheck = checkBagCapacity('equip_blindbox', 'equipment', 1);
    if (!bagCheck.ok) {
      store.pushToast('Túi đồ không đủ chỗ', bagCheck.reason ?? 'Túi đã đầy.', 'warn');
      return;
    }
    if (!store.spendGold(cost, 'Đổ thạch')) return;
    const res = openBlindBox(char.level, char.baseStats.luk + char.permBonusStats.luk);
    if (res.gold) store.grantGold(scaleStrictGoldReward(res.gold, 'chest'), 'Đổ thạch');
    if (res.item) store.addItemToInventory(res.item);
    if (res.permStat) {
      store.updateCharacter((c) => ({
        ...c,
        permBonusStats: { ...c.permBonusStats, luk: (c.permBonusStats.luk ?? 0) + (res.permStat?.luk ?? 0) },
      }));
    }
    sfx.playSystemDing();
    store.pushToast('Kết quả đổ thạch', res.title, 'system');
  };

  const handleBuyListing = async (listing: MarketListing) => {
    if (txInFlightRef.current || busy) return;
    if (listing.listingType === 'item') {
      const itemPayload = listing.payload as ItemInstance;
      const bagCheck = checkBagCapacity(itemPayload.templateId, itemPayload.category, 1);
      if (!bagCheck.ok) {
        store.pushToast('Túi đồ không đủ chỗ', bagCheck.reason ?? 'Túi đã đầy.', 'warn');
        return;
      }
    }
    txInFlightRef.current = true;
    setBusy(true);
    setPendingActionKey(`lst_${listing.id}`);
    const idempotencyKey = makeIdempotencyKey(char.id, `lst_${listing.id}`);
    try {
      await store.saveNow();
      store.setAutosavePaused(true);
      const res = await marketFetch<{
        ok: boolean;
        gold: number;
        listingType: 'item' | 'pet';
        item: ItemInstance | null;
        pet: PetInstanceLike | null;
        duplicate?: boolean;
      }>(`/api/market/listings/${encodeURIComponent(listing.id)}/buy`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({ buyerId: char.id, idempotencyKey }),
      });
      if (!res.duplicate) {
        store.updateCharacter((c) => ({
          ...c,
          gold: res.gold,
          inventory: res.item ? [res.item, ...c.inventory] : c.inventory,
          pets: res.pet ? [{ ...res.pet, active: false }, ...c.pets] : c.pets,
        }));
        sfx.playTrade();
        store.pushToast('Mua thành công', `Đã nhận ${listing.title} (Còn ${res.gold.toLocaleString()} LT)`, 'loot');
      } else {
        store.pushToast('Giao dịch đã ghi nhận', `Đơn ${listing.title} đã được xử lý trước đó.`, 'system');
      }
      await loadMarketData();
    } catch (e) {
      store.pushToast('Mua thất bại', e instanceof Error ? e.message : 'Lỗi giao dịch', 'warn');
    } finally {
      store.setAutosavePaused(false);
      setBusy(false);
      setPendingActionKey(null);
      txInFlightRef.current = false;
    }
  };

  const handleListItem = async (uid: string) => {
    if (txInFlightRef.current || busy) return;
    const item = char.inventory.find((i) => i.uid === uid);
    const price = Number(sellPrice[uid] || item?.basePrice || 50);
    if (!item || !Number.isFinite(price) || price < 1) return;
    txInFlightRef.current = true;
    setBusy(true);
    try {
      const res = await api.createListing({
        sellerId: char.id,
        listingType: 'item',
        payload: { ...item, quantity: 1 },
        price: Math.floor(price),
      });
      store.removeItemFromInventory(uid, 1);
      store.updateCharacter((c) => ({ ...c, gold: res.sellerGold }));
      sfx.playTrade();
      store.pushToast('Đã đăng bán', `${item.name} · ${Math.floor(price)} LT (phí ký gửi -${res.listingFee} LT)`, 'loot');
      await loadMarketData();
    } catch (e) {
      store.pushToast('Đăng bán lỗi', e instanceof Error ? e.message : 'Lỗi', 'warn');
    } finally {
      setBusy(false);
      txInFlightRef.current = false;
    }
  };

  const handleListPet = async (uid: string) => {
    if (txInFlightRef.current || busy) return;
    const pet = char.pets.find((p) => p.uid === uid);
    const price = Number(sellPrice[uid] || 250);
    if (!pet || pet.active || !Number.isFinite(price) || price < 1) {
      store.pushToast('Không thể đăng bán', 'Cần thu hồi Linh thú trước khi rao bán', 'warn');
      return;
    }
    txInFlightRef.current = true;
    setBusy(true);
    try {
      const res = await api.createListing({
        sellerId: char.id,
        listingType: 'pet',
        payload: pet,
        price: Math.floor(price),
      });
      store.updateCharacter((c) => ({ ...c, gold: res.sellerGold, pets: c.pets.filter((p) => p.uid !== uid) }));
      sfx.playTrade();
      store.pushToast('Đã đăng bán Linh thú', `${pet.name} · ${Math.floor(price)} LT (phí ký gửi -${res.listingFee} LT)`, 'loot');
      await loadMarketData();
    } catch (e) {
      store.pushToast('Lỗi', e instanceof Error ? e.message : 'Lỗi', 'warn');
    } finally {
      setBusy(false);
      txInFlightRef.current = false;
    }
  };

  const handleClaimMail = async () => {
    if (txInFlightRef.current || busy) return;
    txInFlightRef.current = true;
    setBusy(true);
    try {
      await store.saveNow();
      store.setAutosavePaused(true);
      const res = await api.claimMailbox(char.id);
      if (res.claimedCount > 0) {
        store.updateCharacter((c) => ({
          ...c,
          gold: res.gold,
          inventory: [...res.items, ...c.inventory],
          pets: [...res.pets, ...c.pets],
        }));
        sfx.playTrade();
        store.pushToast('Đã nhận hòm thư', `+${res.goldAdded} LT từ các đơn đã bán`, 'loot');
      }
      await loadMarketData();
    } finally {
      store.setAutosavePaused(false);
      setBusy(false);
      txInFlightRef.current = false;
    }
  };

  const stockByItemId = useMemo(() => {
    const map: Record<string, { remaining: number; limit: number }> = {};
    for (const items of Object.values(stallCatalogs)) {
      for (const it of items ?? []) {
        if (typeof it.remainingStock === 'number' && typeof it.dailyLimit === 'number') {
          map[it.itemId] = { remaining: it.remainingStock, limit: it.dailyLimit };
        }
      }
    }
    return map;
  }, [stallCatalogs]);

  const currentZoneName = ZONES[char.currentZone]?.name ?? char.currentZone;

  const renderBuyItemRow = (opts: {
    keyId: string;
    itemId: string;
    name: string;
    category: ItemCategory;
    rarity: Rarity;
    rank?: RankTier;
    description: string;
    basePrice: number;
    effect?: ItemInstance['effect'];
    icon: string;
    unitPrice: number;
    stallKind: MarketStallKind;
    stallId: MarketStallId;
    mode: 'fixed' | 'dynamic';
    badgeNote?: React.ReactNode;
    trendNote?: React.ReactNode;
    disableQuantity?: boolean;
    remainingStock?: number;
    dailyLimit?: number;
  }) => {
    const stockInfo =
      typeof opts.remainingStock === 'number' && typeof opts.dailyLimit === 'number'
        ? { remaining: opts.remainingStock, limit: opts.dailyLimit }
        : stockByItemId[opts.itemId];
    const isSoldOut = Boolean(stockInfo && stockInfo.remaining <= 0);
    const maxQty = stockInfo ? Math.max(1, Math.min(MAX_PURCHASE_QTY, stockInfo.remaining)) : MAX_PURCHASE_QTY;
    const rawQty = opts.disableQuantity ? 1 : getQty(opts.keyId);
    const qty = Math.min(rawQty, maxQty);
    const totalPrice = opts.unitPrice * qty;
    const remainingGold = char.gold - totalPrice;
    const canAfford = remainingGold >= 0;
    const bagCheck = checkBagCapacity(opts.itemId, opts.category, qty);
    const isThisPending = pendingActionKey === opts.keyId;
    const disabled = busy || isSoldOut || !canAfford || !bagCheck.ok;

    return (
      <div
        key={opts.keyId}
        {...sysTipHandlers(
          buildItemTooltip({
            name: opts.name,
            icon: opts.icon,
            rarity: opts.rarity,
            category: opts.category,
            description: opts.description,
            basePrice: opts.basePrice,
            effect: opts.effect,
          }),
          `mkt_${opts.keyId}`
        )}
        className="lg-card flex flex-col gap-2 rounded-[10px] p-3 text-xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 font-medium text-[#efe9de]">
              <ItemCategoryIcon category={opts.category} className="h-3.5 w-3.5 shrink-0" />
              <RankBadge rank={opts.rank ?? opts.rarity} />
              <span className="truncate">{opts.name}</span>
              {opts.badgeNote}
            </div>
            {(showFull || opts.stallKind !== 'general') && (
              <div className="mt-0.5 text-[11px] text-[#8a847a]">{opts.description}</div>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-2 font-mono-num text-[11px] text-[#aaa398]">
              <span>Đơn giá: <strong className="text-[#d4a853]">{opts.unitPrice.toLocaleString()} LT</strong></span>
              {stockInfo && (
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] ${
                    stockInfo.remaining <= 0
                      ? 'bg-[#e5484d]/15 text-[#f2a3a6]'
                      : stockInfo.remaining <= 3
                        ? 'bg-[#d4a853]/15 text-[#f0cb78]'
                        : 'bg-[#3ea875]/12 text-[#3ea875]'
                  }`}
                >
                  {stockInfo.remaining <= 0
                    ? `Hết hàng hôm nay (${currentZoneName})`
                    : `Kho ${currentZoneName}: còn ${stockInfo.remaining}/${stockInfo.limit} hôm nay`}
                </span>
              )}
              {opts.trendNote}
            </div>
          </div>

          {!opts.disableQuantity && (
            <div className="flex shrink-0 items-center gap-1 rounded-[8px] border border-[rgba(239,233,222,0.1)] bg-[#12110f] px-1 py-0.5">
              <button
                type="button"
                disabled={busy || isSoldOut || qty <= 1}
                onClick={() => setQty(opts.keyId, qty - 1)}
                className="rounded p-1 text-[#aaa398] hover:text-[#efe9de] disabled:opacity-35 cursor-pointer"
                aria-label="Giảm số lượng"
              >
                <Minus className="h-3 w-3" />
              </button>
              <input
                type="number"
                min={1}
                max={maxQty}
                value={qty}
                disabled={busy || isSoldOut}
                onChange={(e) => setQty(opts.keyId, Math.min(maxQty, Number(e.target.value)))}
                className="font-mono-num w-10 bg-transparent text-center text-xs font-semibold text-[#efe9de] outline-none"
              />
              <button
                type="button"
                disabled={busy || isSoldOut || qty >= maxQty}
                onClick={() => setQty(opts.keyId, Math.min(maxQty, qty + 1))}
                className="rounded p-1 text-[#aaa398] hover:text-[#efe9de] disabled:opacity-35 cursor-pointer"
                aria-label="Tăng số lượng"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(239,233,222,0.06)] pt-2">
          <div className="font-mono-num text-[11px] leading-relaxed">
            <span className="text-[#aaa398]">SL: <strong className="text-[#efe9de]">x{qty}</strong></span>
            <span className="mx-1.5 text-[#5c574f]">·</span>
            <span className="text-[#aaa398]">Tổng: <strong className="text-[#d4a853]">{totalPrice.toLocaleString()} LT</strong></span>
            <span className="mx-1.5 text-[#5c574f]">·</span>
            {canAfford ? (
              <span className="text-[#4cc38a]">Còn lại: <strong>{remainingGold.toLocaleString()} LT</strong></span>
            ) : (
              <span className="text-[#f2a3a6]">Thiếu {(totalPrice - char.gold).toLocaleString()} LT</span>
            )}
            {!bagCheck.ok && (
              <span className="ml-2 inline-flex items-center gap-1 rounded bg-[#e5484d]/15 px-1.5 py-0.5 text-[11px] text-[#f2a3a6]">
                <AlertCircle className="h-3 w-3" />
                Túi đầy ({slotsUsed}/{maxInventorySlots})
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              handleServerPurchase({
                actionKey: opts.keyId,
                stallKind: opts.stallKind,
                stallId: opts.stallId,
                itemId: opts.itemId,
                itemName: opts.name,
                category: opts.category,
                unitPrice: opts.unitPrice,
                quantity: qty,
                mode: opts.mode,
              })
            }
            className="lg-btn-primary font-mono-num shrink-0 rounded-[7px] px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
          >
            {isThisPending
              ? 'Đang xử lý...'
              : isSoldOut
                ? 'Hết hàng hôm nay'
                : !bagCheck.ok
                  ? 'Túi đầy'
                  : !canAfford
                    ? 'Thiếu LT'
                    : `Mua x${qty} (${totalPrice.toLocaleString()} LT)`}
          </button>
        </div>
      </div>
    );
  };

  const activeStallItems = stallCatalogs[activeStallKind] ?? [];
  const isSpecialtyStall = activeStallKind !== 'general';
  const stallSellMatches = isSpecialtyStall
    ? showAllBagInStall
      ? char.inventory
      : char.inventory.filter((it) => STALL_SELL_CATEGORIES[activeStallKind].includes(it.category))
    : [];

  return (
    <ModalShell
      title={
        isSpecialtyStall
          ? `${activeStallMeta.label} — Chợ Vạn Giới`
          : 'Thương hội & Chợ Vạn Giới'
      }
      subtitle={
        isSpecialtyStall
          ? `${activeStallMeta.subtitle} · Linh thạch: ${char.gold.toLocaleString()} LT (${formatSpiritStones(char.gold).breakdown}) · Túi đồ: ${slotsUsed}/${maxInventorySlots} ô`
          : `Linh thạch: ${char.gold.toLocaleString()} LT (${formatSpiritStones(char.gold).breakdown}) · Túi đồ: ${slotsUsed}/${maxInventorySlots} ô · Thuế Thương Hội 15%`
      }
      accent={activeStallMeta.color}
    >
      {/* Currency Breakdown & Collapsible Ledger */}
      <div className="mb-3 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] px-3.5 py-2.5 text-xs space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CurrencyBadge amount={char.gold} showRate />
          <button
            type="button"
            onClick={() => setShowLedger((v) => !v)}
            className="rounded-[6px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] px-2.5 py-1 text-[11px] font-medium text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
          >
            {showLedger ? 'Ẩn sổ thu chi' : `Sổ thu chi (${currencyLedger.length})`}
          </button>
        </div>
        {showLedger && (
          <div className="border-t border-[rgba(244,242,238,0.07)] pt-2 max-h-40 overflow-y-auto space-y-1 font-mono-num text-[11px]">
            {currencyLedger.length === 0 ? (
              <div className="font-sans text-[#9c968c]">Chưa có giao dịch trong phiên này.</div>
            ) : (
              currencyLedger.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-2">
                  <span className="font-sans text-[#b5b0a6] truncate">{entry.reason}</span>
                  <span className="shrink-0 flex items-center gap-2">
                    <span className={entry.delta >= 0 ? 'text-[#3ea875]' : 'text-[#f87171]'}>
                      {entry.delta >= 0 ? `+${entry.delta.toLocaleString()}` : entry.delta.toLocaleString()} LT
                    </span>
                    <span className="text-[#9c968c]">(còn {entry.balanceAfter.toLocaleString()})</span>
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Stall Selector Strip (keeps 4 stalls distinct while preserving full General Market) */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[rgba(239,233,222,0.08)] bg-[#12110f] p-1.5">
        <div className="flex flex-wrap gap-1.5">
          {STREET_STALL_KINDS.map((kind) => {
            const meta = MARKET_STALL_METAS[kind];
            const active = activeStallKind === kind;
            return (
              <button
                key={meta.stallId}
                type="button"
                onClick={() => {
                  setActiveStallKind(kind);
                  setTab('shop');
                }}
                className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'border-[#d4a853]/70 bg-[#262421] text-[#efe9de]'
                    : 'border-[rgba(239,233,222,0.06)] bg-[#191715] text-[#aaa398] hover:text-[#efe9de]'
                }`}
              >
                <span>{meta.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setActiveStallKind('general')}
            className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              activeStallKind === 'general'
                ? 'border-[#facc15]/70 bg-[#262421] text-[#fef08a]'
                : 'border-[rgba(239,233,222,0.06)] bg-[#191715] text-[#aaa398] hover:text-[#efe9de]'
            }`}
          >
            <Store className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Chợ Tổng Hợp</span>
          </button>
        </div>

        <div className="font-mono-num px-2 text-[11px] text-[#aaa398]">
          Sức chứa túi: <strong className={slotsUsed >= maxInventorySlots ? 'text-[#f2a3a6]' : 'text-[#4cc38a]'}>{slotsUsed}/{maxInventorySlots} ô</strong>
        </div>
      </div>

      {/* SPECIALTY STALL VIEW (4 separated stalls: Trái Cây / Vải Nhuộm / Thảo Mộc / Bánh) */}
      {isSpecialtyStall && (
        <div className="space-y-4">
          <div
            className="lg-card flex flex-wrap items-center justify-between gap-2 rounded-[12px] p-3.5 text-xs"
            style={{ borderColor: `${activeStallMeta.color}55` }}
          >
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#efe9de]">
                <Store className="h-4 w-4 text-[#d4a853]" />
                <span>{activeStallMeta.label}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#aaa398]">{activeStallMeta.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveStallKind('general')}
              className="lg-btn-ghost rounded-[8px] px-3 py-1.5 text-xs font-medium text-[#efe9de] cursor-pointer"
            >
              Mở Chợ Tổng Hợp đầy đủ →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-7 space-y-2">
              <h3 className="text-xs font-medium text-[#d4a853]">
                Mặt hàng bày bán tại {activeStallMeta.label} ({activeStallItems.length} món)
              </h3>
              <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
                {activeStallItems.length === 0 && (
                  <div className="lg-card rounded-[10px] p-4 text-xs text-[#8a847a]">
                    Đang tải danh mục mặt hàng của {activeStallMeta.label}...
                  </div>
                )}
                {activeStallItems.map((entry) => {
                  const unitPrice = getNpcBuyPrice(entry.basePrice, derived.tradeBuyMult);
                  return renderBuyItemRow({
                    keyId: `stall_${activeStallMeta.stallKind}_${entry.itemId}`,
                    itemId: entry.itemId,
                    name: entry.name,
                    category: entry.category,
                    rarity: entry.rarity,
                    rank: entry.rank,
                    description: entry.description,
                    basePrice: entry.basePrice,
                    effect: entry.effect,
                    icon: entry.icon,
                    unitPrice,
                    stallKind: activeStallMeta.stallKind,
                    stallId: activeStallMeta.stallId,
                    mode: 'fixed',
                    remainingStock: entry.remainingStock,
                    dailyLimit: entry.dailyLimit,
                  });
                })}
              </div>
            </div>

            <div className="md:col-span-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-medium text-[#aaa398]">Thu mua nhanh</h3>
                <button
                  type="button"
                  onClick={() => setShowAllBagInStall((v) => !v)}
                  className="text-[11px] text-[#d4a853] hover:underline cursor-pointer"
                >
                  {showAllBagInStall ? 'Lọc theo sạp' : 'Hiện cả túi'}
                </button>
              </div>
              <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
                {stallSellMatches.length === 0 && (
                  <div className="lg-card rounded-[10px] p-4 text-xs text-[#8a847a]">
                    Không có vật phẩm phù hợp để bán tại {activeStallMeta.label}.
                  </div>
                )}
                {stallSellMatches.map((it) => {
                  const unit = getSystemSellAfterTax(getSystemOfficialPrice(it)).net;
                  const isProtected = it.category === 'tool' || it.category === 'chest' || it.category === 'map' || it.category === 'pass';
                  return (
                    <div
                      key={it.uid}
                      {...sysTipHandlers(buildItemTooltip(it), `stall_sell_${it.uid}`)}
                      className="lg-card flex items-center justify-between gap-2 rounded-[10px] p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-medium text-[#efe9de] truncate">
                          <ItemCategoryIcon category={it.category} className="h-3.5 w-3.5 shrink-0" />
                          <RankBadge rank={it.rank ?? it.rarity} />
                          <span className="truncate font-mono-num">
                            {it.name} x{it.quantity}
                          </span>
                        </div>
                        <div className="font-mono-num text-[11px] text-[#4cc38a] whitespace-nowrap">
                          {isProtected ? <span className="text-[#9c968c]">Đồ quan trọng</span> : `Thu mua: +${unit} LT/cái`}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        {isProtected ? (
                          <span className="rounded-[5px] border border-[rgba(244,242,238,0.1)] px-2 py-1 text-[11px] text-[#9c968c]">
                            Khóa bán
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => store.sellToSystemFixed(it.uid, 1)}
                              className="lg-btn-ghost rounded-[6px] px-2 py-1 text-xs font-medium cursor-pointer"
                            >
                              Bán 1
                            </button>
                            {it.quantity > 1 && (
                              <button
                                type="button"
                                onClick={() => store.sellToSystemFixed(it.uid, it.quantity)}
                                className="lg-btn-primary font-mono-num rounded-[6px] px-2 py-1 text-xs font-medium cursor-pointer"
                              >
                                Hết
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GENERAL MARKET VIEW (Full Thương Hội & Chợ Vạn Giới) */}
      {!isSpecialtyStall && (
        <>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {[
              { id: 'shop', label: 'Cửa hàng hệ thống', icon: <Store className="h-4 w-4 stroke-[1.5]" /> },
              { id: 'black_market', label: 'Chợ đen (Chỉ bán · 0% thuế)', icon: <Tag className="h-4 w-4 stroke-[1.5]" /> },
              { id: 'auction', label: `Chợ online (${listings.length})`, icon: <Globe className="h-4 w-4 stroke-[1.5]" /> },
              { id: 'mail', label: `Hòm thư (${mailbox.length})`, icon: <Mail className="h-4 w-4 stroke-[1.5]" /> },
            ].map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[#d4a853]/60 bg-[#262421] text-[#efe9de]'
                      : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] text-[#aaa398] hover:text-[#efe9de]'
                  }`}
                >
                  <span className={active ? 'text-[#d4a853]' : 'text-[#8a847a]'}>{t.icon}</span>
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {tab === 'shop' && (
            <div className="mb-4 flex flex-wrap gap-1.5 rounded-[10px] border border-[rgba(239,233,222,0.08)] bg-[#12110f] p-1.5">
              {[
                { id: 'buy_sell', label: 'Công cụ, vật phẩm & bán đồ', icon: <Wrench className="h-3.5 w-3.5 stroke-[1.5]" /> },
                { id: 'maps', label: `Bản đồ (${char.unlockedMaps?.length ?? 0}/15)`, icon: <MapIcon className="h-3.5 w-3.5 stroke-[1.5]" /> },
                { id: 'passes', label: 'Lệnh bài vùng (7)', icon: <Ticket className="h-3.5 w-3.5 stroke-[1.5]" /> },
                { id: 'npc_dynamic', label: 'NPC giá động & đổ thạch', icon: <TrendingUp className="h-3.5 w-3.5 stroke-[1.5]" /> },
              ].map((sub) => {
                const active = shopSub === sub.id;
                return (
                  <button
                    key={sub.id}
                    onClick={() => setShopSub(sub.id as typeof shopSub)}
                    className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      active ? 'bg-[#efe9de] text-[#12110f]' : 'text-[#aaa398] hover:text-[#efe9de] hover:bg-[#1c1a18]'
                    }`}
                  >
                    {sub.icon}
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* TAB 1A: SYSTEM OFFICIAL FIXED-PRICE MARKET */}
          {tab === 'shop' && shopSub === 'buy_sell' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[rgba(239,233,222,0.08)] bg-[#1c1a18] p-3 text-xs">
                <span className="font-medium text-[#aaa398]">
                  Thu mua niêm yết cố định theo hạng và cân nặng · Thuế Thương Hội 15%
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => store.sellAllByCategoryToSystem('fish')}
                    className="lg-btn-ghost rounded-[8px] px-3 py-1.5 font-medium text-[#efe9de] cursor-pointer"
                  >
                    Bán hết cá
                  </button>
                  <button
                    onClick={() => store.sellAllByCategoryToSystem('crop')}
                    className="lg-btn-ghost rounded-[8px] px-3 py-1.5 font-medium text-[#efe9de] cursor-pointer"
                  >
                    Bán hết cây/quả
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-xs font-medium text-[#aaa398]">
                    Bán vật phẩm trong túi
                  </h3>
                  <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
                    {char.inventory.length === 0 && (
                      <div className="lg-card rounded-[10px] p-4 text-xs text-[#8a847a]">
                        Túi đồ đang trống
                      </div>
                    )}
                    {char.inventory.map((it) => {
                      const unit = getSystemSellAfterTax(getSystemOfficialPrice(it)).net;
                      return (
                        <div
                          key={it.uid}
                          {...sysTipHandlers(buildItemTooltip(it), `mkt_sell_${it.uid}`)}
                          className="lg-card flex items-center justify-between gap-2 rounded-[10px] p-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-medium text-[#efe9de] truncate">
                              <RankBadge rank={it.rank ?? it.rarity} />
                              <span className="truncate font-mono-num">
                                {it.name} x{it.quantity}
                              </span>
                            </div>
                            <div className="font-mono-num text-[11px] text-[#4cc38a]">
                              Niêm yết: {unit} LT / cái
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1.5">
                            <button
                              onClick={() => store.sellToSystemFixed(it.uid, 1)}
                              className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
                            >
                              Bán 1
                            </button>
                            {it.quantity > 1 && (
                              <button
                                onClick={() => store.sellToSystemFixed(it.uid, it.quantity)}
                                className="lg-btn-primary font-mono-num rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
                              >
                                Hết (+{getSystemSellAfterTax(getSystemOfficialPrice(it) * it.quantity).net})
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-medium text-[#d4a853]">
                    Công cụ & bí kíp mở khóa kỹ năng
                  </h3>
                  <div className="mb-4 space-y-2">
                    {TOOL_UNLOCK_ENTRIES.map((entry) => {
                      const def = STATIC_ITEMS[entry.id];
                      if (!def) return null;
                      const caps = getCharacterCapabilities(char, { bypassAll: adminGodMode });
                      const unlocked = caps[entry.capKey].unlocked;
                      const unitPrice = getNpcBuyPrice(def.basePrice, derived.tradeBuyMult);
                      return renderBuyItemRow({
                        keyId: `tool_${entry.id}`,
                        itemId: entry.id,
                        name: def.name,
                        category: def.category,
                        rarity: def.rarity,
                        description: def.description,
                        basePrice: def.basePrice,
                        effect: def.effect,
                        icon: def.icon,
                        unitPrice,
                        stallKind: 'general',
                        stallId: 'general',
                        mode: 'fixed',
                        disableQuantity: true,
                        badgeNote: (
                          <span className="ml-1 text-[11px] text-[#aaa398]">
                            ({entry.tag}
                            {unlocked ? ' · Đã mở' : ''})
                          </span>
                        ),
                      });
                    })}
                  </div>

                  <h3 className="mb-2 text-xs font-medium text-[#aaa398]">
                    Mua vật phẩm, hạt giống & mồi câu
                  </h3>
                  <div className="space-y-2 max-h-[38vh] overflow-y-auto pr-1">
                    {SYSTEM_QUICK_BUY_IDS.map((tid) => {
                      const def = STATIC_ITEMS[tid];
                      if (!def) return null;
                      const unitPrice = getNpcBuyPrice(def.basePrice, derived.tradeBuyMult);
                      return renderBuyItemRow({
                        keyId: `gen_buy_${tid}`,
                        itemId: tid,
                        name: def.name,
                        category: def.category,
                        rarity: def.rarity,
                        description: def.description,
                        basePrice: def.basePrice,
                        effect: def.effect,
                        icon: def.icon,
                        unitPrice,
                        stallKind: 'general',
                        stallId: 'general',
                        mode: 'fixed',
                      });
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1C: REGIONAL ENTRY PASSES */}
          {tab === 'shop' && shopSub === 'passes' && (
            <div className="space-y-3">
              <div className="lg-card rounded-[10px] p-3 text-xs text-[#aaa398]">
                Lệnh bài nhập cảnh giúp vượt kết giới vào các vùng cấm khác tộc (cũng có thể rèn trong Chế tạo [K])
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[54vh] overflow-y-auto pr-1">
                {PASS_ITEMS.map((p) => {
                  const ownedQty = store.countTemplateInInventory(p.id);
                  const unitPrice = getNpcBuyPrice(p.price, derived.tradeBuyMult);
                  const qty = getQty(`pass_${p.id}`);
                  const totalPrice = unitPrice * qty;
                  const remainingGold = char.gold - totalPrice;
                  const canAfford = remainingGold >= 0;
                  const def = STATIC_ITEMS[p.id];
                  const bagCheck = checkBagCapacity(p.id, 'pass', qty);
                  const isPending = pendingActionKey === `pass_${p.id}`;

                  return (
                    <div key={p.id} className="lg-card flex flex-col justify-between rounded-[12px] p-3.5 text-xs">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#efe9de] flex items-center gap-1.5">
                            <RankBadge rank={p.rank} />
                            <span>{p.name}</span>
                          </span>
                          {ownedQty > 0 && (
                            <span className="font-mono-num rounded-[4px] bg-[#4cc38a]/15 px-1.5 py-0.5 text-[11px] text-[#4cc38a]">
                              x{ownedQty}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 text-[11px] text-[#d4a853]">
                          Mở vùng: {p.grantsZones.map((z) => ZONES[z]?.name ?? z).join(', ')}
                        </div>
                        <div className="mt-1 text-[11px] text-[#8a847a]">{p.desc}</div>
                      </div>

                      <div className="mt-3 space-y-2 border-t border-[rgba(239,233,222,0.06)] pt-2">
                        <div className="flex items-center justify-between gap-2 font-mono-num text-[11px]">
                          <div className="flex items-center gap-1 rounded border border-[rgba(239,233,222,0.1)] bg-[#12110f] px-1">
                            <button
                              type="button"
                              disabled={busy || qty <= 1}
                              onClick={() => setQty(`pass_${p.id}`, qty - 1)}
                              className="p-0.5 text-[#aaa398] hover:text-[#efe9de] disabled:opacity-35 cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center text-[#efe9de]">x{qty}</span>
                            <button
                              type="button"
                              disabled={busy || qty >= MAX_PURCHASE_QTY}
                              onClick={() => setQty(`pass_${p.id}`, qty + 1)}
                              className="p-0.5 text-[#aaa398] hover:text-[#efe9de] disabled:opacity-35 cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className={canAfford ? 'text-[#4cc38a]' : 'text-[#f2a3a6]'}>
                            {canAfford
                              ? `Còn: ${remainingGold.toLocaleString()} LT`
                              : `Thiếu ${(totalPrice - char.gold).toLocaleString()} LT`}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={busy || !canAfford || !bagCheck.ok}
                          onClick={() =>
                            handleServerPurchase({
                              actionKey: `pass_${p.id}`,
                              stallKind: 'general',
                              stallId: 'general',
                              itemId: p.id,
                              itemName: p.name,
                              category: def?.category ?? 'pass',
                              unitPrice,
                              quantity: qty,
                              mode: 'fixed',
                            })
                          }
                          className="lg-btn-primary font-mono-num w-full rounded-[8px] py-1.5 font-medium disabled:opacity-40 cursor-pointer"
                        >
                          {isPending
                            ? 'Đang xử lý...'
                            : !bagCheck.ok
                              ? `Túi đầy (${slotsUsed}/${maxInventorySlots})`
                              : `Mua x${qty} (${totalPrice.toLocaleString()} LT)`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 1B: INTEGRATED SYSTEM WORLD MAPS */}
          {tab === 'shop' && shopSub === 'maps' && (
            <div className="space-y-3">
              <div className="lg-card flex flex-wrap items-center justify-between gap-2 rounded-[10px] p-3 text-xs">
                <span className="font-medium text-[#aaa398] font-mono-num">
                  Bản đồ tích hợp ({char.unlockedMaps?.length ?? 0}/15 vùng đã mở)
                </span>
                {char.currentZone !== 'hub' && char.currentZone !== 'dungeon' && char.currentZone !== 'pvp_arena' && (
                  <button
                    disabled={busy}
                    onClick={() => store.buyWorldMap(getMapItemIdForZone(char.currentZone))}
                    className="lg-btn-primary rounded-[8px] px-3 py-1.5 font-medium disabled:opacity-40 cursor-pointer"
                  >
                    Mua bản đồ vùng đang đứng
                  </button>
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[54vh] overflow-y-auto pr-1">
                {WORLD_MAP_ITEMS.map((m) => {
                  const unlocked =
                    m.zone !== 'treasure' && m.zone !== 'all' && Boolean(char.unlockedMaps?.includes(m.zone));
                  const finalPrice = getNpcBuyPrice(m.price, derived.tradeBuyMult);
                  const remainingGold = char.gold - finalPrice;
                  const canAfford = remainingGold >= 0;
                  const isAllMap = m.zone === 'all';
                  const realmName =
                    m.zone !== 'all' && m.zone !== 'treasure'
                      ? REALMS[
                          m.zone === 'demon_realm' || m.zone === 'poison_swamp' || m.zone === 'ghost_nether'
                            ? 'ma_gioi'
                            : m.zone === 'heaven_realm' || m.zone === 'sky_islands'
                              ? 'thien_gioi'
                              : m.zone === 'urban_ruins' || m.zone === 'desert_waste'
                                ? 'mat_the_gioi'
                                : m.zone === 'deep_ocean'
                                  ? 'hai_vuc'
                                  : m.zone === 'chaos_abyss'
                                    ? 'hon_don_gioi'
                                    : m.zone === 'open_world'
                                      ? 'nhan_gioi'
                                      : 'tu_tien_gioi'
                        ].name
                      : isAllMap
                        ? 'Tất cả giới vực'
                        : 'Săn kho báu';

                  return (
                    <div
                      key={m.id}
                      {...sysTipHandlers(
                        {
                          category: 'Bản đồ thế giới',
                          title: m.name,
                          subtitle: realmName,
                          badge: `Cấp ${m.rank}`,
                          accentColor: m.color,
                          description: m.desc,
                          bullets: [
                            { label: 'Trạng thái', value: unlocked ? 'Đã tích hợp' : `Chưa mở (${finalPrice} LT)`, color: unlocked ? '#4cc38a' : '#d4a853' },
                          ],
                        },
                        `mkt_map_${m.id}`
                      )}
                      className={`lg-card flex flex-col justify-between rounded-[12px] p-3.5 text-xs ${
                        unlocked ? 'border-[#4cc38a]/40' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#efe9de] truncate">
                            <RankBadge rank={m.rank} />
                            <span className="truncate">{m.name}</span>
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] font-medium" style={{ color: m.color }}>
                          {realmName}
                        </div>
                        {!unlocked && (
                          <div className="mt-1 font-mono-num text-[11px]">
                            <span className={canAfford ? 'text-[#4cc38a]' : 'text-[#f2a3a6]'}>
                              {canAfford
                                ? `Sau mua còn: ${remainingGold.toLocaleString()} LT`
                                : `Thiếu ${(finalPrice - char.gold).toLocaleString()} LT`}
                            </span>
                          </div>
                        )}
                      </div>

                      {unlocked ? (
                        <div className="mt-3 rounded-[8px] border border-[#4cc38a]/35 bg-[#4cc38a]/10 py-1.5 text-center font-medium text-[#4cc38a]">
                          Đã tích hợp
                        </div>
                      ) : (
                        <button
                          disabled={busy || !canAfford}
                          onClick={() => store.buyWorldMap(m.id)}
                          className="lg-btn-primary font-mono-num mt-3 w-full rounded-[8px] py-1.5 font-medium disabled:opacity-40 cursor-pointer"
                        >
                          Mua ({finalPrice.toLocaleString()} LT)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: BLACK MARKET (SELL-ONLY, 0% SPREAD / 0% TAX) */}
          {tab === 'black_market' && (
            <div className="space-y-4">
              {blackMarket ? (
                <>
                  <div className="lg-card flex flex-wrap items-center justify-between gap-2 rounded-[12px] p-3.5 text-xs border-[#d4a853]/35">
                    <div className="space-y-1">
                      <div className="font-semibold text-[#f4f2ee]">
                        Chợ Đen — Chỉ thu mua từ người chơi · 0% thuế · 0% chênh lệch (100% giá trị gốc, x{blackMarket.hotMultiplier} nhóm săn)
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-[4px] bg-[#262421] px-2 py-0.5 font-medium text-[#d4a853] font-mono-num">
                          Nhóm săn: {blackMarket.wantedCategories.map((c) => CATEGORY_LABEL[c] ?? c).join(' + ')} (x{blackMarket.hotMultiplier})
                        </span>
                        <span className="rounded-[4px] bg-[#121c17] px-2 py-0.5 font-medium text-[#3ea875] font-mono-num">
                          Nhóm khác: x{blackMarket.baseMultiplier} (0% chênh lệch)
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => loadMarketData(true)}
                      className="lg-btn-ghost rounded-[8px] px-3 py-1.5 font-medium cursor-pointer"
                    >
                      Đổi phiên thu mua
                    </button>
                  </div>

                  {lastBmResult && (
                    <div className="rounded-[10px] border border-[#4cc38a]/40 bg-[#4cc38a]/10 px-3.5 py-2.5 text-xs font-medium font-mono-num text-[#4cc38a]">
                      Đã bán {lastBmResult.itemName} (0% thuế, 0% chênh lệch) · Thực thu +{lastBmResult.goldEarned.toLocaleString()} LT
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <h3 className="font-medium text-[#d4a853]">
                        Vật phẩm trong túi có thể bán ({char.inventory.length} ô)
                      </h3>
                      <span className="text-[11px] text-[#8a847a]">Chợ Đen không bán hàng — chỉ thu mua trực tiếp</span>
                    </div>
                    {char.inventory.length === 0 ? (
                      <div className="lg-card rounded-[10px] p-5 text-center text-xs text-[#8a847a]">
                        Túi đồ đang trống — hãy dò quái, câu cá hoặc thu hoạch để mang ra Chợ Đen bán.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[48vh] overflow-y-auto pr-1">
                        {char.inventory.map((it) => {
                          const isHot = blackMarket.wantedCategories.includes(it.category);
                          const mult = isHot ? blackMarket.hotMultiplier : 1.0;
                          const base = Math.max(1, it.basePrice);
                          const bmUnit = getBlackMarketSellUnitPrice(it, isHot, blackMarket.hotMultiplier);
                          const isProtected = it.category === 'tool' || it.category === 'chest' || it.category === 'map' || it.category === 'pass';
                          return (
                            <div
                              key={it.uid}
                              className={`lg-card flex items-center justify-between gap-2 rounded-[10px] p-2.5 text-xs ${
                                isHot && !isProtected ? 'border-[#d4a853]/50 bg-[#1c1913]' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-medium text-[#efe9de] truncate">
                                  <ItemCategoryIcon category={it.category} className="h-3.5 w-3.5 shrink-0" />
                                  <RankBadge rank={it.rank ?? it.rarity} />
                                  <span className="truncate font-mono-num">
                                    {it.name} x{it.quantity}
                                  </span>
                                </div>
                                <div className="text-[11px] font-mono-num">
                                  {isProtected ? (
                                    <span className="text-[#8a847a]">Công cụ / vật phẩm quan trọng — bảo vệ chống bán nhầm</span>
                                  ) : (
                                    <>
                                      <span className="text-[#8a847a]">Giá gốc {base.toLocaleString()} → </span>
                                      <span className={isHot ? 'text-[#d4a853] font-medium' : 'text-[#3ea875]'}>
                                        {bmUnit.toLocaleString()} LT ({bmUnit > base ? `x${mult}` : '0% thuế'})
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <div className="flex shrink-0 gap-1">
                                {isProtected ? (
                                  <span className="rounded-[5px] border border-[rgba(244,242,238,0.1)] px-2 py-1 text-[11px] text-[#9c968c]">
                                    Khóa
                                  </span>
                                ) : (
                                  <>
                                    <button
                                      onClick={() => {
                                        const res = store.sellToBlackMarket(it.uid, 1, mult, 0);
                                        if (res) setLastBmResult(res);
                                      }}
                                      className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
                                    >
                                      Bán 1
                                    </button>
                                    {it.quantity > 1 && (
                                      <button
                                        onClick={() => {
                                          const res = store.sellToBlackMarket(it.uid, it.quantity, mult, 0);
                                          if (res) setLastBmResult(res);
                                        }}
                                        className="lg-btn-primary rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
                                      >
                                        Hết (+{(bmUnit * it.quantity).toLocaleString()})
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-xs text-[#8a847a]">Đang tải Chợ đen...</div>
              )}
            </div>
          )}

          {/* TAB 1D: DYNAMIC NPC MARKET */}
          {tab === 'shop' && shopSub === 'npc_dynamic' && npcMarket && (
            <div className="space-y-4">
              <div className="lg-card flex flex-wrap items-center justify-between gap-2 rounded-[12px] p-3.5 text-xs">
                <span className="font-medium text-[#d4a853]">{npcMarket.rumor}</span>
                <button
                  disabled={busy}
                  onClick={handleBlindBox}
                  className="lg-btn-primary font-mono-num rounded-[8px] px-4 py-2 font-medium disabled:opacity-40 cursor-pointer"
                >
                  Đổ thạch bí ẩn ({getNpcBuyPrice(110, derived.tradeBuyMult)} LT)
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-xs font-medium text-[#aaa398]">Mua theo giá biến động</h3>
                  <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
                    {npcMarket.featuredTemplateIds.map((tid) => {
                      const def = STATIC_ITEMS[tid];
                      if (!def) return null;
                      const mult = npcMarket.priceMultipliers[tid] ?? 1;
                      const unitPrice = getNpcBuyPrice(def.basePrice, derived.tradeBuyMult, mult);
                      return renderBuyItemRow({
                        keyId: `dyn_${tid}`,
                        itemId: tid,
                        name: def.name,
                        category: def.category,
                        rarity: def.rarity,
                        rank: def.effect?.chestRank,
                        description: def.description,
                        basePrice: def.basePrice,
                        effect: def.effect,
                        icon: def.icon,
                        unitPrice,
                        stallKind: 'general',
                        stallId: 'general',
                        mode: 'dynamic',
                        trendNote: (
                          <span>
                            Xu hướng:{' '}
                            <span className={mult > 1.15 ? 'text-[#e5484d]' : mult < 0.85 ? 'text-[#4cc38a]' : 'text-[#aaa398]'}>
                              x{mult}
                            </span>
                          </span>
                        ),
                      });
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-medium text-[#aaa398]">Bán nông sản & chiến lợi phẩm</h3>
                  <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
                    {char.inventory.map((it) => {
                      const mult = npcMarket.priceMultipliers[it.templateId] ?? 1;
                      const sellP = getNpcSellPrice(it.basePrice, derived.tradeSellMult, mult);
                      return (
                        <div key={it.uid} className="lg-card flex items-center justify-between rounded-[10px] p-2.5 text-xs">
                          <div>
                            <div className="flex items-center gap-1.5 font-medium text-[#efe9de]">
                              <RankBadge rank={it.rank ?? it.rarity} />
                              <span className="font-mono-num">{it.name} x{it.quantity}</span>
                            </div>
                            <div className="font-mono-num text-[11px] text-[#8a847a]">Thị giá: x{mult}</div>
                          </div>
                          <button
                            onClick={() => handleSellNpc(it.uid)}
                            className="lg-btn-ghost font-mono-num rounded-[6px] px-3 py-1 text-xs font-medium text-[#4cc38a] cursor-pointer"
                          >
                            Bán 1 (+{sellP} LT)
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ONLINE AUCTION + PLAYER SELLING */}
          {tab === 'auction' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setAuctionSub('browse')}
                    className={`rounded-[8px] px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      auctionSub === 'browse' ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                    }`}
                  >
                    Tìm mua ({listings.length})
                  </button>
                  <button
                    onClick={() => setAuctionSub('sell')}
                    className={`rounded-[8px] px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      auctionSub === 'sell' ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                    }`}
                  >
                    Đăng bán đồ & Linh thú
                  </button>
                </div>
              </div>

              {auctionSub === 'browse' ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Tìm vật phẩm, Linh thú hoặc người bán"
                      className="lg-input flex-1 rounded-[8px] px-3 py-2 text-xs"
                    />
                    <select
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value as 'all' | 'item' | 'pet')}
                      className="lg-input rounded-[8px] px-3 py-2 text-xs"
                    >
                      <option value="all">Tất cả</option>
                      <option value="item">Trang bị & Vật phẩm</option>
                      <option value="pet">Linh thú</option>
                    </select>
                    <button onClick={() => loadMarketData()} className="lg-btn-ghost rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                      Tìm
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {listings.map((lst) => {
                      const isMine = lst.sellerId === char.id;
                      const bagCheck =
                        lst.listingType === 'item'
                          ? checkBagCapacity(
                              (lst.payload as ItemInstance).templateId,
                              (lst.payload as ItemInstance).category,
                              1
                            )
                          : { ok: true };
                      const remainingGold = char.gold - lst.price;
                      const canAfford = remainingGold >= 0;
                      const isPending = pendingActionKey === `lst_${lst.id}`;
                      return (
                        <div key={lst.id} className="lg-card rounded-[12px] p-3.5 text-xs flex justify-between items-center gap-3">
                          <div>
                            <div className="flex items-center gap-1.5 font-medium text-sm text-[#efe9de]">
                              <RankBadge rank={lst.rarity} />
                              <span>{lst.title}</span>
                            </div>
                            <div className="text-[11px] text-[#8a847a] mt-0.5">Người bán: {lst.sellerName}</div>
                            {!isMine && (
                              <div className="font-mono-num text-[11px] mt-0.5">
                                {canAfford ? (
                                  <span className="text-[#4cc38a]">Sau mua còn: {remainingGold.toLocaleString()} LT</span>
                                ) : (
                                  <span className="text-[#f2a3a6]">Thiếu {(lst.price - char.gold).toLocaleString()} LT</span>
                                )}
                                {!bagCheck.ok && <span className="ml-2 text-[#f2a3a6]">· Túi đầy</span>}
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="font-mono-num text-sm font-medium text-[#d4a853]">{lst.price.toLocaleString()} LT</div>
                            {isMine ? (
                              <button
                                disabled={busy}
                                onClick={async () => {
                                  if (txInFlightRef.current || busy) return;
                                  txInFlightRef.current = true;
                                  setBusy(true);
                                  try {
                                    const res = await api.cancelListing(lst.id, char.id);
                                    if (res.item) store.addItemToInventory(res.item);
                                    if (res.pet) store.updateCharacter((c) => ({ ...c, pets: [res.pet!, ...c.pets] }));
                                    await loadMarketData();
                                  } finally {
                                    setBusy(false);
                                    txInFlightRef.current = false;
                                  }
                                }}
                                className="lg-btn-ghost mt-1 rounded-[6px] px-3 py-1 text-xs disabled:opacity-40 cursor-pointer"
                              >
                                Hủy rao
                              </button>
                            ) : (
                              <button
                                disabled={busy || !canAfford || !bagCheck.ok}
                                onClick={() => handleBuyListing(lst)}
                                className="lg-btn-primary mt-1 rounded-[6px] px-3 py-1 text-xs font-medium disabled:opacity-40 cursor-pointer"
                              >
                                {isPending ? 'Đang mua...' : !bagCheck.ok ? 'Túi đầy' : 'Mua ngay'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <h3 className="text-xs font-medium text-[#aaa398]">Đăng bán vật phẩm (1 cái/lần)</h3>
                    <div className="space-y-2 max-h-[50vh] overflow-y-auto">
                      {char.inventory.map((it) => (
                        <div key={it.uid} className="lg-card flex items-center justify-between gap-2 rounded-[10px] p-2.5 text-xs">
                          <span className="inline-flex items-center gap-1.5 truncate font-medium text-[#efe9de]">
                            <RankBadge rank={it.rank ?? it.rarity} />
                            <span className="font-mono-num">{it.name} (x{it.quantity})</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              placeholder={String(it.basePrice)}
                              value={sellPrice[it.uid] ?? ''}
                              onChange={(e) => setSellPrice((p) => ({ ...p, [it.uid]: e.target.value }))}
                              className="lg-input font-mono-num w-20 rounded-[6px] px-2 py-1 text-xs"
                            />
                            <button
                              disabled={busy}
                              onClick={() => handleListItem(it.uid)}
                              title="Phí ký gửi 5% (tối thiểu 10 LT), thuế bán 15%"
                              className="lg-btn-primary rounded-[6px] px-2.5 py-1 font-medium disabled:opacity-40 cursor-pointer"
                            >
                              Rao (-{getAuctionListingFee(Number(sellPrice[it.uid] || it.basePrice || 50))} LT)
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-medium text-[#aaa398]">Đăng bán Linh thú (cần thu hồi trước)</h3>
                    <div className="space-y-2 max-h-[50vh] overflow-y-auto">
                      {char.pets.map((p) => (
                        <div key={p.uid} className="lg-card flex items-center justify-between gap-2 rounded-[10px] p-2.5 text-xs">
                          <span className="inline-flex items-center gap-1.5 truncate font-medium text-[#efe9de]">
                            <RankBadge rank={p.rank ?? p.rarity} />
                            <span className="font-mono-num">{p.name} (Lv.{p.level}) {p.active ? '[Đang xuất chiến]' : ''}</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              placeholder="250"
                              value={sellPrice[p.uid] ?? ''}
                              onChange={(e) => setSellPrice((pr) => ({ ...pr, [p.uid]: e.target.value }))}
                              className="lg-input font-mono-num w-20 rounded-[6px] px-2 py-1 text-xs"
                            />
                            <button
                              disabled={busy || p.active}
                              onClick={() => handleListPet(p.uid)}
                              title="Phí ký gửi 5% (tối thiểu 10 LT), thuế bán 15%"
                              className="lg-btn-primary rounded-[6px] px-2.5 py-1 font-medium disabled:opacity-35 cursor-pointer"
                            >
                              Rao (-{getAuctionListingFee(Number(sellPrice[p.uid] || 250))} LT)
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MAILBOX */}
          {tab === 'mail' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#aaa398]">
                  Tiền bán hàng và vật phẩm từ Chợ online được chuyển về hòm thư
                </span>
                <button
                  disabled={mailbox.length === 0 || busy}
                  onClick={handleClaimMail}
                  className="lg-btn-primary font-mono-num rounded-[8px] px-4 py-2 text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  Nhận tất cả ({mailbox.length})
                </button>
              </div>
              {mailbox.map((m) => (
                <div key={m.id} className="lg-card rounded-[10px] p-3 text-xs flex justify-between">
                  <span className="text-[#efe9de]">{m.title}</span>
                  <span className="font-mono-num font-medium text-[#d4a853]">+{m.gold} LT</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </ModalShell>
  );
};

type PetInstanceLike = import('../../../shared/types').PetInstance;
