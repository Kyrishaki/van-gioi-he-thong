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
      title="Thú cưng"
      subtitle={`Đang xuất chiến: ${activeCount}/${derived.maxActivePets} · Thú đói sẽ giảm sát thương, đói lả sẽ ngừng đánh`}
      accent="#62b894"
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
      <div className="rounded-[6px] border border-[rgba(244,234,214,0.08)] bg-[#24110e] p-2.5 text-xs space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium text-[#f4ead6]">
            <Utensils className="h-3.5 w-3.5 text-[#e3b04b]" />
            <span>Kho thức ăn Linh Thú</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PET_SHOP_FOODS.map((f) => (
              <button
                key={f.templateId}
                onClick={() => buyFood(f.templateId, f.price, f.name)}
                className="rounded-[4px] border border-[#e3b04b]/35 bg-[#311914] px-2.5 py-1 text-[11px] font-medium text-[#e3b04b] cursor-pointer hover:bg-[#40231c]"
              >
                + Mua {f.name.replace('Linh Thú', 'thú').replace('Linh Đan Dưỡng Thú', 'Linh đan')} ({f.price} LT)
              </button>
            ))}
          </div>
        </div>

        {foodItems.length === 0 ? (
          <div className="rounded-[4px] border border-[#c53a24]/30 bg-[#4a1a12] px-3 py-2 text-[11px] text-[#ffb7a3]">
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
                  className={`inline-flex items-center gap-2 rounded-[4px] border px-2.5 py-1.5 text-[11px] cursor-pointer transition-colors ${
                    selected
                      ? 'border-[#62b894]/75 bg-[#1f3329] text-[#f4ead6]'
                      : 'border-[rgba(244,234,214,0.1)] bg-[#311914] text-[#cdb99c] hover:text-[#f4ead6]'
                  }`}
                >
                  <span className="font-medium">{item.name}</span>
                  <span className="font-mono-num text-[#e3b04b]">x{item.quantity}</span>
                  <span className="font-mono-num text-[11px] text-[#8fd6b4]">+{stats.hungerGain} No</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {char.pets.length === 0 ? (
        <div className="rounded-[6px] border border-[rgba(244,234,214,0.08)] bg-[#24110e] p-8 text-center text-xs text-[#bda68a]">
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
                className={`rounded-[6px] border p-3 bg-[#24110e] space-y-2 ${
                  p.active ? 'ring-1 ring-[#62b894]/55' : ''
                }`}
                style={{ borderColor: p.active ? 'rgba(62,168,117,0.45)' : pMeta.border }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <RankBadge rank={pRank} size="sm" />
                      <span className="text-[11px] text-[#bda68a]">Bậc {p.evolutionStage} · {p.personality}</span>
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
                          className="rounded bg-[#62b894] px-2.5 py-1 text-xs font-medium text-[#12241b] cursor-pointer"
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
                        className="mt-1 text-sm font-semibold text-[#f4ead6] cursor-pointer hover:text-[#e3b04b]"
                      >
                        {p.name} <span className="font-mono-num text-[#e3b04b]">Lv.{p.level}</span>
                      </h3>
                    )}
                  </div>
                  <span
                    className={`rounded-[6px] px-2 py-0.5 text-[11px] font-medium ${
                      p.active ? 'bg-[#1f3329] text-[#8fd6b4] border border-[#62b894]/40' : 'bg-[#311914] text-[#bda68a]'
                    }`}
                  >
                    {p.active ? 'Xuất chiến' : 'Nghỉ ngơi'}
                  </span>
                </div>

                {/* Hunger & Loyalty Bars */}
                <div className="space-y-2 text-[11px]">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[#cdb99c]">Độ no</span>
                      <span className="font-mono-num font-medium" style={{ color: hungerInfo.color }}>
                        {hungerInfo.hunger}/100 · {hungerInfo.label}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-[#1b0d0a] overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{ width: `${hungerInfo.hunger}%`, backgroundColor: hungerInfo.color }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[#bda68a] font-mono-num">
                    <span>Thân thiện: <b className="text-[#f4ead6]">{p.loyalty}%</b></span>
                    <span>EXP: <b className="text-[#e3b04b]">{p.exp}/{p.level * 60}</b></span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-[4px] border border-[rgba(244,234,214,0.07)] bg-[#311914] p-2 text-center font-mono-num text-xs">
                  <div><span className="font-sans text-[#bda68a]">HP </span><b className="text-[#ff8f72]">{p.maxHp}</b></div>
                  <div><span className="font-sans text-[#bda68a]">ATK </span><b className="text-[#e3b04b]">{p.atk}</b></div>
                  <div><span className="font-sans text-[#bda68a]">DEF </span><b className="text-[#a9cbe2]">{p.def}</b></div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => store.togglePetActive(p.uid)}
                    className={`flex-1 rounded-[4px] py-2 text-xs font-medium cursor-pointer ${
                      p.active
                        ? 'border border-[rgba(244,234,214,0.14)] bg-[#40231c] text-[#f4ead6]'
                        : 'bg-[#62b894] text-[#12241b]'
                    }`}
                  >
                    {p.active ? 'Thu hồi' : 'Xuất chiến'}
                  </button>
                  <button
                    disabled={!activeFood}
                    onClick={() => store.feedPet(p.uid, activeFood?.item.uid)}
                    className="rounded-[4px] border border-[#e3b04b]/45 bg-[#311914] px-3 py-2 text-xs font-medium text-[#e3b04b] cursor-pointer hover:bg-[#40231c] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {activeFood ? `Cho ăn (${activeFood.stats.label})` : 'Hết thức ăn'}
                  </button>
                  <button
                    onClick={() => store.evolvePetByUid(p.uid)}
                    className="rounded-[4px] border border-[rgba(244,234,214,0.14)] bg-[#40231c] px-3 py-2 text-xs font-medium text-[#f4ead6] cursor-pointer hover:border-[#a9cbe2]/60"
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
