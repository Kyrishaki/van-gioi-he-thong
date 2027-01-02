import React, { useEffect, useState } from 'react';
import { ArrowUpCircle, FlaskConical, Hammer, Utensils, Wrench } from 'lucide-react';
import { RECIPES } from '../../../shared/items';
import { ALCHEMY_RECIPES, createInitialProfessionState } from '../../../shared/alchemy';
import { getCharacterCapabilities } from '../../../shared/capabilities';
import { getStrictCraftFee } from '../../../shared/economyConfig';
import { RANK_META } from '../../../shared/ranks';
import type { ItemInstance, WeaponStyle } from '../../../shared/types';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ActivityIllustration } from './ActivityIllustration';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';
import { sysTipHandlers } from './SystemTooltip';

const WEAPON_STYLE_OPTIONS: Array<{
  style: WeaponStyle;
  label: string;
  desc: string;
}> = [
  { style: 'melee', label: 'Kiếm / Phủ / Song Đao', desc: 'Chém vòng cung cận chiến sát thương vật lý cao' },
  { style: 'ranged', label: 'Pháp Trượng / Vạn Hồn Phiên', desc: 'Bắn linh cầu tầm xa theo trí tuệ' },
  { style: 'spread', label: 'Thần Cung / Phi Vũ', desc: 'Bắn chùm đa tia càn quét diện rộng' },
  { style: 'beam', label: 'Quang Trượng Laser', desc: 'Tia năng lượng xuyên thẳng tốc độ cao' },
];

const CATALYST_IDS = [
  'mat_linh_moc',
  'mat_vay_long_ngu',
  'crop_hoang_kim_qua',
  'crop_huyet_long_qua',
  'mat_hoa_tinh',
  'mat_bang_tam',
  'mat_linh_ngoc',
  'mat_hu_khong_tinh',
];

export const CraftPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const adminGodMode = useGameStore((s) => s.adminGodMode);
  const store = useGameStore();
  const showFull = useShowFullDetails();
  type CraftStation = 'alchemy_prof' | 'forge' | 'alchemy' | 'cooking' | 'enhance';
  const [station, setStation] = useState<CraftStation>('alchemy_prof');
  const [alcFilter, setAlcFilter] = useState<'all' | 'potion' | 'pill'>('all');
  const [lastBrewed, setLastBrewed] = useState<{
    itemName: string;
    qty: number;
    qualityLabel: string;
    qualityColor: string;
    alchemyLevel: number;
    leveledUp: boolean;
  } | null>(null);
  const [weaponStyle, setWeaponStyle] = useState<WeaponStyle>('melee');
  const [forgeTier, setForgeTier] = useState<'standard' | 'masterwork'>('standard');
  const [catalystUid, setCatalystUid] = useState<string>('');
  const [lastForged, setLastForged] = useState<ItemInstance | null>(null);
  const [fusePick1, setFusePick1] = useState<string>('');
  const [fusePick2, setFusePick2] = useState<string>('');

  const caps = char ? getCharacterCapabilities(char, { bypassAll: adminGodMode }) : null;
  const availableStations: Array<{ id: CraftStation; label: string; icon: React.ReactNode }> = [
    { id: 'alchemy_prof', label: 'Nghề dược & đan', icon: <FlaskConical className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'alchemy', label: 'Chế mồi & phụ trợ', icon: <Wrench className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'cooking', label: 'Nấu ăn & món cá', icon: <Utensils className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'forge', label: 'Rèn vũ khí & giáp', icon: <Hammer className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'enhance', label: 'Cường hóa & dung hợp', icon: <ArrowUpCircle className="h-4 w-4 stroke-[1.5]" /> },
  ];
  const effectiveStation: CraftStation =
    availableStations.find((t) => t.id === station)?.id ?? availableStations[0].id;

  useEffect(() => {
    if (effectiveStation !== station) {
      setStation(effectiveStation);
    }
  }, [effectiveStation, station]);

  if (!char || !caps) return null;

  const catalysts = char.inventory.filter((i) => CATALYST_IDS.includes(i.templateId));
  const equipsInBag = char.inventory.filter((i) => i.category === 'equipment');
  const allEquips = [
    ...Object.values(char.equipment).filter((x): x is NonNullable<typeof x> => Boolean(x)),
    ...equipsInBag,
  ];

  const woodCount = store.countTemplateInInventory('mat_linh_moc');
  const ironCount = store.countTemplateInInventory('mat_huyen_thiet');
  const coreCount = store.countTemplateInInventory('mat_quai_hach');
  const reqWood = forgeTier === 'masterwork' ? 7 : 4;
  const reqIron = forgeTier === 'masterwork' ? 8 : 4;
  const reqCore = forgeTier === 'masterwork' ? 6 : 2;
  const forgeGold = getStrictCraftFee(forgeTier === 'masterwork' ? 480 : 160);
  const canCustomForge =
    woodCount >= reqWood && ironCount >= reqIron && coreCount >= reqCore && char.gold >= forgeGold;

  const handleForgeWeapon = () => {
    const res = store.forgeCustomWeapon(weaponStyle, forgeTier, catalystUid || undefined);
    if (res) {
      setLastForged(res);
      setCatalystUid('');
    }
  };

  return (
    <ModalShell
      title="Chế tạo & Luyện đan"
      subtitle="Chỉ hiển thị công thức đủ điều kiện chế tạo"
      accent="#d4a853"
    >
      <div className="mb-3">
        <ActivityIllustration
          kind="crafting"
          active={Boolean(lastBrewed || lastForged)}
          label="Lò rèn & Đan đỉnh"
        />
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {availableStations.map((t) => {
            const active = effectiveStation === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setStation(t.id)}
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
        {(!caps.forging.unlocked || !caps.alchemy.unlocked) && (
          <span className="text-xs text-[#8a847a]">
            {!caps.forging.unlocked
              ? 'Mua Búa Rèn tại Chợ để tăng tốc rèn'
              : 'Mua Đan Đỉnh tại Chợ để tăng phẩm chất đan'}
          </span>
        )}
      </div>

      {effectiveStation === 'alchemy_prof' && (() => {
        const prof = char.profession ?? createInitialProfessionState();
        const profPct = Math.min(100, Math.round((prof.alchemyExp / Math.max(1, prof.alchemyExpToNext)) * 100));
        // STRICT OWNED-ONLY: Only display alchemy recipes that player can actually craft right now!
        const craftableAlc = ALCHEMY_RECIPES.filter(
          (r) =>
            (alcFilter === 'all' || r.branch === alcFilter) &&
            prof.alchemyLevel >= r.minAlchemyLevel &&
            r.ingredients.every((ing) => store.countTemplateInInventory(ing.templateId) >= ing.count)
        );
        const visibleAlc = craftableAlc;
        return (
          <div className="space-y-4">
            <div className="lg-card rounded-[12px] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <RankBadge rank={prof.alchemyRank} size="md" />
                  <div>
                    <div className="font-medium text-[#efe9de] text-sm font-mono-num">
                      Nghề dược sư & luyện đan · Cấp {prof.alchemyLevel}
                    </div>
                    {showFull && (
                      <div className="text-xs text-[#aaa398]">
                        Đã luyện {prof.totalBrewed} lần · INT và LUK tăng xác suất phẩm chất cao
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-1.5">
                  {[
                    { id: 'all', label: `Tất cả (${ALCHEMY_RECIPES.length})` },
                    { id: 'potion', label: 'Dược phẩm' },
                    { id: 'pill', label: 'Đan dược' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setAlcFilter(f.id as typeof alcFilter)}
                      className={`rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        alcFilter === f.id ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex min-w-[200px] flex-1 items-center gap-2 text-[#aaa398]">
                  <span className="whitespace-nowrap font-mono-num">EXP nghề: {prof.alchemyExp}/{prof.alchemyExpToNext}</span>
                  <div className="h-1.5 flex-1 rounded-[4px] bg-[#12110f] overflow-hidden">
                    <div className="h-full bg-[#4cc38a]" style={{ width: `${profPct}%` }} />
                  </div>
                </div>
                {!char.unlockedProfessions?.includes('alchemist') && (
                  <button
                    type="button"
                    onClick={store.openProfessionsTab}
                    className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs font-medium text-[#d4a853] cursor-pointer"
                  >
                    Mở nghề Dược sư (cần INT 16, SPI 16)
                  </button>
                )}
              </div>

              {lastBrewed && (
                <div className="mt-3 rounded-[8px] border border-[#d4a853]/40 bg-[#262421] px-3 py-2 flex items-center justify-between">
                  <span className="font-medium text-[#efe9de] font-mono-num">
                    Vừa luyện: {lastBrewed.qty}x {lastBrewed.itemName}
                  </span>
                  <span className="font-medium" style={{ color: lastBrewed.qualityColor }}>
                    {lastBrewed.qualityLabel}
                  </span>
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleAlc.length === 0 ? (
                <div className="col-span-full rounded-[12px] border border-dashed border-[rgba(244,242,238,0.12)] bg-[#121214] p-6 text-center text-xs text-[#9c968c] space-y-2">
                  <div>Chưa có công thức nào đủ nguyên liệu & cấp nghề để điều chế.</div>
                  <button
                    onClick={() => store.setActiveModal('market')}
                    className="rounded-[7px] border border-[#d4a853]/45 bg-[#201d17] px-3 py-1.5 text-[11px] font-medium text-[#d4a853] cursor-pointer"
                  >
                    Tìm nguyên liệu tại Chợ
                  </button>
                </div>
              ) : (
              visibleAlc.map((rec) => {
                const lvOk = prof.alchemyLevel >= rec.minAlchemyLevel;
                const matsOk = rec.ingredients.every((ing) => store.countTemplateInInventory(ing.templateId) >= ing.count);
                const canBrew = lvOk && matsOk && char.gold >= getStrictCraftFee(rec.goldCost);
                return (
                  <div
                    key={rec.id}
                    {...sysTipHandlers(
                      {
                        category: 'Đan phương',
                        title: rec.name,
                        subtitle: `Yêu cầu Dược sư cấp ${rec.minAlchemyLevel}`,
                        badge: rec.rarity,
                        accentColor: '#4cc38a',
                        description: rec.desc,
                        bullets: [
                          { label: 'Chi phí', value: `${getStrictCraftFee(rec.goldCost)} LT`, color: '#d4a853' },
                          { label: 'EXP nghề', value: `+${rec.expGain} EXP`, color: '#5b9bd5' },
                          {
                            label: 'Nguyên liệu',
                            value: rec.ingredients.map((i) => `${i.name} x${i.count}`).join(', '),
                            color: '#aaa398',
                          },
                        ],
                      },
                      `alc_${rec.id}`
                    )}
                    className={`lg-card rounded-[12px] p-4 text-xs flex flex-col justify-between ${
                      lvOk ? '' : 'opacity-60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#efe9de]">
                          <RankBadge rank={rec.rarity} />
                          <span>{rec.name}</span>
                        </span>
                        <span className="font-mono-num font-medium text-[#d4a853]">{getStrictCraftFee(rec.goldCost)} LT</span>
                      </div>
                      <div className="mt-1 text-[11px] text-[#8a847a] font-mono-num">
                        Cấp nghề yêu cầu: {rec.minAlchemyLevel}
                      </div>
                      <div className="mt-3 space-y-1">
                        {rec.ingredients.map((ing) => {
                          const have = store.countTemplateInInventory(ing.templateId);
                          return (
                            <div key={ing.templateId} className="flex justify-between text-xs font-mono-num">
                              <span className="text-[#aaa398]">{ing.name}</span>
                              <span className={have >= ing.count ? 'text-[#4cc38a]' : 'text-[#e5484d]'}>
                                {have}/{ing.count}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      disabled={!canBrew}
                      onClick={() => {
                        const res = store.brewAlchemyRecipe(rec.id);
                        if (res) setLastBrewed(res);
                      }}
                      className="lg-btn-primary mt-4 w-full rounded-[8px] py-2 font-medium disabled:opacity-35 cursor-pointer"
                    >
                      Điều chế (x{rec.baseQty}+)
                    </button>
                  </div>
                );
              }))}
            </div>
          </div>
        );
      })()}

      {effectiveStation === 'forge' && (
        <div className="space-y-4">
          <div className="lg-card rounded-[12px] p-4 text-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-medium text-[#efe9de]">Lò đúc vũ khí theo phong cách</div>
                {showFull && (
                  <div className="text-xs text-[#aaa398]">
                    Kết hợp Gỗ Linh Mộc, Huyền Thiết, Yêu Đan và xúc tác tùy chọn
                  </div>
                )}
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setForgeTier('standard')}
                  className={`rounded-[8px] border px-3 py-1.5 font-medium cursor-pointer ${
                    forgeTier === 'standard'
                      ? 'border-[#d4a853] bg-[#262421] text-[#d4a853]'
                      : 'border-[rgba(239,233,222,0.08)] bg-[#161513] text-[#aaa398]'
                  }`}
                >
                  Rèn thường (D–SSS)
                </button>
                <button
                  onClick={() => setForgeTier('masterwork')}
                  className={`rounded-[8px] border px-3 py-1.5 font-medium cursor-pointer ${
                    forgeTier === 'masterwork'
                      ? 'border-[#d4a853] bg-[#262421] text-[#d4a853]'
                      : 'border-[rgba(239,233,222,0.08)] bg-[#161513] text-[#aaa398]'
                  }`}
                >
                  Đúc thần binh (B–SSS)
                </button>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {WEAPON_STYLE_OPTIONS.map((w) => (
                <button
                  key={w.style}
                  onClick={() => setWeaponStyle(w.style)}
                  className={`rounded-[8px] border p-3 text-left transition-colors cursor-pointer ${
                    weaponStyle === w.style
                      ? 'border-[#d4a853] bg-[#262421]'
                      : 'border-[rgba(239,233,222,0.08)] bg-[#161513] hover:border-[rgba(239,233,222,0.16)]'
                  }`}
                >
                  <div className="font-medium text-[#efe9de]">{w.label}</div>
                  {showFull && <div className="text-[11px] text-[#aaa398] mt-1">{w.desc}</div>}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] p-3">
              <div className="flex flex-wrap gap-4 text-xs font-medium font-mono-num">
                <span className={woodCount >= reqWood ? 'text-[#4cc38a]' : 'text-[#e5484d]'}>
                  Gỗ Linh Mộc: {woodCount}/{reqWood}
                </span>
                <span className={ironCount >= reqIron ? 'text-[#4cc38a]' : 'text-[#e5484d]'}>
                  Huyền Thiết: {ironCount}/{reqIron}
                </span>
                <span className={coreCount >= reqCore ? 'text-[#4cc38a]' : 'text-[#e5484d]'}>
                  Yêu Đan: {coreCount}/{reqCore}
                </span>
                <span className={char.gold >= forgeGold ? 'text-[#d4a853]' : 'text-[#e5484d]'}>
                  {forgeGold} LT
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={catalystUid}
                  onChange={(e) => setCatalystUid(e.target.value)}
                  className="lg-input rounded-[8px] px-2.5 py-1.5 text-xs"
                >
                  <option value="">Xúc tác (tùy chọn)</option>
                  {catalysts.map((c) => (
                    <option key={c.uid} value={c.uid}>
                      {c.name} (còn {c.quantity})
                    </option>
                  ))}
                </select>
                <button
                  disabled={!canCustomForge}
                  onClick={handleForgeWeapon}
                  className="lg-btn-primary rounded-[8px] px-4 py-2 font-medium disabled:opacity-35 cursor-pointer"
                >
                  Đúc vũ khí
                </button>
              </div>
            </div>

            {lastForged && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border p-3"
                style={{
                  borderColor: RANK_META[lastForged.rank ?? 'D'].border,
                  backgroundColor: '#262421',
                }}
              >
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-medium text-[#efe9de]">
                    <RankBadge rank={lastForged.rank ?? lastForged.rarity} size="md" />
                    <span>{lastForged.name}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-mono-num">
                    <span className="rounded-[4px] bg-[#161513] px-1.5 py-0.5 text-[#d4a853]">
                      LC +{lastForged.basePower}
                    </span>
                    {lastForged.affixes?.map((af, idx) => (
                      <span key={idx} className="rounded-[4px] bg-[#161513] px-1.5 py-0.5 text-[#aaa398]">
                        {af.label}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => store.equipItem(lastForged.uid)}
                  className="lg-btn-primary rounded-[8px] px-4 py-2 font-medium cursor-pointer"
                >
                  Trang bị ngay
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {(effectiveStation === 'forge' || effectiveStation === 'alchemy' || effectiveStation === 'cooking') && (() => {
        const craftableRecs = RECIPES.filter(
          (r) =>
            r.station === effectiveStation &&
            r.ingredients.every((ing) => store.countTemplateInInventory(ing.templateId) >= ing.count)
        );
        return (
        <div className={`grid gap-3 sm:grid-cols-2 ${effectiveStation === 'forge' ? 'mt-4' : ''}`}>
          {craftableRecs.length === 0 ? (
            <div className="col-span-full rounded-[12px] border border-dashed border-[rgba(244,242,238,0.12)] bg-[#121214] p-5 text-center text-xs text-[#9c968c] space-y-2">
              <div>Chưa đủ nguyên liệu để hiện công thức tại mục này.</div>
              <button
                onClick={() => store.setActiveModal('market')}
                className="rounded-[7px] border border-[#d4a853]/45 bg-[#201d17] px-3 py-1.5 text-[11px] font-medium text-[#d4a853] cursor-pointer"
              >
                Tìm nguyên liệu tại Chợ
              </button>
            </div>
          ) : (
          craftableRecs.map((rec) => {
            const canMake =
              char.gold >= getStrictCraftFee(rec.goldCost) &&
              rec.ingredients.every((ing) => store.countTemplateInInventory(ing.templateId) >= ing.count);

            return (
              <div key={rec.id} className="lg-card rounded-[12px] p-4 text-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#efe9de]">
                      <RankBadge rank={rec.rarity} />
                      <span>{rec.name}</span>
                    </span>
                    <span className="font-mono-num font-medium text-[#d4a853]">{getStrictCraftFee(rec.goldCost)} LT</span>
                  </div>
                  {showFull && <p className="mt-1 text-[#aaa398]">{rec.description}</p>}
                  <div className="mt-3 space-y-1">
                    {rec.ingredients.map((ing) => {
                      const have = store.countTemplateInInventory(ing.templateId);
                      return (
                        <div key={ing.templateId} className="flex justify-between font-mono-num">
                          <span className="text-[#aaa398]">{ing.name}</span>
                          <span className={have >= ing.count ? 'text-[#4cc38a]' : 'text-[#e5484d]'}>
                            {have}/{ing.count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <button
                  disabled={!canMake}
                  onClick={() =>
                    store.craftRecipe(rec.id, effectiveStation === 'forge' && catalystUid ? catalystUid : undefined)
                  }
                  className="lg-btn-primary mt-4 w-full rounded-[8px] py-2 font-medium disabled:opacity-35 cursor-pointer"
                >
                  Chế tạo
                </button>
              </div>
            );
          }))}
        </div>
        );
      })()}

      {effectiveStation === 'enhance' && (
        <div className="space-y-4">
          <div className="lg-card rounded-[12px] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#d4a853] font-mono-num">
                Tinh hoa cường hóa: {char.systemState.enhanceEssence ?? 0}
              </span>
              {showFull && <span className="text-[#aaa398]">Nhận từ quái hoặc khi rã trang bị</span>}
            </div>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {allEquips.map((eq) => {
                const lv = eq.enhanceLevel ?? 0;
                const needEss = 2 + Math.floor(lv * 0.75);
                const needGold = getStrictCraftFee(120 + lv * 95);
                return (
                  <div key={eq.uid} className="flex items-center justify-between rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] p-3">
                    <div>
                      <div className="flex items-center gap-1.5 font-medium text-[#efe9de]">
                        <RankBadge rank={eq.rank ?? eq.rarity} />
                        <span>{eq.name} <span className="font-mono-num text-[#d4a853]">+{lv}</span></span>
                      </div>
                      <div className="text-[11px] text-[#8a847a] font-mono-num mt-0.5">
                        Cần {needEss} tinh hoa · {needGold} LT
                      </div>
                    </div>
                    <button
                      onClick={() => store.enhanceEquipment(eq.uid)}
                      className="lg-btn-primary font-mono-num rounded-[8px] px-3 py-1.5 font-medium cursor-pointer"
                    >
                      Đập +{lv + 1}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg-card rounded-[12px] p-4 text-xs space-y-3">
            <div className="text-sm font-medium text-[#efe9de]">Dung hợp 2 trang bị trong túi ({getStrictCraftFee(260)} LT)</div>
            <div className="grid gap-2 sm:grid-cols-3">
              <select
                value={fusePick1}
                onChange={(e) => setFusePick1(e.target.value)}
                className="lg-input rounded-[8px] p-2 text-xs"
              >
                <option value="">Chọn món 1</option>
                {equipsInBag.map((e) => (
                  <option key={e.uid} value={e.uid}>
                    {e.name}
                  </option>
                ))}
              </select>
              <select
                value={fusePick2}
                onChange={(e) => setFusePick2(e.target.value)}
                className="lg-input rounded-[8px] p-2 text-xs"
              >
                <option value="">Chọn món 2</option>
                {equipsInBag.map((e) => (
                  <option key={e.uid} value={e.uid}>
                    {e.name}
                  </option>
                ))}
              </select>
              <button
                disabled={!fusePick1 || !fusePick2 || fusePick1 === fusePick2}
                onClick={() => {
                  store.fuseEquipment(fusePick1, fusePick2);
                  setFusePick1('');
                  setFusePick2('');
                }}
                className="lg-btn-primary rounded-[8px] py-2 font-medium disabled:opacity-35 cursor-pointer"
              >
                Dung hợp
              </button>
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
};
