import React, { useMemo, useState } from 'react';
import { inkOf } from '../utils/tone';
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
      accent="#1a7d5c"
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
      <div className="rounded-md border border-line bg-well p-2.5 text-xs space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium text-ink">
            <Utensils className="h-3.5 w-3.5 text-gold-ink" />
            <span>Kho thức ăn Linh Thú</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PET_SHOP_FOODS.map((f) => (
              <button
                key={f.templateId}
                onClick={() => buyFood(f.templateId, f.price, f.name)}
                className="rounded-sm border border-gold/40 bg-well px-2.5 py-1 text-2xs font-medium text-gold-ink cursor-pointer hover:bg-gold-wash"
              >
                + Mua {f.name.replace('Linh Thú', 'thú').replace('Linh Đan Dưỡng Thú', 'Linh đan')} ({f.price} LT)
              </button>
            ))}
          </div>
        </div>

        {foodItems.length === 0 ? (
          <div className="rounded-md border border-cinnabar/40 bg-cinnabar-wash px-3 py-2 text-2xs text-cinnabar-ink">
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
                  className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-2xs cursor-pointer transition-colors ${
                    selected
                      ? 'border-jade/70 bg-jade-wash text-ink'
                      : 'border-line bg-well text-ink-3 hover:text-ink'
                  }`}
                >
                  <span className="font-medium">{item.name}</span>
                  <span className="font-mono-num text-gold-ink">x{item.quantity}</span>
                  <span className="font-mono-num text-2xs text-jade-ink">+{stats.hungerGain} No</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {char.pets.length === 0 ? (
        <div className="rounded-lg border border-line bg-well p-8 text-center text-xs text-ink-3">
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
                className={`rounded-md border p-3 bg-well space-y-2 ${
                  p.active ? 'ring-1 ring-jade/70' : ''
                }`}
                style={{ borderColor: p.active ? 'rgba(62,168,117,0.45)' : pMeta.border }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <RankBadge rank={pRank} size="sm" />
                      <span className="text-2xs text-ink-3">Bậc {p.evolutionStage} · {p.personality}</span>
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
                          className="rounded bg-jade px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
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
                        className="mt-1 text-sm font-semibold text-ink cursor-pointer hover:text-gold-ink"
                      >
                        {p.name} <span className="font-mono-num text-gold-ink">Lv.{p.level}</span>
                      </h3>
                    )}
                  </div>
                  <span
                    className={`rounded-sm px-2 py-0.5 text-2xs font-medium ${
                      p.active ? 'bg-jade-wash text-jade-ink border border-jade/40' : 'bg-well text-ink-3'
                    }`}
                  >
                    {p.active ? 'Xuất chiến' : 'Nghỉ ngơi'}
                  </span>
                </div>

                {/* Hunger & Loyalty Bars */}
                <div className="space-y-2 text-2xs">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-ink-3">Độ no</span>
                      <span className="font-mono-num font-medium" style={{ color: inkOf(hungerInfo.color) }}>
                        {hungerInfo.hunger}/100 · {hungerInfo.label}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-well overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{ width: `${hungerInfo.hunger}%`, backgroundColor: hungerInfo.color }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-ink-3 font-mono-num">
                    <span>Thân thiện: <b className="text-ink">{p.loyalty}%</b></span>
                    <span>EXP: <b className="text-gold-ink">{p.exp}/{p.level * 60}</b></span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-md border border-line bg-well p-2 text-center font-mono-num text-xs">
                  <div><span className="font-sans text-ink-3">HP </span><b className="text-cinnabar-ink">{p.maxHp}</b></div>
                  <div><span className="font-sans text-ink-3">ATK </span><b className="text-gold-ink">{p.atk}</b></div>
                  <div><span className="font-sans text-ink-3">DEF </span><b className="text-azure-ink">{p.def}</b></div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => store.togglePetActive(p.uid)}
                    className={`flex-1 rounded-md py-2 text-xs font-medium cursor-pointer ${
                      p.active
                        ? 'border border-line bg-raise text-ink'
                        : 'bg-jade text-white'
                    }`}
                  >
                    {p.active ? 'Thu hồi' : 'Xuất chiến'}
                  </button>
                  <button
                    disabled={!activeFood}
                    onClick={() => store.feedPet(p.uid, activeFood?.item.uid)}
                    className="rounded-md border border-gold/70 bg-well px-3 py-2 text-xs font-medium text-gold-ink cursor-pointer hover:bg-gold-wash disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {activeFood ? `Cho ăn (${activeFood.stats.label})` : 'Hết thức ăn'}
                  </button>
                  <button
                    onClick={() => store.evolvePetByUid(p.uid)}
                    className="rounded-md border border-line bg-raise px-3 py-2 text-xs font-medium text-ink cursor-pointer hover:border-plum/70"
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
