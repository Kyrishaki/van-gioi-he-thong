import React, { useRef, useState } from 'react';
import {
  Crosshair,
  Droplets,
  Eye,
  FlaskConical,
  Hand,
  Heart,
  Map as MapIcon,
  Sparkles,
  Swords,
  Utensils,
  Wind,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getCharacterCapabilities } from '../../../shared/capabilities';
import { SKILL_MAP } from '../../../shared/skills';
import { SYSTEM_MAP } from '../../../shared/systems';
import { useGameStore } from '../store/useGameStore';

interface Props {
  hudCds: {
    skillCds: [number, number, number, number];
    systemCd: number;
    dashCd: number;
    captureCd: number;
    appraisalCd: number;
    nearbyPrompt?: string | null;
  };
  onMove: (dx: number, dy: number) => void;
  onAttackHeld: (held: boolean) => void;
  onCastSkill: (slot: 0 | 1 | 2 | 3 | 'system') => void;
  onDash: () => void;
  onInteract: () => void;
  onAppraise: () => void;
  onCapture: () => void;
  onQuickSurvival: (slot: 1 | 2 | 3 | 4) => void;
  onZoom: (delta: number) => void;
}

export const MobileControls: React.FC<Props> = ({
  hudCds,
  onMove,
  onAttackHeld,
  onCastSkill,
  onDash,
  onInteract,
  onAppraise,
  onCapture,
  onQuickSurvival,
  onZoom,
}) => {
  const char = useGameStore((s) => s.character);
  const activeModal = useGameStore((s) => s.activeModal);
  const adminGodMode = useGameStore((s) => s.adminGodMode);

  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [attackPressed, setAttackPressed] = useState(false);

  if (!char || char.isDead || activeModal) return null;

  const caps = getCharacterCapabilities(char, { bypassAll: adminGodMode });
  const sysDef = SYSTEM_MAP[char.systemId];

  const countTemplate = (tpls: string[]) =>
    char.inventory.reduce((acc, it) => (tpls.includes(it.templateId) ? acc + it.quantity : acc), 0);

  const hpPotCount = countTemplate(['pot_hp_small', 'pot_hp_medium', 'pot_dai_hoan']);
  const mpPotCount = countTemplate(['pot_mp_small', 'pot_mp_medium', 'pot_mp_large', 'pill_tu_khi']);
  const foodCount = countTemplate(['pill_tich_coc', 'food_ration', 'water_flask']);
  const detoxCount = countTemplate(['pot_detox', 'pill_bach_doc']);
  const orbCount = char.inventory.reduce((a, i) => (i.category === 'capture_orb' ? a + i.quantity : a), 0);

  const updateJoyFromClient = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = 42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const resetJoy = () => {
    joyPointerId.current = null;
    setKnobPos({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 touch-none-game">
      {/* LEFT THUMB VIRTUAL JOYSTICK */}
      <div
        ref={joyRef}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          joyPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoyFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          e.preventDefault();
          updateJoyFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoy();
        }}
        onPointerCancel={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoy();
        }}
        className="pointer-events-auto fixed bottom-5 left-5 flex h-32 w-32 items-center justify-center rounded-full border border-[rgba(239,233,222,0.18)] bg-[#12110f]/60 backdrop-blur-sm shadow-lg"
      >
        <div className="h-20 w-20 rounded-full border border-dashed border-[rgba(239,233,222,0.12)]" />
        <div
          className="absolute flex h-12 w-12 items-center justify-center rounded-full border border-[#d4a853]/70 bg-[#262421]/90 shadow-md"
          style={{
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
        >
          <div className="h-3.5 w-3.5 rounded-full bg-[#d4a853]" />
        </div>
      </div>

      {/* RIGHT TOP MINI MAP, ZOOM + QUICK POTIONS */}
      <div className="pointer-events-auto fixed right-3 top-40 flex flex-col items-end gap-1.5 sm:top-48">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => useGameStore.getState().setActiveModal('rift')}
            aria-label="Mở Bản Đồ"
            className="sys-panel flex h-8 w-8 items-center justify-center rounded-[8px] text-[#d4a853] active:scale-95"
          >
            <MapIcon className="h-4 w-4 stroke-[1.5]" />
          </button>
          <button
            type="button"
            onClick={() => onZoom(-120)}
            aria-label="Phóng to"
            className="sys-panel flex h-8 w-8 items-center justify-center rounded-[8px] text-[#efe9de] active:scale-95"
          >
            <ZoomIn className="h-4 w-4 stroke-[1.5]" />
          </button>
          <button
            type="button"
            onClick={() => onZoom(120)}
            aria-label="Thu nhỏ"
            className="sys-panel flex h-8 w-8 items-center justify-center rounded-[8px] text-[#efe9de] active:scale-95"
          >
            <ZoomOut className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1">
          {[
            { slot: 1 as const, count: hpPotCount, icon: <Heart className="h-3.5 w-3.5 text-[#e5484d]" /> },
            { slot: 2 as const, count: mpPotCount, icon: <Droplets className="h-3.5 w-3.5 text-[#5b9bd5]" /> },
            { slot: 3 as const, count: foodCount, icon: <Utensils className="h-3.5 w-3.5 text-[#d4a853]" /> },
            { slot: 4 as const, count: detoxCount, icon: <FlaskConical className="h-3.5 w-3.5 text-[#4cc38a]" /> },
          ].map((p) => (
            <button
              key={p.slot}
              type="button"
              onClick={() => onQuickSurvival(p.slot)}
              className="sys-panel flex h-9 w-9 flex-col items-center justify-center rounded-[8px] active:scale-95"
            >
              {p.icon}
              <span className="font-mono-num text-[9px] text-[#aaa398] leading-none mt-0.5">{p.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT THUMB CONTEXTUAL INTERACT + COMBAT CLUSTER */}
      <div className="pointer-events-auto fixed bottom-4 right-4 flex flex-col items-end gap-2">
        {hudCds.nearbyPrompt && (
          <button
            type="button"
            onClick={onInteract}
            className="sys-panel flex items-center gap-1.5 rounded-[10px] border-[#d4a853]/70 bg-[#1c1a18]/95 px-3 py-2 text-xs font-medium text-[#d4a853] shadow-lg active:scale-95"
          >
            <Hand className="h-4 w-4 stroke-[1.7]" />
            <span className="max-w-[210px] truncate">{hudCds.nearbyPrompt.replace(/^\[F\]\s*/i, '')}</span>
          </button>
        )}

        <div className="flex items-end gap-2.5">
          {/* Secondary utility arc: Appraisal / Capture / Ult / Dash */}
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5">
              {caps.appraisal.unlocked && (
                <button
                  type="button"
                  onClick={onAppraise}
                  className="relative flex h-11 w-11 flex-col items-center justify-center rounded-full border border-[#38bdf8]/60 bg-[#1c1a18]/90 text-[#38bdf8] active:scale-95 overflow-hidden"
                >
                  <Eye className="h-4 w-4 stroke-[1.7]" />
                  <span className="text-[8px] font-medium leading-none mt-0.5">Soi</span>
                  {hudCds.appraisalCd > 0 && (
                    <span className="font-mono-num absolute inset-0 flex items-center justify-center bg-[#12110f]/85 text-[10px] font-semibold">
                      {hudCds.appraisalCd.toFixed(1)}
                    </span>
                  )}
                </button>
              )}

              {caps.pets.unlocked && (
                <button
                  type="button"
                  onClick={onCapture}
                  className="relative flex h-11 w-11 flex-col items-center justify-center rounded-full border border-[#4cc38a]/60 bg-[#1c1a18]/90 text-[#4cc38a] active:scale-95 overflow-hidden"
                >
                  <Crosshair className="h-4 w-4 stroke-[1.7]" />
                  <span className="font-mono-num text-[8px] leading-none mt-0.5">{orbCount}</span>
                  {hudCds.captureCd > 0 && (
                    <span className="font-mono-num absolute inset-0 flex items-center justify-center bg-[#12110f]/85 text-[10px] font-semibold">
                      {hudCds.captureCd.toFixed(1)}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => onCastSkill('system')}
                className="relative flex h-11 w-11 flex-col items-center justify-center rounded-full border bg-[#1c1a18]/90 active:scale-95 overflow-hidden"
                style={{ borderColor: `${sysDef.color}99`, color: sysDef.color }}
              >
                <Sparkles className="h-4 w-4 stroke-[1.7]" />
                <span className="text-[8px] font-medium leading-none mt-0.5">Tuyệt</span>
                {hudCds.systemCd > 0 && (
                  <span className="font-mono-num absolute inset-0 flex items-center justify-center bg-[#12110f]/85 text-[10px] font-semibold text-[#efe9de]">
                    {hudCds.systemCd.toFixed(1)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onDash}
                className="relative flex h-11 w-11 flex-col items-center justify-center rounded-full border border-[#5b9bd5]/60 bg-[#1c1a18]/90 text-[#5b9bd5] active:scale-95 overflow-hidden"
              >
                <Wind className="h-4 w-4 stroke-[1.7]" />
                <span className="text-[8px] font-medium leading-none mt-0.5">Lướt</span>
                {hudCds.dashCd > 0 && (
                  <span className="font-mono-num absolute inset-0 flex items-center justify-center bg-[#12110f]/85 text-[10px] font-semibold text-[#efe9de]">
                    {hudCds.dashCd.toFixed(1)}
                  </span>
                )}
              </button>
            </div>

            {/* 4 Combat Skill Buttons */}
            <div className="flex items-center gap-1.5">
              {([0, 1, 2, 3] as const).map((idx) => {
                const sk = SKILL_MAP[char.equippedSkills[idx]];
                const cd = hudCds.skillCds[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onCastSkill(idx)}
                    className="relative flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[rgba(239,233,222,0.22)] bg-[#1c1a18]/92 px-1 text-center active:scale-95 overflow-hidden"
                  >
                    <span className="text-[9px] font-semibold text-[#efe9de] line-clamp-2 leading-tight">
                      {sk?.name?.split(' ').slice(0, 2).join(' ') ?? `S${idx + 1}`}
                    </span>
                    {cd > 0 && (
                      <span className="font-mono-num absolute inset-0 flex items-center justify-center bg-[#12110f]/85 text-[11px] font-semibold text-[#efe9de]">
                        {cd.toFixed(1)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Large Attack Button */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setAttackPressed(true);
              onAttackHeld(true);
            }}
            onPointerUp={() => {
              setAttackPressed(false);
              onAttackHeld(false);
            }}
            onPointerCancel={() => {
              setAttackPressed(false);
              onAttackHeld(false);
            }}
            className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-2 shadow-xl transition-transform ${
              attackPressed
                ? 'scale-92 border-[#efe9de] bg-[#d4a853] text-[#12110f]'
                : 'border-[#d4a853]/80 bg-[#262421]/92 text-[#d4a853]'
            }`}
          >
            <Swords className="h-6 w-6 stroke-[1.8]" />
            <span className="text-[10px] font-semibold leading-none mt-0.5">Đánh</span>
          </button>
        </div>
      </div>
    </div>
  );
};
