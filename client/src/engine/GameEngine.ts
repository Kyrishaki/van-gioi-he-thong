import { cacheAt, festival, bonusGold, household, rollFor, pick, traits } from '../../../shared/worldVariety';
import type {
  CharacterState,
  DerivedStats,
  ManualActionKind,
  ManualActionState,
  MonsterSpecies,
  RankTier,
  SkillDef,
  SurvivalAilmentKind,
  TerrainKind,
  ZoneId,
} from '../../../shared/types';
import { computeDerivedStats, applyExpGain } from '../../../shared/stats';
import { getSystemCheatConfig } from '../../../shared/systemCheats';
import {
  ensureCalendarSurvival,
  isNightTime,
  SEASON_META,
  STARDEW_LATE_WARN_MIN,
  STARDEW_PASSOUT_MIN,
  STARDEW_REAL_SEC_PER_10_MIN,
  STARDEW_URGENT_WARN_MIN,
} from '../../../shared/timeSystem';
import {
  getEffectiveSkillCooldown,
  getEffectiveSkillMpCost,
  getEffectiveSystemActiveCooldown,
  SYSTEM_ACTIVE_MP_MULT,
} from '../../../shared/alchemy';
import { getRealmForZone, REALMS, TERRAIN_META } from '../../../shared/realms';
import { RACES } from '../../../shared/races';
import { createCapturedPet, MONSTERS, MONSTER_MAP } from '../../../shared/monsters';
import { evaluateFishingLocation } from '../../../shared/fishing';
import { canAccessModal, getCharacterCapabilities } from '../../../shared/capabilities';
import { PROFESSION_MAP } from '../../../shared/professions';
import { evaluateNearbyServices } from '../../../shared/worldInteraction';
import { createInitialTutorialState, isTutorialFinished, TUTORIAL_QUESTS } from '../../../shared/progression';
import { computeCarryWeight, MANUAL_ACTION_META } from '../../../shared/survival';
import { SKILL_MAP, SKILLS } from '../../../shared/skills';
import { createStaticItem, generateRandomEquipment, rollRarity } from '../../../shared/items';
import { RANK_META, RANK_ORDER, rollRankTier, toRankTier } from '../../../shared/ranks';
import { DUNGEON_MAP } from '../../../shared/dungeons';
import {
  generateChatGroupEntry,
  generateGodChoice,
  getDebuffScale,
  rollHundredCritMultiplier,
  rollMutationChoices,
  SYSTEM_MAP,
} from '../../../shared/systems';
import { computeDistanceThreat, HUB_STATIONS, STARTER_SAFE_RADIUS, ZONES } from '../../../shared/zones';
import { scaleStrictGoldReward } from '../../../shared/economyConfig';
import { computeWasdDashAngle } from '../../../shared/controls';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { hideSystemTooltip, showSystemTooltip } from '../components/SystemTooltip';
import {
  petPosition,
  findNearestWater,
  findSettlementAt,
  generateZoneLayout,
  getTerrainAt,
  isPointOnRoad,
  type MapShrine,
  type ZoneLayout,
} from './ProceduralMap';
import { VfxSystem } from './VfxSystem';
import {
  renderGameFrame,
  type AppraisedTargetInfo,
  type FloatingText,
  type RenderSnapshot,
  type SimAllyUnit,
  type SimDrop,
  type SimMonster,
  type SimProjectile,
  type SimZoneFx,
  type SkillAimPreview,
} from './Renderer';
import { ThreeWorldRenderer } from './three/ThreeWorldRenderer';
import { renderOverlay2D } from './Overlay2DRenderer';

function isTypingFocused(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

interface InteractTarget {
  id: string;
  prompt: string;
  priority: number;
  dist: number;
  execute: () => void;
}

type HuntingSpotStatus =
  | 'alive'
  | 'spawnable_now'
  | 'approach_to_spawn'
  | 'too_close_empty'
  | 'cap_reached'
  | 'cooldown';

interface HuntingSpotEvaluation {
  index: number;
  key: string;
  x: number;
  y: number;
  boss: boolean;
  distance: number;
  status: HuntingSpotStatus;
  cooldownRemainingMs: number;
}

type BufferedAction =
  | { kind: 'dash'; expiresAt: number }
  | { kind: 'basic_attack'; expiresAt: number }
  | { kind: 'skill'; slot: 0 | 1 | 2 | 3 | 'system'; expiresAt: number };

const INPUT_BUFFER_WINDOW_MS = 120;
const BOSS_STUN_DR_WINDOW_MS = 10_000;
const BOSS_STUN_IMMUNE_MS = 6_000;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement | null = null;
  private overlayCtx: CanvasRenderingContext2D | null = null;
  private renderer3d: ThreeWorldRenderer | null = null;
  private renderMode: '3d' | '2d' = '3d';
  private lastDt = 0.016;
  private rafId: number | null = null;
  private lastTime = performance.now();

  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseDown = false;
  private usingMouseAim = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchAttackHeld = false;
  private pinchStartDist: number | null = null;

  private layout: ZoneLayout;
  private currentZone: ZoneId = 'hub';
  private currentRiftFloor = 1;

  private playerX = 1500;
  private playerY = 1100;
  private camX = 0;
  private camY = 0;
  private aimAngle = 0;

  private attackCd = 0;
  private dashTime = 0;
  private dashCd = 0;
  private dashAngle = 0;
  private shieldUntil = 0;
  private captureCd = 0;
  private appraisalCd = 0;
  private appraisedMonsterUids = new Set<string>();
  private activeAppraisedId: string | null = null;
  private skillCooldowns: Record<string, number> = {};
  private systemSkillCd = 0;
  private hitCounter = 0;
  private lastHubSync = 0;
  private lastIdleSec = 0;
  private farmTickTimer = 0;
  private stardewTickAccum = 0;
  private spawnTimer = 0;
  private visitedShrines = new Set<string>();
  private harvested = new Map<string,number>();
  private huntingRounds = new Map<string, number>();
  private huntingCooldowns = new Map<string, number>();
  private nextTea = 0;
  private nextHomeRest = 0;
  private nextMeal = 0;
  private hydratedCooldownCharId: string | null = null;
  private footstepTimer = 0;
  private chatGroupTimer = 28;
  private godChoiceTimer = 45;
  private pvpSyncTimer = 0;
  private pvpFinished = false;
  private dungeonWaveCooldown = 0;
  private lastDungeonKey: string | null = null;
  private lastWorldSeed = 0;
  private lastZoneVisit = 0;
  private hudTickAccum = 0.1;
  private idleMoveSec = 0;
  private debtTickTimer = 0;
  private caravanCartX = 1500;
  private caravanCartY = 1100;
  private caravanActiveLast = false;
  private caravanAmbushTimer = 12;
  private lastWorldBossHitAt = 0;
  private timeLoopReviveCd = 0;
  private lastCanvasHoverAt = 0;
  private canvasHoverActive = false;
  private lastFishingLocSig = '';
  private tutorialCombatSwings = 0;
  private lastTutorialBoundaryToastAt = 0;
  private activeManualAction: {
    kind: ManualActionKind;
    label: string;
    elapsed: number;
    duration: number;
    cancelOnMove: boolean;
    onComplete: () => void;
  } | null = null;

  private vfx = new VfxSystem();
  private aimingSlot: 0 | 1 | 2 | 3 | 'system' | null = null;
  private lastMoveAngle = 0;
  private walkPhase = 0;
  private isMoving = false;
  private attackSwing = 0;
  private dashAfterimageTimer = 0;

  private monsters: SimMonster[] = [];
  private allies: SimAllyUnit[] = [];
  private projectiles: SimProjectile[] = [];
  private fxList: SimZoneFx[] = [];
  private drops: SimDrop[] = [];
  private texts: FloatingText[] = [];

  private shadowOpp: {
    name: string;
    x: number;
    y: number;
    aimAngle: number;
    hp: number;
    maxHp: number;
    cloakColor: string;
    shieldUntil: number;
    state: CharacterState;
    derived: DerivedStats;
    attackCd: number;
    skillCd: number;
  } | null = null;

  private lastPvpSessionId: string | null = null;
  private nearbyPrompt: string | null = null;
  private lastNearbySig = '';
  private selectedInteractId: string | null = null;
  private manualInteractSelect = false;
  private inputBuffer: BufferedAction | null = null;
  private hitstopTime = 0;
  private lastSimDt = 0.016;
  private bossStunDr = new Map<
    string,
    { stacks: number; windowExpiresAt: number; immuneUntil: number; lastImmuneTextAt: number }
  >();

  // Cooldown overlay & open-world telemetry
  public onHudTick?: (info: {
    skillCds: [number, number, number, number];
    systemCd: number;
    dashCd: number;
    captureCd: number;
    appraisalCd: number;
    aimingSlot: 0 | 1 | 2 | 3 | 'system' | null;
    aimingLabel: string | null;
    nearbyPrompt: string | null;
    manualAction?: ManualActionState | null;
    appraisedTarget: AppraisedTargetInfo | null;
    playerPos: { x: number; y: number };
    worldInfo?: {
      inSafeZone: boolean;
      distanceMeters: number;
      dangerRank: RankTier;
      dangerLabel: string;
      dangerColor: string;
      suggestedLevel: number;
      playerX: number;
      playerY: number;
      starterX: number;
      starterY: number;
      realmName: string;
      terrainLabel: string | null;
      settlementName: string | null;
      onRoad: boolean;
    } | null;
  }) => void;

  constructor(canvas: HTMLCanvasElement, overlayCanvas?: HTMLCanvasElement | null) {
    this.canvas = canvas;
    this.overlayCanvas = overlayCanvas ?? null;
    try {
      this.renderer3d = new ThreeWorldRenderer(canvas);
      this.renderMode = '3d';
      if (this.overlayCanvas) {
        this.overlayCtx = this.overlayCanvas.getContext('2d');
      }
    } catch {
      this.renderer3d = null;
      this.renderMode = '2d';
      const fallbackTarget = this.overlayCanvas ?? canvas;
      this.overlayCtx = fallbackTarget.getContext('2d');
    }
    this.layout = generateZoneLayout('hub');
    this.setupListeners();
    this.syncZoneFromStore(true);
  }

  private screenToWorld(sx: number, sy: number): { x: number; y: number } {
    if (this.renderMode === '3d' && this.renderer3d) {
      return this.renderer3d.screenToWorld(sx, sy);
    }
    return { x: this.camX + sx, y: this.camY + sy };
  }

  public setRenderMode(mode: '3d' | '2d') {
    if (mode === '3d' && !this.renderer3d) return;
    this.renderMode = mode;
    if (this.overlayCtx && this.overlayCanvas) {
      this.overlayCtx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
    }
  }

  public getRenderMode(): '3d' | '2d' {
    return this.renderMode;
  }

  public setGraphicsQuality(q: 'high' | 'medium') {
    this.renderer3d?.setGraphicsQuality(q);
  }

  public getGraphicsQuality(): 'high' | 'medium' {
    return this.renderer3d?.getGraphicsQuality() ?? 'high';
  }

  public sleepUntilNextMorning(): void {
    this.stardewTickAccum = 0;
    useGameStore.getState().sleepUntilNextMorning(this.isPlayerInSafeZone());
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (isTypingFocused() || useGameStore.getState().activeModal === 'house') return;
    const code = e.code;
    this.keys.add(code);
    if (e.repeat) return;

    const store = useGameStore.getState();
    if (!store.character || store.character.isDead) return;

    if (code === 'Escape') {
      if (this.activeManualAction) {
        this.cancelManualAction('Đã hủy thao tác');
        return;
      }
      if (this.aimingSlot !== null) {
        this.cancelAim();
        return;
      }
      if (this.activeAppraisedId && !store.activeModal) {
        this.clearAppraisedTarget();
        return;
      }
      store.setActiveModal(null);
      return;
    }

    // Modal shortcuts
    if (code === 'F1') {
      e.preventDefault();
      store.toggleHotkeysModal();
      return;
    }
    if (code === 'F9' && store.authUser?.role === 'admin' && !store.activePvp) {
      e.preventDefault();
      this.aimingSlot = null;
      store.setActiveModal(store.activeModal === 'admin' ? null : 'admin');
      return;
    }
    if (!store.activePvp) {
      if (code === 'KeyO') {
        this.aimingSlot = null;
        store.openSkillTreeShortcut();
        return;
      }
      if (code === 'KeyX' && !store.activeModal) {
        this.aimingSlot = null;
        store.recallToHub();
        return;
      }
      if (code === 'KeyY' && !store.activeModal) {
        const chatInput = document.getElementById('world-chat-input') as HTMLInputElement | null;
        if (chatInput) {
          e.preventDefault();
          chatInput.focus();
          return;
        }
      }
      const modalMap: Record<string, Parameters<typeof store.setActiveModal>[0]> = {
        KeyH: 'system',
        KeyI: 'inventory',
        KeyP: 'pets',
        KeyG: 'farm',
        KeyN: 'fishing',
        KeyK: 'craft',
        KeyM: 'market',
        KeyV: 'pvp',
        KeyB: 'rift',
        KeyJ: 'guild',
        KeyU: 'faction',
        KeyL: 'leaderboard',
      };
      const targetModal = modalMap[code];
      if (targetModal) {
        this.aimingSlot = null;
        store.setActiveModal(store.activeModal === targetModal ? null : targetModal);
        return;
      }
    }

    if (store.activeModal) return;

    if (code === 'Space') {
      e.preventDefault();
      this.tryDash();
    } else if (code === 'KeyQ') {
      this.beginAimSlot(0);
    } else if (code === 'KeyE') {
      this.beginAimSlot(1);
    } else if (code === 'KeyR') {
      this.beginAimSlot(2);
    } else if (code === 'KeyT') {
      this.beginAimSlot(3);
    } else if (code === 'KeyZ') {
      this.beginAimSlot('system');
    } else if (code === 'Backquote' || code === 'BracketRight' || (code === 'KeyF' && e.shiftKey)) {
      if (this.cycleInteractTarget()) {
        e.preventDefault();
      } else if (code === 'KeyF') {
        this.tryInteract();
      }
    } else if (code === 'KeyF') {
      this.tryInteract();
    } else if (code === 'Tab') {
      e.preventDefault();
      this.triggerAppraisal();
    } else if (code === 'KeyC') {
      this.tryThrowCaptureOrb();
    } else if (code === 'Digit1') {
      this.useQuickSurvivalSlot(1);
    } else if (code === 'Digit2') {
      this.useQuickSurvivalSlot(2);
    } else if (code === 'Digit3') {
      this.useQuickSurvivalSlot(3);
    } else if (code === 'Digit4') {
      this.useQuickSurvivalSlot(4);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.delete(code);

    if (isTypingFocused() || useGameStore.getState().activeModal) return;

    if (code === 'KeyQ') this.releaseAimSlot(0);
    else if (code === 'KeyE') this.releaseAimSlot(1);
    else if (code === 'KeyR') this.releaseAimSlot(2);
    else if (code === 'KeyT') this.releaseAimSlot(3);
    else if (code === 'KeyZ') this.releaseAimSlot('system');
  };

  private onMouseMove = (e: MouseEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    this.usingMouseAim = true;

    const now = performance.now();
    if (now - this.lastCanvasHoverAt < 65) return;
    this.lastCanvasHoverAt = now;

    const store = useGameStore.getState();
    if (store.activeModal) {
      if (this.canvasHoverActive) {
        this.canvasHoverActive = false;
        hideSystemTooltip('canvas');
      }
      return;
    }

    const { x: wx, y: wy } = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);

    // 1. Daily World Relic Event
    const ev = store.worldEvent;
    if (ev && !ev.claimedByCharId && ev.zone === this.currentZone && Math.hypot(wx - ev.x, wy - ev.y) <= 46) {
      this.canvasHoverActive = true;
      showSystemTooltip(
        {
          category: 'DỊ BẢO SỰ KIỆN',
          title: `✨ ${ev.relicName}`,
          badge: `Cấp ${ev.relicRank}`,
          badgeColor: '#facc15',
          accentColor: '#facc15',
          description: 'Bảo vật thiên địa xuất thế ngẫu nhiên mỗi ngày trên toàn server!',
          hint: 'Tiến lại gần và nhấn [F] để thu thập (kích hoạt Truy Nã 60s)!',
        },
        e.clientX,
        e.clientY,
        'canvas'
      );
      return;
    }

    // 2. Training Dummy only (real monsters & bosses require Appraisal [Tab] to inspect!)
    const hovDummy = this.monsters.find((m) => m.isDummy && Math.hypot(wx - m.x, wy - m.y) <= m.radius + 16);
    if (hovDummy) {
      this.canvasHoverActive = true;
      showSystemTooltip(
        {
          category: 'MỤC TIÊU LUYỆN TẬP',
          title: hovDummy.name,
          subtitle: 'Bất tử • Dùng để thử sát thương & ngắm chiêu',
          accentColor: '#94a3b8',
          description: 'Cọc gỗ luyện chiêu tại Đại Thành — không phản kháng.',
          hint: 'Thông tin quái vật ngoài thế giới mở cần kỹ năng Thẩm Định [Tab]!',
        },
        e.clientX,
        e.clientY,
        'canvas'
      );
      return;
    }

    // 4. World Tombstones
    const hovTomb = store.worldTombstones.find(
      (tb) => tb.zone === this.currentZone && Math.hypot(wx - tb.x, wy - tb.y) <= 36
    );
    if (hovTomb) {
      this.canvasHoverActive = true;
      showSystemTooltip(
        {
          category: 'MỘ BIA TỬ SĨ',
          title: `🪦 Mộ Bia của ${hovTomb.charName}`,
          subtitle: `Cấp ${hovTomb.level} • Hạng Mạo Hiểm ${hovTomb.advRank}`,
          accentColor: '#94a3b8',
          description: `Tử nạn bởi: ${hovTomb.deathCause}. Di sản vẫn lưu lại trên thế giới mở.`,
          bullets: [
            { label: 'Di sản chưa nhặt', value: hovTomb.lootedByName ? `Đã thu bởi ${hovTomb.lootedByName}` : `${hovTomb.gold} LT + Di vật`, color: '#facc15' },
            { label: 'Lượt bái tế', value: `${hovTomb.respectsCount} lần`, color: '#38bdf8' },
          ],
          hint: 'Đến gần và nhấn [F] để Bái Tế (+15% ATK tạm) hoặc Nhận Di Sản!',
        },
        e.clientX,
        e.clientY,
        'canvas'
      );
      return;
    }

    // 5. Player / Autonomous Cities
    const hovCity = store.worldCities.find(
      (c) => c.zone === this.currentZone && Math.hypot(wx - c.x, wy - c.y) <= 58
    );
    if (hovCity) {
      this.canvasHoverActive = true;
      showSystemTooltip(
        {
          category: hovCity.isAutonomous ? 'THÀNH TRÌ TỰ TRỊ' : 'THÀNH TRÌ NGƯỜI CHƠI',
          title: `${hovCity.isAutonomous ? '🤖' : '👑'} ${hovCity.name}`,
          subtitle: `Thành Chủ: ${hovCity.ownerName} • Cấp ${hovCity.level}`,
          accentColor: '#a855f7',
          description: `Sở hữu chợ riêng [${hovCity.marketName}] và các công trình thành thị.`,
          bullets: [
            { label: 'Ngân quỹ thành', value: `${hovCity.treasuryGold} LT`, color: '#facc15' },
            { label: 'Thuế giao dịch', value: `${hovCity.taxRate}%`, color: '#38bdf8' },
          ],
          hint: 'Nhấn [F] (khi ở gần) hoặc phím [U] để mở bảng Thành Trì & Chợ!',
        },
        e.clientX,
        e.clientY,
        'canvas'
      );
      return;
    }

    // 6. Hub Stations
    if (this.currentZone === 'hub') {
      const st = HUB_STATIONS.find((s) => Math.hypot(wx - s.x, wy - s.y) <= s.radius + 12);
      if (st) {
        this.canvasHoverActive = true;
        showSystemTooltip(
          {
            category: 'ĐẠI THÀNH AN TOÀN',
            title: `${st.icon} ${st.label}`,
            accentColor: '#38bdf8',
            description: st.id === 'portal_open_world'
              ? 'Cổng Truyền Tống đưa ký chủ ra Thế Giới Mở 7 giới vực sinh tồn.'
              : 'Công trình dịch vụ chính tại Đại Thành Thanh Vân.',
            hint: 'Tiến lại gần và nhấn [F] để mở nhanh!',
          },
          e.clientX,
          e.clientY,
          'canvas'
        );
        return;
      }
    }

    if (this.canvasHoverActive) {
      this.canvasHoverActive = false;
      hideSystemTooltip('canvas');
    }
  };

  private onMouseLeaveCanvas = () => {
    if (this.canvasHoverActive) {
      this.canvasHoverActive = false;
      hideSystemTooltip('canvas');
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (e.button === 2 && this.aimingSlot !== null) {
      e.preventDefault();
      this.cancelAim();
      return;
    }
    if (e.button !== 0) return;
    if (useGameStore.getState().activeModal) return;

    const rect = this.canvas.getBoundingClientRect();
    const { x: wx, y: wy } = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);

    if (this.handleWorldInteractClick(wx, wy, false)) return;

    this.mouseDown = true;
    if ((this.attackCd > 0 && this.attackCd <= 0.12) || (this.dashTime > 0 && this.dashTime <= 0.12)) {
      this.inputBuffer = { kind: 'basic_attack', expiresAt: Date.now() + INPUT_BUFFER_WINDOW_MS };
    }
  };

  private onMouseUp = () => {
    this.mouseDown = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.mouseDown = false;
    this.aimingSlot = null;
    this.inputBuffer = null;
  };

  private onTouchStart = (e: TouchEvent) => {
    if (useGameStore.getState().activeModal) return;
    if (e.touches.length === 2) {
      this.pinchStartDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      return;
    }
    if (e.touches.length === 1) {
      const t = e.touches[0];
      const rect = this.canvas.getBoundingClientRect();
      const sx = t.clientX - rect.left;
      const sy = t.clientY - rect.top;
      this.mouseScreenX = sx;
      this.mouseScreenY = sy;
      this.usingMouseAim = false;
      const { x: wx, y: wy } = this.screenToWorld(sx, sy);

      if (this.handleWorldInteractClick(wx, wy, true)) return;
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (useGameStore.getState().activeModal) return;
    if (e.touches.length === 2 && this.pinchStartDist !== null && this.renderer3d && this.renderMode === '3d') {
      e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const diff = this.pinchStartDist - dist;
      if (Math.abs(diff) > 6) {
        this.renderer3d.adjustZoom(diff * 2.2);
        this.pinchStartDist = dist;
      }
    }
  };

  private onTouchEnd = () => {
    this.pinchStartDist = null;
  };

  private onWheel = (e: WheelEvent) => {
    if (useGameStore.getState().activeModal) return;
    if (this.renderMode === '3d' && this.renderer3d) {
      e.preventDefault();
      this.renderer3d.adjustZoom(e.deltaY);
    }
  };

  private onResetSkillCds = () => {
    for (const k of Object.keys(this.skillCooldowns)) this.skillCooldowns[k] = 0;
    this.systemSkillCd = 0;
  };

  private setupListeners() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('vg:reset-skill-cds', this.onResetSkillCds);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mouseleave', this.onMouseLeaveCanvas);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.onTouchEnd);
    this.canvas.addEventListener('touchcancel', this.onTouchEnd);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  public start() {
    this.lastTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.step(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('vg:reset-skill-cds', this.onResetSkillCds);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeaveCanvas);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.onTouchEnd);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer3d?.dispose();
    this.renderer3d = null;
  }

  public beginAimSlot(slot: 0 | 1 | 2 | 3 | 'system') {
    if (useGameStore.getState().activeModal) return;
    this.aimingSlot = slot;
    this.hudTickAccum = 0.1;
  }

  public releaseAimSlot(slot: 0 | 1 | 2 | 3 | 'system') {
    if (this.aimingSlot !== slot) return;
    this.aimingSlot = null;
    this.hudTickAccum = 0.1;
    if (useGameStore.getState().activeModal) return;
    if (slot === 'system') this.tryCastSystemSkill();
    else this.tryCastSlot(slot);
  }

  public cancelAim() {
    if (this.aimingSlot !== null) {
      this.aimingSlot = null;
      this.hudTickAccum = 0.1;
      this.addFloatingText(this.playerX, this.playerY - 38, 'Hủy Ngắm', '#94a3b8', 11);
    }
  }

  public triggerHotbarSkill(idx: 0 | 1 | 2 | 3) {
    this.tryCastSlot(idx);
  }
  public triggerSystemSkill() {
    this.tryCastSystemSkill();
  }
  public triggerCapture() {
    this.tryThrowCaptureOrb();
  }
  public triggerDash() {
    this.tryDash();
  }
  public triggerInteract() {
    this.tryInteract();
  }
  public cycleInteractTarget(): boolean {
    const targets = this.collectInteractTargets();
    if (targets.length <= 1) return false;
    const curIdx = this.selectedInteractId ? targets.findIndex((t) => t.id === this.selectedInteractId) : 0;
    const nextIdx = curIdx >= 0 ? (curIdx + 1) % targets.length : 1;
    const picked = targets[nextIdx];
    this.selectedInteractId = picked.id;
    this.manualInteractSelect = true;
    this.nearbyPrompt = this.formatNearbyPrompt(targets, picked, nextIdx);
    this.hudTickAccum = 0.1;
    this.addFloatingText(this.playerX, this.playerY - 38, `🎯 ${picked.prompt.replace(/^\[F\]\s*/i, '')}`, '#fbbf24', 11);
    return true;
  }
  public adjustZoomBy(delta: number) {
    this.renderer3d?.adjustZoom(delta);
  }
  public setTouchMoveVector(dx: number, dy: number) {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      this.touchMoveX = dx / mag;
      this.touchMoveY = dy / mag;
    } else {
      this.touchMoveX = dx;
      this.touchMoveY = dy;
    }
    this.usingMouseAim = false;
  }
  public setTouchAttackHeld(held: boolean) {
    this.touchAttackHeld = held;
    if (held) {
      this.usingMouseAim = false;
    }
  }
  private findAutoAimTarget(maxRange = 640): { x: number; y: number } | null {
    const store = useGameStore.getState();
    const wb =
      store.worldBoss && store.worldBoss.active && store.worldBoss.zone === this.currentZone
        ? store.worldBoss
        : null;
    let best: { x: number; y: number } | null = null;
    let bestDist = maxRange;

    if (wb) {
      const d = Math.hypot(wb.x - this.playerX, wb.y - this.playerY);
      if (d <= bestDist) {
        bestDist = d;
        best = { x: wb.x, y: wb.y };
      }
    }
    for (const m of this.monsters) {
      if (m.hp <= 0) continue;
      if (m.isDummy && this.currentZone !== 'hub') continue;
      const d = Math.hypot(m.x - this.playerX, m.y - this.playerY);
      if (d <= bestDist) {
        bestDist = d;
        best = { x: m.x, y: m.y };
      }
    }
    return best;
  }
  public castMobileSkill(slot: 0 | 1 | 2 | 3 | 'system') {
    if (useGameStore.getState().activeModal) return;
    this.usingMouseAim = false;
    const tgt = this.findAutoAimTarget(680);
    if (tgt) {
      this.aimAngle = Math.atan2(tgt.y - this.playerY, tgt.x - this.playerX);
      if (this.renderMode === '3d' && this.renderer3d) {
        const scr = this.renderer3d.worldToScreen(tgt.x, 0, tgt.y);
        if (scr.visible) {
          this.mouseScreenX = scr.x;
          this.mouseScreenY = scr.y;
        }
      } else {
        this.mouseScreenX = tgt.x - this.camX;
        this.mouseScreenY = tgt.y - this.camY;
      }
    } else {
      this.aimAngle = this.lastMoveAngle;
      const fx = this.playerX + Math.cos(this.aimAngle) * 200;
      const fy = this.playerY + Math.sin(this.aimAngle) * 200;
      if (this.renderMode === '3d' && this.renderer3d) {
        const scr = this.renderer3d.worldToScreen(fx, 0, fy);
        if (scr.visible) {
          this.mouseScreenX = scr.x;
          this.mouseScreenY = scr.y;
        }
      } else {
        this.mouseScreenX = fx - this.camX;
        this.mouseScreenY = fy - this.camY;
      }
    }
    if (slot === 'system') this.tryCastSystemSkill();
    else this.tryCastSlot(slot);
  }
  public clearAppraisedTarget() {
    this.activeAppraisedId = null;
    this.hudTickAccum = 0.1;
  }

  public triggerAppraisal() {
    const store = useGameStore.getState();
    const char = store.character;
    if (!char || char.isDead || store.activeModal) return;

    const caps = getCharacterCapabilities(char, { bypassAll: store.adminGodMode });
    if (!caps.appraisal.unlocked) {
      store.pushToast('Chưa mở khóa Thẩm Định', caps.appraisal.unlockHint, 'warn');
      return;
    }
    if (this.appraisalCd > 0) {
      this.addFloatingText(this.playerX, this.playerY - 36, `⏳ Thẩm Định ${this.appraisalCd.toFixed(1)}s`, '#94a3b8', 11);
      return;
    }

    const mpCost = store.adminGodMode ? 0 : 5;
    if (char.mp < mpCost) {
      this.addFloatingText(this.playerX, this.playerY - 36, '💧 Không đủ MP (cần 5 MP)', '#38bdf8', 11);
      return;
    }

    const cursorWorld = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
    const wb = store.worldBoss && store.worldBoss.active && store.worldBoss.zone === this.currentZone ? store.worldBoss : null;

    type Candidate =
      | { kind: 'wb'; id: string; x: number; y: number; radius: number; distCursor: number; distPlayer: number }
      | { kind: 'mob'; mob: SimMonster; id: string; x: number; y: number; radius: number; distCursor: number; distPlayer: number };

    const candidates: Candidate[] = [];
    if (wb) {
      candidates.push({
        kind: 'wb',
        id: wb.id,
        x: wb.x,
        y: wb.y,
        radius: wb.radius,
        distCursor: Math.hypot(wb.x - cursorWorld.x, wb.y - cursorWorld.y),
        distPlayer: Math.hypot(wb.x - this.playerX, wb.y - this.playerY),
      });
    }
    for (const m of this.monsters) {
      if (m.hp <= 0 || m.isDummy) continue;
      candidates.push({
        kind: 'mob',
        mob: m,
        id: m.uid,
        x: m.x,
        y: m.y,
        radius: m.radius,
        distCursor: Math.hypot(m.x - cursorWorld.x, m.y - cursorWorld.y),
        distPlayer: Math.hypot(m.x - this.playerX, m.y - this.playerY),
      });
    }

    let picked: Candidate | null = null;
    let bestCursorDist = 250;
    for (const c of candidates) {
      if (c.distCursor <= bestCursorDist + c.radius && c.distPlayer <= 920) {
        bestCursorDist = c.distCursor;
        picked = c;
      }
    }
    if (!picked) {
      let bestPlayerDist = 660;
      for (const c of candidates) {
        if (c.distPlayer < bestPlayerDist) {
          bestPlayerDist = c.distPlayer;
          picked = c;
        }
      }
    }

    if (!picked) {
      this.addFloatingText(this.playerX, this.playerY - 36, '👁️ Không có quái trong tầm Thẩm Định', '#fbbf24', 11);
      return;
    }

    if (mpCost > 0) {
      store.updateCharacter((c) => ({ ...c, mp: Math.max(0, c.mp - mpCost) }));
    }
    this.appraisalCd = 3.5;
    this.appraisedMonsterUids.add(picked.id);
    this.activeAppraisedId = picked.id;
    this.fxList.push({
      id: `appraise_${Date.now()}_${Math.random()}`,
      kind: 'aoe',
      x: picked.x,
      y: picked.y,
      radius: Math.max(46, picked.radius + 45),
      angle: 0,
      color: '#38bdf8',
      life: 0.65,
      maxLife: 0.65,
      damagePerTick: 0,
    });
    sfx.playSystemDing();
    this.addFloatingText(picked.x, picked.y - picked.radius - 22, '👁️ Đã Thẩm Định!', '#38bdf8', 13);
    this.hudTickAccum = 0.1;
  }

  private buildAppraisedTargetSnapshot(): AppraisedTargetInfo | null {
    if (!this.activeAppraisedId) return null;
    const store = useGameStore.getState();
    const now = Date.now();
    const wb = store.worldBoss;
    if (wb && wb.active && wb.zone === this.currentZone && wb.id === this.activeAppraisedId) {
      return {
        id: wb.id,
        name: wb.name,
        rank: wb.rank,
        level: 99,
        isBoss: true,
        isElite: false,
        isWorldBoss: true,
        behavior: 'world_boss',
        hp: Math.round(wb.hp),
        maxHp: Math.round(wb.maxHp),
        atk: wb.atk,
        def: 25,
        captureBaseRate: 0,
        expReward: 0,
        goldReward: [300, 1200],
        color: wb.color || '#f43f5e',
        statuses: [],
        topDamager: wb.topDamagers?.[0]?.name,
      };
    }
    const mob = this.monsters.find((m) => m.uid === this.activeAppraisedId && m.hp > 0);
    if (!mob) {
      this.activeAppraisedId = null;
      return null;
    }
    const statuses: string[] = [];
    if (mob.stunUntil > now) statuses.push('Choáng');
    if (mob.burnUntil > now) statuses.push('Thiêu Đốt');
    if (mob.poisonUntil > now) statuses.push('Trúng Độc');
    if (mob.slowUntil > now) statuses.push('Làm Chậm');
    if (mob.bleedUntil > now) statuses.push('Chảy Máu');
    return {
      id: mob.uid,
      name: mob.name,
      rank: mob.rank,
      level: mob.level,
      isBoss: mob.isBoss,
      isElite: mob.isElite,
      behavior: mob.behavior,
      hp: Math.round(mob.hp),
      maxHp: Math.round(mob.maxHp),
      atk: mob.atk,
      def: mob.def,
      captureBaseRate: mob.captureBaseRate,
      expReward: mob.expReward,
      goldReward: mob.goldReward,
      color: RANK_META[mob.rank]?.color ?? mob.color,
      statuses,
    };
  }

  public cancelManualAction(reason?: string) {
    if (!this.activeManualAction) return;
    this.activeManualAction = null;
    if (reason) {
      this.addFloatingText(this.playerX, this.playerY - 46, reason, '#f59e0b', 11);
    }
    this.hudTickAccum = 0.1;
  }

  private getManualActionSnapshot(): ManualActionState | null {
    const act = this.activeManualAction;
    if (!act) return null;
    const progress01 = Math.max(0, Math.min(1, act.elapsed / Math.max(0.1, act.duration)));
    return {
      kind: act.kind,
      label: act.label,
      progress01,
      remainingSec: Math.max(0, act.duration - act.elapsed),
      totalSec: act.duration,
      cancelOnMove: act.cancelOnMove,
    };
  }

  private isNearHeatSource(): boolean {
    const store = useGameStore.getState();
    const char = store.character;
    const now = Date.now();
    const surv = ensureCalendarSurvival(char?.survival);
    if (surv.campfireActiveUntil > now && Math.hypot(this.playerX - surv.campfireX, this.playerY - surv.campfireY) <= 230) {
      return true;
    }
    const stations = this.getZoneStations();
    return stations.some(
      (st) => (st.id === 'inn' || st.id === 'craft') && Math.hypot(this.playerX - st.x, this.playerY - st.y) <= st.radius + 110
    );
  }

  private startManualAction(kind: ManualActionKind, onComplete: () => void, customLabel?: string) {
    const meta = MANUAL_ACTION_META[kind];
    if (this.activeManualAction) {
      this.addFloatingText(this.playerX, this.playerY - 44, 'Đang bận thao tác khác! [Esc] hủy', '#f59e0b', 11);
      return;
    }
    if (useGameStore.getState().character?.systemState?.isSleeping) {
      useGameStore.getState().toggleSleepMode(false);
    }
    this.activeManualAction = {
      kind,
      label: customLabel ?? meta.label,
      elapsed: 0,
      duration: meta.durationSec,
      cancelOnMove: meta.cancelOnMove,
      onComplete,
    };
    this.hudTickAccum = 0.1;
  }

  public triggerManualSurvivalAction(kind: ManualActionKind) {
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;
    const findFirst = (ids: string[]) => {
      for (const tid of ids) {
        const it = char.inventory.find((i) => i.templateId === tid);
        if (it) return it;
      }
      return null;
    };

    if (kind === 'eat') {
      const it = findFirst(['cooked_meat', 'food_ration', 'pill_tich_coc']);
      if (!it) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Hết lương thực! Nướng thịt hoặc mua tại [M]', '#f43f5e', 11);
        return;
      }
      this.startManualAction('eat', () => {
        useGameStore.getState().useItem(it.uid);
        useGameStore.getState().completeTutorialStep('tut_manual_eat_drink');
      }, `Đang ăn ${it.name}...`);
      return;
    }

    if (kind === 'drink') {
      const it = findFirst(['water_flask', 'pill_tich_coc', 'raw_water_flask']);
      if (!it) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Hết nước uống! Múc nước rồi đun sôi', '#f43f5e', 11);
        return;
      }
      const actionKind = it.templateId === 'raw_water_flask' ? 'drink_raw' : 'drink';
      this.startManualAction(actionKind, () => {
        useGameStore.getState().useItem(it.uid);
        useGameStore.getState().completeTutorialStep('tut_manual_eat_drink');
      }, `Đang uống ${it.name}...`);
      return;
    }

    if (kind === 'bandage') {
      const it = findFirst(['bandage_cloth']);
      if (!it) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Thiếu Vải Băng Sạch!', '#f43f5e', 11);
        return;
      }
      this.startManualAction('bandage', () => {
        useGameStore.getState().useItem(it.uid);
        useGameStore.getState().completeTutorialStep('tut_manual_bandage');
      });
      return;
    }

    if (kind === 'disinfect') {
      const it = findFirst(['alcohol_antiseptic']);
      if (!it) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Thiếu Rượu Thuốc Sát Trùng!', '#f43f5e', 11);
        return;
      }
      this.startManualAction('disinfect', () => {
        useGameStore.getState().useItem(it.uid);
      });
      return;
    }

    if (kind === 'splint') {
      const it = findFirst(['splint_wood']);
      if (!it) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Thiếu Nẹp Gỗ Cố Định!', '#f43f5e', 11);
        return;
      }
      this.startManualAction('splint', () => {
        useGameStore.getState().useItem(it.uid);
      });
      return;
    }

    if (kind === 'heal_potion') {
      const it = findFirst(['pot_hp_medium', 'pot_hp_small', 'pot_dai_hoan']);
      if (!it) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Hết Đan Hồi Huyết!', '#f43f5e', 11);
        return;
      }
      this.startManualAction('heal_potion', () => useGameStore.getState().useItem(it.uid), `Đang uống ${it.name}...`);
      return;
    }

    if (kind === 'mana_potion') {
      const it = findFirst(['pill_tu_khi', 'pot_mp_large', 'pot_mp_medium', 'pot_mp_small']);
      if (!it) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Hết Tụ Linh Đan!', '#f43f5e', 11);
        return;
      }
      this.startManualAction('mana_potion', () => useGameStore.getState().useItem(it.uid), `Đang dùng ${it.name}...`);
      return;
    }

    if (kind === 'detox') {
      const it = findFirst(['pot_detox', 'pill_bach_doc']);
      if (!it) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Hết Thuốc Giải Độc!', '#f43f5e', 11);
        return;
      }
      this.startManualAction('detox', () => useGameStore.getState().useItem(it.uid), `Đang uống ${it.name}...`);
      return;
    }

    if (kind === 'light_campfire') {
      const wood = findFirst(['firewood_bundle', 'mat_linh_moc']);
      if (!wood) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Thiếu Bó Củi Khô! Bấm [Kiếm củi] trước', '#f43f5e', 11);
        return;
      }
      const px = Math.round(this.playerX);
      const py = Math.round(this.playerY);
      this.startManualAction('light_campfire', () => {
        const s = useGameStore.getState();
        s.removeItemFromInventory(wood.uid, 1);
        const now = Date.now();
        s.updateCharacter((c) => {
          const prev = ensureCalendarSurvival(c.survival);
          return {
            ...c,
            stamina: Math.max(0, c.stamina - 6),
            survival: {
              ...prev,
              campfireActiveUntil: now + 120_000,
              campfireX: px,
              campfireY: py,
            },
          };
        });
        sfx.playHarvest();
        useGameStore.getState().completeTutorialStep('tut_campfire_light');
        useGameStore.getState().pushToast('Nhóm Lửa Trại Thành Công', 'Lửa cháy trong 120s. Đứng gần để sưởi ấm, đun nước & nấu thịt!', 'system');
      });
      return;
    }

    if (kind === 'boil_water') {
      if (!this.isNearHeatSource()) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Cần đứng cạnh Lửa Trại hoặc Quán Trọ!', '#f59e0b', 11);
        return;
      }
      const rawW = findFirst(['raw_water_flask', 'mat_nuoc_suoi']);
      if (!rawW) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Không có Nước Suối Chưa Đun! Hãy múc nước', '#f43f5e', 11);
        return;
      }
      this.startManualAction('boil_water', () => {
        const s = useGameStore.getState();
        s.removeItemFromInventory(rawW.uid, 1);
        s.addItemToInventory(createStaticItem('water_flask', 1));
        sfx.playHarvest();
        s.completeTutorialStep('tut_manual_cook');
        s.pushToast('Đun Nước Sạch Xong', 'Nhận +1 Bình Nước Thanh Khiết an toàn để uống!', 'loot');
      });
      return;
    }

    if (kind === 'cook_meat') {
      if (!this.isNearHeatSource()) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Cần đứng cạnh Lửa Trại hoặc Quán Trọ!', '#f59e0b', 11);
        return;
      }
      const meat = findFirst(['mat_yeu_thu_nhuc']);
      if (!meat) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Thiếu Yêu Thú Linh Nhục sống để nướng!', '#f43f5e', 11);
        return;
      }
      this.startManualAction('cook_meat', () => {
        const s = useGameStore.getState();
        s.removeItemFromInventory(meat.uid, 1);
        s.addItemToInventory(createStaticItem('cooked_meat', 1));
        sfx.playHarvest();
        s.completeTutorialStep('tut_manual_cook');
        s.pushToast('Nướng Thịt Chín Xong', 'Nhận +1 Thịt Nướng Nóng Hổi (+48 No, +60 HP)!', 'loot');
      });
      return;
    }

    if (kind === 'collect_water') {
      const nw = findNearestWater(this.layout, this.playerX, this.playerY);
      const nearWell = this.currentZone === 'hub' || Boolean(findSettlementAt(this.layout, this.playerX, this.playerY)) || (nw !== null && nw.distPx <= 150);
      if (!nearWell) {
        this.addFloatingText(this.playerX, this.playerY - 40, 'Cần đứng gần Hồ/Suối hoặc Giếng trong Thành!', '#f59e0b', 11);
        return;
      }
      this.startManualAction('collect_water', () => {
        const s = useGameStore.getState();
        s.addItemToInventory(createStaticItem('raw_water_flask', 1));
        s.updateCharacter((c) => ({ ...c, stamina: Math.max(0, c.stamina - 4) }));
        sfx.playHarvest();
        s.pushToast('Đã Múc Nước', 'Nhận +1 Nước Suối Chưa Đun (hãy đun sôi cạnh lửa trước khi uống!).', 'loot');
      });
      return;
    }

    if (kind === 'forage_wood') {
      this.startManualAction('forage_wood', () => {
        const s = useGameStore.getState();
        s.addItemToInventory(createStaticItem('firewood_bundle', 1));
        s.updateCharacter((c) => ({ ...c, stamina: Math.max(0, c.stamina - 8) }));
        sfx.playHarvest();
        s.pushToast('Đã Nhặt Củi Khô', 'Nhận +1 Bó Củi Khô & Đá Lửa để nhóm trại.', 'loot');
      });
      return;
    }

    if (kind === 'rest_sit') {
      this.startManualAction('rest_sit', () => {
        const s = useGameStore.getState();
        const curDerived = s.derived;
        s.updateCharacter((c) => {
          const prev = ensureCalendarSurvival(c.survival);
          const maxStam = curDerived?.maxStamina ?? 100;
          return {
            ...c,
            stamina: Math.min(maxStam, c.stamina + 40),
            survival: {
              ...prev,
              fatigue: Math.max(0, prev.fatigue - 7),
              pain: Math.max(0, prev.pain - 5),
            },
          };
        });
        sfx.playHarvest();
        if (this.tutorialCombatSwings >= 3) {
          useGameStore.getState().completeTutorialStep('tut_combat_stamina');
        }
        this.addFloatingText(this.playerX, this.playerY - 38, '+40 Thể Lực · Đỡ mệt', '#4cc38a', 12);
      });
    }
  }

  public useQuickSurvivalSlot(slot: 1 | 2 | 3 | 4) {
    const char = useGameStore.getState().character;
    if (slot === 1) {
      const surv = ensureCalendarSurvival(char?.survival);
      if (surv.bleedSeverity > 0 && surv.bandagedUntil <= Date.now() && char?.inventory.some((i) => i.templateId === 'bandage_cloth')) {
        this.triggerManualSurvivalAction('bandage');
      } else {
        this.triggerManualSurvivalAction('heal_potion');
      }
    } else if (slot === 2) {
      this.triggerManualSurvivalAction('mana_potion');
    } else if (slot === 3) {
      const hunger = char?.survival?.hunger ?? 100;
      const thirst = char?.survival?.thirst ?? 100;
      this.triggerManualSurvivalAction(thirst <= hunger ? 'drink' : 'eat');
    } else {
      const surv = ensureCalendarSurvival(char?.survival);
      if (surv.bleedSeverity > 0 && surv.bandagedUntil <= Date.now() && char?.inventory.some((i) => i.templateId === 'bandage_cloth')) {
        this.triggerManualSurvivalAction('bandage');
      } else if (surv.infectionLevel > 0 && char?.inventory.some((i) => i.templateId === 'alcohol_antiseptic')) {
        this.triggerManualSurvivalAction('disinfect');
      } else {
        this.triggerManualSurvivalAction('detox');
      }
    }
  }

  private syncZoneFromStore(force = false) {
    const store = useGameStore.getState();
    const char = store.character;
    if (!char) return;

    const pvp = store.activePvp;
    const pvpKey = pvp ? `${pvp.mode}_${pvp.roomId ?? pvp.opponentName}` : null;

    if (pvp && pvpKey !== this.lastPvpSessionId) {
      this.lastPvpSessionId = pvpKey;
      this.pvpFinished = false;
      this.enterZone('pvp_arena', 1);
      if (pvp.mode === 'live') {
        this.playerX = pvp.side === 'left' ? 220 : 1060;
        this.playerY = 410;
        this.shadowOpp = null;
      } else if (pvp.shadowState) {
        this.playerX = 240;
        this.playerY = 410;
        const oppDerived = computeDerivedStats(pvp.shadowState);
        this.shadowOpp = {
          name: pvp.opponentName,
          x: 1020,
          y: 410,
          aimAngle: Math.PI,
          hp: oppDerived.maxHp,
          maxHp: oppDerived.maxHp,
          cloakColor: pvp.opponentCloakColor,
          shieldUntil: 0,
          state: pvp.shadowState,
          derived: oppDerived,
          attackCd: 0.8,
          skillCd: 1.8,
        };
      }
      return;
    }

    if (!pvp && this.lastPvpSessionId) {
      this.lastPvpSessionId = null;
      this.shadowOpp = null;
    }

    const dung = store.activeDungeon;
    const dungKey = dung ? `${dung.rank}_${dung.runId}` : null;
    if (char.currentZone === 'dungeon' && dung && dungKey !== this.lastDungeonKey) {
      this.lastDungeonKey = dungKey;
      this.enterZone('dungeon', 1);
      return;
    }
    if (char.currentZone !== 'dungeon') {
      this.lastDungeonKey = null;
    }

    if (
      force ||
      char.currentZone !== this.currentZone ||
      store.worldSeed !== this.lastWorldSeed ||
      store.zoneVisit !== this.lastZoneVisit ||
      (char.currentZone === 'rift' && char.riftFloor !== this.currentRiftFloor)
    ) {
      if(this.lastWorldSeed !== store.worldSeed) {
        this.visitedShrines.clear();
        this.harvested.clear();
        this.huntingRounds.clear();
        this.huntingCooldowns.clear();
      }
      this.lastWorldSeed = store.worldSeed;
      this.enterZone(char.currentZone, char.riftFloor);
    }
  }

  private isPlayerInSafeZone(): boolean {
    if (this.currentZone === 'hub') return true;
    if (findSettlementAt(this.layout, this.playerX, this.playerY)) return true;
    const sz = this.layout.starterZone;
    if (!sz) return false;
    return Math.hypot(this.playerX - sz.x, this.playerY - sz.y) <= sz.radius;
  }

  private snapCameraToPlayer() {
    const rect = this.canvas.getBoundingClientRect();
    const viewW = rect.width || window.innerWidth;
    const viewH = rect.height || window.innerHeight;
    this.camX = Math.max(0, Math.min(this.layout.width - viewW, this.playerX - viewW / 2));
    this.camY = Math.max(0, Math.min(this.layout.height - viewH, this.playerY - viewH / 2));
  }

  private enterZone(zone: ZoneId, riftFloor: number) {
    this.currentZone = zone;
    this.currentRiftFloor = riftFloor;
    const store = useGameStore.getState();
    this.lastZoneVisit = store.zoneVisit;
    this.layout = generateZoneLayout(zone, riftFloor, store.worldSeed);
    if(ZONES[zone]?.isOpenWorld) {
      for(const sh of this.layout.shrines) sh.used=this.visitedShrines.has(sh.id);
      for(const node of this.layout.resourceNodes ?? []) node.respawnAt=this.harvested.get(zone+':'+node.id) ?? 0;
    }
    if (store.character) {
      this.hydratePersistedCooldowns(store.character);
    }
    this.playerX = this.layout.spawnX;
    this.playerY = this.layout.spawnY;
    this.snapCameraToPlayer();
    this.monsters = [];
    this.projectiles = [];
    this.fxList = [];
    this.drops = [];
    this.appraisedMonsterUids.clear();
    this.activeAppraisedId = null;
    this.vfx.clear();
    this.aimingSlot = null;
    this.inputBuffer = null;
    this.hitstopTime = 0;
    this.selectedInteractId = null;
    this.manualInteractSelect = false;
    this.bossStunDr.clear();
    this.dungeonWaveCooldown = 0;
    this.hudTickAccum = 0.1;
    this.rebuildActivePets();

    if (zone === 'dungeon') {
      this.spawnDungeonWave(1);
    } else if (zone === 'hub') {
      // Spawn Training Dummy!
      this.monsters.push({
        uid: 'hub_dummy',
        speciesId: 'dummy',
        name: 'Cọc Gỗ Thử Kiếm',
        level: 1,
        rank: 'F',
        isBoss: false,
        isElite: false,
        isDummy: true,
        x: ZONES.hub.width / 2,
        y: ZONES.hub.height / 2 + 600,
        vx: 0,
        vy: 0,
        radius: 26,
        hp: 999999,
        maxHp: 999999,
        atk: 0,
        def: 5,
        speed: 0,
        color: '#94a3b8',
        behavior: 'chaser',
        captureBaseRate: 0,
        expReward: 0,
        goldReward: [0, 0],
        attackTimer: 999,
        chargeTelegraph: 0,
        chargeAngle: 0,
        burnUntil: 0,
        slowUntil: 0,
        poisonUntil: 0,
        stunUntil: 0,
        bleedUntil: 0,
        hitFlash: 0,
      });
    } else if (ZONES[zone]?.isOpenWorld) {
      this.spawnTimer = 0;
      const capName = this.layout.settlements?.[0]?.name ?? 'Đại Thành';
      this.addFloatingText(this.playerX, this.playerY - 45, `🏰 ${capName} (An Toàn)`, '#4ade80', 15);
      const realm = getRealmForZone(zone);
      if (realm === 'ma_gioi' || realm === 'thien_gioi') {
        store.progressStory('enter_realm', 1, realm);
      }
      if (this.layout.settlements?.[0]) {
        const capId = this.layout.settlements[0].id;
        if (!store.character?.discoveredSettlements?.includes(capId)) {
          store.updateCharacter((c) => ({
            ...c,
            discoveredSettlements: Array.from(new Set([...(c.discoveredSettlements ?? []), capId])),
          }));
        }
      }
    } else if (zone !== 'pvp_arena') {
      const initialCount = zone === 'rift' ? 8 : 7;
      for (let i = 0; i < initialCount; i++) {
        this.spawnMonster(false);
      }
      if (zone === 'rift' || Math.random() < 0.7) {
        this.spawnMonster(true); // Boss!
      }
    }
  }

  private spawnDungeonWave(wave: number) {
    const store = useGameStore.getState();
    const dung = store.activeDungeon;
    if (!dung) return;
    const dDef = DUNGEON_MAP[dung.rank];
    if (!dDef) return;

    this.addFloatingText(
      this.playerX,
      this.playerY - 45,
      wave >= dDef.waves ? `👹 BOSS DUNGEON ${dung.rank}!` : `⚔️ ẢI ${wave}/${dDef.waves}`,
      dDef.accentColor,
      18
    );

    const mobCount = wave === 1 ? 5 : wave === 2 ? 7 : 3;
    for (let i = 0; i < mobCount; i++) {
      const spId = dDef.mobSpeciesIds[i % dDef.mobSpeciesIds.length];
      const sp = MONSTER_MAP[spId] ?? MONSTERS[0];
      const maxHp = Math.round(sp.maxHp * dung.enemyHpMult);
      this.monsters.push({
        uid: `dmob_${Date.now()}_${i}`,
        speciesId: sp.id,
        name: sp.name,
        level: dDef.minLevel,
        rank: dung.rank,
        isBoss: false,
        isElite: wave === 2 && i === 0,
        x: 680 + Math.random() * 760,
        y: 180 + Math.random() * 740,
        vx: 0,
        vy: 0,
        radius: sp.radius,
        hp: maxHp,
        maxHp,
        atk: Math.round(sp.atk * dung.enemyAtkMult),
        def: sp.def,
        speed: sp.speed,
        color: sp.color,
        behavior: sp.behavior,
        captureBaseRate: sp.captureBaseRate,
        expReward: Math.round(sp.expReward * 1.15),
        goldReward: [Math.round(sp.goldReward[0] * 1.2), Math.round(sp.goldReward[1] * 1.2)],
        attackTimer: 1 + Math.random(),
        chargeTelegraph: 0,
        chargeAngle: 0,
        burnUntil: 0,
        slowUntil: 0,
        poisonUntil: 0,
        stunUntil: 0,
        bleedUntil: 0,
        hitFlash: 0,
      });
    }

    if (wave >= dDef.waves) {
      const bossSp = MONSTER_MAP[dDef.bossSpeciesId] ?? MONSTERS[3];
      const bossHp = Math.round(Math.max(420, bossSp.maxHp * 1.65) * dung.enemyHpMult);
      this.monsters.push({
        uid: `dboss_${Date.now()}`,
        speciesId: bossSp.id,
        name: dDef.bossNameOverride ?? bossSp.name,
        level: dDef.minLevel + 2,
        rank: dung.rank,
        isBoss: true,
        isElite: true,
        x: 1220,
        y: 550,
        vx: 0,
        vy: 0,
        radius: Math.max(36, bossSp.radius),
        hp: bossHp,
        maxHp: bossHp,
        atk: Math.round(Math.max(22, bossSp.atk * 1.25) * dung.enemyAtkMult),
        def: bossSp.def + 6,
        speed: Math.max(95, bossSp.speed),
        color: dDef.accentColor,
        behavior: 'boss',
        captureBaseRate: bossSp.captureBaseRate,
        expReward: Math.round(dDef.rewardExp * 0.4),
        goldReward: [Math.round(dDef.rewardGold * 0.2), Math.round(dDef.rewardGold * 0.35)],
        attackTimer: 1.2,
        chargeTelegraph: 0,
        chargeAngle: 0,
        burnUntil: 0,
        slowUntil: 0,
        poisonUntil: 0,
        stunUntil: 0,
        bleedUntil: 0,
        hitFlash: 0,
      });
    }
  }

  private rebuildActivePets() {
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;

    this.allies = this.allies.filter((a) => a.kind !== 'pet');
    const activePets = char.pets.filter((p) => p.active).slice(0, derived.maxActivePets);
    activePets.forEach((p, idx) => {
      const hp = Math.round(p.maxHp * derived.petPowerMult);
      this.allies.push({
        uid: p.uid,
        kind: 'pet',
        name: p.name,
        x: this.playerX + (idx % 2 === 0 ? -42 : 42),
        y: this.playerY + 35,
        hp,
        maxHp: hp,
        atk: Math.round(p.atk * derived.petPowerMult),
        speed: p.speed,
        radius: 14,
        color: p.color,
        life: -1,
        attackCd: 0.4,
      });
    });
  }

  private spawnMonster(forceBoss: boolean) {
    const zonePool = MONSTERS.filter((m) =>
      this.currentZone === 'rift' ? m.zone === 'rift' || !m.isBoss : m.zone === this.currentZone
    );
    const candidates = forceBoss
      ? zonePool.filter((m) => m.isBoss)
      : zonePool.filter((m) => !m.isBoss);

    const species =
      candidates[Math.floor(Math.random() * candidates.length)] ??
      MONSTERS[Math.floor(Math.random() * MONSTERS.length)];

    const store = useGameStore.getState();
    const mods = store.riftModifiers;
    const floorScale = this.currentZone === 'rift' ? 1 + (this.currentRiftFloor - 1) * 0.28 : 1;
    let hpMult = floorScale;
    let atkMult = floorScale;
    let spdMult = 1;
    if (this.currentZone === 'rift') {
      for (const mod of mods) {
        if (mod.enemyHpMult) hpMult *= mod.enemyHpMult;
        if (mod.enemyAtkMult) atkMult *= mod.enemyAtkMult;
        if (mod.speedMult) spdMult *= mod.speedMult;
      }
    }

    let x = 400 + Math.random() * (this.layout.width - 520);
    let y = 160 + Math.random() * (this.layout.height - 320);
    if (Math.hypot(x - this.playerX, y - this.playerY) < 280) {
      x = Math.min(this.layout.width - 140, this.playerX + 420);
    }

    const riftRank: RankTier =
      this.currentRiftFloor >= 12
        ? 'SSS'
        : this.currentRiftFloor >= 9
          ? 'S'
          : this.currentRiftFloor >= 7
            ? 'A'
            : this.currentRiftFloor >= 5
              ? 'B'
              : this.currentRiftFloor >= 3
                ? 'C'
                : 'D';

    const maxHp = Math.round(species.maxHp * hpMult);
    this.monsters.push({
      uid: `mob_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      speciesId: species.id,
      name: species.name,
      level: Math.max(1, this.currentRiftFloor * 2),
      rank: species.isBoss ? (RANK_ORDER.indexOf(riftRank) < 3 ? 'B' : riftRank) : riftRank,
      isBoss: Boolean(species.isBoss),
      isElite: Boolean(species.isElite),
      x,
      y,
      vx: 0,
      vy: 0,
      radius: species.radius,
      hp: maxHp,
      maxHp,
      atk: Math.round(species.atk * atkMult),
      def: species.def,
      speed: Math.round(species.speed * spdMult),
      color: species.color,
      behavior: species.behavior,
      captureBaseRate: species.captureBaseRate,
      expReward: Math.round(species.expReward * floorScale),
      goldReward: [Math.round(species.goldReward[0] * floorScale), Math.round(species.goldReward[1] * floorScale)],
      attackTimer: 1 + Math.random(),
      chargeTelegraph: 0,
      chargeAngle: 0,
      burnUntil: 0,
      slowUntil: 0,
      poisonUntil: 0,
      stunUntil: 0,
      bleedUntil: 0,
      hitFlash: 0,
    });
  }

  private pickSpeciesForOpenWorld(rank: RankTier, forceBoss: boolean, terrain: TerrainKind | null, rng: () => number): MonsterSpecies {
    const realm = getRealmForZone(this.currentZone);
    let pool: MonsterSpecies[];

    if (this.currentZone === 'open_world') {
      const targetZones: ZoneId[] =
        rank === 'F' || rank === 'D'
          ? ['forest', 'urban_ruins', 'desert_waste']
          : rank === 'C' || rank === 'B'
            ? ['poison_swamp', 'volcano', 'glacier', 'deep_ocean', 'thunder_plains']
            : ['demon_realm', 'heaven_realm', 'sword_grave', 'ghost_nether', 'sky_islands', 'chaos_abyss'];
      pool = MONSTERS.filter((m) => (targetZones as string[]).includes(m.zone));
    } else {
      const direct = MONSTERS.filter((m) => m.zone === this.currentZone);
      const sameRealm = MONSTERS.filter((m) => m.realm === realm);
      pool = direct.length >= 3 ? direct : [...direct, ...sameRealm];
    }

    if (terrain) {
      const terrainMatched = pool.filter((m) => m.terrains?.includes(terrain));
      if (terrainMatched.length > 0) pool = terrainMatched;
    }
    if (pool.length === 0) pool = MONSTERS;

    const filtered = forceBoss ? pool.filter((m) => m.isBoss) : pool.filter((m) => !m.isBoss);
    const list = filtered.length > 0 ? filtered : pool;
    return pick(rng, list) ?? MONSTERS[0];
  }

  private spawnOpenWorldMonsterAt(x: number, y: number, forceBoss = false, huntingId?: string) {
    const sz = this.layout.starterZone;
    if (!sz) return;
    if (findSettlementAt(this.layout, x, y)) return;
    const dist = Math.hypot(x - sz.x, y - sz.y);
    if (dist < sz.radius + 70) return;

    const terrain = getTerrainAt(this.layout, x, y);
    const onRoad = isPointOnRoad(this.layout, x, y);
    const baseThreat = ZONES[this.currentZone]?.baseThreat ?? 1;
    const threat = computeDistanceThreat(dist, sz.maxCornerDist, baseThreat);
    const rng = huntingId ? rollFor(huntingId, this.huntingRounds.get(huntingId) ?? 0) : Math.random;
    const isBoss = forceBoss || (threat.rank !== 'F' && rng() < threat.bossChance);
    const isElite = !isBoss && rng() < threat.eliteChance;
    const species = this.pickSpeciesForOpenWorld(threat.rank, isBoss, terrain, rng);
    const [trait, hpScale, atkScale, speedScale] = huntingId && !isBoss && rng() < .52
      ? pick(rng, traits) : ['',1,1,1] as const;

    const char = useGameStore.getState().character;
    const isNight = isNightTime(char?.survival?.worldTimeMinutes);
    const nightAtkMult = isNight ? 1.45 : 1;
    const nightHpMult = isNight ? 1.3 : 1;
    const offRoadHpMult = onRoad ? 0.94 : 1.18;

    const promoteHpMult = (isBoss && !species.isBoss ? 2.5 : isElite && !species.isElite ? 1.55 : 1) * offRoadHpMult * nightHpMult;
    const promoteAtkMult = (isBoss && !species.isBoss ? 1.5 : isElite && !species.isElite ? 1.3 : 1) * nightAtkMult;
    const promoteRewardMult = (isBoss && !species.isBoss ? 2.4 : isElite && !species.isElite ? 1.55 : 1) * (isNight ? 1.25 : 1);

    const maxHp = Math.max(30, Math.round(species.maxHp * threat.hpMult * promoteHpMult * hpScale));
    const rankIdx = RANK_ORDER.indexOf(threat.rank);

    this.monsters.push({
      uid: huntingId ?? `owmob_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      speciesId: species.id,
      name: species.name + (isBoss && !species.isBoss ? ' [Thủ Lĩnh]' : isElite && !species.isElite ? ' [Tinh Anh]' : '')
        + (trait ? ' · '+trait : ''),
      level: threat.monsterLevel,
      rank: threat.rank,
      isBoss,
      isElite,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: isBoss ? Math.max(36, species.radius) : isElite ? Math.max(24, species.radius) : species.radius,
      hp: maxHp,
      maxHp,
      atk: Math.max(5, Math.round(species.atk * threat.atkMult * promoteAtkMult * atkScale)),
      def: Math.max(2, Math.round(species.def * threat.defMult)),
      speed: Math.min(210, Math.round(species.speed * speedScale * (1 + rankIdx * 0.035))),
      color: species.color,
      behavior: isBoss ? 'boss' : species.behavior,
      captureBaseRate: Math.max(0.08, species.captureBaseRate - rankIdx * 0.035),
      expReward: Math.max(12, Math.round(species.expReward * threat.rewardMult * promoteRewardMult)),
      goldReward: [
        Math.max(8, Math.round(species.goldReward[0] * threat.rewardMult * promoteRewardMult)),
        Math.max(15, Math.round(species.goldReward[1] * threat.rewardMult * promoteRewardMult)),
      ],
      attackTimer: 0.9 + Math.random(),
      chargeTelegraph: 0,
      chargeAngle: 0,
      burnUntil: 0,
      slowUntil: 0,
      poisonUntil: 0,
      stunUntil: 0,
      bleedUntil: 0,
      hitFlash: 0,
    });
  }

  private pruneHuntingCooldowns(now = Date.now()) {
    for (const [key, expiry] of this.huntingCooldowns) {
      if (expiry <= now) this.huntingCooldowns.delete(key);
    }
  }

  private evaluateHuntingSpots(now = Date.now()): HuntingSpotEvaluation[] {
    this.pruneHuntingCooldowns(now);
    const spots = this.layout.huntingSpots ?? [];
    const active = new Set(this.monsters.filter((m) => m.hp > 0).map((m) => m.uid));
    const atCap = this.monsters.length >= 36;
    const result: HuntingSpotEvaluation[] = [];

    for (let i = 0; i < spots.length; i++) {
      const p = spots[i];
      const key = `hunt_${this.lastWorldSeed}_${this.currentZone}_${i}`;
      const distance = Math.hypot(p.x - this.playerX, p.y - this.playerY);
      const cooldownUntil = this.huntingCooldowns.get(key) ?? 0;
      const cooldownRemainingMs = Math.max(0, cooldownUntil - now);

      let status: HuntingSpotStatus;
      if (active.has(key)) {
        status = 'alive';
      } else if (cooldownRemainingMs > 0) {
        status = 'cooldown';
      } else if (distance > 1550) {
        status = 'approach_to_spawn';
      } else if (distance < 360) {
        status = 'too_close_empty';
      } else if (atCap) {
        status = 'cap_reached';
      } else {
        status = 'spawnable_now';
      }

      result.push({
        index: i,
        key,
        x: p.x,
        y: p.y,
        boss: p.boss,
        distance,
        status,
        cooldownRemainingMs,
      });
    }
    return result;
  }

  private updateHuntingSpots() {
    const now = Date.now();
    this.monsters = this.monsters.filter(
      (m) => !m.uid.startsWith('hunt_') || Math.hypot(m.x - this.playerX, m.y - this.playerY) < 2250
    );
    const evaluated = this.evaluateHuntingSpots(now);
    for (const spot of evaluated) {
      if (this.monsters.length >= 36) break;
      if (spot.status !== 'spawnable_now') continue;
      this.spawnOpenWorldMonsterAt(spot.x, spot.y, spot.boss, spot.key);
    }
  }

  private hydratePersistedCooldowns(char: CharacterState): void {
    if (this.hydratedCooldownCharId === char.id) return;
    this.hydratedCooldownCharId = char.id;
    const now = Date.now();
    const hc = char.homeCooldowns;
    if (!hc) return;
    if (typeof hc.nextTeaAt === 'number' && hc.nextTeaAt > now) {
      this.nextTea = hc.nextTeaAt;
    }
    if (typeof hc.nextRestAt === 'number' && hc.nextRestAt > now) {
      this.nextHomeRest = hc.nextRestAt;
    }
    if (hc.huntingCooldowns) {
      for (const [k, expiry] of Object.entries(hc.huntingCooldowns)) {
        if (typeof expiry === 'number' && expiry > now) {
          this.huntingCooldowns.set(k, expiry);
        }
      }
    }
  }

  private syncPersistedCooldowns(now = Date.now()): void {
    this.pruneHuntingCooldowns(now);
    const store = useGameStore.getState();
    if (!store.character) return;
    const huntingCooldowns: Record<string, number> = {};
    for (const [k, expiry] of this.huntingCooldowns) {
      if (expiry > now) huntingCooldowns[k] = expiry;
    }
    store.updateCharacter((c) => ({
      ...c,
      homeCooldowns: {
        ...(this.nextTea > now ? { nextTeaAt: this.nextTea } : {}),
        ...(this.nextHomeRest > now ? { nextRestAt: this.nextHomeRest } : {}),
        huntingCooldowns,
      },
    }));
  }

  private syncAudioAtmosphere(
    zone: ZoneId,
    worldMin: number,
    isSleeping: boolean,
    weather: string | undefined,
    season: string
  ): void {
    const store = useGameStore.getState();
    const night = isNightTime(worldMin);
    const hasBoss =
      zone === 'dungeon' ||
      Boolean(store.worldBoss?.active && store.worldBoss.zone === zone) ||
      this.monsters.some((m) => m.isBoss && Math.hypot(m.x - this.playerX, m.y - this.playerY) < 780);
    const inCombat = this.monsters.some(
      (m) => !m.isDummy && Math.hypot(m.x - this.playerX, m.y - this.playerY) < 580
    );

    if (isSleeping) {
      sfx.setBgmState('SLEEP');
    } else if (hasBoss) {
      sfx.setBgmState('BOSS');
    } else if (inCombat) {
      sfx.setBgmState('COMBAT');
    } else if (zone === 'hub') {
      sfx.setBgmState(night ? 'HUB_NIGHT' : 'HUB_DAY');
    } else {
      sfx.setBgmState('EXPLORE_CALM');
    }

    if (weather === 'Linh Vũ' && zone !== 'dungeon' && zone !== 'rift') {
      sfx.setAmbiencePreset('RAIN');
    } else if (season === 'winter' || zone === 'glacier') {
      sfx.setAmbiencePreset('WINTER');
    } else if (zone === 'volcano' || zone === 'demon_realm') {
      sfx.setAmbiencePreset('VOLCANO');
    } else if (zone === 'hub') {
      sfx.setAmbiencePreset(night ? 'HUB_NIGHT' : 'HUB_DAY');
    } else if (zone === 'deep_ocean') {
      sfx.setAmbiencePreset('STREAM');
    } else {
      sfx.setAmbiencePreset(night ? 'FOREST_NIGHT' : 'FOREST_DAY');
    }
  }

  private retireMonster(m: SimMonster) {
    if (m.uid.startsWith('hunt_')) {
      this.huntingRounds.set(m.uid, (this.huntingRounds.get(m.uid) ?? 0) + 1);
      this.huntingCooldowns.set(m.uid, Date.now() + (m.isBoss ? 600_000 : 180_000));
      this.syncPersistedCooldowns();
    }
    this.bossStunDr.delete(m.uid);
    this.monsters = this.monsters.filter((other) => other.uid !== m.uid);
  }

  private triggerHitstop(durationSec: number) {
    this.hitstopTime = Math.max(this.hitstopTime, Math.min(0.11, durationSec));
  }

  private processInputBuffer(now: number, char: CharacterState) {
    const buf = this.inputBuffer;
    if (!buf) return;
    if (now > buf.expiresAt) {
      this.inputBuffer = null;
      return;
    }
    if (buf.kind === 'dash') {
      if (this.dashCd <= 0) {
        this.inputBuffer = null;
        this.tryDash();
      }
      return;
    }
    if (this.dashTime > 0) return;
    if (buf.kind === 'skill') {
      if (buf.slot === 'system') {
        if (this.systemSkillCd <= 0) {
          this.inputBuffer = null;
          this.tryCastSystemSkill();
        }
      } else {
        const skillId = char.equippedSkills[buf.slot];
        if (!skillId || (this.skillCooldowns[skillId] ?? 0) <= 0) {
          this.inputBuffer = null;
          this.tryCastSlot(buf.slot);
        }
      }
      return;
    }
    if (buf.kind === 'basic_attack' && this.attackCd <= 0) {
      this.inputBuffer = null;
      this.performBasicAttack();
    }
  }
  private step(dt: number) {
    this.lastDt = dt;
    this.syncZoneFromStore();
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;

    const now = Date.now();

    // Admin instant coordinate teleport
    if (store.pendingTeleportCoords && store.authUser?.role === 'admin') {
      const tp = store.pendingTeleportCoords;
      this.playerX = Math.max(40, Math.min(this.layout.width - 40, tp.x));
      this.playerY = Math.max(40, Math.min(this.layout.height - 40, tp.y));
      store.clearPendingTeleport();
      this.addFloatingText(this.playerX, this.playerY - 35, '⚡ ADMIN TELEPORT!', '#facc15', 14);
    }

    // Update camera
    const rect = this.canvas.getBoundingClientRect();
    const viewW = rect.width || window.innerWidth;
    const viewH = rect.height || window.innerHeight;
    const targetCamX = Math.max(0, Math.min(this.layout.width - viewW, this.playerX - viewW / 2));
    const targetCamY = Math.max(0, Math.min(this.layout.height - viewH, this.playerY - viewH / 2));
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 10);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 10);

    // Aim angle toward mouse world pos OR smart auto-aim on mobile touch
    if (this.touchAttackHeld) {
      const tgt = this.findAutoAimTarget(640);
      this.aimAngle = tgt ? Math.atan2(tgt.y - this.playerY, tgt.x - this.playerX) : this.lastMoveAngle;
    } else if (this.usingMouseAim) {
      const { x: worldMouseX, y: worldMouseY } = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
      this.aimAngle = Math.atan2(worldMouseY - this.playerY, worldMouseX - this.playerX);
    } else {
      const tgt = this.findAutoAimTarget(520);
      this.aimAngle = tgt ? Math.atan2(tgt.y - this.playerY, tgt.x - this.playerX) : this.lastMoveAngle;
    }

    // Cooldowns & VFX / Animation timers (HUD & cooldowns keep ticking during hitstop)
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.captureCd = Math.max(0, this.captureCd - dt);
    this.appraisalCd = Math.max(0, this.appraisalCd - dt);
    this.systemSkillCd = Math.max(0, this.systemSkillCd - dt);
    for (const k of Object.keys(this.skillCooldowns)) {
      this.skillCooldowns[k] = Math.max(0, this.skillCooldowns[k] - dt);
    }
    if (this.activeManualAction) {
      if (store.activeModal) {
        this.activeManualAction = null;
      } else {
        this.activeManualAction.elapsed += dt;
        if (this.activeManualAction.elapsed >= this.activeManualAction.duration) {
          const doneCb = this.activeManualAction.onComplete;
          this.activeManualAction = null;
          doneCb();
          this.hudTickAccum = 0.1;
        }
      }
    }
    const inHitstop = this.hitstopTime > 0;
    if (inHitstop) {
      this.hitstopTime = Math.max(0, this.hitstopTime - dt);
    }
    this.lastSimDt = inHitstop ? 0 : dt;
    if (!inHitstop) {
      this.attackSwing = Math.max(0, this.attackSwing - dt * 4.5);
    }
    this.vfx.update(dt);
    this.vfx.emitAmbient(this.currentZone, this.camX, this.camY, viewW, viewH, dt);

    // Relic Carrier safe-zone lock check
    if (store.relicCarrierUntil > 0) {
      if (now > store.relicCarrierUntil || this.isPlayerInSafeZone()) {
        store.completeRelicSafeReturn();
      }
    }

    // Caravan Escort cart movement + ambush + completion check
    const car = store.caravan;
    if (car?.active) {
      if (!this.caravanActiveLast) {
        this.caravanCartX = this.playerX - 45;
        this.caravanCartY = this.playerY + 25;
        this.caravanActiveLast = true;
        this.caravanAmbushTimer = 11;
      }
      const cdx = this.playerX - this.caravanCartX;
      const cdy = this.playerY - this.caravanCartY;
      const cDist = Math.hypot(cdx, cdy);
      if (cDist > 58 && cDist < 650) {
        const pullSpd = Math.min(240, derived.moveSpeed * 0.95);
        this.caravanCartX += (cdx / cDist) * pullSpd * dt;
        this.caravanCartY += (cdy / cDist) * pullSpd * dt;
      }
      if (this.currentZone === car.targetZone && Math.hypot(this.playerX - car.targetX, this.playerY - car.targetY) <= 185) {
        this.caravanActiveLast = false;
        store.completeCaravanMission();
      } else if (ZONES[this.currentZone]?.isOpenWorld && !this.isPlayerInSafeZone()) {
        this.caravanAmbushTimer -= dt;
        if (this.caravanAmbushTimer <= 0) {
          this.caravanAmbushTimer = 14;
          const ambX = this.caravanCartX + (Math.random() - 0.5) * 260;
          const ambY = this.caravanCartY + (Math.random() - 0.5) * 260;
          this.spawnOpenWorldMonsterAt(ambX, ambY, false);
          this.addFloatingText(this.caravanCartX, this.caravanCartY - 36, '⚠️ Đạo Tặc Phục Kích Xe Tiêu!', '#fb923c', 12);
        }
        // Any enemy touching cart chips HP
        for (const m of this.monsters) {
          if (Math.hypot(m.x - this.caravanCartX, m.y - this.caravanCartY) <= m.radius + 26) {
            store.damageCaravanCart(Math.round(m.atk * 0.25 * dt * 2));
          }
        }
      }
    } else {
      this.caravanActiveLast = false;
    }

    // Stardew Valley 10-minute clock progression (7 real sec = +10 in-game min, pauses in modals)
    if (!store.activeModal && !store.offlineSleepReport && !store.daySummaryReport && !char.isDead) {
      this.stardewTickAccum += dt;
      if (this.stardewTickAccum >= STARDEW_REAL_SEC_PER_10_MIN) {
        this.stardewTickAccum -= STARDEW_REAL_SEC_PER_10_MIN;
        const latestChar = useGameStore.getState().character ?? char;
        const curSurv = ensureCalendarSurvival(latestChar.survival);
        const nextMin = curSurv.worldTimeMinutes + 10;
        if (nextMin >= STARDEW_PASSOUT_MIN) {
          this.stardewTickAccum = 0;
          const isSleeping = Boolean(latestChar.systemState?.isSleeping);
          store.advanceToNextDay(isSleeping ? 'afk_sleep' : 'passout', !this.isPlayerInSafeZone());
        } else {
          store.updateCharacter((c) => ({
            ...c,
            survival: {
              ...ensureCalendarSurvival(c.survival),
              worldTimeMinutes: nextMin,
            },
          }));
          if (!latestChar.systemState?.isSleeping) {
            if (nextMin === STARDEW_LATE_WARN_MIN) {
              sfx.playMidnightChime();
              store.pushToast(
                '🌙 Đã Nửa Đêm (00:00)!',
                'Trời đã rất khuya — hãy đi ngủ trước 02:00 để không bị kiệt sức ngất xỉu!',
                'warn'
              );
            } else if (nextMin === STARDEW_URGENT_WARN_MIN) {
              sfx.playUrgentHeartbeat();
              store.pushToast(
                '💤 Sắp Kiệt Sức (01:00 ĐÊM)!',
                'Còn 1 giờ nữa tới 02:00! Về thành hoặc bấm Qua Đêm ngay!',
                'warn'
              );
            }
          }
        }
      }
    }

    // Periodic farm, idle cultivation & System Debuff ticks
    this.timeLoopReviveCd = Math.max(0, this.timeLoopReviveCd - dt);
    this.farmTickTimer += dt;
    if (this.farmTickTimer >= 1) {
      this.farmTickTimer = 0;
      store.tickFarmPlots();
      const sNow = ensureCalendarSurvival(char.survival);
      this.syncAudioAtmosphere(
        this.currentZone,
        sNow.worldTimeMinutes,
        Boolean(char.systemState?.isSleeping),
        char.farm?.weather,
        sNow.season
      );

      // Idle Max System passive points & HP/MP regen + Survival loop (hunger, thirst, day/night, terrain hazards)
      const inSafe = this.isPlayerInSafeZone();
      const settled = findSettlementAt(this.layout, this.playerX, this.playerY);
      if (settled && ZONES[this.currentZone]?.isOpenWorld) {
        if (!char.discoveredSettlements?.includes(settled.id)) {
          store.updateCharacter((c) => ({
            ...c,
            discoveredSettlements: Array.from(new Set([...(c.discoveredSettlements ?? []), settled.id])),
          }));
          store.pushToast(
            `🏰 Khám Phá Thành Trì Mới!`,
            `Đã đặt chân tới ${settled.name} (${settled.tier === 'capital' ? 'Đại Thành' : settled.tier === 'town' ? 'Thị Trấn' : 'Tiền Đồn'}).`,
            'system'
          );
          if (settled.tier !== 'capital') {
            store.progressStory('visit_settlement', 1);
          }
          store.progressGuildQuests('visit_settlement', 1, this.currentZone);
        }
      }

      const isSleeping = Boolean(char.systemState?.isSleeping);
      const cheatCfg = getSystemCheatConfig(char.systemId);
      const curSurv = ensureCalendarSurvival(char.survival);
      const seasonMeta = SEASON_META[curSurv.season];
      const isNightNow = isNightTime(curSurv.worldTimeMinutes);
      const hpRegen = inSafe
        ? derived.hpRegen * 3.5
        : isSleeping
          ? Math.max(3, Math.round(derived.maxHp * 0.032))
          : 0;
      const mpRegen = inSafe
        ? derived.mpRegen * 3.5
        : isSleeping
          ? Math.max(3, Math.round(derived.maxMp * 0.045))
          : derived.mpRegen * 0.25;
      const idleGain = char.systemId === 'idle_max' ? (isSleeping ? 8 : 4) : isSleeping ? 2 : 0;
      this.lastIdleSec++;

      // Combat System Debuffs (scaled by System Version v1.0->v5.0)
      const debuffScale = getDebuffScale(char.systemState.systemVersion ?? 1);
      const sysDef = SYSTEM_MAP[char.systemId];
      let debuffHpLoss = 0;
      let debuffGoldLoss = 0;

      if (debuffScale > 0 && sysDef && !inSafe && !isSleeping) {
        for (const db of sysDef.debuffs) {
          if (db.standStillDrain && this.idleMoveSec >= 3) {
            debuffHpLoss += Math.max(2, Math.round(derived.maxHp * 0.03 * debuffScale));
            this.addFloatingText(this.playerX, this.playerY - 45, '⚠️ Giao Trễ!', '#f43f5e', 11);
          }
          if (db.combatDotPct) {
            debuffHpLoss += Math.max(1, Math.round(derived.maxHp * db.combatDotPct * debuffScale));
          }
          if (db.debtTickGold) {
            this.debtTickTimer += 1;
            if (this.debtTickTimer >= 15) {
              this.debtTickTimer = 0;
              const fee = Math.max(1, Math.round(db.debtTickGold * debuffScale));
              if (char.gold >= fee) {
                debuffGoldLoss += fee;
                this.addFloatingText(this.playerX, this.playerY - 45, `💸 Thu Lãi -${fee} LT`, '#fb7185', 11);
              } else {
                debuffHpLoss += Math.round(derived.maxHp * 0.06 * debuffScale);
                this.addFloatingText(this.playerX, this.playerY - 45, '💸 Hết tiền! Trừ Máu!', '#f43f5e', 11);
              }
            }
          }
        }
      }
      this.idleMoveSec += 1;

      // Survival Hunger / Thirst / Environmental Hazards
      const realmDef = REALMS[getRealmForZone(this.currentZone)];
      const raceDef = RACES[char.raceId ?? 'human'];
      const raceImmune = new Set(raceDef?.survivalBonuses.immuneAilments ?? []);
      const isGodMode = Boolean(store.adminGodMode && store.authUser?.role === 'admin');
      const nowMs = Date.now();
      const noHungerCheat = isGodMode || (char.systemState?.cheatNoHungerUntil ?? 0) > nowMs;
      const activeAilments = (curSurv.ailments ?? []).filter(
        (a) => a.expiresAt > nowMs && !raceImmune.has(a.kind)
      );
      const isImmune =
        isGodMode ||
        noHungerCheat ||
        (char.buffs ?? []).some((b) => (b.ailmentImmuneUntil ?? 0) > nowMs && b.expiresAt > nowMs);

      let nextHunger = curSurv.hunger;
      let nextThirst = curSurv.thirst;
      let nextBleed = curSurv.bleedSeverity;
      let nextInfection = curSurv.infectionLevel;
      let nextPain = curSurv.pain;
      let nextFatigue = curSurv.fatigue;
      const nearCampfire =
        curSurv.campfireActiveUntil > nowMs &&
        Math.hypot(this.playerX - curSurv.campfireX, this.playerY - curSurv.campfireY) <= 230;
      const tutorialDone = isTutorialFinished(char.tutorial);
      const isBandagedNow = curSurv.bandagedUntil > nowMs;

      if (noHungerCheat) {
        nextHunger = 100;
        nextThirst = 100;
        nextBleed = 0;
        nextInfection = 0;
        nextPain = 0;
        nextFatigue = 0;
      } else if (isSleeping) {
        nextHunger = Math.max(0, nextHunger - 0.08);
        nextThirst = Math.max(0, nextThirst - 0.1);
        nextFatigue = Math.max(0, nextFatigue - 3.5);
        nextPain = Math.max(0, nextPain - 0.6);
      } else if (inSafe) {
        const safeMult = tutorialDone ? 1 : 0.45;
        nextHunger = Math.max(0, nextHunger - 0.14 * safeMult);
        nextThirst = Math.max(0, nextThirst - 0.18 * safeMult);
        nextFatigue = Math.min(100, nextFatigue + (isNightNow ? 0.55 : 0.24) * safeMult);
      } else if (ZONES[this.currentZone]?.isOpenWorld || this.currentZone === 'rift') {
        const hungerMult = raceDef?.survivalBonuses.hungerDrainMult ?? 1;
        const thirstMult = raceDef?.survivalBonuses.thirstDrainMult ?? 1;
        const nightDrain = isNightNow ? 1.4 : 1;
        nextHunger = Math.max(0, nextHunger - (this.isMoving ? 0.78 : 0.42) * hungerMult * nightDrain);
        nextThirst = Math.max(0, nextThirst - 0.96 * realmDef.thirstRateMult * thirstMult * seasonMeta.thirstMult * nightDrain);
        nextFatigue = Math.min(100, nextFatigue + (isNightNow ? 0.75 : 0.34) * (this.isMoving ? 1.25 : 0.9));
        if (nextHunger <= 15) {
          debuffHpLoss += Math.max(3, Math.round(derived.maxHp * 0.038));
          if (this.lastIdleSec % 4 === 0) this.addFloatingText(this.playerX, this.playerY - 48, 'Đói Lả! Cần ăn gấp', '#f59e0b', 11);
        }
        if (nextThirst <= 15) {
          debuffHpLoss += Math.max(3, Math.round(derived.maxHp * 0.045));
          if (this.lastIdleSec % 4 === 0) this.addFloatingText(this.playerX, this.playerY - 58, 'Cạn Nước! Cần uống gấp', '#38bdf8', 11);
        }

        const terrain = getTerrainAt(this.layout, this.playerX, this.playerY);
        if (terrain && !isImmune && !isPointOnRoad(this.layout, this.playerX, this.playerY)) {
          const hazard = TERRAIN_META[terrain].hazard;
          if (hazard && !raceImmune.has(hazard) && Math.random() < (isNightNow ? 0.22 : 0.15)) {
            if (!activeAilments.some((a) => a.kind === hazard)) {
              activeAilments.push({ kind: hazard, expiresAt: nowMs + 16000 });
              this.addFloatingText(this.playerX, this.playerY - 44, `Nhiễm ${hazard.toUpperCase()}!`, '#f43f5e', 12);
            }
          }
        }
      }

      if (!noHungerCheat && nextBleed > 0) {
        if (isBandagedNow) {
          nextBleed = Math.max(0, nextBleed - 0.35);
        } else {
          const starterTutProtected = !tutorialDone && nextBleed <= 14 && char.hp <= derived.maxHp * 0.75;
          if (!starterTutProtected) {
            debuffHpLoss += Math.max(1, Math.round(derived.maxHp * Math.min(0.055, nextBleed * 0.0008)));
            if (this.lastIdleSec % 4 === 0) {
              this.addFloatingText(this.playerX, this.playerY - 52, 'Đang chảy máu! Bấm [Băng bó]', '#e5484d', 11);
            }
          }
          if (!inSafe && Math.random() < 0.18) {
            nextInfection = Math.min(100, nextInfection + 2.5);
          }
        }
      }

      if (!noHungerCheat && nextInfection > 0) {
        if (nextInfection >= 40) {
          debuffHpLoss += Math.max(2, Math.round(derived.maxHp * 0.02));
          nextPain = Math.min(100, nextPain + 0.8);
        }
      }

      if (!noHungerCheat && nextPain > 0 && (isBandagedNow || nearCampfire || inSafe)) {
        nextPain = Math.max(0, nextPain - 0.5);
      }

      const rawBodyTemp = 37 + realmDef.tempBias + SEASON_META[curSurv.season].tempBias - (isNightNow ? 1.4 : 0);
      const nextBodyTemp = nearCampfire ? rawBodyTemp * 0.35 + 37.2 * 0.65 : rawBodyTemp;
      if (nearCampfire) {
        const chillIdx = activeAilments.findIndex((a) => a.kind === 'chill');
        if (chillIdx >= 0) activeAilments.splice(chillIdx, 1);
      }

      // Active survival ailments DOT
      if (!inSafe && !isImmune && activeAilments.length > 0) {
        for (const ail of activeAilments) {
          if (ail.kind !== 'chill') {
            debuffHpLoss += Math.max(3, Math.round(derived.maxHp * 0.028));
          }
        }
      }

      // In-game Sleep Mode Cheat EXP & Gold per second!
      let sleepExpTick = 0;
      let sleepGoldTick = 0;
      let sleepStatTick: keyof CharacterState['permBonusStats'] | null = null;
      if (isSleeping) {
        const lvlScale = 1 + (char.level - 1) * 0.22;
        if (cheatCfg.archetype === 'sleep_level') {
          sleepExpTick = Math.max(4, Math.round((cheatCfg.sleepExpPerMin / 60) * lvlScale));
          sleepGoldTick = Math.max(1, Math.round((cheatCfg.sleepGoldPerMin / 60) * lvlScale));
          if ((char.systemState?.totalSleepSec ?? 0) % 15 === 14) {
            const keys: Array<keyof CharacterState['permBonusStats']> = ['atk', 'int', 'vit', 'agi', 'spi'];
            sleepStatTick = keys[Math.floor(Math.random() * keys.length)];
          }
          if (this.lastIdleSec % 2 === 0) {
            this.addFloatingText(
              this.playerX,
              this.playerY - 48,
              `🛌 +${sleepExpTick * 2} EXP • +${sleepGoldTick * 2} LT`,
              '#fde047',
              12
            );
          }
        } else if (inSafe) {
          sleepExpTick = Math.max(1, Math.round(1.5 * lvlScale));
        }
      }

      const staminaDelta = isSleeping ? 16 : this.isMoving ? 0 : this.activeManualAction?.kind === 'rest_sit' ? 10 : 3.5;

      store.updateCharacter((c) => {
        const latestSurv = ensureCalendarSurvival(c.survival);
        const { level, exp, expToNext, gainedLevels } = applyExpGain(c.level, c.exp, c.expToNext, sleepExpTick);
        if (gainedLevels > 0) {
          sfx.playLevelUp();
          this.vfx.emitLevelUpAura(this.playerX, this.playerY);
          store.pushToast(
            `🛌 NẰM NGỦ ĐỘT PHÁ CẤP ${level}!`,
            `+${gainedLevels * 5} Điểm Tự Do! Mở [I] để cộng điểm.`,
            'system'
          );
        }
        const nextPerm = sleepStatTick
          ? { ...c.permBonusStats, [sleepStatTick]: (c.permBonusStats[sleepStatTick] ?? 0) + 1 }
          : c.permBonusStats;

        return {
          ...c,
          level,
          exp,
          expToNext,
          unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5,
          skillPoints: (c.skillPoints ?? 0) + gainedLevels,
          permBonusStats: nextPerm,
          gold: Math.max(0, c.gold - debuffGoldLoss + sleepGoldTick),
          hp: isGodMode ? derived.maxHp : Math.max(1, Math.min(derived.maxHp, c.hp + hpRegen - debuffHpLoss)),
          mp: isGodMode ? derived.maxMp : Math.min(derived.maxMp, c.mp + mpRegen),
          stamina: isGodMode ? derived.maxStamina : Math.min(derived.maxStamina, c.stamina + staminaDelta),
          survival: {
            ...latestSurv,
            hunger: Number(nextHunger.toFixed(1)),
            thirst: Number(nextThirst.toFixed(1)),
            bodyTemp: Number(nextBodyTemp.toFixed(1)),
            bleedSeverity: Number(nextBleed.toFixed(1)),
            infectionLevel: Number(nextInfection.toFixed(1)),
            pain: Number(nextPain.toFixed(1)),
            fatigue: Number(nextFatigue.toFixed(1)),
            ailments: isImmune ? [] : activeAilments,
          },
          systemState: {
            ...c.systemState,
            idlePoints: (c.systemState.idlePoints ?? 0) + idleGain,
            totalSleepSec: isSleeping ? (c.systemState.totalSleepSec ?? 0) + 1 : c.systemState.totalSleepSec,
            lastActiveAt: this.lastIdleSec % 5 === 0 ? nowMs : c.systemState.lastActiveAt,
          },
        };
      });
    }

    // Chat Group & God Choice ambient events
    if (char.systemId === 'chat_group') {
      this.chatGroupTimer -= dt;
      if (this.chatGroupTimer <= 0) {
        this.chatGroupTimer = 32;
        const entry = generateChatGroupEntry(true);
        store.updateCharacter((c) => ({
          ...c,
          systemState: {
            ...c.systemState,
            chatGroupFeed: [entry, ...c.systemState.chatGroupFeed].slice(0, 12),
          },
        }));
        store.pushToast('Vạn Giới Chat Group!', `${entry.sender} vừa phát Lì Xì! Mở [H] để giật!`, 'system');
      }
    }
    if (char.systemId === 'god_choice' && !char.systemState.pendingGodChoice) {
      this.godChoiceTimer -= dt;
      if (this.godChoiceTimer <= 0) {
        this.godChoiceTimer = 42;
        store.updateCharacter((c) => ({
          ...c,
          systemState: { ...c.systemState, pendingGodChoice: generateGodChoice() },
        }));
        store.pushToast('Đinh! Thần Cấp Lựa Chọn!', 'Có sự kiện định mệnh mới — nhấn [H] để chọn!', 'system');
      }
    }

    // Movement & buffered actions (frozen briefly during hitstop impact frames)
    this.isMoving = false;
    if (store.activeModal) {
      if (this.aimingSlot !== null) this.aimingSlot = null;
      this.inputBuffer = null;
    }
    if (!inHitstop && !store.activeModal) {
      let mx = 0;
      let my = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
      if (mx === 0 && my === 0 && (Math.abs(this.touchMoveX) > 0.08 || Math.abs(this.touchMoveY) > 0.08)) {
        mx = this.touchMoveX;
        my = this.touchMoveY;
      }

      if (this.dashTime > 0) {
        this.dashTime = Math.max(0, this.dashTime - dt);
        this.isMoving = true;
        this.walkPhase += dt * 18;
        const dashSpd = derived.moveSpeed * 2.85;
        this.movePlayer(Math.cos(this.dashAngle) * dashSpd * dt, Math.sin(this.dashAngle) * dashSpd * dt);
        this.dashAfterimageTimer -= dt;
        if (this.dashAfterimageTimer <= 0) {
          this.dashAfterimageTimer = 0.028;
          this.vfx.addAfterimage(
            this.playerX,
            this.playerY,
            this.aimAngle,
            char.avatar.cloakColor,
            char.avatar.auraColor,
            this.walkPhase
          );
        }
      } else if (mx !== 0 || my !== 0) {
        if (this.activeManualAction?.cancelOnMove) {
          this.cancelManualAction('Hủy thao tác do di chuyển');
        }
        if (char.systemState?.isSleeping) store.toggleSleepMode(false);
        this.isMoving = true;
        this.walkPhase += dt * 11;
        this.lastMoveAngle = Math.atan2(my, mx);
        const len = Math.max(1, Math.hypot(mx, my));
        const riftSpeedBoost =
          this.currentZone === 'rift'
            ? store.riftModifiers.reduce((acc, m) => acc * (m.speedMult ?? 1), 1)
            : 1;
        const roadBoost = isPointOnRoad(this.layout, this.playerX, this.playerY) ? 1.12 : 1;
        const carry = computeCarryWeight(char);
        const curSurvMove = ensureCalendarSurvival(char.survival);
        const stamMult = char.stamina <= 15 ? 0.72 : 1;
        const loadMult = carry.overloaded ? 0.75 : 1;
        const fatigueMult = curSurvMove.fatigue >= 75 ? 0.8 : 1;
        const painMult = curSurvMove.pain >= 60 ? 0.78 : 1;
        const spd = derived.moveSpeed * riftSpeedBoost * roadBoost * stamMult * loadMult * fatigueMult * painMult;
        this.movePlayer((mx / len) * spd * dt, (my / len) * spd * dt);
        this.idleMoveSec = 0;
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = 0.36;
          const terrain = getTerrainAt(this.layout, this.playerX, this.playerY);
          const surface =
            terrain === 'water' || this.currentZone === 'deep_ocean'
              ? 'water'
              : terrain === 'glacier' || this.currentZone === 'glacier'
                ? 'snow'
                : terrain === 'swamp'
                  ? 'mud'
                  : this.currentZone === 'hub' || roadBoost > 1 || findSettlementAt(this.layout, this.playerX, this.playerY)
                    ? 'stone'
                    : 'grass';
          sfx.playFootstep(surface);
        }
      }

      this.processInputBuffer(now, char);

      if ((this.mouseDown || this.touchAttackHeld) && this.dashTime <= 0 && this.attackCd <= 0) {
        this.performBasicAttack();
      }
    }

    // Hub presence sync
    this.lastHubSync += dt;
    if (this.lastHubSync >= 0.25 && !store.activePvp) {
      this.lastHubSync = 0;
      wsClient.send({
        type: 'hub:move',
        zone: this.currentZone,
        x: this.playerX,
        y: this.playerY,
        professions: char.unlockedProfessions ?? [],
      });
    }

    // Nearby prompt check
    this.updateNearbyPrompt();

    if (!inHitstop) {
      // Monster spawn in combat maps or Dungeon wave progression
      if (this.currentZone === 'dungeon') {
        const dung = store.activeDungeon;
        if (dung && !dung.cleared && this.monsters.length === 0) {
          if (dung.wave < dung.totalWaves) {
            this.dungeonWaveCooldown += dt;
            if (this.dungeonWaveCooldown >= 1.1) {
              this.dungeonWaveCooldown = 0;
              store.advanceDungeonWave();
              this.spawnDungeonWave(dung.wave + 1);
            }
          } else if (!this.layout.shrines.some((s) => s.kind === 'dungeon_chest')) {
            this.layout.shrines.push({
              id: `dung_chest_${Date.now()}`,
              x: 820,
              y: 550,
              radius: 40,
              used: false,
              kind: 'dungeon_chest',
              label: `🧰 Mở Rương Kho Báu ${dung.rank} [F]`,
            });
            sfx.playSystemDing();
            this.addFloatingText(820, 490, '🧰 RƯƠNG KHO BÁU ĐÃ XUẤT HIỆN!', '#fde047', 17);
          }
        }
      } else if (ZONES[this.currentZone]?.isOpenWorld) {
        this.spawnTimer += dt;
        // Stream existing camps as the player travels. Respawn time is per defeated creature.
        if (this.spawnTimer >= 0.75) {
          this.spawnTimer = 0;
          this.updateHuntingSpots();
        }
      } else if (this.currentZone !== 'hub' && this.currentZone !== 'pvp_arena') {
        this.spawnTimer += dt;
        if (this.spawnTimer >= 4.5 && this.monsters.length < 11) {
          this.spawnTimer = 0;
          this.spawnMonster(false);
        }
      }

      this.updateAllies(dt, now);
      this.updateMonsters(dt, now);
      this.updateShadowPvp(dt, now);
      this.updateProjectiles(dt, now);
      this.updateFx(dt, now);
      this.updateDrops(dt);
    }
    this.updateFloatingTexts(dt);

    // Sync live PvP telemetry
    if (store.activePvp?.mode === 'live' && store.activePvp.roomId) {
      this.pvpSyncTimer += dt;
      if (this.pvpSyncTimer >= 0.08) {
        this.pvpSyncTimer = 0;
        wsClient.send({
          type: 'pvp:state',
          roomId: store.activePvp.roomId,
          x: this.playerX,
          y: this.playerY,
          vx: 0,
          vy: 0,
          aimAngle: this.aimAngle,
          hp: char.hp,
          maxHp: derived.maxHp,
          mp: char.mp,
        });
      }
    }

    // Emit HUD cooldown & Open-World danger telemetry every 0.1s
    this.hudTickAccum += dt;
    if (this.onHudTick && this.hudTickAccum >= 0.1) {
      this.hudTickAccum = 0;
      const curTerr = getTerrainAt(this.layout, this.playerX, this.playerY);
      const nearestWater = findNearestWater(this.layout, this.playerX, this.playerY);
      const fishLoc = evaluateFishingLocation({
        zone: this.currentZone,
        terrain: curTerr,
        nearWaterNode: Boolean(nearestWater?.isWaterNode && nearestWater.distPx <= 55),
        nearWaterPatchDist: nearestWater && !nearestWater.isWaterNode ? nearestWater.distPx : undefined,
        nearestWaterLabel: nearestWater?.label,
        nearestWaterDistM: nearestWater?.distM,
        nearestWaterX: nearestWater?.x,
        nearestWaterY: nearestWater?.y,
      });
      const fishSig = `${fishLoc.canFish}|${fishLoc.waterKind}|${fishLoc.locationLabel}|${fishLoc.allowedSpotIds.join(',')}|${Math.round((fishLoc.nearestWaterDistM ?? -1) / 5)}`;
      if (fishSig !== this.lastFishingLocSig) {
        this.lastFishingLocSig = fishSig;
        useGameStore.getState().setFishingLocation(fishLoc);
      }

      const eq = char.equippedSkills;
      const sz = this.layout.starterZone;
      let worldInfo: NonNullable<Parameters<NonNullable<GameEngine['onHudTick']>>[0]['worldInfo']> | null = null;
      if (sz) {
        const dist = Math.hypot(this.playerX - sz.x, this.playerY - sz.y);
        const threat = computeDistanceThreat(dist, sz.maxCornerDist, ZONES[this.currentZone]?.baseThreat ?? 1);
        const settled = findSettlementAt(this.layout, this.playerX, this.playerY);
        const terr = getTerrainAt(this.layout, this.playerX, this.playerY);
        const onRoad = isPointOnRoad(this.layout, this.playerX, this.playerY);
        const realmDef = REALMS[getRealmForZone(this.currentZone)];
        worldInfo = {
          inSafeZone: Boolean(settled) || threat.isSafe,
          distanceMeters: threat.distanceMeters,
          dangerRank: threat.rank,
          dangerLabel: threat.label,
          dangerColor: threat.color,
          suggestedLevel: threat.monsterLevel,
          playerX: Math.round(this.playerX),
          playerY: Math.round(this.playerY),
          starterX: sz.x,
          starterY: sz.y,
          realmName: `${realmDef.icon} ${realmDef.name}`,
          terrainLabel: terr ? `${TERRAIN_META[terr].icon} ${TERRAIN_META[terr].label}` : null,
          settlementName: settled ? `${settled.tier === 'capital' ? '🏰' : settled.tier === 'town' ? '🏘️' : '⛺'} ${settled.name}` : null,
          onRoad,
        };
      }
      const aimName =
        this.aimingSlot === 'system'
          ? SYSTEM_MAP[char.systemId]?.activeSkillName ?? 'Hệ Thống'
          : this.aimingSlot !== null
            ? SKILL_MAP[eq[this.aimingSlot]]?.name ?? null
            : null;
      this.onHudTick({
        skillCds: [
          this.skillCooldowns[eq[0]] ?? 0,
          this.skillCooldowns[eq[1]] ?? 0,
          this.skillCooldowns[eq[2]] ?? 0,
          this.skillCooldowns[eq[3]] ?? 0,
        ],
        systemCd: this.systemSkillCd,
        dashCd: this.dashCd,
        captureCd: this.captureCd,
        appraisalCd: this.appraisalCd,
        aimingSlot: this.aimingSlot,
        aimingLabel: aimName,
        nearbyPrompt: this.nearbyPrompt,
        manualAction: this.getManualActionSnapshot(),
        appraisedTarget: this.buildAppraisedTargetSnapshot(),
        playerPos: { x: Math.round(this.playerX), y: Math.round(this.playerY) },
        worldInfo,
      });
    }
  }

  private movePlayer(dx: number, dy: number) {
    let nx = Math.max(24, Math.min(this.layout.width - 24, this.playerX + dx));
    let ny = Math.max(24, Math.min(this.layout.height - 24, this.playerY + dy));

    const store = useGameStore.getState();
    const char = store.character;
    const isGod = Boolean(store.adminGodMode && store.authUser?.role === 'admin');
    if (char && !isGod && !isTutorialFinished(char.tutorial) && this.currentZone === 'open_world') {
      const origin = this.layout.settlements?.[0] ?? this.layout.starterZone;
      if (origin) {
        const maxR = STARTER_SAFE_RADIUS - 36;
        const rx = nx - origin.x;
        const ry = ny - origin.y;
        const dist = Math.hypot(rx, ry);
        if (dist > maxR && dist > 0) {
          nx = origin.x + (rx / dist) * maxR;
          ny = origin.y + (ry / dist) * maxR;
          const now = Date.now();
          if (now - this.lastTutorialBoundaryToastAt > 2600) {
            this.lastTutorialBoundaryToastAt = now;
            const claimed = char.tutorial?.claimedIds?.length ?? 0;
            this.addFloatingText(this.playerX, this.playerY - 46, `Khóa ngoài thành (${claimed}/${TUTORIAL_QUESTS.length})`, '#d4a853', 12);
            store.pushToast(
              'Khóa Tự Do Khám Phá',
              `Hoàn thành đủ ${TUTORIAL_QUESTS.length} bước Hướng Dẫn Tân Thủ mới được ra ngoài hoang dã!`,
              'warn'
            );
          }
        }
      }
    }

    if (!this.collidesObstacle(nx, this.playerY, 16)) this.playerX = nx;
    if (!this.collidesObstacle(this.playerX, ny, 16)) this.playerY = ny;
  }

  private collidesObstacle(x: number, y: number, r: number): boolean {
    for (const ob of this.layout.obstacles) {
      if (x + r > ob.x && x - r < ob.x + ob.w && y + r > ob.y && y - r < ob.y + ob.h) {
        return true;
      }
    }
    return false;
  }

  private findNearbyInteractPeer() {
    const store = useGameStore.getState();
    const selfId = store.character?.id;
    if (!selfId) return null;
    for (const peer of store.onlinePlayers) {
      if (peer.charId === selfId || peer.zone !== this.currentZone) continue;
      if (Math.hypot(this.playerX - peer.x, this.playerY - peer.y) > 120) continue;
      const profs = peer.unlockedProfessions ?? [];
      if (profs.length > 0 || peer.level >= 10) {
        return { peer, primaryProf: profs[0] };
      }
    }
    return null;
  }

  private interactPet(pet: NonNullable<ZoneLayout['pets']>[number]) {
    const now = Date.now();
    if (now >= pet.happyUntil) {
      pet.happyUntil = now + 2400;
      const p = petPosition(pet, now);
      this.addFloatingText(
        p.x,
        p.y - 24,
        '♥ ' + pet.name + (pet.kind === 'cat' ? ' kêu rừ rừ' : ' vẫy đuôi'),
        '#fda4af',
        13
      );
    }
  }

  private executeStation(st: { id: string; label: string; x: number; y: number }) {
    const store = useGameStore.getState();
    store.completeTutorialStep('tut_npc_loot');
    if (st.id === 'hub') store.travelToZone('hub', undefined, { fromPortal: true });
    else if (st.id === 'portal_open_world') store.travelToZone('open_world', undefined, { fromPortal: true });
    else if (st.id === 'portal_forest') store.travelToZone('forest', undefined, { fromPortal: true });
    else if (st.id === 'portal_volcano') store.travelToZone('volcano', undefined, { fromPortal: true });
    else if (st.id === 'portal_glacier') store.travelToZone('glacier', undefined, { fromPortal: true });
    else if (st.id === 'inn') this.eatAtInn(st.label);
    else if (st.id === 'home') this.enterHouse(st.label, st);
    else if (st.id === 'mentor') store.openMentorModal('skills');
    else store.setActiveModal(st.id as Parameters<typeof store.setActiveModal>[0]);
  }

  private getZoneStations(): Array<{
    id: string;
    label: string;
    icon: string;
    x: number;
    y: number;
    radius: number;
    settlementName?: string;
    interactPad: number;
  }> {
    if (this.currentZone === 'hub') {
      return HUB_STATIONS.filter((st) => st.id !== 'dummy').map((st) => ({
        id: st.id,
        label: st.label,
        icon: st.icon,
        x: st.x,
        y: st.y,
        radius: st.radius,
        interactPad: 32,
      }));
    }
    if (this.currentZone === 'pvp_arena') return [];
    if (this.layout.settlements) {
      return this.layout.settlements.flatMap((stl) =>
        stl.stations.map((st) => ({
          id: st.id,
          label: st.label,
          icon: st.icon,
          x: st.x,
          y: st.y,
          radius: st.radius,
          settlementName: stl.name,
          interactPad: 30,
        }))
      );
    }
    if (this.layout.starterZone) {
      return this.layout.starterZone.stations.map((st) => ({
        id: st.id,
        label: st.label,
        icon: st.icon,
        x: st.x,
        y: st.y,
        radius: st.radius,
        interactPad: 30,
      }));
    }
    return [];
  }

  private handleWorldInteractClick(wx: number, wy: number, isTouch: boolean): boolean {
    const doorClickR = isTouch ? 58 : 52;
    const door = this.layout.homes?.find((d) => Math.hypot(d.x - wx, d.y - wy) <= doorClickR);
    if (door) {
      const inRange = Math.abs(door.x - this.playerX) < 46 && Math.hypot(door.x - this.playerX, door.y - this.playerY) < 46;
      if (inRange) {
        this.selectedInteractId = `door:${door.x}:${door.y}`;
        this.manualInteractSelect = false;
        this.enterHouse('Nhà dân', door);
        this.updateNearbyPrompt();
      } else {
        this.addFloatingText(door.x, door.y - 26, '🏠 Tiến lại gần cửa nhà để vào', '#fbbf24', 11);
      }
      return true;
    }

    const stationClickPad = isTouch ? 26 : 20;
    const stationRangeBonus = isTouch ? 12 : 4;
    const stations = this.getZoneStations();
    const clickedStation = stations.find((st) => Math.hypot(wx - st.x, wy - st.y) <= st.radius + stationClickPad);
    if (clickedStation) {
      const distPlayer = Math.hypot(this.playerX - clickedStation.x, this.playerY - clickedStation.y);
      if (distPlayer <= clickedStation.radius + clickedStation.interactPad + stationRangeBonus) {
        this.selectedInteractId = `station:${clickedStation.id}:${clickedStation.x}:${clickedStation.y}`;
        this.manualInteractSelect = false;
        this.executeStation(clickedStation);
        this.updateNearbyPrompt();
      } else {
        const cleanName = clickedStation.label.replace(/\s*\[[A-Z]+\]/g, '');
        this.addFloatingText(clickedStation.x, clickedStation.y - 28, `Tiến lại gần ${cleanName} để mở`, '#fbbf24', 11);
      }
      return true;
    }

    const now = Date.now();
    const petClickR = isTouch ? 40 : 34;
    const clickedPet = this.layout.pets?.find((pet) => {
      const p = petPosition(pet, now);
      return Math.hypot(wx - p.x, wy - p.y) <= petClickR;
    });
    if (clickedPet) {
      const p = petPosition(clickedPet, now);
      const inRange =
        Math.abs(clickedPet.x - this.playerX) <= 70 &&
        Math.abs(clickedPet.y - this.playerY) <= 60 &&
        Math.hypot(p.x - this.playerX, p.y - this.playerY) <= 39;
      if (inRange) {
        this.selectedInteractId = `pet:${clickedPet.x}:${clickedPet.y}:${clickedPet.name}`;
        this.manualInteractSelect = false;
        this.interactPet(clickedPet);
        this.updateNearbyPrompt();
      } else {
        this.addFloatingText(p.x, p.y - 24, `🐾 Tiến lại gần ${clickedPet.name}`, '#fda4af', 11);
      }
      return true;
    }

    return false;
  }

  private eatAtInn(label: string) {
    const store = useGameStore.getState();
    const now = Date.now();
    const name = label.replace(' [F]', '');
    const survival = store.character?.survival;
    if (!survival || (survival.hunger >= 100 && survival.thirst >= 100)) {
      store.pushToast(name, 'Bạn đang no và đủ nước. Hãy ghé lại sau chuyến đi!');
      return;
    }
    if (this.nextMeal > now) {
      store.pushToast(name, `Bếp đang nấu. Còn ${Math.ceil((this.nextMeal - now) / 1000)} giây nữa.`);
      return;
    }
    this.nextMeal = now + 90000;
    store.updateCharacter((c) => ({
      ...c,
      survival: {
        ...survival,
        hunger: Math.min(100, survival.hunger + 35),
        thirst: Math.min(100, survival.thirst + 25),
      },
    }));
    store.pushToast(name, 'Một phần cơm nóng và trà miễn phí · +35 độ no · +25 nước');
  }

  private collectInteractTargets(): InteractTarget[] {
    const targets: InteractTarget[] = [];
    const store = useGameStore.getState();
    const char = store.character;
    const now = Date.now();

    // 1. Doors (prioritized above wandering pets)
    for (const door of this.layout.homes ?? []) {
      const dist = Math.hypot(door.x - this.playerX, door.y - this.playerY);
      if (Math.abs(door.x - this.playerX) < 46 && dist < 46) {
        targets.push({
          id: `door:${door.x}:${door.y}`,
          prompt: '[F] 🏠 Vào nhà · Nghỉ chân và hỏi đường',
          priority: 1,
          dist,
          execute: () => this.enterHouse('Nhà dân', door),
        });
      }
    }

    // 2. Hub / Settlement / StarterZone service stations
    for (const st of this.getZoneStations()) {
      const dist = Math.hypot(this.playerX - st.x, this.playerY - st.y);
      if (dist <= st.radius + st.interactPad) {
        const unlocked = char ? canAccessModal(char, st.id, store.adminGodMode).allowed : true;
        const cleanLabel = st.label.replace(/\s*\[[A-Z]+\]/g, '').replace(' [E]', '').replace(' [F]', '');
        const suffix = st.settlementName ? ` (${st.settlementName})` : '';
        const prompt = unlocked
          ? `[F] ${st.icon} ${cleanLabel}${suffix}`
          : this.currentZone === 'hub'
            ? `🔒 ${st.label} (Chưa mở khóa — mua tại Chợ)`
            : `🔒 ${st.icon} ${cleanLabel}${suffix} — Mua tại [M]`;
        targets.push({
          id: `station:${st.id}:${st.x}:${st.y}`,
          prompt,
          priority: 2,
          dist,
          execute: () => this.executeStation(st),
        });
      }
    }

    // 2b. Dropped ground loot (Project Zomboid style: must press [F] manually)
    const nearbyDrops = this.drops.filter((d) => Math.hypot(d.x - this.playerX, d.y - this.playerY) <= 95);
    if (nearbyDrops.length > 0) {
      const closestDist = Math.min(...nearbyDrops.map((d) => Math.hypot(d.x - this.playerX, d.y - this.playerY)));
      targets.push({
        id: 'drops:loot_nearby',
        prompt: `[F] Cúi nhặt chiến lợi phẩm (${nearbyDrops.length} món)`,
        priority: 2,
        dist: closestDist,
        execute: () => {
          this.startManualAction('loot_drop', () => {
            const s = useGameStore.getState();
            const remaining: SimDrop[] = [];
            let goldTotal = 0;
            let soulTotal = 0;
            for (const d of this.drops) {
              if (Math.hypot(d.x - this.playerX, d.y - this.playerY) <= 105) {
                if (d.kind === 'gold') goldTotal += d.value;
                else if (d.kind === 'soul') soulTotal += d.value;
              } else {
                remaining.push(d);
              }
            }
            this.drops = remaining;
            if (goldTotal > 0) {
              const gained = s.grantGold(goldTotal, 'Nhặt Linh Thạch thủ công');
              this.addFloatingText(this.playerX, this.playerY - 24, `+${gained} LT`, '#facc15', 13);
              sfx.playTrade();
            }
            if (soulTotal > 0) {
              s.updateCharacter((c) => ({
                ...c,
                systemState: { ...c.systemState, devourEssence: (c.systemState.devourEssence ?? 0) + soulTotal },
              }));
              this.addFloatingText(this.playerX, this.playerY - 36, `+${soulTotal} Tinh Hồn`, '#c084fc', 12);
            }
            s.completeTutorialStep('tut_npc_loot');
          });
        },
      });
    }

    const canFish = char ? getCharacterCapabilities(char, { bypassAll: store.adminGodMode }).fishing.unlocked : false;

    if (this.currentZone !== 'hub' && this.currentZone !== 'pvp_arena') {
      // 3. World Relic Event
      const ev = store.worldEvent;
      if (ev && !ev.claimedByCharId && ev.zone === this.currentZone) {
        const dist = Math.hypot(this.playerX - ev.x, this.playerY - ev.y);
        if (dist <= 58) {
          targets.push({
            id: `world_event:${ev.id}`,
            prompt: `[F] ✨ Thu Thập Dị Bảo [${ev.relicRank}] ${ev.relicName}`,
            priority: 3,
            dist,
            execute: () => {
              if (!store.character) return;
              const charId = store.character.id;
              api
                .claimWorldEvent(ev.id, charId)
                .then((res) => {
                  store.addItemToInventory(res.item);
                  store.setWorldEvent(res.event);
                  store.setRelicCarrier(60_000);
                  sfx.playLevelUp();
                  store.pushToast(
                    '✨ Đoạt Dị Bảo Sự Kiện!',
                    `Nhận [${res.item.name}]! Chạy về Thành Trì trong 60s để khóa (+300 LT)!`,
                    'loot'
                  );
                })
                .catch((err) => {
                  store.pushToast('Chậm tay rồi!', err instanceof Error ? err.message : 'Bảo vật đã có người nhặt!', 'warn');
                  api.getCurrentWorldEvent().then((r) => store.setWorldEvent(r.current)).catch(() => {});
                });
            },
          });
        }
      }

      // 4. Player City
      const nearCity = store.worldCities.find(
        (c) => !c.isAutonomous && c.zone === this.currentZone && Math.hypot(this.playerX - c.x, this.playerY - c.y) <= 220 + (c.buildings?.walls ?? 1) * 24
      );
      if (nearCity) {
        targets.push({
          id: `city:${nearCity.id}`,
          prompt: `[F] 👑 Vào Thành Người Chơi: ${nearCity.name} (${nearCity.marketName})`,
          priority: 4,
          dist: Math.hypot(this.playerX - nearCity.x, this.playerY - nearCity.y),
          execute: () => store.setActiveModal('faction'),
        });
      }

      // 5. World Tombstones
      const nearTomb = store.worldTombstones.find(
        (tb) => tb.zone === this.currentZone && Math.hypot(this.playerX - tb.x, this.playerY - tb.y) <= 48
      );
      if (nearTomb) {
        targets.push({
          id: `tomb:${nearTomb.id}`,
          prompt: nearTomb.lootedByName
            ? `[F] 🪦 Bái Tế Mộ Bia ${nearTomb.charName} (+15% ATK)`
            : `[F] 🪦 Nhận Di Sản Mộ Bia ${nearTomb.charName}`,
          priority: 5,
          dist: Math.hypot(this.playerX - nearTomb.x, this.playerY - nearTomb.y),
          execute: () => {
            if (!store.character) return;
            const charId = store.character.id;
            if (!nearTomb.lootedByName) {
              api
                .lootTombstone(nearTomb.id, charId)
                .then((res) => {
                  if (res.goldGain > 0) store.grantGold(res.goldGain, `Di sản ${res.tombName}`);
                  if (res.item) store.addItemToInventory(res.item);
                  sfx.playLevelUp();
                  store.pushToast('🪦 Kế Thừa Di Sản!', `Nhận +${res.goldGain} LT từ mộ bia ${res.tombName}!`, 'loot');
                  api.listTombstones().then((r) => store.setWorldTombstones(r.tombstones)).catch(() => {});
                })
                .catch(() => {});
            } else {
              api
                .payTombstoneRespects(nearTomb.id)
                .then((res) => {
                  store.updateCharacter((c) => ({
                    ...c,
                    buffs: [
                      ...c.buffs.filter((b) => b.id !== 'tomb_respect'),
                      { id: 'tomb_respect', name: 'Anh Linh Chúc Phúc', atkBonus: 25, expiresAt: Date.now() + 90000 },
                    ],
                  }));
                  store.triggerHiddenQuest('hq_grave_keeper');
                  sfx.playSystemDing();
                  store.pushToast(
                    '🙏 Bái Tế Anh Linh!',
                    `${nearTomb.charName} ban phúc +25 ATK trong 90s (Tổng bái tế: ${res.respectsCount})!`,
                    'system'
                  );
                })
                .catch(() => {});
            }
          },
        });
      }

      // 6. Treasure Marker
      const tm = store.character?.activeTreasureMarker;
      if (tm && tm.zone === this.currentZone) {
        const dist = Math.hypot(this.playerX - tm.x, this.playerY - tm.y);
        if (dist <= 48) {
          targets.push({
            id: `treasure:${tm.zone}:${tm.x}:${tm.y}`,
            prompt: `[F] ⛏️ Đào Kho Báu (${tm.label})`,
            priority: 6,
            dist,
            execute: () => {
              store.grantGold(260, 'Kho Báu Tàng Bảo Đồ');
              store.addItemToInventory(createStaticItem('chest_A', 1));
              store.addItemToInventory(createStaticItem('mat_linh_ngoc', 1));
              store.updateCharacter((c) => ({ ...c, activeTreasureMarker: null }));
              sfx.playLevelUp();
              store.pushToast('🧰 Đào Trúng Kho Báu!', '+260 LT, +1 Rương A & +1 Thái Cổ Linh Ngọc!', 'loot');
            },
          });
        }
      }

      // 7. Resource Nodes
      for (const rn of this.layout.resourceNodes ?? []) {
        const dist = Math.hypot(this.playerX - rn.x, this.playerY - rn.y);
        if (rn.respawnAt <= now && dist <= 44) {
          targets.push({
            id: `node:${rn.id}`,
            prompt: `[F] ${rn.icon} Thu hoạch ${rn.label.replace(' [E]', '').replace(' [F]', '')}`,
            priority: 7,
            dist,
            execute: () => {
              const curNow = Date.now();
              if (rn.respawnAt > curNow) return;
              rn.respawnAt = curNow + 45000;
              this.harvested.set(this.currentZone + ':' + rn.id, rn.respawnAt);
              const event = festival(ensureCalendarSurvival(store.character?.survival).totalDaysElapsed).kind;
              const qty =
                (rn.kind === 'water' ? 2 : 1 + (Math.random() < 0.35 ? 1 : 0)) +
                Number(event === 'harvest' || event === rn.kind);
              store.addItemToInventory(createStaticItem(rn.templateId, qty));
              sfx.playHarvest();
              this.addFloatingText(this.playerX, this.playerY - 30, `+${qty} ${rn.icon}`, rn.color, 13);
            },
          });
        }
      }

      // 8. World Portals / Shrines / Exit Portal
      for (const wp of this.layout.worldPortals ?? []) {
        const dist = Math.hypot(this.playerX - wp.x, this.playerY - wp.y);
        if (dist <= wp.radius + 34) {
          targets.push({
            id: `portal:${wp.targetZone}:${wp.x}:${wp.y}`,
            prompt: `Dịch chuyển tới ${wp.label}`,
            priority: 8,
            dist,
            execute: () => store.travelToZone(wp.targetZone, undefined, { fromPortal: true }),
          });
        }
      }

      for (const sh of this.layout.shrines) {
        const dist = Math.hypot(this.playerX - sh.x, this.playerY - sh.y);
        if (!sh.used && dist <= sh.radius + 36) {
          targets.push({
            id: `shrine:${sh.id}`,
            prompt: sh.label,
            priority: 8,
            dist,
            execute: () => {
              if (sh.used) return;
              sh.used = true;
              if (ZONES[this.currentZone]?.isOpenWorld) this.visitedShrines.add(sh.id);
              if (sh.kind === 'dungeon_chest') {
                store.claimDungeonBossChest();
              } else {
                this.activateShrine(sh);
              }
            },
          });
        }
      }

      if (this.layout.exitPortal) {
        const ep = this.layout.exitPortal;
        const dist = Math.hypot(this.playerX - ep.x, this.playerY - ep.y);
        if (dist <= ep.radius + 35) {
          targets.push({
            id: `exit:${ep.x}:${ep.y}`,
            prompt: ep.label,
            priority: 8,
            dist,
            execute: () => {
              if (this.currentZone === 'rift') store.setActiveModal('rift');
              else store.travelToZone('hub', undefined, { fromPortal: true });
            },
          });
        }
      }

      // 9. Fishing
      if (canFish) {
        const nw = findNearestWater(this.layout, this.playerX, this.playerY);
        const curTerr = getTerrainAt(this.layout, this.playerX, this.playerY);
        if (
          this.currentZone === 'deep_ocean' ||
          curTerr === 'water' ||
          curTerr === 'swamp' ||
          (nw !== null && nw.distPx <= 95)
        ) {
          targets.push({
            id: 'fishing:water',
            prompt: '[N] / [F] 🎣 Thả Cần Câu Cá',
            priority: 9,
            dist: nw?.distPx ?? 0,
            execute: () => store.setActiveModal('fishing'),
          });
        }
      }
    }

    // 10. Nearby Player Peer
    if (this.currentZone !== 'pvp_arena') {
      const nearPeer = this.findNearbyInteractPeer();
      if (nearPeer) {
        const pDef = nearPeer.primaryProf ? PROFESSION_MAP[nearPeer.primaryProf] : null;
        targets.push({
          id: `peer:${nearPeer.peer.charId}`,
          prompt: pDef
            ? `[F] ${pDef.icon} Tương tác ${pDef.name} · ${nearPeer.peer.name}`
            : `[F] 🧙 Thỉnh giáo Cao Thủ ${nearPeer.peer.name} (Lv.${nearPeer.peer.level})`,
          priority: 10,
          dist: Math.hypot(this.playerX - nearPeer.peer.x, this.playerY - nearPeer.peer.y),
          execute: () => {
            const p = nearPeer.primaryProf;
            if (p === 'blacksmith' || p === 'alchemist') store.setActiveModal('craft');
            else if (p === 'merchant') store.setActiveModal('market');
            else if (p === 'botanist') store.setActiveModal('farm');
            else if (p === 'tamer' || p === 'angler') store.openMentorModal('titles_professions');
            else store.openMentorModal('skills');
          },
        });
      }
    }

    // 11. Wandering Town Pets (lowest priority so doors/services are never hijacked)
    for (const pet of this.layout.pets ?? []) {
      if (Math.abs(pet.x - this.playerX) > 70 || Math.abs(pet.y - this.playerY) > 60) continue;
      const p = petPosition(pet, now);
      const dist = Math.hypot(p.x - this.playerX, p.y - this.playerY);
      if (dist <= 39) {
        targets.push({
          id: `pet:${pet.x}:${pet.y}:${pet.name}`,
          prompt: `[F] 🐾 Vuốt ve ${pet.name}`,
          priority: 11,
          dist,
          execute: () => this.interactPet(pet),
        });
      }
    }

    targets.sort((a, b) => a.priority - b.priority || a.dist - b.dist || a.id.localeCompare(b.id));
    return targets;
  }

  private resolveActiveInteractTarget(targets: InteractTarget[]): { active: InteractTarget | null; index: number } {
    if (targets.length === 0) {
      this.selectedInteractId = null;
      this.manualInteractSelect = false;
      return { active: null, index: -1 };
    }
    if (this.manualInteractSelect && this.selectedInteractId) {
      const idx = targets.findIndex((t) => t.id === this.selectedInteractId);
      if (idx !== -1) return { active: targets[idx], index: idx };
      this.manualInteractSelect = false;
    }
    this.selectedInteractId = targets[0].id;
    return { active: targets[0], index: 0 };
  }

  private formatNearbyPrompt(targets: InteractTarget[], active: InteractTarget, index: number): string {
    if (targets.length <= 1) return active.prompt;
    return `${active.prompt} [${index + 1}/${targets.length} · ~ đổi]`;
  }

  private updateNearbyPrompt() {
    this.nearbyPrompt = null;
    const store = useGameStore.getState();
    const char = store.character;

    if (char) {
      const activeStations =
        this.currentZone === 'hub'
          ? HUB_STATIONS.map((s) => ({ id: s.id, label: s.label, x: s.x, y: s.y, radius: s.radius }))
          : this.layout.settlements
            ? this.layout.settlements.flatMap((stl) => stl.stations.map((s) => ({ id: s.id, label: s.label, x: s.x, y: s.y, radius: s.radius })))
            : (this.layout.starterZone?.stations ?? []).map((s) => ({ id: s.id, label: s.label, x: s.x, y: s.y, radius: s.radius }));

      const evaluated = evaluateNearbyServices({
        playerX: this.playerX,
        playerY: this.playerY,
        zone: this.currentZone,
        selfCharId: char.id,
        stations: activeStations,
        playerCities: store.worldCities
          .filter((c) => !c.isAutonomous)
          .map((c) => ({ name: c.name, zone: c.zone, x: c.x, y: c.y, walls: c.buildings?.walls })),
        onlinePlayers: store.onlinePlayers,
      });

      const sig = `${Object.keys(evaluated.services).sort().join(',')}|${evaluated.nearbyProfessions.sort().join(',')}|${evaluated.services.market?.sourceName ?? ''}`;
      if (sig !== this.lastNearbySig) {
        this.lastNearbySig = sig;
        store.setNearbyInteraction(evaluated);
      }
    }

    const targets = this.collectInteractTargets();
    const { active, index } = this.resolveActiveInteractTarget(targets);
    if (active) {
      this.nearbyPrompt = this.formatNearbyPrompt(targets, active, index);
    }
  }

  private nearestHuntingSpot(): { x: number; y: number; label: string; color: string; status: HuntingSpotStatus } | null {
    const evaluated = this.evaluateHuntingSpots(Date.now());
    let best: HuntingSpotEvaluation | null = null;
    for (const spot of evaluated) {
      if (spot.boss) continue;
      if (spot.status !== 'alive' && spot.status !== 'spawnable_now' && spot.status !== 'approach_to_spawn') {
        continue;
      }
      if (!best || spot.distance < best.distance) {
        best = spot;
      }
    }
    return best
      ? { x: best.x, y: best.y, label: '🐾 Bãi săn', color: '#fbbf24', status: best.status }
      : null;
  }

  private formatHuntingHint(p: { x: number; y: number; status: HuntingSpotStatus }): string {
    const dx = p.x - this.playerX;
    const dy = p.y - this.playerY;
    const d = Math.hypot(dx, dy);
    const direction = ['Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc', 'Bắc', 'Đông Bắc'];
    const dirLabel = direction[(Math.round((Math.atan2(dy, dx) * 4) / Math.PI) + 8) % 8];
    const stateTag = p.status === 'alive' ? 'đang có quái' : 'có thể sinh quái khi tiếp cận';
    return `Bãi săn cách đây ${Math.round(d / 2)} m về hướng ${dirLabel} (${stateTag}).`;
  }

  private formatNoHuntingSpotHint(): string {
    if (!(this.layout.huntingSpots?.length)) {
      return 'Khu vực này không có bãi săn. Hãy đi qua cổng thế giới để tìm bãi săn.';
    }
    const evaluated = this.evaluateHuntingSpots(Date.now()).filter((s) => !s.boss);
    const cooldowns = evaluated.filter((s) => s.status === 'cooldown' && s.cooldownRemainingMs > 0);
    if (cooldowns.length > 0) {
      const minWaitMs = Math.min(...cooldowns.map((s) => s.cooldownRemainingMs));
      const waitSec = Math.max(1, Math.ceil(minWaitMs / 1000));
      return `Tất cả bãi thường đang hồi (gần nhất còn ${waitSec} giây). Hãy mở bản đồ [M] hoặc chuyển khu để săn tiếp.`;
    }
    if (evaluated.some((s) => s.status === 'too_close_empty')) {
      return 'Bãi săn gần nhất ở ngay dưới chân nên chưa thể sinh quái; hãy đi xa hơn 180 m hoặc mở bản đồ tìm bãi khác.';
    }
    return 'Hiện chưa có bãi săn phù hợp quanh đây. Hãy mở bản đồ để chọn hướng đi khác.';
  }

  public homeLabel = '';
  public home = household('hub',0,0);
  private enterHouse(label: string, door: {x:number;y:number}) {
    this.onWindowBlur();
    this.touchMoveX = this.touchMoveY = this.dashTime = 0;
    this.home = household(this.currentZone,door.x,door.y);
    this.homeLabel = this.home.job + ' ' + this.home.name + ' · ' + label.replace(' [F]', '');
    useGameStore.getState().setActiveModal('house');
  }

  public homeAction(action: 'talk'|'rest'|'tea'): string {
    if (useGameStore.getState().activeModal !== 'house') return '';
    const store = useGameStore.getState();
    const now = Date.now();
    const stats = store.derived;
    const event = festival(ensureCalendarSurvival(store.character?.survival).totalDaysElapsed);
    const amount = event.kind === 'tea' ? 35 : 20;
    const percent = event.kind === 'rest' ? 35 : 25;
    if (action === 'tea') {
      const survival = store.character?.survival;
      if (!survival || survival.thirst >= 100) return 'Bạn đã uống đủ nước rồi.';
      if (now < this.nextTea) return 'Trà đang ủ. Mời bạn đợi thêm ' + Math.ceil((this.nextTea-now)/1000) + ' giây.';
      this.nextTea = now + 60000;
      store.updateCharacter(c => ({...c,survival:{...survival,thirst:Math.min(100,survival.thirst+amount)}}));
      this.syncPersistedCooldowns(now);
      return `${this.home.tea} · Hồi ${Math.min(amount,100-survival.thirst)} điểm nước.`;
    }
    if (action === 'rest') {
      if (!stats || !store.character) return 'Không thể nghỉ ngơi lúc này.';
      const curSurv = ensureCalendarSurvival(store.character.survival);
      const isTutStep = !isTutorialFinished(store.character.tutorial);
      if (
        !isTutStep &&
        store.character.hp >= stats.maxHp &&
        store.character.mp >= stats.maxMp &&
        store.character.stamina >= stats.maxStamina &&
        curSurv.fatigue <= 5
      ) {
        return 'Bạn đã khỏe mạnh hoàn toàn (không mất lượt nghỉ).';
      }
      if (now < this.nextHomeRest) {
        return `Bạn có thể nghỉ tiếp sau ${Math.max(1, Math.ceil((this.nextHomeRest - now) / 1000))} giây.`;
      }
      this.nextHomeRest = now + 60000;
      const hpAdd = Math.ceil((stats.maxHp * percent) / 100);
      const mpAdd = Math.ceil((stats.maxMp * percent) / 100);
      const actualHpGain = Math.max(0, Math.min(stats.maxHp, store.character.hp + hpAdd) - store.character.hp);
      const actualMpGain = Math.max(0, Math.min(stats.maxMp, store.character.mp + mpAdd) - store.character.mp);
      store.updateCharacter((c) => ({
        ...c,
        hp: Math.min(stats.maxHp, c.hp + hpAdd),
        mp: Math.min(stats.maxMp, c.mp + mpAdd),
        stamina: stats.maxStamina,
        survival: {
          ...ensureCalendarSurvival(c.survival),
          fatigue: Math.max(0, ensureCalendarSurvival(c.survival).fatigue - 45),
          pain: Math.max(0, ensureCalendarSurvival(c.survival).pain - 25),
        },
      }));
      store.completeTutorialStep('tut_rest_graduate');
      this.syncPersistedCooldowns(now);
      this.vfx.emitLevelUpAura(this.playerX, this.playerY);
      const p = this.nearestHuntingSpot();
      const hint = p ? this.formatHuntingHint(p) : this.formatNoHuntingSpotHint();
      return `Bạn đã nghỉ chân (+${Math.round(actualHpGain)} HP, +${Math.round(actualMpGain)} MP, tối đa ${percent}%). ${hint}`;
    }
    const p = this.nearestHuntingSpot();
    const hint = p ? this.formatHuntingHint(p) : this.formatNoHuntingSpotHint();
    return `${this.home.greeting} ${hint}`;
  }

  private tryInteract(): boolean {
    const targets = this.collectInteractTargets();
    const { active } = this.resolveActiveInteractTarget(targets);
    if (!active) return false;
    active.execute();
    this.updateNearbyPrompt();
    return true;
  }

  private activateShrine(sh: MapShrine) {
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;

    const kind = sh.kind;
    const rank = sh.dangerRank ?? 'D';
    const rankMult = RANK_META[rank].powerMult;

    if (kind === 'heal') {
      store.updateCharacter((c) => ({ ...c, hp: derived.maxHp, mp: derived.maxMp }));
      sfx.playHarvest();
      this.addFloatingText(this.playerX, this.playerY - 25, 'HỒI PHỤC ĐẦY!', '#22d3ee', 15);
    } else if (kind === 'chest') {
      const gold = Math.round((80 + Math.floor(Math.random() * 140) * this.currentRiftFloor) * rankMult);
      store.grantGold(gold, `Bảo Rương [${rank}]`);
      const gear = generateRandomEquipment({
        level: Math.max(char.level, RANK_ORDER.indexOf(rank) * 4 + 1),
        rank: sh.dangerRank ?? toRankTier(rollRarity(char.baseStats.luk + 12, 1)),
        luk: char.baseStats.luk,
      });
      store.addItemToInventory(gear);
      if (RANK_ORDER.indexOf(rank) >= 2) {
        store.addItemToInventory(createStaticItem(`chest_${rank}`, 1));
      }
      sfx.playLevelUp();
      const cache=ZONES[this.currentZone]?.isOpenWorld ? cacheAt(store.worldSeed,this.currentZone,sh.id) : null;
      const supply=cache ? createStaticItem(cache.item,1) : null;
      if(supply) store.addItemToInventory(supply);
      store.pushToast(`${cache?.title ?? 'Bảo Rương'} [${rank}]`, `+${gold} LT · ${gear.name}`+(supply?' · '+supply.name:''), 'loot');
    } else {
      // Fortune shrine random Kỳ Ngộ!
      const statKeys = ['atk', 'def', 'int', 'agi', 'vit', 'luk', 'spi'] as const;
      const picked = statKeys[Math.floor(Math.random() * statKeys.length)];
      const bonus = RANK_ORDER.indexOf(rank) >= 4 ? 5 : 3;
      store.updateCharacter((c) => ({
        ...c,
        permBonusStats: { ...c.permBonusStats, [picked]: (c.permBonusStats[picked] ?? 0) + bonus },
      }));
      sfx.playSystemDing();
      store.pushToast(`Đền Kỳ Ngộ [${rank}] Ban Phúc!`, `+${bonus} ${picked.toUpperCase()} vĩnh viễn!`, 'system');
    }
  }

  private hasNearbyInteractable(): boolean {
    return this.collectInteractTargets().length > 0;
  }

  private buildAimPreview(): SkillAimPreview | null {
    if (this.aimingSlot === null) return null;
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || store.activeModal) return null;

    const cursorWorld = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
    const worldMouseX = Math.max(24, Math.min(this.layout.width - 24, cursorWorld.x));
    const worldMouseY = Math.max(24, Math.min(this.layout.height - 24, cursorWorld.y));

    if (this.aimingSlot === 'system') {
      const sysDef = SYSTEM_MAP[char.systemId];
      if (!sysDef) return null;
      const cdLeft = this.systemSkillCd;
      const sysMpNeed = Math.max(12, Math.round(sysDef.activeMpCost * SYSTEM_ACTIVE_MP_MULT * derived.mpCostMult));
      const canCast = cdLeft <= 0 && char.mp >= sysMpNeed;
      const reason =
        cdLeft > 0 ? `Hồi ${cdLeft.toFixed(1)}s` : char.mp < sysMpNeed ? `Cần ${sysMpNeed} MP` : undefined;

      if (char.systemId === 'one_slash' || char.systemId === 'nuclear_core') {
        const range = char.systemId === 'one_slash' ? 560 : 520;
        return {
          slot: 'system',
          label: sysDef.activeSkillName,
          color: sysDef.color,
          canCast,
          reason,
          shape: 'beam',
          originX: this.playerX,
          originY: this.playerY,
          targetX: this.playerX + Math.cos(this.aimAngle) * range,
          targetY: this.playerY + Math.sin(this.aimAngle) * range,
          angle: this.aimAngle,
          range,
          radius: 50,
          halfAngle: 0.48,
        };
      }
      if (char.systemId === 'shipper' || char.systemId === 'thief_god') {
        const range = char.systemId === 'shipper' ? 240 : 220;
        const tx = Math.max(24, Math.min(this.layout.width - 24, this.playerX + Math.cos(this.aimAngle) * range));
        const ty = Math.max(24, Math.min(this.layout.height - 24, this.playerY + Math.sin(this.aimAngle) * range));
        return {
          slot: 'system',
          label: sysDef.activeSkillName,
          color: sysDef.color,
          canCast,
          reason,
          shape: 'dash_aoe',
          originX: this.playerX,
          originY: this.playerY,
          targetX: tx,
          targetY: ty,
          angle: this.aimAngle,
          range,
          radius: 165,
        };
      }
      if (char.systemId === 'world_creator') {
        const centers = [-1, 0, 1].map((i) => {
          const ang = this.aimAngle + i * 0.5;
          return {
            x: this.playerX + Math.cos(ang) * 180,
            y: this.playerY + Math.sin(ang) * 180,
          };
        });
        return {
          slot: 'system',
          label: sysDef.activeSkillName,
          color: sysDef.color,
          canCast,
          reason,
          shape: 'triple_aoe',
          originX: this.playerX,
          originY: this.playerY,
          targetX: centers[1].x,
          targetY: centers[1].y,
          angle: this.aimAngle,
          range: 340,
          radius: 165,
          tripleCenters: centers,
        };
      }
      if (char.systemId === 'copy' || char.systemId === 'pill_cauldron' || char.systemId === 'stock_god' || char.systemId === 'mecha_pilot') {
        const count = char.systemId === 'mecha_pilot' ? 8 : char.systemId === 'stock_god' ? 7 : char.systemId === 'copy' ? 6 : 5;
        const lineAngles = Array.from({ length: count }, (_, i) => this.aimAngle + (i - (count - 1) / 2) * 0.14);
        return {
          slot: 'system',
          label: sysDef.activeSkillName,
          color: sysDef.color,
          canCast,
          reason,
          shape: 'lines',
          originX: this.playerX,
          originY: this.playerY,
          targetX: this.playerX + Math.cos(this.aimAngle) * 440,
          targetY: this.playerY + Math.sin(this.aimAngle) * 440,
          angle: this.aimAngle,
          range: 440,
          radius: 20,
          lineAngles,
        };
      }
      return {
        slot: 'system',
        label: sysDef.activeSkillName,
        color: sysDef.color,
        canCast,
        reason,
        shape: 'aoe_self',
        originX: this.playerX,
        originY: this.playerY,
        targetX: this.playerX,
        targetY: this.playerY,
        angle: this.aimAngle,
        range: 200,
        radius: 200,
      };
    }

    const skillId = char.equippedSkills[this.aimingSlot];
    const skill = SKILL_MAP[skillId];
    if (!skill) return null;

    const cdLeft = this.skillCooldowns[skillId] ?? 0;
    const mpNeed = getEffectiveSkillMpCost(skill.mpCost, derived.mpCostMult);
    const canCast = cdLeft <= 0 && char.mp >= mpNeed;
    const reason = cdLeft > 0 ? `Hồi ${cdLeft.toFixed(1)}s` : char.mp < mpNeed ? `Cần ${mpNeed} MP` : undefined;

    const skillRank: RankTier = char.skillMastery?.[skillId]?.rank ?? toRankTier(skill.rarity);
    const rankIdx = RANK_ORDER.indexOf(skillRank);
    const extraProjectiles = rankIdx >= 5 ? 2 : rankIdx >= 3 ? 1 : 0;
    const rangeBonus = rankIdx >= 3 ? 1.2 : 1.0;
    const color = skillRank === 'SSS' ? '#fde047' : skill.color;
    const range = skill.range * rangeBonus;

    if (skill.behavior === 'melee_arc') {
      return {
        slot: this.aimingSlot,
        label: skill.name,
        color,
        canCast,
        reason,
        shape: 'cone',
        originX: this.playerX,
        originY: this.playerY,
        targetX: this.playerX + Math.cos(this.aimAngle) * range,
        targetY: this.playerY + Math.sin(this.aimAngle) * range,
        angle: this.aimAngle,
        range,
        radius: range,
        halfAngle: 1.5,
      };
    }
    if (skill.behavior === 'projectile') {
      const total = 1 + extraProjectiles;
      const lineAngles = Array.from({ length: total }, (_, i) => this.aimAngle + (i - (total - 1) / 2) * 0.14);
      return {
        slot: this.aimingSlot,
        label: skill.name,
        color,
        canCast,
        reason,
        shape: 'lines',
        originX: this.playerX,
        originY: this.playerY,
        targetX: this.playerX + Math.cos(this.aimAngle) * range,
        targetY: this.playerY + Math.sin(this.aimAngle) * range,
        angle: this.aimAngle,
        range,
        radius: 16,
        lineAngles,
      };
    }
    if (skill.behavior === 'multi_shot') {
      const count = (skill.projectileCount ?? 5) + extraProjectiles;
      const lineAngles = Array.from({ length: count }, (_, i) => this.aimAngle + (i - (count - 1) / 2) * 0.14);
      return {
        slot: this.aimingSlot,
        label: skill.name,
        color,
        canCast,
        reason,
        shape: 'lines',
        originX: this.playerX,
        originY: this.playerY,
        targetX: this.playerX + Math.cos(this.aimAngle) * range,
        targetY: this.playerY + Math.sin(this.aimAngle) * range,
        angle: this.aimAngle,
        range,
        radius: 16,
        lineAngles,
      };
    }
    if (skill.behavior === 'aoe_cursor' || skill.behavior === 'produce_bomb' || skill.behavior === 'black_hole' || skill.behavior === 'meteor_rain') {
      const dx = worldMouseX - this.playerX;
      const dy = worldMouseY - this.playerY;
      const d = Math.hypot(dx, dy);
      const clampedX = d > range ? this.playerX + (dx / d) * range : worldMouseX;
      const clampedY = d > range ? this.playerY + (dy / d) * range : worldMouseY;
      return {
        slot: this.aimingSlot,
        label: skill.name,
        color,
        canCast,
        reason,
        shape: 'aoe_cursor',
        originX: this.playerX,
        originY: this.playerY,
        targetX: clampedX,
        targetY: clampedY,
        angle: this.aimAngle,
        range,
        radius: (skill.radius ?? 140) * rangeBonus,
      };
    }
    if (skill.behavior === 'boomerang') {
      return {
        slot: this.aimingSlot,
        label: skill.name,
        color,
        canCast,
        reason,
        shape: 'lines',
        originX: this.playerX,
        originY: this.playerY,
        targetX: this.playerX + Math.cos(this.aimAngle) * range,
        targetY: this.playerY + Math.sin(this.aimAngle) * range,
        angle: this.aimAngle,
        range,
        radius: skill.radius ?? 36,
        lineAngles: [this.aimAngle],
      };
    }
    if (skill.behavior === 'chain_lightning') {
      return {
        slot: this.aimingSlot,
        label: skill.name,
        color,
        canCast,
        reason,
        shape: 'beam',
        originX: this.playerX,
        originY: this.playerY,
        targetX: this.playerX + Math.cos(this.aimAngle) * range,
        targetY: this.playerY + Math.sin(this.aimAngle) * range,
        angle: this.aimAngle,
        range,
        radius: 65,
        halfAngle: 0.45,
      };
    }
    if (skill.behavior === 'dash_strike' || skill.behavior === 'blink') {
      const tx = Math.max(24, Math.min(this.layout.width - 24, this.playerX + Math.cos(this.aimAngle) * skill.range));
      const ty = Math.max(24, Math.min(this.layout.height - 24, this.playerY + Math.sin(this.aimAngle) * skill.range));
      return {
        slot: this.aimingSlot,
        label: skill.name,
        color,
        canCast,
        reason,
        shape: 'dash_aoe',
        originX: this.playerX,
        originY: this.playerY,
        targetX: tx,
        targetY: ty,
        angle: this.aimAngle,
        range: skill.range,
        radius: 120,
      };
    }
    if (skill.behavior === 'drain_beam') {
      return {
        slot: this.aimingSlot,
        label: skill.name,
        color,
        canCast,
        reason,
        shape: 'beam',
        originX: this.playerX,
        originY: this.playerY,
        targetX: this.playerX + Math.cos(this.aimAngle) * skill.range,
        targetY: this.playerY + Math.sin(this.aimAngle) * skill.range,
        angle: this.aimAngle,
        range: skill.range,
        radius: 40,
        halfAngle: 0.35,
      };
    }

    const r =
      skill.behavior === 'formation'
        ? skill.radius ?? 170
        : skill.behavior === 'shield_reflect'
          ? 140
          : skill.behavior === 'trap'
            ? skill.radius ?? 95
            : (skill.radius ?? 160) * rangeBonus;
    return {
      slot: this.aimingSlot,
      label: skill.name,
      color,
      canCast,
      reason,
      shape: 'aoe_self',
      originX: this.playerX,
      originY: this.playerY,
      targetX: this.playerX,
      targetY: this.playerY,
      angle: this.aimAngle,
      range: r,
      radius: r,
    };
  }

  private tryDash() {
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived) return;
    if (this.dashCd > 0) {
      if (this.dashCd <= 0.12) {
        this.inputBuffer = { kind: 'dash', expiresAt: Date.now() + INPUT_BUFFER_WINDOW_MS };
      }
      return;
    }
    if (char.stamina < 24) {
      this.addFloatingText(this.playerX, this.playerY - 38, 'Hết Thể Lực Lướt! Ngồi nghỉ để hồi', '#f59e0b', 11);
      return;
    }
    if (this.activeManualAction?.cancelOnMove) {
      this.cancelManualAction('Hủy thao tác do lướt');
    }
    this.tutorialCombatSwings += 1;
    if (char.systemState?.isSleeping) store.toggleSleepMode(false);

    const touchFallback =
      Math.hypot(this.touchMoveX, this.touchMoveY) > 0.15
        ? Math.atan2(this.touchMoveY, this.touchMoveX)
        : this.lastMoveAngle;

    const dashAngle = computeWasdDashAngle(
      {
        up: this.keys.has('KeyW') || this.keys.has('ArrowUp'),
        down: this.keys.has('KeyS') || this.keys.has('ArrowDown'),
        left: this.keys.has('KeyA') || this.keys.has('ArrowLeft'),
        right: this.keys.has('KeyD') || this.keys.has('ArrowRight'),
      },
      touchFallback
    );

    this.dashCd = derived.dashCooldown;
    this.dashTime = 0.16;
    this.dashAfterimageTimer = 0;
    this.dashAngle = dashAngle;
    this.lastMoveAngle = dashAngle;
    store.updateCharacter((c) => ({ ...c, stamina: Math.max(0, c.stamina - 24) }));
    sfx.playDash();
    this.vfx.emitDashBurst(this.playerX, this.playerY, dashAngle, char.avatar.cloakColor, char.avatar.auraColor);

    // Mutation check: Dash Lightning!
    if (char.systemState.mutations?.some((m) => m.effectKey === 'dash_lightning')) {
      this.spawnAoeFx(this.playerX, this.playerY, 130, derived.magAtk * 1.4, '#38bdf8', 'stun');
    }
  }

  private performBasicAttack() {
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;
    if (char.systemState?.isSleeping) store.toggleSleepMode(false);

    const style = char.equipment.weapon?.weaponStyle ?? 'melee';
    const carry = computeCarryWeight(char);
    const staminaCost = (style === 'melee' ? 7 : 5) + (carry.overloaded ? 4 : 0);
    if (char.stamina < 8) {
      this.attackCd = 0.45;
      this.addFloatingText(this.playerX, this.playerY - 46, 'Kiệt sức! Bấm [Ngồi nghỉ] để hồi Thể Lực', '#f59e0b', 11);
      return;
    }
    if (this.activeManualAction?.cancelOnMove) {
      this.cancelManualAction('Hủy thao tác do tấn công');
    }
    this.tutorialCombatSwings += 1;
    const staminaFactor = 1;
    store.updateCharacter((c) => ({ ...c, stamina: Math.max(0, c.stamina - staminaCost) }));
    this.attackCd = Math.max(0.2, 0.48 / derived.attackSpeed);
    this.attackSwing = 1;
    this.hitCounter++;

    // Ranged / Beam / Spread weapons drain 2-3 MP per shot; if empty, fallback to weaker shot
    let mpScaleFactor = staminaFactor;
    if (style !== 'melee') {
      const basicMpCost = style === 'beam' ? 3 : 2;
      if (char.mp >= basicMpCost) {
        store.updateCharacter((c) => ({ ...c, mp: Math.max(0, c.mp - basicMpCost) }));
      } else {
        mpScaleFactor *= 0.55;
        if (this.hitCounter % 3 === 0) {
          this.addFloatingText(this.playerX, this.playerY - 40, 'Cạn Mana! [2] Uống Dược', '#38bdf8', 11);
        }
      }
    }

    // Nhất Kiếm Khai Thiên stack
    if (char.systemId === 'one_slash') {
      store.updateCharacter((c) => ({
        ...c,
        systemState: { ...c.systemState, swordIntent: Math.min(100, (c.systemState.swordIntent ?? 0) + 12) },
      }));
    }

    // Crit roll
    const isHundredBuff = char.systemId === 'hundred_crit' && char.buffs.some((b) => b.id === 'sys_hundred_crit' && b.expiresAt > Date.now());
    const isCrit = isHundredBuff || Math.random() < derived.critRate;
    const critMult = isCrit ? derived.critMult + (isHundredBuff ? 1 : 0) : 1;

    const extraProjectiles =
      char.systemState.mutations?.filter((m) => m.effectKey === 'extra_projectiles').reduce((s, m) => s + m.value, 0) ?? 0;

    if (style === 'melee') {
      sfx.playSlash();
      const baseDmg = derived.physAtk * 1.05 * critMult * staminaFactor;
      this.fxList.push({
        id: `fx_${Date.now()}_${Math.random()}`,
        kind: 'slash',
        x: this.playerX,
        y: this.playerY,
        radius: 95,
        angle: this.aimAngle,
        color: '#f8fafc',
        life: 0.16,
        maxLife: 0.16,
      });
      this.vfx.emitSlashBurst(this.playerX, this.playerY, this.aimAngle, 95, char.avatar.auraColor);
      this.hitInCone(this.playerX, this.playerY, 115, this.aimAngle, 1.35, baseDmg, isCrit);
      if (extraProjectiles > 0) {
        this.spawnProjectile('player', this.playerX, this.playerY, this.aimAngle, 460, derived.physAtk * 0.65, false, '#38bdf8', 350);
      }
    } else if (style === 'spread') {
      sfx.playSlash();
      const count = 3 + extraProjectiles;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 0.15;
        this.spawnProjectile('player', this.playerX, this.playerY, this.aimAngle + offset, 520, derived.physAtk * 0.58 * critMult * mpScaleFactor, isCrit, '#4ade80', 460);
      }
    } else if (style === 'beam') {
      sfx.playCast();
      this.fxList.push({
        id: `fx_${Date.now()}_${Math.random()}`,
        kind: 'beam',
        x: this.playerX,
        y: this.playerY,
        radius: 360,
        angle: this.aimAngle,
        color: '#22d3ee',
        life: 0.16,
        maxLife: 0.16,
      });
      this.vfx.emitLightningArc(
        this.playerX,
        this.playerY,
        this.playerX + Math.cos(this.aimAngle) * 360,
        this.playerY + Math.sin(this.aimAngle) * 360,
        '#22d3ee',
        3.5
      );
      this.hitInCone(this.playerX, this.playerY, 360, this.aimAngle, 0.25, derived.magAtk * 1.1 * critMult * mpScaleFactor, isCrit);
    } else {
      sfx.playCast();
      const count = 1 + extraProjectiles;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 0.16;
        this.spawnProjectile('player', this.playerX, this.playerY, this.aimAngle + offset, 480, derived.magAtk * 1.05 * critMult * mpScaleFactor, isCrit, '#a855f7', 500);
      }
    }

    // 5th Hit Meteor Mutation
    if (this.hitCounter % 5 === 0 && char.systemState.mutations?.some((m) => m.effectKey === 'fifth_hit_meteor')) {
      const tx = this.playerX + Math.cos(this.aimAngle) * 180;
      const ty = this.playerY + Math.sin(this.aimAngle) * 180;
      this.spawnAoeFx(tx, ty, 130, (derived.physAtk + derived.magAtk) * 0.9, '#f97316', 'burn');
    }
  }

  private tryCastSlot(slotIdx: 0 | 1 | 2 | 3) {
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;
    if (char.systemState?.isSleeping) store.toggleSleepMode(false);

    const skillId = char.equippedSkills[slotIdx];
    const skill = SKILL_MAP[skillId];
    if (!skill) return;

    if (this.dashTime > 0 && this.dashTime <= 0.12) {
      this.inputBuffer = { kind: 'skill', slot: slotIdx, expiresAt: Date.now() + INPUT_BUFFER_WINDOW_MS };
      return;
    }
    const cdLeft = this.skillCooldowns[skillId] ?? 0;
    if (cdLeft > 0) {
      if (cdLeft <= 0.12) {
        this.inputBuffer = { kind: 'skill', slot: slotIdx, expiresAt: Date.now() + INPUT_BUFFER_WINDOW_MS };
        return;
      }
      this.addFloatingText(this.playerX, this.playerY - 40, `Chờ ${cdLeft.toFixed(1)}s`, '#94a3b8', 11);
      return;
    }
    const mpNeed = getEffectiveSkillMpCost(skill.mpCost, derived.mpCostMult);
    if (char.mp < mpNeed) {
      this.addFloatingText(this.playerX, this.playerY - 40, `Thiếu ${mpNeed} MP! Nhấn [2]`, '#38bdf8', 12);
      return;
    }

    const isGodMode = Boolean(store.adminGodMode && store.authUser?.role === 'admin');
    const skillRank: RankTier = char.skillMastery?.[skillId]?.rank ?? toRankTier(skill.rarity);
    const cdMult = RANK_META[skillRank].skillCdMult;
    this.skillCooldowns[skillId] = isGodMode
      ? 0.15
      : getEffectiveSkillCooldown(skill.cooldown, cdMult, derived.cooldownReduction);
    if (!isGodMode) {
      store.updateCharacter((c) => ({ ...c, mp: Math.max(0, c.mp - mpNeed) }));
    }

    // Debuff: Backfire Chance (e.g. Pill Cauldron)
    const debuffScale = getDebuffScale(char.systemState.systemVersion ?? 1);
    const backfire = (SYSTEM_MAP[char.systemId]?.debuffs ?? []).find((d) => d.backfireChance)?.backfireChance ?? 0;
    if (debuffScale > 0 && backfire > 0 && Math.random() < backfire * debuffScale) {
      const selfDmg = Math.max(4, Math.round(derived.maxHp * 0.06 * debuffScale));
      store.updateCharacter((c) => ({ ...c, hp: Math.max(1, c.hp - selfDmg) }));
      this.addFloatingText(this.playerX, this.playerY - 45, `💥 Nổ Lò -${selfDmg} HP`, '#fb923c', 12);
    }

    const masteryGain = char.systemId === 'study_god' ? 16 : 8;
    store.gainSkillMastery(skillId, masteryGain);
    store.progressSystemMission('casts', 1);
    this.executeSkill(skill, char, derived, skillRank);

    if (store.activePvp?.mode === 'live' && store.activePvp.roomId) {
      wsClient.send({
        type: 'pvp:skill_fx',
        roomId: store.activePvp.roomId,
        skillId: skill.id,
        x: this.playerX,
        y: this.playerY,
        angle: this.aimAngle,
        color: skill.color,
      });
    }
  }

  private executeSkill(skill: SkillDef, char: CharacterState, derived: DerivedStats, skillRank: RankTier = 'F') {
    const rankMeta = RANK_META[skillRank];
    const rankIdx = RANK_ORDER.indexOf(skillRank);
    const statBase =
      skill.scalingStat === 'atk'
        ? derived.physAtk
        : skill.scalingStat === 'int'
          ? derived.magAtk
          : skill.scalingStat === 'def'
            ? derived.defense * 1.8
            : skill.scalingStat === 'agi'
              ? derived.physAtk * 0.8 + derived.moveSpeed * 0.25
              : skill.scalingStat === 'spi'
                ? derived.magAtk * 0.85 + derived.petPowerMult * 30
                : (derived.physAtk + derived.magAtk) * 0.58;

    const isCrit = Math.random() < derived.critRate;
    const rawDamage = statBase * skill.powerScale * rankMeta.skillDmgMult * (isCrit ? derived.critMult : 1);
    const skillColor = skillRank === 'SSS' ? '#fde047' : skill.color;
    const extraProjectiles = rankIdx >= 5 ? 2 : rankIdx >= 3 ? 1 : 0;
    const rangeBonus = rankIdx >= 3 ? 1.2 : 1.0;

    this.attackSwing = 1;
    sfx.playCast();

    if (skillRank === 'SSS') {
      this.spawnAoeFx(this.playerX, this.playerY, 135, rawDamage * 0.35, '#fde047', skill.statusEffect);
    }

    switch (skill.behavior) {
      case 'melee_arc':
        this.fxList.push({
          id: `fx_${Date.now()}`,
          kind: 'slash',
          x: this.playerX,
          y: this.playerY,
          radius: skill.range * rangeBonus,
          angle: this.aimAngle,
          color: skillColor,
          life: 0.24,
          maxLife: 0.24,
        });
        this.vfx.emitSlashBurst(this.playerX, this.playerY, this.aimAngle, skill.range * rangeBonus, skillColor);
        this.hitInCone(this.playerX, this.playerY, skill.range * rangeBonus, this.aimAngle, 1.5, rawDamage, isCrit, skill.statusEffect);
        break;

      case 'projectile': {
        const total = 1 + extraProjectiles;
        for (let i = 0; i < total; i++) {
          const offset = (i - (total - 1) / 2) * 0.14;
          this.spawnProjectile('player', this.playerX, this.playerY, this.aimAngle + offset, 540, rawDamage, isCrit, skillColor, skill.range * rangeBonus, skill.statusEffect, 3);
        }
        break;
      }

      case 'multi_shot': {
        const count = (skill.projectileCount ?? 5) + extraProjectiles;
        const extraMoneyBonus = skill.id === 'kim_tien_khai_dao' ? Math.min(2.2, 1 + char.gold / 1500) : 1;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.14;
          this.spawnProjectile('player', this.playerX, this.playerY, this.aimAngle + offset, 520, rawDamage * extraMoneyBonus, isCrit, skillColor, skill.range * rangeBonus, skill.statusEffect, 2);
        }
        break;
      }

      case 'aoe_cursor':
      case 'produce_bomb': {
        const pt = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
        const rawTx = Math.max(40, Math.min(this.layout.width - 40, pt.x));
        const rawTy = Math.max(40, Math.min(this.layout.height - 40, pt.y));
        const maxRange = skill.range * rangeBonus;
        const dx = rawTx - this.playerX;
        const dy = rawTy - this.playerY;
        const d = Math.hypot(dx, dy);
        const tx = d > maxRange ? this.playerX + (dx / d) * maxRange : rawTx;
        const ty = d > maxRange ? this.playerY + (dy / d) * maxRange : rawTy;
        const farmBonus = skill.behavior === 'produce_bomb' ? 1 + (char.systemState.farmHarvestBonus ?? 0) * 0.08 : 1;
        this.spawnAoeFx(tx, ty, (skill.radius ?? 130) * rangeBonus, rawDamage * farmBonus, skillColor, skill.statusEffect);
        break;
      }

      case 'aoe_self':
        this.spawnAoeFx(this.playerX, this.playerY, (skill.radius ?? 160) * rangeBonus, rawDamage, skillColor, skill.statusEffect);
        break;

      case 'dash_strike':
      case 'blink': {
        const dist = skill.range;
        const ox = this.playerX;
        const oy = this.playerY;
        const tx = this.playerX + Math.cos(this.aimAngle) * dist;
        const ty = this.playerY + Math.sin(this.aimAngle) * dist;
        this.movePlayer(tx - this.playerX, ty - this.playerY);
        this.vfx.emitLightningArc(ox, oy, this.playerX, this.playerY, skillColor, 4);
        this.spawnAoeFx(this.playerX, this.playerY, 120, rawDamage, skillColor, skill.statusEffect);
        break;
      }

      case 'shield_reflect':
        this.shieldUntil = Date.now() + 6000;
        this.spawnAoeFx(this.playerX, this.playerY, 140, rawDamage * 0.8, skill.color);
        if (skill.id === 'bat_diet_kim_than') {
          useGameStore.getState().updateCharacter((c) => ({ ...c, hp: Math.min(derived.maxHp, c.hp + derived.maxHp * 0.15) }));
        }
        this.addFloatingText(this.playerX, this.playerY - 30, 'HỘ THỂ KIM THÂN!', '#facc15', 14);
        break;

      case 'summon_minion': {
        const count = skill.id === 'phan_than_chi_thuat' ? 3 : 2;
        for (let i = 0; i < count; i++) {
          this.allies.push({
            uid: `al_${Date.now()}_${i}`,
            kind: 'clone',
            name: skill.id === 'phan_than_chi_thuat' ? 'Đạo Thân' : 'U Linh',
            x: this.playerX + (i - 1) * 40,
            y: this.playerY + 25,
            hp: Math.round(derived.maxHp * 0.45),
            maxHp: Math.round(derived.maxHp * 0.45),
            atk: Math.round(rawDamage * 0.35),
            speed: 195,
            radius: 13,
            color: skill.color,
            life: 16,
            attackCd: 0.4,
          });
        }
        break;
      }

      case 'turret':
        this.allies.push({
          uid: `tur_${Date.now()}`,
          kind: 'turret',
          name: `Tháp Pháo Lv.${char.systemState.turretLevel ?? 1}`,
          x: this.playerX + Math.cos(this.aimAngle) * 45,
          y: this.playerY + Math.sin(this.aimAngle) * 45,
          hp: 400,
          maxHp: 400,
          atk: Math.round(rawDamage * (0.55 + (char.systemState.turretLevel ?? 1) * 0.12)),
          speed: 0,
          radius: 14,
          color: skill.color,
          life: 14,
          attackCd: 0.25,
        });
        break;

      case 'formation':
        this.fxList.push({
          id: `form_${Date.now()}`,
          kind: 'formation',
          x: this.playerX,
          y: this.playerY,
          radius: skill.radius ?? 170,
          angle: 0,
          color: skill.color,
          life: 8.5,
          maxLife: 8.5,
          damagePerTick: rawDamage * 0.32,
          healPerTick: derived.maxHp * 0.03,
          tickTimer: 0.5,
          formationMode: char.systemState.activeFormation,
          ownerIsPlayer: true,
        });
        break;

      case 'buff_pets':
        for (const al of this.allies) {
          al.hp = al.maxHp;
          al.atk = Math.round(al.atk * 1.25);
        }
        this.addFloatingText(this.playerX, this.playerY - 35, 'LINH THÚ CUỒNG HÓA!', '#34d399', 15);
        break;

      case 'drain_beam':
        this.fxList.push({
          id: `beam_${Date.now()}`,
          kind: 'beam',
          x: this.playerX,
          y: this.playerY,
          radius: skill.range,
          angle: this.aimAngle,
          color: skill.color,
          life: 0.25,
          maxLife: 0.25,
        });
        this.vfx.emitLightningArc(
          this.playerX,
          this.playerY,
          this.playerX + Math.cos(this.aimAngle) * skill.range,
          this.playerY + Math.sin(this.aimAngle) * skill.range,
          skillColor,
          4
        );
        this.hitInCone(this.playerX, this.playerY, skill.range, this.aimAngle, 0.35, rawDamage, isCrit, 'bleed');
        useGameStore.getState().updateCharacter((c) => ({
          ...c,
          hp: Math.min(derived.maxHp, c.hp + Math.round(rawDamage * 0.2)),
        }));
        break;

      case 'trap':
        this.fxList.push({
          id: `trap_${Date.now()}`,
          kind: 'trap',
          x: this.playerX,
          y: this.playerY,
          radius: skill.radius ?? 95,
          angle: 0,
          color: skill.color,
          life: 20,
          maxLife: 20,
          damagePerTick: rawDamage,
          ownerIsPlayer: true,
        });
        break;

      case 'orbit_blades': {
        const blades = (skill.projectileCount ?? 5) + extraProjectiles;
        const orbitR = skill.radius ?? 125;
        for (let i = 0; i < blades; i++) {
          this.fxList.push({
            id: `orb_blade_${Date.now()}_${i}`,
            kind: 'sword_orbit',
            x: this.playerX,
            y: this.playerY,
            radius: orbitR,
            angle: ((Math.PI * 2) / blades) * i,
            color: skillColor,
            life: 5.5,
            maxLife: 5.5,
            damagePerTick: rawDamage * 0.42,
            tickTimer: 0.25,
            ownerIsPlayer: true,
          });
        }
        break;
      }

      case 'chain_lightning': {
        const maxChain = (skill.projectileCount ?? 5) + extraProjectiles;
        const hitIds = new Set<string>();
        let curX = this.playerX;
        let curY = this.playerY;
        let hitsDone = 0;
        const sorted = [...this.monsters]
          .filter((m) => Math.hypot(m.x - this.playerX, m.y - this.playerY) <= skill.range * rangeBonus)
          .sort(
            (a, b) =>
              Math.hypot(a.x - (this.playerX + Math.cos(this.aimAngle) * 140), a.y - (this.playerY + Math.sin(this.aimAngle) * 140)) -
              Math.hypot(b.x - (this.playerX + Math.cos(this.aimAngle) * 140), b.y - (this.playerY + Math.sin(this.aimAngle) * 140))
          );

        let target = sorted[0];
        while (target && hitsDone < maxChain) {
          hitIds.add(target.uid);
          this.vfx.emitLightningArc(curX, curY, target.x, target.y, skillColor, 5);
          this.damageMonster(target, rawDamage * Math.pow(0.92, hitsDone), isCrit, skill.statusEffect ?? 'stun');
          curX = target.x;
          curY = target.y;
          hitsDone++;
          target = this.monsters
            .filter((m) => !hitIds.has(m.uid) && Math.hypot(m.x - curX, m.y - curY) <= 240)
            .sort((a, b) => Math.hypot(a.x - curX, a.y - curY) - Math.hypot(b.x - curX, b.y - curY))[0];
        }
        if (hitsDone === 0) {
          this.vfx.emitLightningArc(
            this.playerX,
            this.playerY,
            this.playerX + Math.cos(this.aimAngle) * skill.range * 0.85,
            this.playerY + Math.sin(this.aimAngle) * skill.range * 0.85,
            skillColor,
            4
          );
        }
        break;
      }

      case 'black_hole': {
        const pt = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
        const rawTx = Math.max(40, Math.min(this.layout.width - 40, pt.x));
        const rawTy = Math.max(40, Math.min(this.layout.height - 40, pt.y));
        const maxRange = skill.range * rangeBonus;
        const dx = rawTx - this.playerX;
        const dy = rawTy - this.playerY;
        const d = Math.hypot(dx, dy);
        const tx = d > maxRange ? this.playerX + (dx / d) * maxRange : rawTx;
        const ty = d > maxRange ? this.playerY + (dy / d) * maxRange : rawTy;
        this.fxList.push({
          id: `bh_${Date.now()}`,
          kind: 'black_hole',
          x: tx,
          y: ty,
          radius: (skill.radius ?? 165) * rangeBonus,
          angle: 0,
          color: skillColor,
          life: 3.4,
          maxLife: 3.4,
          damagePerTick: rawDamage * 0.35,
          tickTimer: 0.45,
          ownerIsPlayer: true,
        });
        break;
      }

      case 'meteor_rain': {
        const pt = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
        const rawTx = Math.max(40, Math.min(this.layout.width - 40, pt.x));
        const rawTy = Math.max(40, Math.min(this.layout.height - 40, pt.y));
        const maxRange = skill.range * rangeBonus;
        const dx = rawTx - this.playerX;
        const dy = rawTy - this.playerY;
        const d = Math.hypot(dx, dy);
        const tx = d > maxRange ? this.playerX + (dx / d) * maxRange : rawTx;
        const ty = d > maxRange ? this.playerY + (dy / d) * maxRange : rawTy;
        this.fxList.push({
          id: `mr_${Date.now()}`,
          kind: 'meteor_rain',
          x: tx,
          y: ty,
          radius: (skill.radius ?? 170) * rangeBonus,
          angle: 0,
          color: skillColor,
          life: 2.5,
          maxLife: 2.5,
          damagePerTick: rawDamage,
          tickTimer: 0.32,
          meteorCount: (skill.projectileCount ?? 6) + extraProjectiles,
          ownerIsPlayer: true,
        });
        break;
      }

      case 'boomerang': {
        const speed = 560;
        const flightTime = (skill.range * rangeBonus) / speed;
        this.projectiles.push({
          id: `boom_${Date.now()}`,
          from: 'player',
          x: this.playerX,
          y: this.playerY,
          vx: Math.cos(this.aimAngle) * speed,
          vy: Math.sin(this.aimAngle) * speed,
          radius: Math.max(14, Math.min(28, (skill.radius ?? 36) * 0.55)),
          damage: rawDamage,
          isCrit,
          color: skillColor,
          life: flightTime * 2.2,
          pierce: 99,
          hitSet: new Set(),
          statusEffect: skill.statusEffect,
          boomerang: true,
          returning: false,
          spinAngle: 0,
        });
        break;
      }

      case 'time_freeze': {
        const freezeR = (skill.radius ?? 320) * rangeBonus;
        this.fxList.push({
          id: `tf_${Date.now()}`,
          kind: 'time_freeze',
          x: this.playerX,
          y: this.playerY,
          radius: freezeR,
          angle: 0,
          color: skillColor,
          life: 3.4,
          maxLife: 3.4,
          tickTimer: 0.25,
          ownerIsPlayer: true,
        });
        const now = Date.now();
        for (const m of this.monsters) {
          if (Math.hypot(m.x - this.playerX, m.y - this.playerY) <= freezeR + m.radius) {
            const appliedMs = this.applyMonsterStun(m, 3400, now);
            m.slowUntil = Math.max(m.slowUntil, now + Math.max(1200, appliedMs + 1200));
            this.damageMonster(m, rawDamage * 0.75, isCrit);
          }
        }
        this.addFloatingText(this.playerX, this.playerY - 48, '⏳ THỜI KHÔNG NGƯNG ĐỌNG!', skillColor, 14);
        break;
      }

      case 'blood_nova': {
        const r = (skill.radius ?? 190) * rangeBonus;
        this.fxList.push({
          id: `bn_${Date.now()}`,
          kind: 'blood_nova',
          x: this.playerX,
          y: this.playerY,
          radius: r,
          angle: 0,
          color: skillColor,
          life: 0.42,
          maxLife: 0.42,
        });
        let totalDealt = 0;
        for (const m of this.monsters) {
          if (Math.hypot(m.x - this.playerX, m.y - this.playerY) <= r + m.radius) {
            this.damageMonster(m, rawDamage, isCrit, skill.statusEffect ?? 'bleed');
            totalDealt += rawDamage;
          }
        }
        const pvpT = this.getPvpTargetCoords();
        if (pvpT && Math.hypot(pvpT.x - this.playerX, pvpT.y - this.playerY) <= r + 20) {
          this.applyPvpDamageToOpponent(rawDamage, isCrit);
          totalDealt += rawDamage;
        }
        const healAmt = Math.min(Math.round(derived.maxHp * 0.45), Math.max(12, Math.round(totalDealt * 0.35)));
        if (totalDealt > 0) {
          useGameStore.getState().updateCharacter((c) => ({
            ...c,
            hp: Math.min(derived.maxHp, c.hp + healAmt),
          }));
          this.addFloatingText(this.playerX, this.playerY - 36, `+${healAmt} HP (Huyết Bạo)`, '#4ade80', 13);
        }
        break;
      }
    }
  }

  private tryCastSystemSkill() {
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;
    if (char.systemState?.isSleeping) store.toggleSleepMode(false);
    const sysDef = SYSTEM_MAP[char.systemId];
    if (!sysDef) return;

    if (this.dashTime > 0 && this.dashTime <= 0.12) {
      this.inputBuffer = { kind: 'skill', slot: 'system', expiresAt: Date.now() + INPUT_BUFFER_WINDOW_MS };
      return;
    }
    if (this.systemSkillCd > 0) {
      if (this.systemSkillCd <= 0.12) {
        this.inputBuffer = { kind: 'skill', slot: 'system', expiresAt: Date.now() + INPUT_BUFFER_WINDOW_MS };
        return;
      }
      this.addFloatingText(this.playerX, this.playerY - 40, `Hệ Thống CD ${this.systemSkillCd.toFixed(1)}s`, '#22d3ee', 12);
      return;
    }
    const sysMpNeed = Math.max(12, Math.round(sysDef.activeMpCost * SYSTEM_ACTIVE_MP_MULT * derived.mpCostMult));
    if (char.mp < sysMpNeed) {
      this.addFloatingText(this.playerX, this.playerY - 40, `Thiếu ${sysMpNeed} MP! Nhấn [2]`, '#38bdf8', 12);
      return;
    }

    const isGodMode = Boolean(store.adminGodMode && store.authUser?.role === 'admin');
    this.systemSkillCd = isGodMode
      ? 0.5
      : getEffectiveSystemActiveCooldown(sysDef.activeCooldown, derived.cooldownReduction);
    store.updateCharacter((c) => ({ ...c, mp: Math.max(0, c.mp - sysMpNeed) }));
    sfx.playSystemDing();
    this.addFloatingText(this.playerX, this.playerY - 50, `ĐINH! ${sysDef.activeSkillName.toUpperCase()}`, sysDef.color, 14);

    const power = (derived.physAtk + derived.magAtk) * 1.45;
    switch (char.systemId) {
      case 'signin':
        this.shieldUntil = Date.now() + 2600;
        store.updateCharacter((c) => ({
          ...c,
          hp: Math.min(derived.maxHp, c.hp + derived.maxHp * 0.25),
          mp: Math.min(derived.maxMp, c.mp + derived.maxMp * 0.3),
        }));
        break;
      case 'devour':
        this.spawnAoeFx(this.playerX, this.playerY, 210, power * 1.2, '#a855f7');
        store.updateCharacter((c) => ({ ...c, hp: Math.min(derived.maxHp, c.hp + derived.maxHp * 0.2) }));
        break;
      case 'hundred_crit':
        store.updateCharacter((c) => ({
          ...c,
          buffs: [
            ...c.buffs.filter((b) => b.id !== 'sys_hundred_crit'),
            { id: 'sys_hundred_crit', name: 'Thiên Địa Bạo Kích', critBonus: 1.0, expiresAt: Date.now() + 6000 },
          ],
        }));
        break;
      case 'copy': {
        // Also scan nearest elite/boss or shadow opponent to copy a random unowned skill!
        const unowned = SKILLS.filter((s) => !char.unlockedSkills.includes(s.id));
        if (unowned.length > 0 && (this.monsters.length > 0 || this.shadowOpp)) {
          const copied = unowned[Math.floor(Math.random() * unowned.length)];
          store.unlockSkill(copied.id);
          store.pushToast('Thần Cấp Sao Chép!', `Đã sao chép vĩnh viễn kỹ năng [${copied.name}]!`, 'system');
        }
        for (let i = 0; i < 6; i++) {
          this.spawnProjectile('player', this.playerX, this.playerY, this.aimAngle + (i - 2.5) * 0.14, 560, power * 0.55, true, '#38bdf8', 460);
        }
        break;
      }
      case 'reflect':
        this.shieldUntil = Date.now() + 2200;
        this.spawnAoeFx(this.playerX, this.playerY, 195, derived.defense * 3.8 + (char.systemState.vengeanceStored ?? 0), '#60a5fa', 'stun');
        break;
      case 'forge_god':
        for (let i = 0; i < 4; i++) {
          this.fxList.push({
            id: `sword_${Date.now()}_${i}`,
            kind: 'sword_orbit',
            x: this.playerX,
            y: this.playerY,
            radius: 75,
            angle: (Math.PI / 2) * i,
            color: '#fb923c',
            life: 12,
            maxLife: 12,
            damagePerTick: power * 0.35,
            tickTimer: 0.25,
            ownerIsPlayer: true,
          });
        }
        break;
      case 'necromancer':
        this.spawnAoeFx(this.playerX, this.playerY, 190, power, '#8b5cf6');
        for (let i = 0; i < 3; i++) {
          this.allies.push({
            uid: `skel_${Date.now()}_${i}`,
            kind: 'undead',
            name: 'Cốt Tướng',
            x: this.playerX + (i - 1) * 35,
            y: this.playerY + 25,
            hp: Math.round(derived.maxHp * 0.4),
            maxHp: Math.round(derived.maxHp * 0.4),
            atk: Math.round(power * 0.28),
            speed: 185,
            radius: 13,
            color: '#a78bfa',
            life: 20,
            attackCd: 0.4,
          });
        }
        break;
      case 'sci_tech':
        for (let i = 0; i < 2; i++) {
          this.allies.push({
            uid: `scitur_${Date.now()}_${i}`,
            kind: 'turret',
            name: 'Pháo Hạch Tâm',
            x: this.playerX + (i === 0 ? -45 : 45),
            y: this.playerY,
            hp: 500,
            maxHp: 500,
            atk: Math.round(power * 0.42),
            speed: 0,
            radius: 15,
            color: '#0ea5e9',
            life: 15,
            attackCd: 0.2,
          });
        }
        break;
      case 'one_slash': {
        const intentBonus = 1 + (char.systemState.swordIntent ?? 0) * 0.022;
        this.fxList.push({
          id: `oneslash_${Date.now()}`,
          kind: 'beam',
          x: this.playerX,
          y: this.playerY,
          radius: 560,
          angle: this.aimAngle,
          color: '#f43f5e',
          life: 0.32,
          maxLife: 0.32,
        });
        this.vfx.emitLightningArc(
          this.playerX,
          this.playerY,
          this.playerX + Math.cos(this.aimAngle) * 560,
          this.playerY + Math.sin(this.aimAngle) * 560,
          '#f43f5e',
          5.5
        );
        this.vfx.triggerShake(10, 0.24);
        this.hitInCone(this.playerX, this.playerY, 560, this.aimAngle, 0.5, power * 1.45 * intentBonus, true, 'bleed');
        store.updateCharacter((c) => ({ ...c, systemState: { ...c.systemState, swordIntent: 0 } }));
        break;
      }
      case 'fate_dice':
        store.rollFateDice();
        this.spawnAoeFx(this.playerX, this.playerY, 175, power * ((char.systemState.lastDiceRoll ?? 3) * 0.35), '#a3e635');
        break;
      case 'formation':
        this.fxList.push({
          id: `bigform_${Date.now()}`,
          kind: 'formation',
          x: this.playerX,
          y: this.playerY,
          radius: 220,
          angle: 0,
          color: '#2dd4bf',
          life: 10,
          maxLife: 10,
          damagePerTick: power * 0.45,
          healPerTick: derived.maxHp * 0.04,
          tickTimer: 0.5,
          ownerIsPlayer: true,
        });
        break;
      case 'shipper': {
        this.movePlayer(Math.cos(this.aimAngle) * 240, Math.sin(this.aimAngle) * 240);
        this.spawnAoeFx(this.playerX, this.playerY, 170, power * 1.15, '#38bdf8', 'stun');
        store.updateCharacter((c) => ({ ...c, stamina: Math.min(derived.maxStamina, c.stamina + 30) }));
        break;
      }
      case 'study_god':
        this.fxList.push({
          id: `math_${Date.now()}`,
          kind: 'formation',
          x: this.playerX,
          y: this.playerY,
          radius: 185,
          angle: 0,
          color: '#60a5fa',
          life: 8,
          maxLife: 8,
          damagePerTick: power * 0.42,
          tickTimer: 0.5,
          ownerIsPlayer: true,
        });
        for (const sid of char.equippedSkills) store.gainSkillMastery(sid, 15);
        break;
      case 'cleaner':
      case 'sect_sweeper':
        this.spawnAoeFx(this.playerX, this.playerY, 210, power * 1.2, sysDef.color, 'stun');
        store.grantGold(25, sysDef.shortName);
        break;
      case 'scavenger':
        this.spawnAoeFx(this.playerX, this.playerY, 195, power * 1.2, '#d97706', 'burn');
        store.addItemToInventory(createStaticItem('mat_huyen_thiet', 1));
        break;
      case 'debt_curse':
        this.spawnAoeFx(this.playerX, this.playerY, 195, power * 1.35, '#e11d48', 'bleed');
        store.updateCharacter((c) => ({
          ...c,
          buffs: [
            ...c.buffs.filter((b) => b.id !== 'debt_t_buff'),
            { id: 'debt_t_buff', name: 'Âm Sai Lực', atkBonus: 35, expiresAt: Date.now() + 7000 },
          ],
        }));
        break;
      case 'live_stream':
      case 'superstar':
        this.spawnAoeFx(this.playerX, this.playerY, 200, power * 1.15, sysDef.color, 'stun');
        store.updateCharacter((c) => ({
          ...c,
          systemState: { ...c.systemState, viewers: (c.systemState.viewers ?? 0) + 60 },
        }));
        break;
      case 'shelter':
        this.shieldUntil = Date.now() + 5000;
        this.spawnAoeFx(this.playerX, this.playerY, 175, power, '#64748b', 'stun');
        store.updateCharacter((c) => ({ ...c, hp: Math.min(derived.maxHp, c.hp + derived.maxHp * 0.25) }));
        break;
      case 'pill_cauldron':
        for (let i = 0; i < 5; i++) {
          this.spawnProjectile('player', this.playerX, this.playerY, this.aimAngle + (i - 2) * 0.2, 480, power * 0.52, true, '#fb923c', 420, 'poison');
        }
        break;
      case 'doctor_urban':
        store.updateCharacter((c) => ({ ...c, hp: Math.min(derived.maxHp, c.hp + derived.maxHp * 0.35) }));
        this.hitInCone(this.playerX, this.playerY, 400, this.aimAngle, 0.4, power * 1.3, true);
        break;
      case 'virus_evolve':
        this.spawnAoeFx(this.playerX, this.playerY, 220, power * 1.25, '#84cc16', 'poison');
        store.updateCharacter((c) => ({ ...c, hp: Math.min(derived.maxHp, c.hp + derived.maxHp * 0.2) }));
        break;
      case 'thief_god':
        this.movePlayer(Math.cos(this.aimAngle) * 220, Math.sin(this.aimAngle) * 220);
        this.spawnAoeFx(this.playerX, this.playerY, 150, power * 1.2, '#818cf8', 'bleed');
        store.grantGold(35, 'Thâu Thiên');
        break;
      case 'stock_god':
        for (let i = 0; i < 7; i++) {
          this.spawnProjectile('player', this.playerX, this.playerY, this.aimAngle + (i - 3) * 0.12, 520, power * 0.48, i % 2 === 0, i % 2 === 0 ? '#22c55e' : '#ef4444', 440);
        }
        break;
      case 'mecha_pilot':
        this.shieldUntil = Date.now() + 5000;
        for (let i = 0; i < 8; i++) {
          this.spawnProjectile('player', this.playerX, this.playerY, this.aimAngle + (i - 3.5) * 0.14, 540, power * 0.5, false, '#0ea5e9', 460, 'burn');
        }
        break;
      case 'apocalypse_base':
        for (let i = 0; i < 2; i++) {
          this.allies.push({
            uid: `ra_${Date.now()}_${i}`,
            kind: 'clone',
            name: 'Biệt Đội Hồng Cảnh',
            x: this.playerX + (i === 0 ? -40 : 40),
            y: this.playerY + 30,
            hp: Math.round(derived.maxHp * 0.5),
            maxHp: Math.round(derived.maxHp * 0.5),
            atk: Math.round(power * 0.35),
            speed: 200,
            radius: 14,
            color: '#f97316',
            life: 18,
            attackCd: 0.3,
          });
        }
        break;
      case 'nuclear_core':
        this.fxList.push({
          id: `nuc_${Date.now()}`,
          kind: 'beam',
          x: this.playerX,
          y: this.playerY,
          radius: 520,
          angle: this.aimAngle,
          color: '#22d3ee',
          life: 0.3,
          maxLife: 0.3,
        });
        this.vfx.emitLightningArc(
          this.playerX,
          this.playerY,
          this.playerX + Math.cos(this.aimAngle) * 520,
          this.playerY + Math.sin(this.aimAngle) * 520,
          '#22d3ee',
          5
        );
        this.vfx.triggerShake(9, 0.22);
        this.hitInCone(this.playerX, this.playerY, 520, this.aimAngle, 0.45, power * 1.6, true, 'burn');
        break;
      case 'time_loop':
        for (const k of Object.keys(this.skillCooldowns)) this.skillCooldowns[k] = 0;
        store.updateCharacter((c) => ({
          ...c,
          hp: Math.min(derived.maxHp, c.hp + derived.maxHp * 0.45),
          mp: Math.min(derived.maxMp, c.mp + derived.maxMp * 0.45),
        }));
        break;
      case 'world_creator':
        for (let i = 0; i < 3; i++) {
          const ang = this.aimAngle + (i - 1) * 0.5;
          this.spawnAoeFx(this.playerX + Math.cos(ang) * 180, this.playerY + Math.sin(ang) * 180, 165, power * 1.15, '#fde047', 'stun');
        }
        break;
      default:
        this.spawnAoeFx(this.playerX, this.playerY, 200, power * 1.35, sysDef.color, 'stun');
        break;
    }
  }

  private tryThrowCaptureOrb() {
    const store = useGameStore.getState();
    const char = store.character;
    if (!char || this.captureCd > 0) return;

    const caps = getCharacterCapabilities(char, { bypassAll: store.adminGodMode });
    if (!caps.pets.unlocked) {
      store.pushToast('🔒 Chưa Mở Khóa Ngự Thú', caps.pets.unlockHint, 'warn');
      return;
    }

    const orb =
      char.inventory.find((i) => i.templateId === 'orb_epic') ||
      char.inventory.find((i) => i.templateId === 'orb_rare') ||
      char.inventory.find((i) => i.templateId === 'orb_basic');

    if (!orb) {
      this.addFloatingText(this.playerX, this.playerY - 40, 'Hết Ngự Thú Hoàn!', '#f87171', 12);
      return;
    }

    store.removeItemFromInventory(orb.uid, 1);
    this.captureCd = 1.0;
    sfx.playCaptureThrow();

    this.projectiles.push({
      id: `orb_${Date.now()}`,
      from: 'player',
      x: this.playerX,
      y: this.playerY,
      vx: Math.cos(this.aimAngle) * 520,
      vy: Math.sin(this.aimAngle) * 520,
      radius: 10,
      damage: 0,
      isCrit: false,
      color: orb.color,
      life: 1.0,
      pierce: 1,
      hitSet: new Set(),
      isCaptureOrb: true,
      capturePower: orb.effect?.capturePower ?? 0.05,
    });
  }

  private spawnProjectile(
    from: SimProjectile['from'],
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    isCrit: boolean,
    color: string,
    range: number,
    statusEffect?: SimProjectile['statusEffect'],
    pierce = 1
  ) {
    this.projectiles.push({
      id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: isCrit ? 8 : 6,
      damage,
      isCrit,
      color,
      life: range / speed,
      pierce,
      hitSet: new Set(),
      statusEffect,
    });
  }

  private spawnAoeFx(
    x: number,
    y: number,
    radius: number,
    damage: number,
    color: string,
    statusEffect?: SimProjectile['statusEffect']
  ) {
    this.fxList.push({
      id: `aoe_${Date.now()}_${Math.random()}`,
      kind: 'aoe',
      x,
      y,
      radius,
      angle: 0,
      color,
      life: 0.35,
      maxLife: 0.35,
    });
    this.vfx.emitExplosion(x, y, radius, color, statusEffect);

    for (const m of this.monsters) {
      if (Math.hypot(m.x - x, m.y - y) <= radius + m.radius) {
        this.damageMonster(m, damage, false, statusEffect);
      }
    }
    this.tryHitWorldBossAt(x, y, radius, damage, false);
    this.checkPvpHitInRadius(x, y, radius, damage, false);
  }

  private tryHitWorldBossAt(x: number, y: number, radius: number, damage: number, isCrit: boolean) {
    const store = useGameStore.getState();
    const wb = store.worldBoss;
    const char = store.character;
    if (!wb || !wb.active || wb.zone !== this.currentZone || !char || char.isDead) return;
    if (Math.hypot(wb.x - x, wb.y - y) > radius + wb.radius + 20) return;

    const now = Date.now();
    if (now - this.lastWorldBossHitAt < 400) return;
    this.lastWorldBossHitAt = now;

    const dmg = Math.max(10, Math.round(damage));
    this.addFloatingText(wb.x, wb.y - wb.radius - 16, `🐉 -${dmg}`, isCrit ? '#fde047' : '#f43f5e', 16);
    api
      .hitWorldBoss(char.id, dmg)
      .then((res) => {
        store.setWorldBoss(res.boss);
        if (res.defeated && res.rewardText) {
          store.pushToast('🐉 WORLD BOSS BỊ HẠ!', res.rewardText, 'loot');
        }
      })
      .catch(() => {});
  }

  private hitInCone(
    ox: number,
    oy: number,
    range: number,
    dirAngle: number,
    halfAngle: number,
    damage: number,
    isCrit: boolean,
    statusEffect?: SimProjectile['statusEffect']
  ) {
    for (const m of this.monsters) {
      const dx = m.x - ox;
      const dy = m.y - oy;
      const dist = Math.hypot(dx, dy);
      if (dist > range + m.radius) continue;
      let diff = Math.atan2(dy, dx) - dirAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= halfAngle || dist < 34) {
        this.damageMonster(m, damage, isCrit, statusEffect);
      }
    }
    this.tryHitWorldBossAt(ox + Math.cos(dirAngle) * (range * 0.55), oy + Math.sin(dirAngle) * (range * 0.55), range * 0.65, damage, isCrit);

    // PvP cone check
    const target = this.getPvpTargetCoords();
    if (target) {
      const dx = target.x - ox;
      const dy = target.y - oy;
      const dist = Math.hypot(dx, dy);
      if (dist <= range + 18) {
        let diff = Math.atan2(dy, dx) - dirAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= halfAngle || dist < 34) {
          this.applyPvpDamageToOpponent(damage, isCrit);
        }
      }
    }
  }

  private getPvpTargetCoords(): { x: number; y: number } | null {
    const pvp = useGameStore.getState().activePvp;
    if (!pvp) return null;
    if (pvp.mode === 'shadow' && this.shadowOpp) return { x: this.shadowOpp.x, y: this.shadowOpp.y };
    if (pvp.mode === 'live' && pvp.remoteX !== undefined && pvp.remoteY !== undefined) {
      return { x: pvp.remoteX, y: pvp.remoteY };
    }
    return null;
  }

  private checkPvpHitInRadius(x: number, y: number, radius: number, damage: number, isCrit: boolean) {
    const t = this.getPvpTargetCoords();
    if (t && Math.hypot(t.x - x, t.y - y) <= radius + 18) {
      this.applyPvpDamageToOpponent(damage, isCrit);
    }
  }

  private applyPvpDamageToOpponent(rawDmg: number, isCrit: boolean) {
    const store = useGameStore.getState();
    const pvp = store.activePvp;
    if (!pvp || this.pvpFinished) return;

    if (pvp.mode === 'live' && pvp.roomId) {
      const finalDmg = Math.max(5, Math.round(rawDmg * 0.72));
      wsClient.send({ type: 'pvp:hit', roomId: pvp.roomId, damage: finalDmg, isCrit });
      if (isCrit) this.triggerHitstop(0.035);
      this.addFloatingText(pvp.remoteX ?? 600, (pvp.remoteY ?? 400) - 25, `${isCrit ? '💥' : ''}${finalDmg}`, isCrit ? '#facc15' : '#f8fafc', isCrit ? 16 : 13);
      return;
    }

    if (pvp.mode === 'shadow' && this.shadowOpp) {
      const mitigated = Math.max(4, Math.round(rawDmg - this.shadowOpp.derived.defense * 0.45));
      this.shadowOpp.hp = Math.max(0, this.shadowOpp.hp - mitigated);
      if (isCrit) this.triggerHitstop(0.035);
      store.updateActivePvpRemote({ opponentHp: this.shadowOpp.hp });
      this.addFloatingText(this.shadowOpp.x, this.shadowOpp.y - 28, `${isCrit ? '💥' : ''}${mitigated}`, isCrit ? '#facc15' : '#f8fafc', isCrit ? 16 : 13);

      // Reflect check
      if (this.shadowOpp.derived.reflectPct > 0) {
        this.damagePlayer(Math.round(mitigated * this.shadowOpp.derived.reflectPct * 0.4), 'Phản Đòn!');
      }

      if (this.shadowOpp.hp <= 0) {
        this.finishShadowPvp(true);
      }
    }
  }

  private finishShadowPvp(won: boolean) {
    if (this.pvpFinished) return;
    this.pvpFinished = true;
    const store = useGameStore.getState();
    const char = store.character;
    const pvp = store.activePvp;
    if (!char || !pvp) return;

    api
      .reportShadowPvp(char.id, won, pvp.opponentRating)
      .then((res) => {
        store.endPvpSession(
          won,
          won
            ? `Chiến thắng ${pvp.opponentName}! +${res.goldReward} Linh Thạch, Elo ${res.ratingDelta >= 0 ? `+${res.ratingDelta}` : res.ratingDelta} (Elo: ${res.pvpRating})`
            : `Thất bại trước ${pvp.opponentName}! +${res.goldReward} Linh Thạch an ủi, Elo ${res.ratingDelta}`,
          res.gold,
          res.pvpRating
        );
      })
      .catch(() => {
        store.endPvpSession(won, won ? `Đã đánh bại ${pvp.opponentName}!` : `Thất bại trước ${pvp.opponentName}!`);
      });
  }

  /**
   * Apply stun with Diminishing Returns on Bosses:
   * consecutive stuns within 10s decay 100% -> 50% -> 25% -> 6s stun immunity.
   */
  private applyMonsterStun(m: SimMonster, baseDurationMs: number, now: number): number {
    if (m.isDummy) return 0;
    if (!m.isBoss) {
      m.stunUntil = Math.max(m.stunUntil, now + baseDurationMs);
      return baseDurationMs;
    }
    const cur = this.bossStunDr.get(m.uid) ?? {
      stacks: 0,
      windowExpiresAt: 0,
      immuneUntil: 0,
      lastImmuneTextAt: 0,
    };
    if (now < cur.immuneUntil) {
      if (now - cur.lastImmuneTextAt >= 1200) {
        cur.lastImmuneTextAt = now;
        this.bossStunDr.set(m.uid, cur);
        this.addFloatingText(m.x, m.y - m.radius - 20, '🛡️ KHÁNG CHOÁNG!', '#cbd5e1', 12);
      }
      return 0;
    }
    if (now >= cur.windowExpiresAt) {
      cur.stacks = 0;
    }
    if (cur.stacks >= 3) {
      cur.stacks = 0;
      cur.windowExpiresAt = 0;
      cur.immuneUntil = now + BOSS_STUN_IMMUNE_MS;
      cur.lastImmuneTextAt = now;
      this.bossStunDr.set(m.uid, cur);
      this.addFloatingText(m.x, m.y - m.radius - 22, '🛡️ MIỄN NHIỄM CHOÁNG (6s)!', '#fde047', 13);
      return 0;
    }
    const mult = cur.stacks === 0 ? 1 : cur.stacks === 1 ? 0.5 : 0.25;
    const durationMs = Math.max(150, Math.round(baseDurationMs * mult));
    cur.stacks += 1;
    cur.windowExpiresAt = now + BOSS_STUN_DR_WINDOW_MS;
    this.bossStunDr.set(m.uid, cur);
    m.stunUntil = Math.max(m.stunUntil, now + durationMs);
    if (mult < 1) {
      this.addFloatingText(m.x, m.y - m.radius - 20, `⚡ Choáng ${Math.round(mult * 100)}%`, '#93c5fd', 11);
    }
    return durationMs;
  }

  private damageMonster(m: SimMonster, rawDmg: number, isCrit: boolean, status?: SimProjectile['statusEffect']) {
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;

    let finalRawDmg = rawDmg;
    let effectiveCrit = isCrit;
    let ignoreDef = false;
    if ((char.systemState?.cheatExecuteCharges ?? 0) > 0 && !m.isDummy) {
      finalRawDmg = rawDmg * 6;
      effectiveCrit = true;
      ignoreDef = true;
      store.updateCharacter((c) => ({
        ...c,
        systemState: {
          ...c.systemState,
          cheatExecuteCharges: Math.max(0, (c.systemState.cheatExecuteCharges ?? 0) - 1),
        },
      }));
      this.addFloatingText(m.x, m.y - m.radius - 26, '⚡ HACK NHẤT ĐAO 600%!', '#fde047', 15);
    }

    const dmg = Math.max(2, Math.round(finalRawDmg - (ignoreDef ? 0 : m.def * 0.42)));
    m.hp -= dmg;
    m.hitFlash = 0.1;

    if (effectiveCrit) sfx.playCrit();
    else sfx.playHit();
    this.vfx.emitHitSparks(m.x, m.y, effectiveCrit ? '#fde047' : '#38bdf8', effectiveCrit, this.aimAngle);
    if (effectiveCrit) {
      this.vfx.triggerShake(4, 0.1);
      this.triggerHitstop(0.035);
    }

    this.addFloatingText(
      m.x + (Math.random() - 0.5) * 16,
      m.y - m.radius - 6,
      `${effectiveCrit ? '💥' : ''}${dmg}`,
      effectiveCrit ? '#facc15' : '#f8fafc',
      effectiveCrit ? 16 : 13
    );

    if (derived.lifesteal > 0 && !m.isDummy) {
      const heal = Math.max(1, Math.round(dmg * derived.lifesteal));
      store.updateCharacter((c) => ({ ...c, hp: Math.min(derived.maxHp, c.hp + heal) }));
    }

    const now = Date.now();
    if (status === 'burn') m.burnUntil = now + 4000;
    if (status === 'slow') m.slowUntil = now + 3500;
    if (status === 'poison') m.poisonUntil = now + 4500;
    if (status === 'stun') this.applyMonsterStun(m, 1500, now);
    if (status === 'bleed') m.bleedUntil = now + 4000;

    if (m.isDummy && m.hp < 500000) {
      m.hp = m.maxHp;
    }

    if (m.hp <= 0 && !m.isDummy) {
      this.handleMonsterDeath(m);
    }
  }

  private handleMonsterDeath(m: SimMonster) {
    this.retireMonster(m);
    this.vfx.emitDeathBurst(m.x, m.y, m.color, m.isBoss);
    if (m.isBoss) {
      this.triggerHitstop(0.075);
    }
    const store = useGameStore.getState();
    const char = store.character;
    if (!char) return;

    const sp = MONSTER_MAP[m.speciesId];
    const [gMin, gMax] = m.goldReward;
    const modGoldMult =
      this.currentZone === 'rift'
        ? store.riftModifiers.reduce((a, b) => a * (b.goldMult ?? 1), 1)
        : 1;
    const hasCritCheat = (char.systemState?.cheatHundredCritCharges ?? 0) > 0;
    const cheatKillMult = hasCritCheat ? (Math.random() < 0.15 ? 50 : 10) : 1;
    const event = m.uid.startsWith('hunt_') ? festival(ensureCalendarSurvival(char.survival).totalDaysElapsed).kind : null;
    const dailyGold = event ? bonusGold(event, !!(m.isElite || m.isBoss), isNightTime(char.survival?.worldTimeMinutes)) : 1;
    const rawGold = Math.round((gMin + Math.random() * (gMax - gMin)) * modGoldMult * cheatKillMult * dailyGold);
    const baseGold = scaleStrictGoldReward(rawGold, 'monster');

    if (hasCritCheat) {
      sfx.playSystemDing();
      this.addFloatingText(m.x, m.y - 34, `💥 HACK BÁCH BỘI x${cheatKillMult}!`, '#fde047', 16);
    }

    this.drops.push({
      id: `drp_${Date.now()}_${Math.random()}`,
      x: m.x,
      y: m.y,
      kind: 'gold',
      label: `${baseGold} LT`,
      color: '#facc15',
      value: baseGold,
      life: 25,
    });

    // Drops from species
    if (sp) {
      const dropMult =
        this.currentZone === 'rift'
          ? store.riftModifiers.reduce((a, b) => a * (b.dropRateMult ?? 1), 1)
          : 1;
      for (const dr of sp.drops) {
        if (Math.random() < dr.chance * dropMult * (event === 'drops' ? 1.25 : 1)) {
          store.addItemToInventory(createStaticItem(dr.templateId, 1));
          this.addFloatingText(m.x, m.y - 25, `+${createStaticItem(dr.templateId).name}`, '#4ade80', 11);
        }
      }
    }

    // Equipment & Chest drops in open-world zones & Rift (scaled by distance Rank & Level!)
    if (this.currentZone !== 'dungeon') {
      const mobRankIdx = RANK_ORDER.indexOf(m.rank);
      if (m.isBoss || m.isElite || Math.random() < 0.26 + mobRankIdx * 0.03) {
        const rank = rollRankTier(char.baseStats.luk + (m.isBoss ? 25 : 6), m.isBoss ? 1 : 0, m.rank);
        const eq = generateRandomEquipment({
          level: Math.max(char.level, m.level),
          rank,
          luk: char.baseStats.luk,
        });
        store.addItemToInventory(eq);
        store.pushToast('Nhặt Trang Bị!', `[${eq.name}] (${rank})`, 'loot');
      }

      if (m.isBoss || (m.isElite && Math.random() < 0.45) || (mobRankIdx >= 2 && Math.random() < 0.1)) {
        const chestRank: RankTier = m.rank ?? (m.isBoss ? 'B' : 'D');
        const chest = createStaticItem(`chest_${chestRank}`, 1);
        store.addItemToInventory(chest);
        store.pushToast('Rơi Rương Báu!', `[${chest.name}]`, 'loot');
      }
    }

    // System-specific kill hooks
    if (char.systemId === 'devour') {
      this.drops.push({
        id: `soul_${Date.now()}_${Math.random()}`,
        x: m.x + 15,
        y: m.y + 10,
        kind: 'soul',
        label: 'Tinh Hồn',
        color: '#a855f7',
        value: m.isBoss ? 3 : 1,
        life: 25,
      });
    }
    if (char.systemId === 'necromancer') {
      const undeadCount = this.allies.filter((a) => a.kind === 'undead').length;
      if (undeadCount < 5) {
        this.allies.push({
          uid: `und_${Date.now()}_${Math.random()}`,
          kind: 'undead',
          name: 'Vong Linh',
          x: m.x,
          y: m.y,
          hp: Math.round((store.derived?.maxHp ?? 200) * 0.35),
          maxHp: Math.round((store.derived?.maxHp ?? 200) * 0.35),
          atk: Math.round((store.derived?.magAtk ?? 20) * 0.6),
          speed: 185,
          radius: 12,
          color: '#8b5cf6',
          life: 22,
          attackCd: 0.4,
        });
      }
    }

    // Grant EXP (scaled by expGainMult), +5 Stat Points per level, Kills, Viewers & Mission progress
    const expGain = Math.max(1, Math.round(m.expReward * (event === 'xp' ? 1.15 : 1) * (store.derived?.expGainMult ?? 1) * cheatKillMult));
    store.updateCharacter((c) => {
      const { level, exp, expToNext, gainedLevels } = applyExpGain(c.level, c.exp, c.expToNext, expGain);
      const nextMutCharge = c.systemId === 'mutation' ? (c.systemState.mutationCharge ?? 0) + (m.isBoss ? 55 : 18) : 0;
      const triggerMut = c.systemId === 'mutation' && nextMutCharge >= 100 && !c.systemState.pendingMutations;
      const dropTicket = Math.random() < (c.systemId === 'gacha' ? 0.25 : 0.05) ? 1 : 0;
      const viewerGain = c.systemId === 'live_stream' || c.systemId === 'superstar' ? (m.isBoss ? 35 : 8) : 0;

      if (gainedLevels > 0) {
        sfx.playLevelUp();
        this.vfx.emitLevelUpAura(this.playerX, this.playerY);
        store.pushToast(
          `LÊN CẤP ${level}!`,
          `+${gainedLevels * 5} Điểm Thuộc Tính Tự Do! Mở [I] để cộng điểm.`,
          'system'
        );
      }
      if (triggerMut) {
        store.pushToast('Đinh! Năng Lượng Đột Biến Đầy!', 'Nhấn [H] để chọn Đột Biến!', 'system');
      }

      return {
        ...c,
        level,
        exp,
        expToNext,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5,
        skillPoints: (c.skillPoints ?? 0) + gainedLevels,
        kills: c.kills + 1,
        bossKills: c.bossKills + (m.isBoss ? 1 : 0),
        systemState: {
          ...c.systemState,
          cheatHundredCritCharges: hasCritCheat
            ? Math.max(0, (c.systemState.cheatHundredCritCharges ?? 0) - 1)
            : c.systemState.cheatHundredCritCharges,
          viewers: (c.systemState.viewers ?? 0) + viewerGain,
          grievancePoints: (c.systemState.grievancePoints ?? 0) + (m.isBoss ? 18 : 4),
          enhanceEssence: (c.systemState.enhanceEssence ?? 0) + (Math.random() < 0.4 ? 1 : 0),
          gachaTickets: (c.systemState.gachaTickets ?? 0) + dropTicket,
          mutationCharge: triggerMut ? 0 : nextMutCharge,
          pendingMutations: triggerMut ? rollMutationChoices(c.systemState.mutations) : c.systemState.pendingMutations,
        },
      };
    });
    store.progressSystemMission('kills', 1);
    store.progressStory('slay_monsters', 1);
    store.progressGuildQuests('kill_monsters', 1, this.currentZone);
    if (m.isBoss) {
      store.progressStory('slay_boss', 1, getRealmForZone(this.currentZone));
      store.progressGuildQuests('kill_boss', 1, this.currentZone);
    }
    const latestChar = useGameStore.getState().character;
    if (latestChar) {
      if (latestChar.kills >= 2) store.completeTutorialStep('tut_move_combat');
      if (isNightTime(latestChar.survival?.worldTimeMinutes)) store.triggerHiddenQuest('hq_night_stalker');
      if (latestChar.kills >= 30) store.triggerHiddenQuest('hq_slayer_50');
      if (latestChar.level >= 10 || latestChar.bossKills >= 3) {
        store.triggerHiddenQuest('hq_supreme_awakening');
      }
    }
  }

  private maybeApplyMonsterAilment(char: CharacterState, zone: ZoneId): CharacterState['survival'] {
    const cur = ensureCalendarSurvival(char.survival);
    const now = Date.now();
    const isNight = isNightTime(cur.worldTimeMinutes);
    const raceDef = RACES[char.raceId ?? 'human'];
    const isImmune =
      Boolean(useGameStore.getState().adminGodMode && useGameStore.getState().authUser?.role === 'admin') ||
      (char.systemState?.cheatNoHungerUntil ?? 0) > now ||
      (char.buffs ?? []).some((b) => (b.ailmentImmuneUntil ?? 0) > now && b.expiresAt > now);
    if (isImmune || Math.random() > (isNight ? 0.4 : 0.28)) return cur;

    const kind: SurvivalAilmentKind =
      zone === 'poison_swamp'
        ? 'poison'
        : zone === 'volcano' || zone === 'desert_waste'
          ? 'burn'
          : zone === 'glacier' || zone === 'deep_ocean'
            ? 'chill'
            : zone === 'demon_realm' || zone === 'ghost_nether'
              ? 'miasma'
              : 'bleed';
    if (raceDef?.survivalBonuses.immuneAilments?.includes(kind)) return cur;

    const filtered = (cur.ailments ?? []).filter((a) => a.expiresAt > now && a.kind !== kind);
    filtered.push({ kind, expiresAt: now + 12000 });
    this.addFloatingText(this.playerX, this.playerY - 46, `☠️ Trúng ${kind.toUpperCase()}! [4] Giải`, '#fb7185', 11);
    return { ...cur, ailments: filtered };
  }

  private damagePlayer(rawDmg: number, labelPrefix?: string) {
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;
    if (store.adminGodMode && store.authUser?.role === 'admin') {
      this.addFloatingText(this.playerX, this.playerY - 30, 'GOD MODE!', '#fde047', 11);
      return;
    }
    if (this.isPlayerInSafeZone()) return;
    if (this.dashTime > 0) {
      this.addFloatingText(this.playerX, this.playerY - 30, 'NÉ ĐÒN!', '#2dd4bf', 12);
      return;
    }
    if (Math.random() < derived.dodgeRate) {
      this.addFloatingText(this.playerX, this.playerY - 30, 'THÂN PHÁP NÉ!', '#2dd4bf', 12);
      return;
    }

    if (this.activeManualAction) {
      this.cancelManualAction('Bị trúng đòn!');
    }

    const shieldFactor = this.shieldUntil > Date.now() ? 0.55 : 1;
    const dmg = Math.max(1, Math.round((rawDmg - derived.defense * 0.34) * shieldFactor * derived.dmgTakenMult));
    const nextHp = char.hp - dmg;

    this.addFloatingText(this.playerX, this.playerY - 30, `${labelPrefix ?? '-'}${dmg}`, '#ef4444', 14);

    // Near-death Protective Artifact (triggers when HP drops below 22% outside PvP)
    if (!store.activePvp && nextHp <= derived.maxHp * 0.22) {
      store.triggerHiddenQuest('hq_near_death_survivor');
      const ward = store.tryNearDeathOrRevive('ward');
      if (ward.triggered) {
        this.shieldUntil = Date.now() + ward.invulnSec * 1000;
        this.spawnAoeFx(this.playerX, this.playerY, 175, derived.magAtk * 1.3, '#38bdf8', 'stun');
        this.addFloatingText(this.playerX, this.playerY - 46, '🧿 HỘ MỆNH CỨU CHỦ!', '#38bdf8', 15);
        return;
      }
    }

    if (nextHp <= 0) {
      if (store.activePvp?.mode === 'shadow') {
        this.finishShadowPvp(false);
        return;
      }
      if (char.systemId === 'time_loop' && this.timeLoopReviveCd <= 0) {
        this.timeLoopReviveCd = 30;
        store.updateCharacter((c) => ({ ...c, hp: derived.maxHp, mp: derived.maxMp }));
        this.spawnAoeFx(this.playerX, this.playerY, 210, derived.magAtk * 2, '#2dd4bf', 'stun');
        sfx.playLevelUp();
        store.pushToast('HỒI QUY THỜI GIAN!', 'Đã tua ngược cái chết: Hồi 100% HP/MP!', 'system');
        return;
      }

      // Resurrection Artifact check (1-Life Permadeath savior!)
      const rev = store.tryNearDeathOrRevive('revive');
      if (rev.triggered) {
        this.shieldUntil = Date.now() + rev.invulnSec * 1000;
        this.spawnAoeFx(this.playerX, this.playerY, 220, derived.magAtk * 1.8, '#fde047', 'stun');
        this.addFloatingText(this.playerX, this.playerY - 50, '🔥 NIẾT BÀN TRÙNG SINH!', '#fde047', 16);
        return;
      }

      // True 1-Life Permadeath!
      store.markCharacterDead(
        `${labelPrefix ? `${labelPrefix} — ` : ''}Tử trận tại ${ZONES[this.currentZone]?.name ?? this.currentZone}`,
        Math.round(this.playerX),
        Math.round(this.playerY)
      );
      return;
    }

    const baseSurv = this.maybeApplyMonsterAilment(char, this.currentZone);
    const curSurvHit = ensureCalendarSurvival(baseSurv);
    const infBleed = Math.random() < 0.34 ? 22 + Math.round(Math.random() * 14) : 0;
    const infInfect = Math.random() < 0.14 ? 14 : 0;
    if (infBleed > 0) {
      this.addFloatingText(this.playerX, this.playerY - 52, 'Rách da! Bấm [Băng bó]', '#e5484d', 11);
    }
    const nextSurvival = {
      ...curSurvHit,
      bleedSeverity: Math.min(100, curSurvHit.bleedSeverity + infBleed),
      bandagedUntil: infBleed > 0 ? 0 : curSurvHit.bandagedUntil,
      infectionLevel: Math.min(100, curSurvHit.infectionLevel + infInfect),
      pain: Math.min(100, curSurvHit.pain + 14),
    };
    store.updateCharacter((c) => ({
      ...c,
      hp: nextHp,
      survival: nextSurvival,
      systemState:
        c.systemId === 'reflect'
          ? { ...c.systemState, vengeanceStored: Math.min(800, (c.systemState.vengeanceStored ?? 0) + dmg) }
          : c.systemState,
    }));
  }

  private updateAllies(dt: number, _now: number) {
    const kept: SimAllyUnit[] = [];
    for (const al of this.allies) {
      if (al.life > 0) {
        al.life -= dt;
        if (al.life <= 0) continue;
      }
      if (al.hp <= 0) continue;
      kept.push(al);

      al.attackCd = Math.max(0, al.attackCd - dt);

      // Find nearest target (Monster or Shadow Opp)
      let targetX = this.playerX + 45;
      let targetY = this.playerY + 25;
      let targetMob: SimMonster | null = null;
      let bestDist = 420;

      for (const m of this.monsters) {
        if (m.isDummy) continue;
        const d = Math.hypot(m.x - al.x, m.y - al.y);
        if (d < bestDist) {
          bestDist = d;
          targetMob = m;
          targetX = m.x;
          targetY = m.y;
        }
      }

      if (!targetMob && this.shadowOpp) {
        const d = Math.hypot(this.shadowOpp.x - al.x, this.shadowOpp.y - al.y);
        if (d < 500) {
          bestDist = d;
          targetX = this.shadowOpp.x;
          targetY = this.shadowOpp.y;
        }
      }

      if (al.kind !== 'turret') {
        const distToTarget = Math.hypot(targetX - al.x, targetY - al.y);
        if (distToTarget > 48) {
          const ang = Math.atan2(targetY - al.y, targetX - al.x);
          al.x += Math.cos(ang) * al.speed * dt;
          al.y += Math.sin(ang) * al.speed * dt;
        }
      }

      if (al.attackCd <= 0) {
        if (targetMob && bestDist <= (al.kind === 'turret' ? 350 : 75)) {
          al.attackCd = al.kind === 'turret' ? 0.55 : 0.9;
          if (al.kind === 'turret') {
            const ang = Math.atan2(targetMob.y - al.y, targetMob.x - al.x);
            this.spawnProjectile('turret', al.x, al.y, ang, 560, al.atk, false, '#22d3ee', 380);
          } else {
            this.damageMonster(targetMob, al.atk, false);
          }
        } else if (!targetMob && this.shadowOpp && bestDist <= (al.kind === 'turret' ? 360 : 80)) {
          al.attackCd = 0.9;
          this.applyPvpDamageToOpponent(al.atk, false);
        }
      }
    }
    this.allies = kept;
  }

  private updateMonsters(dt: number, now: number) {
    const sz = this.layout.starterZone;
    const playerInSafe = this.isPlayerInSafeZone();
    const isNight = isNightTime(useGameStore.getState().character?.survival?.worldTimeMinutes);
    const aggroDist = isNight ? 760 : 620;
    const nightSpdMult = isNight ? 1.18 : 1;
    const nightCdMult = isNight ? 0.85 : 1;

    for (const m of this.monsters) {
      if (m.isDummy) continue;
      m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (m.stunUntil > now) continue;

      // Status ticks
      if (m.burnUntil > now && Math.random() < dt * 2) this.damageMonster(m, 8, false);
      if (m.poisonUntil > now && Math.random() < dt * 2) this.damageMonster(m, 7, false);
      if (m.bleedUntil > now && Math.random() < dt * 2) this.damageMonster(m, 6, false);

      // Keep monsters outside the Starter Safe Zone perimeter!
      if (sz) {
        const sdx = m.x - sz.x;
        const sdy = m.y - sz.y;
        const sDist = Math.hypot(sdx, sdy);
        const minSafe = sz.radius + m.radius + 14;
        if (sDist < minSafe) {
          const pushAng = sDist > 0.01 ? Math.atan2(sdy, sdx) : 0;
          m.x = sz.x + Math.cos(pushAng) * minSafe;
          m.y = sz.y + Math.sin(pushAng) * minSafe;
        }
      }

      const speedFactor = (m.slowUntil > now ? 0.5 : 1) * nightSpdMult;
      const dx = this.playerX - m.x;
      const dy = this.playerY - m.y;
      const dist = Math.hypot(dx, dy);

      if (m.chargeTelegraph > 0) {
        m.chargeTelegraph -= dt;
        if (m.chargeTelegraph <= 0 && !playerInSafe) {
          m.x += Math.cos(m.chargeAngle) * 140;
          m.y += Math.sin(m.chargeAngle) * 140;
        }
        continue;
      }

      m.attackTimer -= dt;

      if (!playerInSafe && dist < aggroDist) {
        const ang = Math.atan2(dy, dx);
        if (m.behavior === 'ranged' && dist > 230) {
          m.x += Math.cos(ang) * m.speed * speedFactor * dt;
          m.y += Math.sin(ang) * m.speed * speedFactor * dt;
        } else if (m.behavior !== 'ranged' && dist > m.radius + 18) {
          m.x += Math.cos(ang) * m.speed * speedFactor * dt;
          m.y += Math.sin(ang) * m.speed * speedFactor * dt;
        }

        if (m.attackTimer <= 0) {
          if (m.behavior === 'ranged' && dist < 440) {
            m.attackTimer = 1.9 * nightCdMult;
            this.spawnProjectile('enemy', m.x, m.y, ang, 310, m.atk, false, m.color, 460);
          } else if (m.behavior === 'charger' && dist < 240 && dist > 60) {
            m.attackTimer = 3.2 * nightCdMult;
            m.chargeTelegraph = 0.55;
            m.chargeAngle = ang;
          } else if (m.behavior === 'exploder' && dist <= m.radius + 26) {
            this.vfx.emitExplosion(m.x, m.y, 78, m.color);
            this.damagePlayer(m.atk);
            this.retireMonster(m);
            continue;
          } else if (m.behavior === 'boss' && dist < 460) {
            m.attackTimer = 2.0 * nightCdMult;
            for (let i = -1; i <= 1; i++) {
              this.spawnProjectile('enemy', m.x, m.y, ang + i * 0.25, 320, m.atk * 0.9, false, '#f43f5e', 460);
            }
          } else if (dist <= m.radius + 26) {
            m.attackTimer = 1.1 * nightCdMult;
            this.damagePlayer(m.atk);
            // Reflect damage back to melee monster!
            const reflectPct = useGameStore.getState().derived?.reflectPct ?? 0;
            if (reflectPct > 0) {
              this.damageMonster(m, m.atk * reflectPct, false);
            }
          }
        }
      }

      m.x = Math.max(m.radius, Math.min(this.layout.width - m.radius, m.x));
      m.y = Math.max(m.radius, Math.min(this.layout.height - m.radius, m.y));
    }
  }

  private updateShadowPvp(dt: number, now: number) {
    const opp = this.shadowOpp;
    if (!opp || this.pvpFinished) return;

    const dx = this.playerX - opp.x;
    const dy = this.playerY - opp.y;
    const dist = Math.hypot(dx, dy);
    opp.aimAngle = Math.atan2(dy, dx);

    const desiredDist = opp.state.equipment.weapon?.weaponStyle === 'melee' ? 65 : 220;
    if (dist > desiredDist) {
      opp.x += Math.cos(opp.aimAngle) * opp.derived.moveSpeed * 0.85 * dt;
      opp.y += Math.sin(opp.aimAngle) * opp.derived.moveSpeed * 0.85 * dt;
    } else if (dist < desiredDist - 40) {
      opp.x -= Math.cos(opp.aimAngle) * opp.derived.moveSpeed * 0.65 * dt;
      opp.y -= Math.sin(opp.aimAngle) * opp.derived.moveSpeed * 0.65 * dt;
    }

    opp.x = Math.max(30, Math.min(this.layout.width - 30, opp.x));
    opp.y = Math.max(30, Math.min(this.layout.height - 30, opp.y));

    opp.attackCd -= dt;
    opp.skillCd -= dt;

    if (opp.skillCd <= 0) {
      opp.skillCd = 3.2;
      const skId = opp.state.equippedSkills[Math.floor(Math.random() * 4)];
      const sk = SKILL_MAP[skId];
      if (sk) {
        this.spawnProjectile(
          'enemy',
          opp.x,
          opp.y,
          opp.aimAngle,
          440,
          (opp.derived.physAtk + opp.derived.magAtk) * 0.55 * sk.powerScale * 0.7,
          false,
          sk.color,
          480
        );
      }
    } else if (opp.attackCd <= 0 && dist < 380) {
      opp.attackCd = 0.85;
      this.spawnProjectile('enemy', opp.x, opp.y, opp.aimAngle, 420, opp.derived.physAtk * 0.75, false, '#f43f5e', 420);
    }

    if (opp.shieldUntil < now && Math.random() < dt * 0.05) {
      opp.shieldUntil = now + 2500;
    }
  }

  private updateProjectiles(dt: number, _now: number) {
    const alive: SimProjectile[] = [];
    for (const pr of this.projectiles) {
      pr.life -= dt;
      if (pr.life <= 0) continue;
      if (pr.boomerang) {
        pr.spinAngle = (pr.spinAngle ?? 0) + dt * 22;
        if (!pr.returning && pr.life <= 0.9) {
          pr.returning = true;
          pr.hitSet.clear();
        }
        if (pr.returning) {
          const backAng = Math.atan2(this.playerY - pr.y, this.playerX - pr.x);
          const speed = Math.hypot(pr.vx, pr.vy) || 560;
          pr.vx = Math.cos(backAng) * speed;
          pr.vy = Math.sin(backAng) * speed;
          if (Math.hypot(this.playerX - pr.x, this.playerY - pr.y) < 28) {
            continue;
          }
        }
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (Math.random() < 0.38) {
        this.vfx.emitProjectileTrail(pr.x, pr.y, pr.color, pr.radius);
      }
      if (!pr.boomerang && this.collidesObstacle(pr.x, pr.y, pr.radius)) continue;

      if (pr.from === 'enemy') {
        if (Math.hypot(pr.x - this.playerX, pr.y - this.playerY) <= pr.radius + 16) {
          this.damagePlayer(pr.damage);
          continue;
        }
      } else {
        let consumed = false;
        for (const m of this.monsters) {
          if (pr.hitSet.has(m.uid)) continue;
          if (Math.hypot(pr.x - m.x, pr.y - m.y) <= pr.radius + m.radius) {
            pr.hitSet.add(m.uid);
            if (pr.isCaptureOrb) {
              this.attemptCaptureMonster(m, pr.capturePower ?? 0.05);
              consumed = true;
              break;
            }
            this.damageMonster(m, pr.damage, pr.isCrit, pr.statusEffect);
            pr.pierce--;
            if (pr.pierce <= 0) {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) continue;

        if (!pr.isCaptureOrb) {
          this.tryHitWorldBossAt(pr.x, pr.y, pr.radius + 14, pr.damage, pr.isCrit);
        }

        const pvpT = this.getPvpTargetCoords();
        if (!pr.isCaptureOrb && pvpT && !pr.hitSet.has('pvp_opp') && Math.hypot(pr.x - pvpT.x, pr.y - pvpT.y) <= pr.radius + 18) {
          pr.hitSet.add('pvp_opp');
          this.applyPvpDamageToOpponent(pr.damage, pr.isCrit);
          continue;
        }
      }
      alive.push(pr);
    }
    this.projectiles = alive;
  }

  private attemptCaptureMonster(m: SimMonster, orbPower: number) {
    if (m.isDummy) {
      this.addFloatingText(m.x, m.y - 30, 'Cọc gỗ không bắt được!', '#94a3b8', 12);
      return;
    }
    const store = useGameStore.getState();
    const char = store.character;
    const derived = store.derived;
    const species = MONSTER_MAP[m.speciesId];
    if (!char || !derived || !species) return;

    const hpRatio = m.hp / m.maxHp;
    const hasCaptureCheat = (char.systemState?.cheatExecuteCharges ?? 0) > 0;
    const hpFactor = hpRatio > 0.65 ? 0.15 : hpRatio > 0.35 ? 0.55 : 1.0;
    const extra = m.uid.startsWith('hunt_') && festival(ensureCalendarSurvival(char.survival).totalDaysElapsed).kind === 'capture' ? .05 : 0;
    const chance = hasCaptureCheat
      ? 1.0
      : Math.min(0.85, m.captureBaseRate * hpFactor + derived.captureBonus * 0.6 + orbPower * 0.7 + extra);

    if (hasCaptureCheat) {
      store.updateCharacter((c) => ({
        ...c,
        systemState: {
          ...c.systemState,
          cheatExecuteCharges: Math.max(0, (c.systemState.cheatExecuteCharges ?? 0) - 1),
        },
      }));
      this.addFloatingText(m.x, m.y - 54, '⚡ HACK BẮT THÚ 100%!', '#fde047', 15);
    }

    if (Math.random() <= chance) {
      const bonusRarity = char.systemId === 'beast_tamer' ? 1 : 0;
      const pet = createCapturedPet(species, bonusRarity, m.rank);
      const activeCount = char.pets.filter((p) => p.active).length;
      if (activeCount < derived.maxActivePets) pet.active = true;

      this.retireMonster(m);
      store.updateCharacter((c) => ({
        ...c,
        captures: c.captures + 1,
        pets: [pet, ...c.pets],
      }));
      this.rebuildActivePets();
      store.completeTutorialStep('tut_pet_capture');
      sfx.playCaptureSuccess();
      this.addFloatingText(m.x, m.y - 35, `BẮT THÀNH CÔNG ${pet.name}!`, '#4ade80', 16);
      store.pushToast('Thu Phục Linh Thú!', `Đã bắt [${pet.name}] (${pet.rarity.toUpperCase()})!`, 'loot');
    } else {
      sfx.playHit();
      this.addFloatingText(m.x, m.y - 35, `THẤT BẠI (${Math.round(chance * 100)}%)`, '#f87171', 13);
    }
  }

  private updateFx(dt: number, _now: number) {
    const next: SimZoneFx[] = [];
    for (const fx of this.fxList) {
      fx.life -= dt;
      if (fx.life <= 0) continue;

      if (fx.kind === 'sword_orbit') {
        fx.angle += dt * 4.5;
        fx.x = this.playerX + Math.cos(fx.angle) * fx.radius;
        fx.y = this.playerY + Math.sin(fx.angle) * fx.radius;
        fx.tickTimer = (fx.tickTimer ?? 0) - dt;
        if (fx.tickTimer <= 0) {
          fx.tickTimer = 0.35;
          for (const m of this.monsters) {
            if (Math.hypot(m.x - fx.x, m.y - fx.y) <= m.radius + 26) {
              this.damageMonster(m, fx.damagePerTick ?? 15, false);
            }
          }
        }
      } else if (fx.kind === 'formation') {
        fx.tickTimer = (fx.tickTimer ?? 0) - dt;
        if (fx.tickTimer <= 0) {
          fx.tickTimer = 0.7;
          if (fx.healPerTick && Math.hypot(this.playerX - fx.x, this.playerY - fx.y) <= fx.radius) {
            const store = useGameStore.getState();
            const maxHp = store.derived?.maxHp ?? 300;
            store.updateCharacter((c) => ({ ...c, hp: Math.min(maxHp, c.hp + fx.healPerTick!) }));
          }
          for (const m of this.monsters) {
            if (Math.hypot(m.x - fx.x, m.y - fx.y) <= fx.radius + m.radius) {
              this.damageMonster(m, fx.damagePerTick ?? 18, false, 'slow');
            }
          }
        }
      } else if (fx.kind === 'trap') {
        let triggered = false;
        for (const m of this.monsters) {
          if (!m.isDummy && Math.hypot(m.x - fx.x, m.y - fx.y) <= m.radius + 26) {
            this.spawnAoeFx(fx.x, fx.y, fx.radius, fx.damagePerTick ?? 45, fx.color, 'stun');
            triggered = true;
            break;
          }
        }
        if (triggered) continue;
      } else if (fx.kind === 'black_hole') {
        for (const m of this.monsters) {
          if (m.isDummy) continue;
          const dx = fx.x - m.x;
          const dy = fx.y - m.y;
          const d = Math.hypot(dx, dy);
          if (d <= fx.radius + 90 && d > 12) {
            const pull = 195 * dt;
            m.x += (dx / d) * pull;
            m.y += (dy / d) * pull;
          }
        }
        fx.tickTimer = (fx.tickTimer ?? 0) - dt;
        if (fx.tickTimer <= 0) {
          fx.tickTimer = 0.45;
          for (const m of this.monsters) {
            if (Math.hypot(m.x - fx.x, m.y - fx.y) <= fx.radius + m.radius) {
              this.damageMonster(m, fx.damagePerTick ?? 35, false, 'slow');
            }
          }
        }
        if (fx.life <= dt * 1.5) {
          this.spawnAoeFx(fx.x, fx.y, fx.radius, (fx.damagePerTick ?? 40) * 2.2, fx.color, 'stun');
        }
      } else if (fx.kind === 'meteor_rain') {
        if (!fx.meteorTarget && (fx.meteorCount ?? 0) > 0) {
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.random() * fx.radius * 0.6;
          fx.meteorTarget = { x: fx.x + Math.cos(ang) * dist, y: fx.y + Math.sin(ang) * dist };
        }
        fx.tickTimer = (fx.tickTimer ?? 0) - dt;
        if (fx.tickTimer <= 0 && fx.meteorTarget) {
          fx.tickTimer = 0.34;
          fx.meteorCount = (fx.meteorCount ?? 1) - 1;
          const { x: mx, y: my } = fx.meteorTarget;
          fx.meteorTarget = undefined;
          this.spawnAoeFx(mx, my, Math.max(75, fx.radius * 0.56), fx.damagePerTick ?? 45, fx.color, 'burn');
        }
      } else if (fx.kind === 'time_freeze') {
        const now = Date.now();
        const freezeEnd = now + 300;
        for (const m of this.monsters) {
          if (Math.hypot(m.x - fx.x, m.y - fx.y) <= fx.radius + m.radius) {
            if (m.isBoss) {
              m.slowUntil = Math.max(m.slowUntil, freezeEnd);
            } else {
              m.stunUntil = Math.max(m.stunUntil, freezeEnd);
            }
          }
        }
      }

      next.push(fx);
    }
    this.fxList = next;
  }

  private updateDrops(dt: number) {
    // Drops stay on the ground and require pressing [F] manually to pick up (no magnetic auto-loot).
    const kept: SimDrop[] = [];
    for (const d of this.drops) {
      d.life -= dt;
      if (d.life <= 0) continue;
      kept.push(d);
    }
    this.drops = kept;
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size = 13) {
    this.texts.push({
      id: `txt_${Date.now()}_${Math.random()}`,
      x,
      y,
      vy: -36,
      text,
      color,
      size,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  private updateFloatingTexts(dt: number) {
    this.texts = this.texts.filter((t) => {
      t.life -= dt;
      t.y += t.vy * dt;
      return t.life > 0;
    });
  }

  private render() {
    const store = useGameStore.getState();
    if (store.activeModal === 'house') return;
    const char = store.character;
    const derived = store.derived;
    if (!char || !derived || char.isDead) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const cw = Math.max(300, Math.floor(rect.width));
    const ch = Math.max(200, Math.floor(rect.height));

    if (this.overlayCanvas && this.overlayCtx) {
      if (
        this.overlayCanvas.width !== Math.floor(cw * dpr) ||
        this.overlayCanvas.height !== Math.floor(ch * dpr)
      ) {
        this.overlayCanvas.width = Math.floor(cw * dpr);
        this.overlayCanvas.height = Math.floor(ch * dpr);
      }
      this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    } else if (!this.renderer3d && this.overlayCtx) {
      if (this.canvas.width !== Math.floor(cw * dpr) || this.canvas.height !== Math.floor(ch * dpr)) {
        this.canvas.width = Math.floor(cw * dpr);
        this.canvas.height = Math.floor(ch * dpr);
      }
      this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const liveOpp =
      store.activePvp?.mode === 'live'
        ? {
            name: store.activePvp.opponentName,
            x: store.activePvp.remoteX ?? 1000,
            y: store.activePvp.remoteY ?? 410,
            aimAngle: store.activePvp.remoteAim ?? Math.PI,
            hp: store.activePvp.opponentHp,
            maxHp: store.activePvp.opponentMaxHp,
            cloakColor: store.activePvp.opponentCloakColor,
          }
        : null;

    const snap: RenderSnapshot = {
      zone: this.currentZone,
      layout: this.layout,
      camX: this.camX,
      camY: this.camY,
      playerX: this.playerX,
      playerY: this.playerY,
      aimAngle: this.aimAngle,
      dashTime: this.dashTime,
      shieldUntil: this.shieldUntil,
      walkPhase: this.walkPhase,
      isMoving: this.isMoving,
      attackSwing: this.attackSwing,
      vfx: this.vfx,
      aimPreview: this.buildAimPreview(),
      char,
      derived,
      monsters: this.monsters,
      allies: this.allies,
      projectiles: this.projectiles,
      fxList: this.fxList,
      drops: this.drops,
      texts: this.texts,
      onlinePlayers: store.onlinePlayers,
      shadowOpponent: this.shadowOpp,
      liveOpponent: liveOpp,
      nearbyPrompt: this.nearbyPrompt,
      dungeonBgColor:
        this.currentZone === 'dungeon' && store.activeDungeon
          ? DUNGEON_MAP[store.activeDungeon.rank]?.bgColor
          : undefined,
      worldEvent: store.worldEvent,
      worldBoss: store.worldBoss,
      worldCities: store.worldCities,
      worldTombstones: store.worldTombstones,
      caravanPos: store.caravan?.active
        ? {
            x: this.caravanCartX,
            y: this.caravanCartY,
            hp: store.caravan.cartHp,
            maxHp: store.caravan.cartMaxHp,
            targetX: store.caravan.targetX,
            targetY: store.caravan.targetY,
            targetName: store.caravan.targetName,
          }
        : null,
      relicCarrierActive: store.relicCarrierUntil > Date.now(),
      questWaypoint: this.computeQuestWaypoint(),
      appraisedMonsterUids: this.appraisedMonsterUids,
      smoothWorldTimeMinutes:
        ensureCalendarSurvival(char.survival).worldTimeMinutes +
        (this.stardewTickAccum / STARDEW_REAL_SEC_PER_10_MIN) * 10,
      manualAction: this.getManualActionSnapshot(),
      campfire: (() => {
        const sv = ensureCalendarSurvival(char.survival);
        const rem = (sv.campfireActiveUntil - Date.now()) / 1000;
        return rem > 0 ? { x: sv.campfireX, y: sv.campfireY, remainingSec: rem } : null;
      })(),
    };

    if (this.renderMode === '3d' && this.renderer3d) {
      this.renderer3d.render(snap, cw, ch, this.lastSimDt);
      if (this.overlayCtx) {
        renderOverlay2D(this.overlayCtx, cw, ch, snap, (wx, wy, wz) =>
          this.renderer3d!.worldToScreen(wx, wy, wz)
        );
      }
    } else if (this.overlayCtx) {
      renderGameFrame(this.overlayCtx, cw, ch, snap);
    }
  }

  private computeQuestWaypoint(): { x: number; y: number; label: string; color: string } | null {
    const store = useGameStore.getState();
    const char = store.character;
    if (!char || this.currentZone === 'pvp_arena' || this.currentZone === 'dungeon') return null;

    const tm = char.activeTreasureMarker;
    if (tm && tm.zone === this.currentZone) {
      return { x: tm.x, y: tm.y, label: '⛏️ Kho Báu', color: '#facc15' };
    }

    const tut = char.tutorial ?? createInitialTutorialState();
    const nextQuest = TUTORIAL_QUESTS.find(
      (q) => !tut.claimedIds.includes(q.id) && !tut.completedIds.includes(q.id)
    );
    if (!nextQuest) return null;

    if (nextQuest.id === 'tut_npc_loot') {
      if (this.currentZone === 'hub') {
        const mkt = HUB_STATIONS.find((s) => s.id === 'market');
        if (mkt) return { x: mkt.x, y: mkt.y, label: '🏪 Thương Hội / NPC [F]', color: '#facc15' };
      } else if (this.layout.settlements?.length) {
        let bestSt: { x: number; y: number } | null = null;
        let bestDist = Infinity;
        for (const stl of this.layout.settlements) {
          const st = stl.stations.find((s) => s.id === 'market') ?? stl.stations[0];
          const px = st ? st.x : stl.x;
          const py = st ? st.y : stl.y;
          const d = Math.hypot(px - this.playerX, py - this.playerY);
          if (d < bestDist) {
            bestDist = d;
            bestSt = { x: px, y: py };
          }
        }
        if (bestSt) return { x: bestSt.x, y: bestSt.y, label: '🏪 Thương Hội / NPC [F]', color: '#facc15' };
      }
    }

    if (nextQuest.id === 'tut_rest_graduate') {
      if (this.currentZone === 'hub') {
        const home = HUB_STATIONS.find((s) => s.id === 'home');
        if (home) return { x: home.x, y: home.y, label: '🏠 Nghỉ Ngơi / Ngủ Qua Đêm', color: '#34d399' };
      } else if (this.layout.settlements?.length) {
        let bestStl: { x: number; y: number } | null = null;
        let bestDist = Infinity;
        for (const stl of this.layout.settlements) {
          const d = Math.hypot(stl.x - this.playerX, stl.y - this.playerY);
          if (d < bestDist) {
            bestDist = d;
            bestStl = { x: stl.x, y: stl.y };
          }
        }
        if (bestStl) return { x: bestStl.x, y: bestStl.y, label: '🏠 Nghỉ Ngơi / Ngủ Qua Đêm', color: '#34d399' };
      }
    }

    return null;
  }
}
