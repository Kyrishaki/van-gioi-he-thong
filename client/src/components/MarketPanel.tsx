import React, { useEffect, useState } from 'react';
import {
  Globe,
  Mail,
  Map as MapIcon,
  Store,
  Tag,
  Ticket,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import type { MailboxEntry, MarketListing } from '../../../shared/types';
import { getSystemOfficialPrice } from '../../../shared/fishing';
import { getMapItemIdForZone, REALMS, WORLD_MAP_ITEMS } from '../../../shared/realms';
import { PASS_ITEMS } from '../../../shared/races';
import { ZONES } from '../../../shared/zones';
import { createStaticItem, openBlindBox, SEEDS, STARTER_TOOL_IDS, STATIC_ITEMS } from '../../../shared/items';
import { getCharacterCapabilities, getToolUnlockLabel } from '../../../shared/capabilities';
import {
  formatSpiritStones,
  getAuctionListingFee,
  getNpcBuyPrice,
  getNpcSellPrice,
  getSystemSellAfterTax,
  scaleStrictGoldReward,
} from '../../../shared/economyConfig';
import { RankBadge } from './RankBadge';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { sysTipHandlers } from './SystemTooltip';
import { buildItemTooltip } from '../utils/tooltipBuilders';

const CATEGORY_LABEL: Record<string, string> = {
  fish: 'Cá hiếm',
  equipment: 'Trang bị',
  crop: 'Cây và quả',
  material: 'Nguyên liệu',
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
  ...SEEDS.map((s) => s.id),
];

export const MarketPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const adminGodMode = useGameStore((s) => s.adminGodMode);
  const derived = useGameStore((s) => s.derived);
  const npcMarket = useGameStore((s) => s.npcMarket);
  const blackMarket = useGameStore((s) => s.blackMarket);
  const store = useGameStore();
  const showFull = useShowFullDetails();

  const [tab, setTab] = useState<'shop' | 'black_market' | 'auction' | 'mail'>('shop');
  const [shopSub, setShopSub] = useState<'buy_sell' | 'maps' | 'passes' | 'npc_dynamic'>('buy_sell');
  const [auctionSub, setAuctionSub] = useState<'browse' | 'sell'>('browse');
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [mailbox, setMailbox] = useState<MailboxEntry[]>([]);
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

  const loadMarketData = async (refreshBm = false) => {
    if (!char) return;
    try {
      const [npc, bm, lst, mail] = await Promise.all([
        api.getNpcMarket(),
        api.getBlackMarket(refreshBm),
        api.getListings(filterType === 'all' ? undefined : filterType, search),
        api.getMailbox(char.id),
      ]);
      store.setNpcMarket(npc);
      store.setBlackMarket(bm);
      setListings(lst);
      setMailbox(mail);
      store.setUnclaimedMailCount(mail.length);
    } catch {
      // ignore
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
  }, [char?.id, filterType]);

  if (!char || !derived) return null;

  const handleBuyFixed = (templateId: string) => {
    const def = STATIC_ITEMS[templateId];
    if (!def) return;
    const price = getNpcBuyPrice(def.basePrice, derived.tradeBuyMult);
    if (!store.spendGold(price, `Mua ${def.name}`)) return;
    store.addItemToInventory(createStaticItem(templateId, 1));
    const unlockLabel = getToolUnlockLabel(templateId);
    if (STARTER_TOOL_IDS.includes(templateId as (typeof STARTER_TOOL_IDS)[number]) && unlockLabel) {
      sfx.playSystemDing();
      store.pushToast(`Mở khóa ${unlockLabel}`, `Đã sở hữu ${def.name} (-${price} LT)`, 'system');
    } else {
      sfx.playTrade();
      store.pushToast('Mua thành công', `Đã mua 1x ${def.name} (-${price} LT)`, 'loot');
    }
  };

  const handleBuyNpc = (templateId: string) => {
    const def = STATIC_ITEMS[templateId];
    if (!def || !npcMarket) return;
    const mult = npcMarket.priceMultipliers[templateId] ?? 1;
    const finalPrice = getNpcBuyPrice(def.basePrice, derived.tradeBuyMult, mult);
    if (!store.spendGold(finalPrice, `Mua ${def.name}`)) return;
    store.addItemToInventory(createStaticItem(templateId, 1));
    sfx.playTrade();
    store.pushToast('Giao dịch thành công', `Đã mua 1x ${def.name} (-${finalPrice} LT)`, 'loot');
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
    const cost = getNpcBuyPrice(110, derived.tradeBuyMult);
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
    if (busy) return;
    setBusy(true);
    store.setAutosavePaused(true);
    try {
      await store.saveNow();
      const res = await api.buyListing(listing.id, char.id);
      store.updateCharacter((c) => ({
        ...c,
        gold: res.gold,
        inventory: res.item ? [res.item, ...c.inventory] : c.inventory,
        pets: res.pet ? [{ ...res.pet, active: false }, ...c.pets] : c.pets,
      }));
      sfx.playTrade();
      store.pushToast('Mua thành công', `Đã nhận ${listing.title}`, 'loot');
      await loadMarketData();
    } catch (e) {
      store.pushToast('Mua thất bại', e instanceof Error ? e.message : 'Lỗi giao dịch', 'warn');
    } finally {
      store.setAutosavePaused(false);
      setBusy(false);
    }
  };

  const handleListItem = async (uid: string) => {
    const item = char.inventory.find((i) => i.uid === uid);
    const price = Number(sellPrice[uid] || item?.basePrice || 50);
    if (!item || !Number.isFinite(price) || price < 1) return;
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
    }
  };

  const handleListPet = async (uid: string) => {
    const pet = char.pets.find((p) => p.uid === uid);
    const price = Number(sellPrice[uid] || 250);
    if (!pet || pet.active || !Number.isFinite(price) || price < 1) {
      store.pushToast('Không thể đăng bán', 'Cần thu hồi Linh thú trước khi rao bán', 'warn');
      return;
    }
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
    }
  };

  const handleClaimMail = async () => {
    if (busy) return;
    setBusy(true);
    store.setAutosavePaused(true);
    try {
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
    }
  };

  return (
    <ModalShell
      title="Thương hội & Chợ Vạn Giới"
      subtitle={`Linh thạch: ${char.gold.toLocaleString()} LT (${formatSpiritStones(char.gold).breakdown}) · Thuế Thương Hội 15% · Phí ký gửi Chợ Online 5% (tối thiểu 10 LT) · Thuế bán đấu giá 15%`}
      accent="#d4a853"
    >
      <div className="mb-3 flex flex-wrap gap-1.5">
        {[
          { id: 'shop', label: 'Cửa hàng hệ thống', icon: <Store className="h-4 w-4 stroke-[1.5]" /> },
          { id: 'black_market', label: 'Chợ đen (x1.4–x2.5)', icon: <Tag className="h-4 w-4 stroke-[1.5]" /> },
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

          <div className="grid gap-4 md:grid-cols-2">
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
              <div className="mb-4 grid gap-2 sm:grid-cols-2">
                {([
                  { id: 'tool_fishing_rod', capKey: 'fishing', tag: 'Mở Câu cá [N]' },
                  { id: 'tool_smith_hammer', capKey: 'forging', tag: 'Mở Rèn [K]' },
                  { id: 'tool_alchemy_cauldron', capKey: 'alchemy', tag: 'Mở Luyện đan [K]' },
                  { id: 'tool_farm_hoe', capKey: 'farming', tag: 'Mở Linh điền [G]' },
                  { id: 'orb_basic', capKey: 'pets', tag: 'Mở Bắt thú [P/C]' },
                  { id: 'book_appraisal', capKey: 'appraisal', tag: 'Mở Thẩm Định [Tab]' },
                ] as const).map((entry) => {
                  const def = STATIC_ITEMS[entry.id];
                  if (!def) return null;
                  const caps = getCharacterCapabilities(char, { bypassAll: adminGodMode });
                  const unlocked = caps[entry.capKey].unlocked;
                  const price = getNpcBuyPrice(def.basePrice, derived.tradeBuyMult);
                  return (
                    <div
                      key={entry.id}
                      {...sysTipHandlers(
                        buildItemTooltip({
                          name: def.name,
                          icon: def.icon,
                          rarity: def.rarity,
                          category: def.category,
                          description: def.description,
                          basePrice: def.basePrice,
                          effect: def.effect,
                        }),
                        `mkt_tool_${entry.id}`
                      )}
                      className="lg-card flex items-center justify-between gap-2 rounded-[10px] p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#efe9de] truncate">{def.name}</div>
                        <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                          <span className="text-[#aaa398]">{entry.tag}</span>
                          {unlocked && (
                            <span className="rounded-[4px] bg-[#4cc38a]/15 px-1.5 text-[#4cc38a]">
                              Đã mở
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => handleBuyFixed(entry.id)}
                        className="lg-btn-ghost font-mono-num shrink-0 rounded-[6px] px-2.5 py-1 text-xs font-medium text-[#d4a853] cursor-pointer"
                      >
                        {price} LT
                      </button>
                    </div>
                  );
                })}
              </div>

              <h3 className="mb-2 text-xs font-medium text-[#aaa398]">
                Mua vật phẩm, hạt giống & mồi câu
              </h3>
              <div className="space-y-2 max-h-[38vh] overflow-y-auto pr-1">
                {SYSTEM_QUICK_BUY_IDS.map((tid) => {
                  const def = STATIC_ITEMS[tid];
                  if (!def) return null;
                  const price = getNpcBuyPrice(def.basePrice, derived.tradeBuyMult);
                  return (
                    <div
                      key={tid}
                      {...sysTipHandlers(
                        buildItemTooltip({
                          name: def.name,
                          icon: def.icon,
                          rarity: def.rarity,
                          category: def.category,
                          description: def.description,
                          basePrice: def.basePrice,
                          effect: def.effect,
                        }),
                        `mkt_buy_${tid}`
                      )}
                      className="lg-card flex items-center justify-between rounded-[10px] p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-medium text-[#efe9de] truncate">
                          <RankBadge rank={def.rarity} />
                          <span className="truncate">{def.name}</span>
                        </div>
                        {showFull && <div className="text-[11px] text-[#8a847a]">{def.description}</div>}
                      </div>
                      <button
                        onClick={() => handleBuyFixed(tid)}
                        className="lg-btn-ghost font-mono-num shrink-0 rounded-[6px] px-3 py-1 text-xs font-medium text-[#efe9de] cursor-pointer"
                      >
                        {price} LT
                      </button>
                    </div>
                  );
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
              const price = getNpcBuyPrice(p.price, derived.tradeBuyMult);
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
                  <button
                    disabled={char.gold < price}
                    onClick={() => handleBuyFixed(p.id)}
                    className="lg-btn-primary font-mono-num mt-3 rounded-[8px] py-1.5 font-medium disabled:opacity-40 cursor-pointer"
                  >
                    Mua ({price} LT)
                  </button>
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
                onClick={() => store.buyWorldMap(getMapItemIdForZone(char.currentZone))}
                className="lg-btn-primary rounded-[8px] px-3 py-1.5 font-medium cursor-pointer"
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
                  </div>

                  {unlocked ? (
                    <div className="mt-3 rounded-[8px] border border-[#4cc38a]/35 bg-[#4cc38a]/10 py-1.5 text-center font-medium text-[#4cc38a]">
                      Đã tích hợp
                    </div>
                  ) : (
                    <button
                      disabled={char.gold < finalPrice}
                      onClick={() => store.buyWorldMap(m.id)}
                      className="lg-btn-primary font-mono-num mt-3 w-full rounded-[8px] py-1.5 font-medium disabled:opacity-40 cursor-pointer"
                    >
                      Mua ({finalPrice} LT)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: BLACK MARKET */}
      {tab === 'black_market' && (
        <div className="space-y-4">
          {blackMarket ? (
            <>
              <div className="lg-card flex flex-wrap items-center justify-between gap-2 rounded-[12px] p-3.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-[4px] bg-[#262421] px-2 py-1 font-medium text-[#d4a853] font-mono-num">
                    Nhóm săn: {blackMarket.wantedCategories.map((c) => CATEGORY_LABEL[c] ?? c).join(' + ')} (x{blackMarket.hotMultiplier})
                  </span>
                  <span className="rounded-[4px] bg-[#161513] px-2 py-1 font-medium text-[#aaa398] font-mono-num">
                    Khác: x{blackMarket.baseMultiplier}
                  </span>
                  <span className="rounded-[4px] bg-[#e5484d]/15 px-2 py-1 font-medium text-[#f2a3a6] font-mono-num">
                    Tuần tra: {Math.round(blackMarket.riskChance * 100)}%
                  </span>
                </div>
                <button
                  onClick={() => loadMarketData(true)}
                  className="lg-btn-ghost rounded-[8px] px-3 py-1.5 font-medium cursor-pointer"
                >
                  Đổi phiên chợ
                </button>
              </div>

              {lastBmResult && (
                <div
                  className={`rounded-[10px] border px-3.5 py-2.5 text-xs font-medium font-mono-num ${
                    lastBmResult.caught
                      ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#f2a3a6]'
                      : 'border-[#4cc38a]/40 bg-[#4cc38a]/10 text-[#4cc38a]'
                  }`}
                >
                  {lastBmResult.caught
                    ? `Bị tuần tra bắt khi bán ${lastBmResult.itemName} (D20 = ${lastBmResult.roll}/${lastBmResult.needed}) · Phạt -${lastBmResult.fine} LT · Thực thu +${lastBmResult.goldEarned.toLocaleString()} LT`
                    : `Giao dịch trót lọt ${lastBmResult.itemName} · Thực thu +${lastBmResult.goldEarned.toLocaleString()} LT`}
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-xs font-medium text-[#d4a853] font-mono-num">
                    Bán vào Chợ đen (x{blackMarket.baseMultiplier}–x{blackMarket.hotMultiplier})
                  </h3>
                  <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
                    {char.inventory.map((it) => {
                      const isHot = blackMarket.wantedCategories.includes(it.category);
                      const mult = isHot ? blackMarket.hotMultiplier : blackMarket.baseMultiplier;
                      const official = getSystemOfficialPrice(it);
                      const bmUnit = Math.max(5, Math.round(official * mult));
                      return (
                        <div
                          key={it.uid}
                          className={`lg-card flex items-center justify-between gap-2 rounded-[10px] p-2.5 text-xs ${
                            isHot ? 'border-[#d4a853]/45' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-medium text-[#efe9de] truncate">
                              <RankBadge rank={it.rank ?? it.rarity} />
                              <span className="truncate font-mono-num">
                                {it.name} x{it.quantity}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-num">
                              <span className="text-[#8a847a]">Niêm yết {official} → </span>
                              <span className={isHot ? 'text-[#d4a853] font-medium' : 'text-[#aaa398]'}>
                                {bmUnit} LT (x{mult})
                              </span>
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <button
                              onClick={() => {
                                const res = store.sellToBlackMarket(it.uid, 1, mult, blackMarket.riskChance);
                                if (res) setLastBmResult(res);
                              }}
                              className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
                            >
                              Bán 1
                            </button>
                            {it.quantity > 1 && (
                              <button
                                onClick={() => {
                                  const res = store.sellToBlackMarket(it.uid, it.quantity, mult, blackMarket.riskChance);
                                  if (res) setLastBmResult(res);
                                }}
                                className="lg-btn-primary rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
                              >
                                Hết
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-medium text-[#aaa398]">Hàng hiếm Chợ đen</h3>
                  <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
                    {blackMarket.contrabandOffers.map((off) => (
                      <div
                        key={off.id}
                        className="lg-card flex items-center justify-between gap-2 rounded-[10px] p-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium text-[#efe9de] truncate">
                            <RankBadge rank={off.rank} />
                            <span className="truncate">{off.name}</span>
                          </div>
                          {showFull && <div className="text-[11px] text-[#8a847a]">{off.desc}</div>}
                        </div>
                        <button
                          disabled={char.gold < off.price}
                          onClick={() => store.buyBlackMarketOffer(off)}
                          className="lg-btn-primary font-mono-num shrink-0 rounded-[6px] px-3 py-1 text-xs font-medium disabled:opacity-40 cursor-pointer"
                        >
                          {off.price} LT
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="text-xs text-[#8a847a]">Đang tải Chợ đen</div>
          )}
        </div>
      )}

      {/* TAB 1D: DYNAMIC NPC MARKET */}
      {tab === 'shop' && shopSub === 'npc_dynamic' && npcMarket && (
        <div className="space-y-4">
          <div className="lg-card flex flex-wrap items-center justify-between gap-2 rounded-[12px] p-3.5 text-xs">
            <span className="font-medium text-[#d4a853]">{npcMarket.rumor}</span>
            <button
              onClick={handleBlindBox}
              className="lg-btn-primary font-mono-num rounded-[8px] px-4 py-2 font-medium cursor-pointer"
            >
              Đổ thạch bí ẩn ({getNpcBuyPrice(110, derived.tradeBuyMult)} LT)
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-medium text-[#aaa398]">Mua theo giá biến động</h3>
              <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
                {npcMarket.featuredTemplateIds.map((tid) => {
                  const def = STATIC_ITEMS[tid];
                  if (!def) return null;
                  const mult = npcMarket.priceMultipliers[tid] ?? 1;
                  const price = getNpcBuyPrice(def.basePrice, derived.tradeBuyMult, mult);
                  return (
                    <div key={tid} className="lg-card flex items-center justify-between rounded-[10px] p-2.5 text-xs">
                      <div>
                        <div className="flex items-center gap-1.5 font-medium text-[#efe9de]">
                          <RankBadge rank={def.effect?.chestRank ?? def.rarity} />
                          <span>{def.name}</span>
                        </div>
                        <div className="font-mono-num text-[11px] text-[#8a847a]">
                          Xu hướng:{' '}
                          <span className={mult > 1.15 ? 'text-[#e5484d]' : mult < 0.85 ? 'text-[#4cc38a]' : 'text-[#aaa398]'}>
                            x{mult}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleBuyNpc(tid)}
                        className="lg-btn-ghost font-mono-num rounded-[6px] px-3 py-1 text-xs font-medium text-[#d4a853] cursor-pointer"
                      >
                        {price} LT
                      </button>
                    </div>
                  );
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

              <div className="grid gap-3 sm:grid-cols-2">
                {listings.map((lst) => {
                  const isMine = lst.sellerId === char.id;
                  return (
                    <div key={lst.id} className="lg-card rounded-[12px] p-3.5 text-xs flex justify-between items-center gap-3">
                      <div>
                        <div className="flex items-center gap-1.5 font-medium text-sm text-[#efe9de]">
                          <RankBadge rank={lst.rarity} />
                          <span>{lst.title}</span>
                        </div>
                        <div className="text-[11px] text-[#8a847a] mt-0.5">Người bán: {lst.sellerName}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-num text-sm font-medium text-[#d4a853]">{lst.price} LT</div>
                        {isMine ? (
                          <button
                            onClick={async () => {
                              const res = await api.cancelListing(lst.id, char.id);
                              if (res.item) store.addItemToInventory(res.item);
                              if (res.pet) store.updateCharacter((c) => ({ ...c, pets: [res.pet!, ...c.pets] }));
                              loadMarketData();
                            }}
                            className="lg-btn-ghost mt-1 rounded-[6px] px-3 py-1 text-xs cursor-pointer"
                          >
                            Hủy rao
                          </button>
                        ) : (
                          <button
                            disabled={busy || char.gold < lst.price}
                            onClick={() => handleBuyListing(lst)}
                            className="lg-btn-primary mt-1 rounded-[6px] px-3 py-1 text-xs font-medium disabled:opacity-40 cursor-pointer"
                          >
                            Mua ngay
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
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
                          onClick={() => handleListItem(it.uid)}
                          title="Phí ký gửi 5% (tối thiểu 10 LT), thuế bán 15%"
                          className="lg-btn-primary rounded-[6px] px-2.5 py-1 font-medium cursor-pointer"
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
                          disabled={p.active}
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
    </ModalShell>
  );
};
