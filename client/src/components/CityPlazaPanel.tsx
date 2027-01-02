import React from 'react';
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
import { getLockedFeatureUnlockGuide, isFeatureUnlocked } from '../../../shared/milestones';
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

  const openFeature = (feature: 'craft' | 'farm' | 'fishing') => {
    const bypass = store.adminBypassGates && store.authUser?.role === 'admin';
    if (!isFeatureUnlocked(char, feature, bypass)) {
      store.pushToast('Chưa mở khóa', getLockedFeatureUnlockGuide(char, feature), 'warn');
      return;
    }
    store.setActiveModal(feature);
  };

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
      accent="#d4a853"
    >
      <div className="space-y-3">
        <ActivityIllustration
          kind="citadel"
          onlineCount={othersHere.length + 1}
          label={`${citadel.shortName} · ${citadel.motto}`}
        />

        {/* Manual Citadel Services */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <button
            onClick={() => store.restAtCitadelInn(citadel.innFee)}
            {...sysTipHandlers(
              {
                category: 'Quán Trọ Thành Trì',
                title: 'Nghỉ ngơi hồi đầy 100%',
                description: 'Khôi phục toàn bộ HP, MP và Thể lực tại quán trọ an toàn trong thành.',
                bullets: [{ label: 'Chi phí', value: `${citadel.innFee} LT`, color: '#d4a853' }],
              },
              'cit_inn'
            )}
            className="rounded-[10px] border border-[#3ea875]/35 bg-[#121c17] p-3 text-left hover:border-[#3ea875]/65 cursor-pointer space-y-1"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#f4f2ee]">
              <span className="inline-flex items-center gap-1.5">
                <BedDouble className="h-4 w-4 text-[#3ea875]" />
                <span>Quán trọ</span>
              </span>
              <span className="font-mono-num text-[11px] text-[#d4a853]">{citadel.innFee} LT</span>
            </div>
            <div className="text-[11px] text-[#9c968c]">Hồi đầy 100% HP/MP/TL</div>
          </button>

          <button
            onClick={() => store.treatPlayerInjuries()}
            {...sysTipHandlers(
              {
                category: 'Y Quán Thành Trì',
                title: 'Sơ cứu chấn thương',
                description: 'Chữa sạch Gãy chân, Chảy máu, Nhiễm độc và Đau nhức (ưu tiên dùng Vải Băng / Đan).',
                bullets: [{ label: 'Phí Y Quán', value: `${citadel.clinicFee} LT`, color: '#d4a853' }],
              },
              'cit_clinic'
            )}
            className="rounded-[10px] border border-[#5b9bd5]/35 bg-[#121b24] p-3 text-left hover:border-[#5b9bd5]/65 cursor-pointer space-y-1"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#f4f2ee]">
              <span className="inline-flex items-center gap-1.5">
                <Stethoscope className="h-4 w-4 text-[#7dd3fc]" />
                <span>Y quán</span>
              </span>
              <span className="font-mono-num text-[11px] text-[#7dd3fc]">Chữa trị</span>
            </div>
            <div className="text-[11px] text-[#9c968c]">Xóa chấn thương</div>
          </button>

          <button
            onClick={() => store.setActiveModal('market')}
            className="rounded-[10px] border border-[rgba(244,242,238,0.1)] bg-[#141417] p-3 text-left hover:border-[#d4a853]/50 cursor-pointer space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f4f2ee]">
              <Store className="h-4 w-4 text-[#d4a853]" />
              <span>Thương hội</span>
            </div>
            <div className="text-[11px] text-[#9c968c]">Mua bán & Chợ Đen</div>
          </button>

          <button
            onClick={() => openFeature('craft')}
            className="rounded-[10px] border border-[rgba(244,242,238,0.1)] bg-[#141417] p-3 text-left hover:border-[#d4a853]/50 cursor-pointer space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f4f2ee]">
              <Hammer className="h-4 w-4 text-[#f0cb78]" />
              <span>Phường rèn</span>
            </div>
            <div className="text-[11px] text-[#9c968c]">Luyện đan & Đúc binh</div>
          </button>

          <button
            onClick={() => store.setActiveModal('expedition')}
            className="rounded-[10px] border border-[#d4a853]/45 bg-[#201d15] p-3 text-left hover:border-[#d4a853] cursor-pointer space-y-1 col-span-2 lg:col-span-4"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#f4f2ee]">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#d4a853]" />
                <span>Thám hiểm đội (Co-op 1–4 người)</span>
              </span>
              <span className="font-mono-num text-[11px] text-[#d4a853]">3 chặng + Boss</span>
            </div>
            <div className="text-[11px] text-[#b0a89b]">
              Lập phòng cùng người chơi online hoặc đồng hành AI, phối hợp 6 Class & 6 Nghề nghiệp nhận cộng hưởng chiến lợi phẩm.
            </div>
          </button>
        </div>

        {/* Active Co-op Partner + Life Shortcuts */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#141417] px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Users className="h-4 w-4 text-[#3ea875]" />
            {coopPartner ? (
              <>
                <span className="text-[#e0dbd2]">
                  Tổ đội: <b className="text-[#3ea875]">{coopPartner.name}</b> (+15% Công/Thủ)
                </span>
                <button
                  onClick={handleLeaveParty}
                  className="rounded bg-[#261a1b] px-2 py-0.5 text-[11px] text-[#fca5a5] cursor-pointer"
                >
                  Rời đội
                </button>
              </>
            ) : (
              <span className="text-[#9c968c]">Chưa lập tổ đội · Chọn tu sĩ bên dưới để chơi chung</span>
            )}
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => openFeature('farm')}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2 py-1 text-[11px] text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
            >
              <Sprout className="h-3 w-3 text-[#3ea875]" />
              <span>Ruộng</span>
            </button>
            <button
              onClick={() => openFeature('fishing')}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2 py-1 text-[11px] text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
            >
              <Fish className="h-3 w-3 text-[#38bdf8]" />
              <span>Hồ câu</span>
            </button>
          </div>
        </div>

        {/* Two-column layout: Online Players Co-op | Exclusive Citadel Monsters */}
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-2 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#f4f2ee]">
                <Building2 className="h-3.5 w-3.5 text-[#d4a853]" />
                <span>Tu sĩ online ({othersHere.length + othersElsewhere.length})</span>
              </span>
              {worldBoss && worldBoss.hp > 0 && (
                <button
                  onClick={() => store.setActiveModal(null)}
                  className="inline-flex items-center gap-1 rounded bg-[#2a1a18] border border-[#dc4c4c]/40 px-2 py-0.5 text-[11px] font-medium text-[#fca5a5] cursor-pointer"
                >
                  <Flame className="h-3 w-3" />
                  <span>Boss TG: {Math.round(worldBoss.hp).toLocaleString()}</span>
                </button>
              )}
            </div>

            {othersHere.length === 0 && othersElsewhere.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[rgba(244,242,238,0.12)] py-6 text-center text-xs text-[#9c968c]">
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
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-[8px] border p-2 text-xs ${
                        isPartner
                          ? 'border-[#3ea875]/55 bg-[#121e18]'
                          : 'border-[rgba(244,242,238,0.07)] bg-[#17171b]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-medium text-[#f4f2ee]">
                          <span className="h-2 w-2 rounded-full bg-[#3ea875]" />
                          <span className="truncate">{p.name}</span>
                          <span className="font-mono-num text-[11px] text-[#d4a853]">Lv.{p.level}</span>
                          {p.classId && COMBAT_CLASS_MAP[p.classId] && (
                            <span
                              className="rounded px-1.5 py-0.5 text-[11px] font-medium"
                              style={{
                                color: COMBAT_CLASS_MAP[p.classId].color,
                                backgroundColor: `${COMBAT_CLASS_MAP[p.classId].color}20`,
                              }}
                            >
                              {COMBAT_CLASS_MAP[p.classId].name}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#a39d93]">
                          {inSame ? 'Cùng thành trì' : ZONES[p.zone]?.name ?? p.zone}
                          {p.unlockedProfessions?.length ? ` · ${p.unlockedProfessions.length} nghề` : ''}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <button
                          onClick={() => handleTeamUp(p)}
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[#3ea875]/45 bg-[#122019] px-2 py-1 text-[11px] font-medium text-[#3ea875] cursor-pointer"
                        >
                          <HeartHandshake className="h-3 w-3" />
                          <span>{isPartner ? 'Đang ghép' : 'Tổ đội'}</span>
                        </button>
                        <button
                          onClick={() => handleInviteDuel(p)}
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[#d4a853]/40 bg-[#201d17] px-2 py-1 text-[11px] font-medium text-[#d4a853] cursor-pointer"
                        >
                          <Swords className="h-3 w-3" />
                          <span>Tỉ thí</span>
                        </button>
                        <button
                          onClick={() => handleBless(p)}
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(244,242,238,0.12)] bg-[#1f1f24] px-2 py-1 text-[11px] text-[#d6cfc3] cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3 text-[#7dd3fc]" />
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
          <div className="lg:col-span-5 space-y-2 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#f4f2ee]">
                <Crown className="h-3.5 w-3.5 text-[#f87171]" />
                <span>Quái riêng {citadel.shortName}</span>
              </span>
              <span className="text-[11px] text-[#9c968c]">Ngoài cổng</span>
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
                        { label: 'Cấp tối thiểu', value: `Lv.${m.minLevel}+`, color: '#d4a853' },
                        { label: 'HP / ATK / DEF', value: `${m.maxHp} / ${m.atk} / ${m.def}`, color: '#f87171' },
                      ],
                    },
                    `cit_m_${m.id}`
                  )}
                  className="flex items-center justify-between gap-2 rounded-[8px] border border-[rgba(244,242,238,0.07)] bg-[#17171b] px-2.5 py-2 text-xs cursor-help"
                >
                  <span className="truncate font-medium text-[#e8e3da]">{m.name}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono-num text-[11px] text-[#9c968c]">Lv.{m.minLevel}+</span>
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
                      { label: 'Cấp tối thiểu', value: `Lv.${citadel.citadelBoss.minLevel}+`, color: '#d4a853' },
                      {
                        label: 'HP / ATK / DEF',
                        value: `${citadel.citadelBoss.maxHp} / ${citadel.citadelBoss.atk} / ${citadel.citadelBoss.def}`,
                        color: '#f87171',
                      },
                    ],
                  },
                  `cit_b_${citadel.citadelBoss.id}`
                )}
                className="flex items-center justify-between gap-2 rounded-[8px] border border-[#dc4c4c]/40 bg-[#1e1416] px-2.5 py-2 text-xs cursor-help"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[#fca5a5]">{citadel.citadelBoss.name}</div>
                  <div className="text-[11px] text-[#d4a853]">Thủ lĩnh Thành trì</div>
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
