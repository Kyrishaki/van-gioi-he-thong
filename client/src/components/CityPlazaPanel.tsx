import React from 'react';
import { inkOf } from '../utils/tone';
import {
  BedDouble,
  Building2,
  Crown,
  Fish,
  Flame,
  Hammer,
  HeartHandshake,
  Sparkles,
  Sprout,
  Stethoscope,
  Store,
  Swords,
  Users,
} from 'lucide-react';
import { getCitadelForZone } from '../../../shared/citadels';
import { COMBAT_CLASS_MAP } from '../../../shared/classes';
import { ZONES } from '../../../shared/zones';
import { wsClient } from '../api/wsClient';
import { useGameStore } from '../store/useGameStore';
import { ActivityIllustration } from './ActivityIllustration';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';
import { sysTipHandlers } from './SystemTooltip';

export const CityPlazaPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const onlinePlayers = useGameStore((s) => s.onlinePlayers);
  const worldBoss = useGameStore((s) => s.worldBoss);
  const coopPartner = useGameStore((s) => s.coopPartner);
  const store = useGameStore.getState();

  if (!char) return null;

  const citadel = getCitadelForZone(char.currentZone);
  const othersHere = onlinePlayers.filter(
    (p) => p.charId !== char.id && (p.zone === char.currentZone || !p.zone)
  );
  const othersElsewhere = onlinePlayers.filter(
    (p) => p.charId !== char.id && p.zone && p.zone !== char.currentZone
  );

  const handleTeamUp = (p: { charId: string; name: string; zone: typeof char.currentZone }) => {
    store.setCoopPartner({ id: p.charId, name: p.name, zone: p.zone });
    wsClient.send({
      type: 'chat:send',
      text: `[Tổ đội] ${char.name} mời ${p.name} kết minh tại ${citadel.shortName} (+15% Công/Thủ)!`,
    });
    store.pushToast('Đã lập tổ đội', `Đồng hành cùng ${p.name} (+15% Công/Thủ)`, 'system');
  };

  const handleBless = (p: { charId: string; name: string }) => {
    wsClient.send({
      type: 'chat:send',
      text: `[Chúc phúc] ${char.name} gửi linh khí chúc phúc cho ${p.name} tại ${citadel.shortName}!`,
    });
    store.pushToast('Đã gửi chúc phúc', `Giao lưu cùng ${p.name}`, 'loot');
  };

  const handleInviteDuel = (p: { charId: string; name: string }) => {
    wsClient.send({ type: 'pvp:invite', targetCharId: p.charId });
    store.pushToast('Đã gửi lời tỉ thí', `Chờ ${p.name} chấp nhận`, 'pvp');
  };

  const handleLeaveParty = () => {
    store.setCoopPartner(null);
    store.pushToast('Đã rời tổ đội', 'Trở lại độc hành', 'system');
  };

  return (
    <ModalShell
      title={citadel.name}
      subtitle={`${ZONES[char.currentZone]?.name ?? char.currentZone} · ${othersHere.length + 1} tu sĩ đang hiện diện`}
      accent="#b57a00"
    >
      <div className="space-y-3">
        <ActivityIllustration
          kind="citadel"
          onlineCount={othersHere.length + 1}
          label={`${citadel.shortName} · ${citadel.motto}`}
        />

        {/* Manual Citadel Services */}
        <div className="grid grid-flow-dense grid-cols-2 lg:grid-cols-4 gap-2">
          <button
            onClick={() => store.restAtCitadelInn(citadel.innFee)}
            {...sysTipHandlers(
              {
                category: 'Quán Trọ Thành Trì',
                title: 'Nghỉ ngơi hồi đầy 100%',
                description: 'Khôi phục toàn bộ HP, MP và Thể lực tại quán trọ an toàn trong thành.',
                bullets: [{ label: 'Chi phí', value: `${citadel.innFee} LT`, color: '#b57a00' }],
              },
              'cit_inn'
            )}
            className="rounded-md border border-jade/40 bg-well p-3 text-left hover:border-jade/70 cursor-pointer space-y-1"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-ink">
              <span className="inline-flex items-center gap-1.5">
                <BedDouble className="h-4 w-4 text-jade-ink" />
                <span>Quán trọ</span>
              </span>
              <span className="font-mono-num text-2xs text-gold-ink">{citadel.innFee} LT</span>
            </div>
            <div className="text-2xs text-ink-3">Hồi đầy 100% HP/MP/TL</div>
          </button>

          <button
            onClick={() => store.treatPlayerInjuries()}
            {...sysTipHandlers(
              {
                category: 'Y Quán Thành Trì',
                title: 'Sơ cứu chấn thương',
                description: 'Chữa sạch Gãy chân, Chảy máu, Nhiễm độc và Đau nhức (ưu tiên dùng Vải Băng / Đan).',
                bullets: [{ label: 'Phí Y Quán', value: `${citadel.clinicFee} LT`, color: '#b57a00' }],
              },
              'cit_clinic'
            )}
            className="rounded-md border border-azure/40 bg-azure-wash p-3 text-left hover:border-azure/70 cursor-pointer space-y-1"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-ink">
              <span className="inline-flex items-center gap-1.5">
                <Stethoscope className="h-4 w-4 text-azure-ink" />
                <span>Y quán</span>
              </span>
              <span className="font-mono-num text-2xs text-azure-ink">Chữa trị</span>
            </div>
            <div className="text-2xs text-ink-3">Xóa chấn thương</div>
          </button>

          <button
            onClick={() => store.setActiveModal('market')}
            className="rounded-md border border-line bg-panel p-3 text-left hover:border-gold/70 cursor-pointer space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Store className="h-4 w-4 text-gold-ink" />
              <span>Thương hội</span>
            </div>
            <div className="text-2xs text-ink-3">Mua bán & Chợ Đen</div>
          </button>

          <button
            onClick={() => store.setActiveModal('expedition')}
            className="rounded-md border border-gold/70 bg-well p-3 text-left hover:border-gold cursor-pointer space-y-1 col-span-2 lg:col-span-4"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-ink">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-gold-ink" />
                <span>Thám hiểm đội (Co-op 1–4 người)</span>
              </span>
              <span className="font-mono-num text-2xs text-gold-ink">3 chặng + Boss</span>
            </div>
            <div className="text-2xs text-ink-3">
              Lập phòng cùng người chơi online hoặc đồng hành AI, phối hợp 6 Class & 6 Nghề nghiệp nhận cộng hưởng chiến lợi phẩm.
            </div>
          </button>

          <button
            onClick={() => store.setActiveModal('craft')}
            className="rounded-md border border-line bg-panel p-3 text-left hover:border-gold/70 cursor-pointer space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Hammer className="h-4 w-4 text-gold-ink" />
              <span>Phường rèn</span>
            </div>
            <div className="text-2xs text-ink-3">Luyện đan & Đúc binh</div>
          </button>
        </div>

        {/* Active Co-op Partner + Life Shortcuts */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-panel px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Users className="h-4 w-4 text-jade-ink" />
            {coopPartner ? (
              <>
                <span className="text-ink-2">
                  Tổ đội: <b className="text-jade-ink">{coopPartner.name}</b> (+15% Công/Thủ)
                </span>
                <button
                  onClick={handleLeaveParty}
                  className="rounded bg-cinnabar-wash px-2 py-0.5 text-2xs text-cinnabar-ink cursor-pointer"
                >
                  Rời đội
                </button>
              </>
            ) : (
              <span className="text-ink-3">Chưa lập tổ đội · Chọn tu sĩ bên dưới để chơi chung</span>
            )}
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => store.setActiveModal('farm')}
              className="inline-flex items-center gap-1 rounded-sm border border-line bg-panel px-2 py-1 text-2xs text-ink-3 hover:text-ink cursor-pointer"
            >
              <Sprout className="h-3 w-3 text-jade-ink" />
              <span>Ruộng</span>
            </button>
            <button
              onClick={() => store.setActiveModal('fishing')}
              className="inline-flex items-center gap-1 rounded-sm border border-line bg-panel px-2 py-1 text-2xs text-ink-3 hover:text-ink cursor-pointer"
            >
              <Fish className="h-3 w-3 text-azure-ink" />
              <span>Hồ câu</span>
            </button>
          </div>
        </div>

        {/* Two-column layout: Online Players Co-op | Exclusive Citadel Monsters */}
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-2 rounded-md border border-line bg-well p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <Building2 className="h-3.5 w-3.5 text-gold-ink" />
                <span>Tu sĩ online ({othersHere.length + othersElsewhere.length})</span>
              </span>
              {worldBoss && worldBoss.hp > 0 && (
                <button
                  onClick={() => store.setActiveModal(null)}
                  className="inline-flex items-center gap-1 rounded bg-cinnabar-wash border border-cinnabar/40 px-2 py-0.5 text-2xs font-medium text-cinnabar-ink cursor-pointer"
                >
                  <Flame className="h-3 w-3" />
                  <span>Boss TG: {Math.round(worldBoss.hp).toLocaleString()}</span>
                </button>
              )}
            </div>

            {othersHere.length === 0 && othersElsewhere.length === 0 ? (
              <div className="rounded-md border border-dashed border-line py-6 text-center text-xs text-ink-3">
                Chưa có người chơi khác online. Mời bạn bè vào cùng thành để tổ đội, chúc phúc hoặc tỉ thí.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
                {[...othersHere, ...othersElsewhere].map((p) => {
                  const inSame = p.zone === char.currentZone;
                  const isPartner = coopPartner?.id === p.charId;
                  return (
                    <div
                      key={p.charId}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-md border p-2 text-xs ${
                        isPartner
                          ? 'border-jade/70 bg-jade-wash'
                          : 'border-line bg-well'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-medium text-ink">
                          <span className="h-2 w-2 rounded-full bg-jade" />
                          <span className="truncate">{p.name}</span>
                          <span className="font-mono-num text-2xs text-gold-ink">Lv.{p.level}</span>
                          {p.classId && COMBAT_CLASS_MAP[p.classId] && (
                            <span
                              className="rounded px-1.5 py-0.5 text-2xs font-medium"
                              style={{
                                color: inkOf(COMBAT_CLASS_MAP[p.classId].color),
                                backgroundColor: `${COMBAT_CLASS_MAP[p.classId].color}20`,
                              }}
                            >
                              {COMBAT_CLASS_MAP[p.classId].name}
                            </span>
                          )}
                        </div>
                        <div className="text-2xs text-ink-3">
                          {inSame ? 'Cùng thành trì' : ZONES[p.zone]?.name ?? p.zone}
                          {p.unlockedProfessions?.length ? ` · ${p.unlockedProfessions.length} nghề` : ''}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <button
                          onClick={() => handleTeamUp(p)}
                          className="inline-flex items-center gap-1 rounded-sm border border-jade/70 bg-jade-wash px-2 py-1 text-2xs font-medium text-jade-ink cursor-pointer"
                        >
                          <HeartHandshake className="h-3 w-3" />
                          <span>{isPartner ? 'Đang ghép' : 'Tổ đội'}</span>
                        </button>
                        <button
                          onClick={() => handleInviteDuel(p)}
                          className="inline-flex items-center gap-1 rounded-sm border border-gold/40 bg-well px-2 py-1 text-2xs font-medium text-gold-ink cursor-pointer"
                        >
                          <Swords className="h-3 w-3" />
                          <span>Tỉ thí</span>
                        </button>
                        <button
                          onClick={() => handleBless(p)}
                          className="inline-flex items-center gap-1 rounded-sm border border-line bg-raise px-2 py-1 text-2xs text-ink-2 cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3 text-azure-ink" />
                          <span>Chúc</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Citadel-Exclusive Monsters */}
          <div className="lg:col-span-5 space-y-2 rounded-md border border-line bg-well p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <Crown className="h-3.5 w-3.5 text-cinnabar-ink" />
                <span>Quái riêng {citadel.shortName}</span>
              </span>
              <span className="text-2xs text-ink-3">Ngoài cổng</span>
            </div>

            <div className="space-y-1.5">
              {citadel.exclusiveMonsters.map((m) => (
                <div
                  key={m.id}
                  {...sysTipHandlers(
                    {
                      category: m.title,
                      title: m.name,
                      badge: `Hạng ${m.rank}`,
                      accentColor: m.color,
                      description: m.description,
                      bullets: [
                        { label: 'Cấp tối thiểu', value: `Lv.${m.minLevel}+`, color: '#b57a00' },
                        { label: 'HP / ATK / DEF', value: `${m.maxHp} / ${m.atk} / ${m.def}`, color: '#c9362b' },
                      ],
                    },
                    `cit_m_${m.id}`
                  )}
                  className="flex items-center justify-between gap-2 rounded-md border border-line bg-well px-2.5 py-2 text-xs cursor-help"
                >
                  <span className="truncate font-medium text-ink">{m.name}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono-num text-2xs text-ink-3">Lv.{m.minLevel}+</span>
                    <RankBadge rank={m.rank} size="sm" />
                  </div>
                </div>
              ))}

              <div
                {...sysTipHandlers(
                  {
                    category: citadel.citadelBoss.title,
                    title: citadel.citadelBoss.name,
                    badge: `Boss ${citadel.citadelBoss.rank}`,
                    accentColor: citadel.citadelBoss.color,
                    description: citadel.citadelBoss.description,
                    bullets: [
                      { label: 'Cấp tối thiểu', value: `Lv.${citadel.citadelBoss.minLevel}+`, color: '#b57a00' },
                      {
                        label: 'HP / ATK / DEF',
                        value: `${citadel.citadelBoss.maxHp} / ${citadel.citadelBoss.atk} / ${citadel.citadelBoss.def}`,
                        color: '#c9362b',
                      },
                    ],
                  },
                  `cit_b_${citadel.citadelBoss.id}`
                )}
                className="flex items-center justify-between gap-2 rounded-md border border-cinnabar/40 bg-well px-2.5 py-2 text-xs cursor-help"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-cinnabar-ink">{citadel.citadelBoss.name}</div>
                  <div className="text-2xs text-gold-ink">Thủ lĩnh Thành trì</div>
                </div>
                <RankBadge rank={citadel.citadelBoss.rank} size="sm" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
