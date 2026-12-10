import React, { useState } from 'react';
import { RANK_META, toRankTier } from '../../../shared/ranks';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';

export const PetPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const store = useGameStore();
  const showFull = useShowFullDetails();
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');

  if (!char || !derived) return null;
  const activeCount = char.pets.filter((p) => p.active).length;

  return (
    <ModalShell
      title="Ngự Thú Điện — Đội Hình Linh Thú Đã Bắt"
      subtitle={`Đang xuất chiến: ${activeCount}/${derived.maxActivePets} • Phím [C] ngoài bản đồ để ném Ngự Thú Hoàn bắt quái!`}
      accent="#34d399"
    >
      {char.pets.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-8 text-center text-sm text-slate-400">
          {showFull
            ? 'Bạn chưa bắt được Linh Thú nào. Hãy ra Thanh Mộc Lâm hoặc các map Thế Giới Mở, đánh yếu quái rồi bấm phím [C] để ném Ngự Thú Hoàn thu phục!'
            : 'Chưa có Linh Thú • Đánh yếu quái rồi bấm [C] để bắt.'}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {char.pets.map((p) => {
            const pRank = toRankTier(p.rank ?? p.rarity);
            const pMeta = RANK_META[pRank];
            return (
            <div
              key={p.uid}
              className={`rounded-2xl border p-4 bg-slate-950/90 ${
                p.active ? 'ring-2 ring-emerald-400/50' : ''
              }`}
              style={{ borderColor: pMeta.border }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <RankBadge rank={pRank} size="sm" />
                    <span className="text-[10px] font-bold text-slate-400">Bậc {p.evolutionStage}</span>
                  </div>
                  {editingUid === p.uid ? (
                    <div className="mt-1.5 flex gap-1.5">
                      <input
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                      />
                      <button
                        onClick={() => {
                          store.renamePet(p.uid, nameDraft);
                          setEditingUid(null);
                        }}
                        className="rounded bg-emerald-500 px-2 py-1 text-xs font-bold text-slate-950 cursor-pointer"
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
                      title="Bấm để đổi tên"
                      className="mt-1 text-base font-extrabold text-white cursor-pointer hover:text-amber-300"
                    >
                      {p.name} (Lv.{p.level})
                    </h3>
                  )}
                  {showFull && (
                    <div className="text-[11px] text-slate-400">
                      Tính cách: {p.personality} • Thân thiện: {p.loyalty}%
                    </div>
                  )}
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    p.active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {p.active ? 'Đang Xuất Chiến' : 'Nghỉ Ngơi'}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-2 text-center text-xs">
                <div>HP <b className="text-rose-300">{p.maxHp}</b></div>
                <div>ATK <b className="text-amber-300">{p.atk}</b></div>
                <div>DEF <b className="text-sky-300">{p.def}</b></div>
              </div>

              <div className="mt-2 text-[11px] text-cyan-300">Tuyệt kỹ: {p.specialSkill}</div>
              {showFull && (
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Mẹo: Quái càng thấp máu tỉ lệ bắt bằng [C] càng cao; cho ăn để lên cấp trước khi Tiến Hóa!
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => store.togglePetActive(p.uid)}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold cursor-pointer ${
                    p.active
                      ? 'border border-slate-600 bg-slate-800 text-slate-200'
                      : 'bg-emerald-500 text-slate-950'
                  }`}
                >
                  {p.active ? 'Thu Hồi' : 'Xuất Chiến'}
                </button>
                <button
                  onClick={() => store.feedPet(p.uid)}
                  className="rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200 cursor-pointer"
                >
                  Cho Ăn (+Lv)
                </button>
                <button
                  onClick={() => store.evolvePetByUid(p.uid)}
                  className="rounded-xl border border-purple-400/50 bg-purple-500/20 px-3 py-2 text-xs font-bold text-purple-200 cursor-pointer"
                >
                  Tiến Hóa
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
