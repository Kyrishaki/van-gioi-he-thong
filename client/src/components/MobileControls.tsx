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
    const maxR = Math.max(30, rect.width * 0.33);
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

  const cleanPromptText = hudCds.nearbyPrompt
    ? hudCds.nearbyPrompt.replace(/^\[F\]\s*/i, '').trim()
    : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 touch-none-game">
      {/* LEFT THUMB COMPACT VIRTUAL JOYSTICK */}
      <div
        ref={joyRef}
        role="slider"
        aria-label="Cần điều khiển di chuyển"
        aria-valuetext="Điều hướng 8 hướng"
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
        className="pointer-events-auto fixed bottom-4 left-3 flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full border border-[rgba(239,233,222,0.16)] bg-[#12100e]/65 backdrop-blur-sm shadow-lg"
      >
        {/* Subtle cardinal ticks */}
        <span className="absolute top-1.5 h-1.5 w-px bg-[rgba(212,168,83,0.45)]" />
        <span className="absolute bottom-1.5 h-1.5 w-px bg-[rgba(212,168,83,0.45)]" />
        <span className="absolute left-1.5 h-px w-1.5 bg-[rgba(212,168,83,0.45)]" />
        <span className="absolute right-1.5 h-px w-1.5 bg-[rgba(212,168,83,0.45)]" />
        <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full border border-dashed border-[rgba(239,233,222,0.12)]" />
        <div
          className="absolute flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-[#d4a853]/75 bg-[#25211c]/95 shadow-md"
          style={{
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
        >
          <div className="h-3 w-3 rounded-full bg-[#d4a853]" />
        </div>
      </div>

      {/* RIGHT TOP COMPACT MAP, ZOOM & QUICK POTIONS */}
      <div className="pointer-events-auto fixed right-3 top-48 sm:top-56 flex flex-col items-end gap-1.5">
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
            { slot: 1 as const, label: 'Hồi máu', count: hpPotCount, icon: <Heart className="h-3.5 w-3.5 stroke-[1.5] text-[#e5484d]" /> },
            { slot: 2 as const, label: 'Hồi mana', count: mpPotCount, icon: <Droplets className="h-3.5 w-3.5 stroke-[1.5] text-[#5b9bd5]" /> },
            { slot: 3 as const, label: 'Ăn uống', count: foodCount, icon: <Utensils className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" /> },
            { slot: 4 as const, label: 'Giải độc', count: detoxCount, icon: <FlaskConical className="h-3.5 w-3.5 stroke-[1.5] text-[#4cc38a]" /> },
          ].map((p) => (
            <button
              key={p.slot}
              type="button"
              aria-label={`${p.label} (${p.count})`}
              onClick={() => onQuickSurvival(p.slot)}
              className="sys-panel flex h-8 w-8 flex-col items-center justify-center rounded-[8px] active:scale-95"
            >
              {p.icon}
              <span className="font-mono-num tabular-nums text-[9px] text-[#c4bdb2] leading-none mt-0.5">
                {p.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT THUMB COMPACT COMBAT CLUSTER (kept clear of left joystick) */}
      <div className="pointer-events-auto fixed bottom-4 right-3 flex flex-col items-end gap-1.5">
        {cleanPromptText && (
          <button
            type="button"
            onClick={onInteract}
            aria-label={`Tương tác: ${cleanPromptText}`}
            className="sys-panel flex items-center gap-1.5 rounded-[8px] border-[#d4a853]/65 bg-[#1b1815]/95 px-2.5 py-1.5 text-xs font-medium text-[#d4a853] shadow-lg active:scale-95"
          >
            <Hand className="h-4 w-4 stroke-[1.5] shrink-0" />
            <span className="sys-keycap shrink-0">F</span>
            <span className="max-w-[140px] truncate text-[#efe9de]">{cleanPromptText}</span>
          </button>
        )}

        {/* Compact utility arc row */}
        <div className="flex items-center gap-1.5">
          {caps.appraisal.unlocked && (
            <button
              type="button"
              onClick={onAppraise}
              aria-label="Thẩm định mục tiêu"
              className="relative flex h-9 w-9 flex-col items-center justify-center rounded-full border border-[#38bdf8]/55 bg-[#1b1815]/92 text-[#38bdf8] active:scale-95 overflow-hidden"
            >
              <Eye className="h-4 w-4 stroke-[1.5]" />
              {hudCds.appraisalCd > 0 && (
                <span className="font-mono-num tabular-nums absolute inset-0 flex items-center justify-center bg-[#12100e]/85 text-[10px] font-semibold">
                  {hudCds.appraisalCd.toFixed(1)}
                </span>
              )}
            </button>
          )}

          {caps.pets.unlocked && (
            <button
              type="button"
              onClick={onCapture}
              aria-label={`Bắt linh thú (${orbCount} hoàn)`}
              className="relative flex h-9 w-9 flex-col items-center justify-center rounded-full border border-[#4cc38a]/55 bg-[#1b1815]/92 text-[#4cc38a] active:scale-95 overflow-hidden"
            >
              <Crosshair className="h-3.5 w-3.5 stroke-[1.5]" />
              <span className="font-mono-num tabular-nums text-[8px] leading-none mt-0.5">{orbCount}</span>
              {hudCds.captureCd > 0 && (
                <span className="font-mono-num tabular-nums absolute inset-0 flex items-center justify-center bg-[#12100e]/85 text-[10px] font-semibold">
                  {hudCds.captureCd.toFixed(1)}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onCastSkill('system')}
            aria-label={`Tuyệt kỹ: ${sysDef.activeSkillName}`}
            className="relative flex h-9 w-9 flex-col items-center justify-center rounded-full border bg-[#1b1815]/92 active:scale-95 overflow-hidden"
            style={{ borderColor: `${sysDef.color}88`, color: sysDef.color }}
          >
            <Sparkles className="h-4 w-4 stroke-[1.5]" />
            {hudCds.systemCd > 0 && (
              <span className="font-mono-num tabular-nums absolute inset-0 flex items-center justify-center bg-[#12100e]/85 text-[10px] font-semibold text-[#efe9de]">
                {hudCds.systemCd.toFixed(1)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onDash}
            aria-label="Lướt nhanh"
            className="relative flex h-9 w-9 flex-col items-center justify-center rounded-full border border-[#5b9bd5]/55 bg-[#1b1815]/92 text-[#5b9bd5] active:scale-95 overflow-hidden"
          >
            <Wind className="h-4 w-4 stroke-[1.5]" />
            {hudCds.dashCd > 0 && (
              <span className="font-mono-num tabular-nums absolute inset-0 flex items-center justify-center bg-[#12100e]/85 text-[10px] font-semibold text-[#efe9de]">
                {hudCds.dashCd.toFixed(1)}
              </span>
            )}
          </button>
        </div>

        {/* 2x2 Compact Skill Grid + Primary Attack Button */}
        <div className="flex items-end gap-2">
          <div className="grid grid-cols-2 gap-1.5">
            {([0, 1, 2, 3] as const).map((idx) => {
              const sk = SKILL_MAP[char.equippedSkills[idx]];
              const cd = hudCds.skillCds[idx];
              const shortLabel = sk?.name?.split(' ').slice(0, 2).join(' ') ?? `S${idx + 1}`;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={sk?.name ?? `Kỹ năng ${idx + 1}`}
                  onClick={() => onCastSkill(idx)}
                  className="relative flex h-10 w-10 flex-col items-center justify-center rounded-[10px] border border-[rgba(239,233,222,0.2)] bg-[#1b1815]/92 px-1 text-center active:scale-95 overflow-hidden"
                >
                  <span className="text-[8px] font-medium text-[#efe9de] line-clamp-2 leading-tight">
                    {shortLabel}
                  </span>
                  {cd > 0 && (
                    <span className="font-mono-num tabular-nums absolute inset-0 flex items-center justify-center bg-[#12100e]/85 text-[10px] font-semibold text-[#efe9de]">
                      {cd.toFixed(1)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Đánh thường"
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
            className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border-2 shadow-xl transition-transform ${
              attackPressed
                ? 'scale-95 border-[#efe9de] bg-[#d4a853] text-[#12100e]'
                : 'border-[#d4a853]/80 bg-[#25211c]/95 text-[#d4a853]'
            }`}
          >
            <Swords className="h-5 w-5 stroke-[1.5]" />
            <span className="text-[9px] font-semibold leading-none mt-0.5">Đánh</span>
          </button>
        </div>
      </div>
    </div>
  );
};
