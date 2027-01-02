import React, { useMemo, useState } from 'react';
import { Utensils } from 'lucide-react';
import { createStaticItem } from '../../../shared/items';
import { getItemPetFoodStats, getPetHungerStatus, PET_SHOP_FOODS } from '../../../shared/pets';
import { RANK_META, toRankTier } from '../../../shared/ranks';
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { ActivityIllustration } from './ActivityIllustration';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';

export const PetPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const store = useGameStore();
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [selectedFoodUid, setSelectedFoodUid] = useState<string | null>(null);

  const foodItems = useMemo(() => {
    if (!char) return [];
    return char.inventory
      .map((item) => {
        const stats = getItemPetFoodStats(item);
        return stats ? { item, stats } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [char?.inventory]);

  if (!char || !derived) return null;

  const activeCount = char.pets.filter((p) => p.active).length;
  const activeFood =
    foodItems.find((f) => f.item.uid === selectedFoodUid) ?? foodItems[0] ?? null;

  const buyFood = (templateId: string, price: number, name: string) => {
    if (!store.spendGold(price, `Mua ${name}`)) return;
    store.addItemToInventory(createStaticItem(templateId, 1));
    sfx.playTrade();
  };

  return (
    <ModalShell
      title="Ngự Thú Điện"
      subtitle={`Đang xuất chiến: ${activeCount}/${derived.maxActivePets} · Thú đói sẽ giảm sát thương, đói lả sẽ ngừng đánh`}
      accent="#3ea875"
    >
      <div className="mb-2.5">
        <ActivityIllustration
          kind="pets"
          active={activeCount > 0}
          ownedCount={char.pets.length}
          label={`Xuất chiến ${activeCount}/${derived.maxActivePets} linh thú`}
        />
      </div>
      {/* Pet Food Inventory Strip */}
      <div className="rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-2.5 text-xs space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium text-[#f4f2ee]">
            <Utensils className="h-3.5 w-3.5 text-[#d4a853]" />
            <span>Kho thức ăn Linh Thú</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PET_SHOP_FOODS.map((f) => (
              <button
                key={f.templateId}
                onClick={() => buyFood(f.templateId, f.price, f.name)}
                className="rounded-[7px] border border-[#d4a853]/35 bg-[#201d17] px-2.5 py-1 text-[11px] font-medium text-[#d4a853] cursor-pointer hover:bg-[#2a251c]"
              >
                + Mua {f.name.replace('Linh Thú', 'thú').replace('Linh Đan Dưỡng Thú', 'Linh đan')} ({f.price} LT)
              </button>
            ))}
          </div>
        </div>

        {foodItems.length === 0 ? (
          <div className="rounded-[8px] border border-[#dc4c4c]/30 bg-[#1e1214] px-3 py-2 text-[11px] text-[#fca5a5]">
            Chưa có thức ăn trong túi. Mua Lương khô ở trên, săn Thịt yêu thú, câu Cá hoặc trồng Linh thảo để cho thú ăn.
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {foodItems.map(({ item, stats }) => {
              const selected = activeFood?.item.uid === item.uid;
              return (
                <button
                  key={item.uid}
                  onClick={() => setSelectedFoodUid(item.uid)}
                  className={`inline-flex items-center gap-2 rounded-[8px] border px-2.5 py-1.5 text-[11px] cursor-pointer transition-colors ${
                    selected
                      ? 'border-[#3ea875]/75 bg-[#121e18] text-[#f4f2ee]'
                      : 'border-[rgba(244,242,238,0.1)] bg-[#19191d] text-[#b5b0a6] hover:text-[#f4f2ee]'
                  }`}
                >
                  <span className="font-medium">{item.name}</span>
                  <span className="font-mono-num text-[#d4a853]">x{item.quantity}</span>
                  <span className="font-mono-num text-[11px] text-[#3ea875]">+{stats.hungerGain} No</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {char.pets.length === 0 ? (
        <div className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-8 text-center text-xs text-[#9c968c]">
          Chưa có Linh Thú. Khi giao tranh ngoài chiến trường, đánh yếu quái rồi nhấn [C] để bắt.
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {char.pets.map((p) => {
            const pRank = toRankTier(p.rank ?? p.rarity);
            const pMeta = RANK_META[pRank];
            const hungerInfo = getPetHungerStatus(p);
            return (
              <div
                key={p.uid}
                className={`rounded-[10px] border p-3 bg-[#121214] space-y-2 ${
                  p.active ? 'ring-1 ring-[#3ea875]/55' : ''
                }`}
                style={{ borderColor: p.active ? 'rgba(62,168,117,0.45)' : pMeta.border }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <RankBadge rank={pRank} size="sm" />
                      <span className="text-[11px] text-[#9c968c]">Bậc {p.evolutionStage} · {p.personality}</span>
                    </div>
                    {editingUid === p.uid ? (
                      <div className="mt-1.5 flex gap-1.5">
                        <input
                          value={nameDraft}
                          onChange={(e) => setNameDraft(e.target.value)}
                          className="lg-input rounded px-2 py-1 text-xs"
                        />
                        <button
                          onClick={() => {
                            store.renamePet(p.uid, nameDraft);
                            setEditingUid(null);
                          }}
                          className="rounded bg-[#3ea875] px-2.5 py-1 text-xs font-medium text-[#0c120f] cursor-pointer"
                        >
                          Lưu
                        </button>
                      </div>
                    ) : (
                      <h3
                        onClick={() => {
                          setEditingUid(p.uid);
                          setNameDraft(p.name);
                        }}
                        title="Nhấn để đổi tên"
                        className="mt-1 text-sm font-semibold text-[#f4f2ee] cursor-pointer hover:text-[#d4a853]"
                      >
                        {p.name} <span className="font-mono-num text-[#d4a853]">Lv.{p.level}</span>
                      </h3>
                    )}
                  </div>
                  <span
                    className={`rounded-[6px] px-2 py-0.5 text-[11px] font-medium ${
                      p.active ? 'bg-[#122019] text-[#3ea875] border border-[#3ea875]/40' : 'bg-[#1d1d21] text-[#9c968c]'
                    }`}
                  >
                    {p.active ? 'Xuất chiến' : 'Nghỉ ngơi'}
                  </span>
                </div>

                {/* Hunger & Loyalty Bars */}
                <div className="space-y-2 text-[11px]">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[#b5b0a6]">Độ no</span>
                      <span className="font-mono-num font-medium" style={{ color: hungerInfo.color }}>
                        {hungerInfo.hunger}/100 · {hungerInfo.label}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-[#0c0c0f] overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{ width: `${hungerInfo.hunger}%`, backgroundColor: hungerInfo.color }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[#9c968c] font-mono-num">
                    <span>Thân thiện: <b className="text-[#f4f2ee]">{p.loyalty}%</b></span>
                    <span>EXP: <b className="text-[#d4a853]">{p.exp}/{p.level * 60}</b></span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-[8px] border border-[rgba(244,242,238,0.07)] bg-[#18181c] p-2 text-center font-mono-num text-xs">
                  <div><span className="font-sans text-[#9c968c]">HP </span><b className="text-[#f87171]">{p.maxHp}</b></div>
                  <div><span className="font-sans text-[#9c968c]">ATK </span><b className="text-[#d4a853]">{p.atk}</b></div>
                  <div><span className="font-sans text-[#9c968c]">DEF </span><b className="text-[#7dd3fc]">{p.def}</b></div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => store.togglePetActive(p.uid)}
                    className={`flex-1 rounded-[8px] py-2 text-xs font-medium cursor-pointer ${
                      p.active
                        ? 'border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] text-[#f4f2ee]'
                        : 'bg-[#3ea875] text-[#0c120f]'
                    }`}
                  >
                    {p.active ? 'Thu hồi' : 'Xuất chiến'}
                  </button>
                  <button
                    disabled={!activeFood}
                    onClick={() => store.feedPet(p.uid, activeFood?.item.uid)}
                    className="rounded-[8px] border border-[#d4a853]/45 bg-[#201d17] px-3 py-2 text-xs font-medium text-[#d4a853] cursor-pointer hover:bg-[#2a251c] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {activeFood ? `Cho ăn (${activeFood.stats.label})` : 'Hết thức ăn'}
                  </button>
                  <button
                    onClick={() => store.evolvePetByUid(p.uid)}
                    className="rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-3 py-2 text-xs font-medium text-[#f4f2ee] cursor-pointer hover:border-[#a78bfa]/60"
                  >
                    Tiến hóa
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
};
