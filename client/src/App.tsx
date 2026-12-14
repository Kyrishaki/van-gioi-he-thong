import { HouseInterior } from './components/HouseInterior';
import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { SHIFT_TAP_THRESHOLD_MS } from '../../shared/controls';
import type { ManualActionState, RankTier } from '../../shared/types';
import { api, getStoredAuthToken, setStoredAuthToken } from './api/http';
import { wsClient } from './api/wsClient';
import { useGameStore } from './store/useGameStore';
import { GameEngine } from './engine/GameEngine';
import type { AppraisedTargetInfo } from './engine/Renderer';
import { AuthScreen } from './components/AuthScreen';
import { CharacterSelect } from './components/CharacterSelect';
import { CreationScreen } from './components/CreationScreen';
import { GameHUD } from './components/GameHUD';
import { MobileControls } from './components/MobileControls';
import { WorldChat } from './components/WorldChat';
import { PermadeathOverlay } from './components/PermadeathOverlay';
import { OfflineSleepModal } from './components/OfflineSleepModal';
import { DaySummaryModal } from './components/DaySummaryModal';
import { HotkeysOverlay } from './components/HotkeysOverlay';
import { hideSystemTooltip, SystemTooltipOverlay } from './components/SystemTooltip';
import { sfx } from './audio/sfx';

const SystemPanel = lazy(() => import('./components/SystemPanel').then((m) => ({ default: m.SystemPanel })));
const InventoryPanel = lazy(() => import('./components/InventoryPanel').then((m) => ({ default: m.InventoryPanel })));
const PetPanel = lazy(() => import('./components/PetPanel').then((m) => ({ default: m.PetPanel })));
const FarmPanel = lazy(() => import('./components/FarmPanel').then((m) => ({ default: m.FarmPanel })));
const FishingPanel = lazy(() => import('./components/FishingPanel').then((m) => ({ default: m.FishingPanel })));
const CraftPanel = lazy(() => import('./components/CraftPanel').then((m) => ({ default: m.CraftPanel })));
const MarketPanel = lazy(() => import('./components/MarketPanel').then((m) => ({ default: m.MarketPanel })));
const PvpPanel = lazy(() => import('./components/PvpPanel').then((m) => ({ default: m.PvpPanel })));
const RiftModal = lazy(() => import('./components/RiftModal').then((m) => ({ default: m.RiftModal })));
const AdventurerGuildPanel = lazy(() =>
  import('./components/AdventurerGuildPanel').then((m) => ({ default: m.AdventurerGuildPanel }))
);
const FactionCityPanel = lazy(() =>
  import('./components/FactionCityPanel').then((m) => ({ default: m.FactionCityPanel }))
);
const LeaderboardModal = lazy(() =>
  import('./components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal }))
);
const AdminPanel = lazy(() => import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel })));

export const App: React.FC = () => {
  const authUser = useGameStore((s) => s.authUser);
  const authChecked = useGameStore((s) => s.authChecked);
  const character = useGameStore((s) => s.character);
  const activeModal = useGameStore((s) => s.activeModal);
  const [creating, setCreating] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [renderMode, setRenderMode] = useState<'3d' | '2d'>('3d');
  const [graphicsQuality, setGraphicsQuality] = useState<'high' | 'medium'>(() => {
    if (typeof window === 'undefined') return 'high';
    return window.matchMedia?.('(pointer: coarse)').matches ? 'medium' : 'high';
  });
  const [mobileControls, setMobileControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.matchMedia?.('(pointer: coarse)').matches) || window.innerWidth < 900;
  });

  const [hudCds, setHudCds] = useState<{
    skillCds: [number, number, number, number];
    systemCd: number;
    dashCd: number;
    captureCd: number;
    appraisalCd: number;
    aimingSlot: 0 | 1 | 2 | 3 | 'system' | null;
    aimingLabel: string | null;
    nearbyPrompt?: string | null;
    manualAction?: ManualActionState | null;
    appraisedTarget: AppraisedTargetInfo | null;
    playerPos?: { x: number; y: number } | null;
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
  }>({
    skillCds: [0, 0, 0, 0],
    systemCd: 0,
    dashCd: 0,
    captureCd: 0,
    appraisalCd: 0,
    aimingSlot: null,
    aimingLabel: null,
    appraisedTarget: null,
    playerPos: null,
    worldInfo: null,
  });

  // Restore auth session on mount
  useEffect(() => {
    const store = useGameStore.getState();
    const token = getStoredAuthToken();
    if (!token) {
      store.setAuthChecked(true);
      return;
    }
    api
      .getMe()
      .then((res) => {
        store.setAuthUser(res.user);
      })
      .catch(() => {
        setStoredAuthToken(null);
        store.setAuthUser(null);
      })
      .finally(() => {
        store.setAuthChecked(true);
      });
  }, []);

  // Global Shift key listener: hold >= 260ms to peek full details, quick tap < 260ms to toggle pinned details
  useEffect(() => {
    const isEditableTarget = (el: Element | null): boolean => {
      if (!el) return false;
      const tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      return (el as HTMLElement).isContentEditable === true;
    };

    let shiftDownAt: number | null = null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift' && !e.repeat && !isEditableTarget(document.activeElement)) {
        shiftDownAt = performance.now();
        useGameStore.getState().setShiftHeld(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        const store = useGameStore.getState();
        if (shiftDownAt !== null && !isEditableTarget(document.activeElement)) {
          const heldMs = performance.now() - shiftDownAt;
          if (heldMs < SHIFT_TAP_THRESHOLD_MS) {
            store.toggleDetailsPinned();
          }
        }
        shiftDownAt = null;
        store.setShiftHeld(false);
      }
    };

    const onBlur = () => {
      shiftDownAt = null;
      useGameStore.getState().setShiftHeld(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Subscribe WebSocket events globally once
  useEffect(() => {
    api
      .getCurrentWorldEvent()
      .then((res) => {
        useGameStore.getState().setWorldEvent(res.current);
      })
      .catch(() => {});

    const unsub = wsClient.subscribe((msg) => {
      const store = useGameStore.getState();
      switch (msg.type) {
        case 'hub:players':
          store.setOnlinePlayers(msg.players);
          break;
        case 'chat:msg':
          store.addChatMessage({
            id: msg.id,
            sender: msg.sender,
            systemId: msg.systemId,
            text: msg.text,
            ts: msg.ts,
          });
          break;
        case 'mailbox:new':
          store.setUnclaimedMailCount(store.unclaimedMailCount + 1);
          store.pushToast('📬 Có Thư Mới Thương Hội!', msg.title, 'loot');
          sfx.playTrade();
          break;
        case 'pvp:queued':
          store.setPvpQueued(true);
          break;
        case 'pvp:queue_cancelled':
          store.setPvpQueued(false);
          break;
        case 'pvp:invited':
          store.setIncomingInvite({
            fromCharId: msg.fromCharId,
            fromName: msg.fromName,
            powerScore: msg.powerScore,
          });
          sfx.playSystemDing();
          break;
        case 'pvp:declined':
          store.pushToast('Lời Mời Bị Từ Chối', `${msg.byName} đã từ chối đấu trường.`, 'warn');
          break;
        case 'pvp:start':
          store.startLivePvp({
            mode: 'live',
            roomId: msg.roomId,
            side: msg.side,
            opponentName: msg.opponent.name,
            opponentSystemId: msg.opponent.systemId,
            opponentLevel: msg.opponent.level,
            opponentMaxHp: msg.opponent.maxHp,
            opponentHp: msg.opponent.maxHp,
            opponentPowerScore: msg.opponent.powerScore,
            opponentCloakColor: msg.opponent.cloakColor,
            opponentRating: 1000,
          });
          break;
        case 'pvp:opponent_state':
          store.updateActivePvpRemote({
            remoteX: msg.x,
            remoteY: msg.y,
            remoteAim: msg.aimAngle,
            opponentHp: msg.hp,
          });
          break;
        case 'pvp:hp_sync':
          store.updateCharacter((c) => ({ ...c, hp: msg.yourHp }));
          store.updateActivePvpRemote({ opponentHp: msg.opponentHp });
          break;
        case 'pvp:end': {
          const myId = store.character?.id;
          const won = msg.winnerId === myId;
          store.endPvpSession(
            won,
            `${msg.reason} (${won ? '+' : ''}${msg.ratingDelta} Elo, +${msg.goldReward} Linh Thạch)`,
            (store.character?.gold ?? 0) + msg.goldReward,
            (store.character?.pvpRating ?? 1000) + msg.ratingDelta
          );
          break;
        }
        case 'world:event_announce':
          store.setWorldEvent(msg.event);
          store.showGlobalBanner('✨ BẢO VẬT SỰ KIỆN HÀNG NGÀY XUẤT THẾ!', msg.message, 'event');
          store.pushToast('✨ Sự Kiện Toàn Server!', msg.message, 'system');
          sfx.playLevelUp();
          break;
        case 'world:event_claimed':
          if (store.worldEvent && store.worldEvent.id === msg.eventId) {
            store.setWorldEvent({
              ...store.worldEvent,
              claimedByName: msg.winnerName,
              claimedAt: Date.now(),
            });
          }
          store.showGlobalBanner('🏆 Sự Kiện Đã Có Chủ!', msg.message, 'event');
          store.pushToast('🏆 Dị Bảo Đã Được Nhặt!', msg.message, 'loot');
          break;
        case 'world:announcement':
          store.showGlobalBanner(msg.title, msg.message, msg.tone ?? 'city');
          store.pushToast(msg.title, msg.message, 'system');
          break;
        case 'world:boss_state':
          store.setWorldBoss(msg.boss);
          break;
        case 'world:boss_defeated':
          store.showGlobalBanner(
            '🐉 WORLD BOSS ĐÃ BỊ TIÊU DIỆT!',
            `${msg.bossName} bị hạ bởi ${msg.killerName}! ${msg.message}`,
            'event'
          );
          store.pushToast('🐉 World Boss Gục Ngã!', `${msg.bossName} bị hạ bởi ${msg.killerName}!`, 'loot');
          sfx.playLevelUp();
          api.getCurrentWorldBoss().then(store.setWorldBoss).catch(() => {});
          break;
        case 'error':
          store.pushToast('Thông Báo', msg.message, 'warn');
          break;
      }
    });
    return unsub;
  }, []);

  // Load shared world state (World Boss, Cities, Tombstones) when entering the world
  useEffect(() => {
    if (!character) return;
    const store = useGameStore.getState();
    api.getCurrentWorldBoss().then(store.setWorldBoss).catch(() => {});
    api.listCities().then(store.setWorldCities).catch(() => {});
    api
      .listTombstones()
      .then((res) => {
        store.setWorldTombstones(res.tombstones);
        store.setLegacyBonusPct(res.userLegacyBonusPct);
      })
      .catch(() => {});
  }, [character?.id]);

  // Mount Canvas GameEngine when a character enters the world
  useEffect(() => {
    if (!character || !canvasRef.current) return;
    const engine = new GameEngine(canvasRef.current, overlayCanvasRef.current);
    engine.onHudTick = (cds) => setHudCds(cds);
    engine.start();
    engineRef.current = engine;
    setRenderMode(engine.getRenderMode());

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [character?.id]);

  // Clear floating hover tooltip when modal or character switches
  useEffect(() => {
    hideSystemTooltip();
  }, [activeModal, character?.id]);

  if (!authChecked) {
    return (
      <>
        <div className="min-h-screen w-full flex items-center justify-center bg-[#090d16] text-xs font-bold text-cyan-300">
          Đang kết nối Thiên Đạo Hệ Thống...
        </div>
        <SystemTooltipOverlay />
      </>
    );
  }

  if (!authUser) {
    return (
      <>
        <AuthScreen />
        <SystemTooltipOverlay />
      </>
    );
  }

  if (!character) {
    return (
      <>
        {creating ? (
          <CreationScreen onCancel={() => setCreating(false)} />
        ) : (
          <CharacterSelect onCreateNew={() => setCreating(true)} />
        )}
        <SystemTooltipOverlay />
      </>
    );
  }

  const handleToggleRenderMode = () => {
    const next: '3d' | '2d' = renderMode === '3d' ? '2d' : '3d';
    engineRef.current?.setRenderMode(next);
    if (engineRef.current) {
      setRenderMode(engineRef.current.getRenderMode());
    } else {
      setRenderMode(next);
    }
  };

  const handleToggleGraphicsQuality = () => {
    const next: 'high' | 'medium' = graphicsQuality === 'high' ? 'medium' : 'high';
    engineRef.current?.setGraphicsQuality(next);
    if (engineRef.current) {
      setGraphicsQuality(engineRef.current.getGraphicsQuality());
    } else {
      setGraphicsQuality(next);
    }
  };

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#12110f] touch-none-game">
      <canvas ref={canvasRef} className="block h-full w-full cursor-crosshair touch-none-game" />
      <canvas ref={overlayCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

      <GameHUD
        hudCds={hudCds}
        renderMode={renderMode}
        onToggleRenderMode={handleToggleRenderMode}
        graphicsQuality={graphicsQuality}
        onToggleGraphicsQuality={handleToggleGraphicsQuality}
        mobileControls={mobileControls}
        onToggleMobileControls={() => setMobileControls((v) => !v)}
        onBeginAim={(slot) => engineRef.current?.beginAimSlot(slot)}
        onReleaseAim={(slot) => engineRef.current?.releaseAimSlot(slot)}
        onCancelAim={() => engineRef.current?.cancelAim()}
        onCapture={() => engineRef.current?.triggerCapture()}
        onAppraise={() => engineRef.current?.triggerAppraisal()}
        onClearAppraised={() => engineRef.current?.clearAppraisedTarget()}
        onDash={() => engineRef.current?.triggerDash()}
        onQuickSurvival={(slot) => engineRef.current?.useQuickSurvivalSlot(slot)}
        onSleepOvernight={() => engineRef.current?.sleepUntilNextMorning()}
        onManualAction={(kind) => engineRef.current?.triggerManualSurvivalAction(kind)}
        onCancelManualAction={() => engineRef.current?.cancelManualAction('Đã hủy thao tác')}
      />

      {mobileControls && (
        <MobileControls
          hudCds={hudCds}
          onMove={(dx, dy) => engineRef.current?.setTouchMoveVector(dx, dy)}
          onAttackHeld={(held) => engineRef.current?.setTouchAttackHeld(held)}
          onCastSkill={(slot) => engineRef.current?.castMobileSkill(slot)}
          onDash={() => engineRef.current?.triggerDash()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onAppraise={() => engineRef.current?.triggerAppraisal()}
          onCapture={() => engineRef.current?.triggerCapture()}
          onQuickSurvival={(slot) => engineRef.current?.useQuickSurvivalSlot(slot)}
          onZoom={(delta) => engineRef.current?.adjustZoomBy(delta)}
        />
      )}

      <WorldChat compactMobile={mobileControls} />

      <Suspense fallback={null}>
        {activeModal === 'house' && engineRef.current && <HouseInterior engine={engineRef.current} />}
        {activeModal === 'system' && <SystemPanel />}
        {activeModal === 'inventory' && <InventoryPanel />}
        {activeModal === 'pets' && <PetPanel />}
        {activeModal === 'farm' && <FarmPanel />}
        {activeModal === 'fishing' && <FishingPanel />}
        {activeModal === 'craft' && <CraftPanel />}
        {activeModal === 'market' && <MarketPanel />}
        {activeModal === 'pvp' && <PvpPanel />}
        {activeModal === 'rift' && (
          <RiftModal
            playerPos={
              hudCds.playerPos ??
              (hudCds.worldInfo
                ? { x: hudCds.worldInfo.playerX, y: hudCds.worldInfo.playerY }
                : null)
            }
          />
        )}
        {activeModal === 'guild' && <AdventurerGuildPanel />}
        {activeModal === 'faction' && <FactionCityPanel />}
        {activeModal === 'leaderboard' && <LeaderboardModal />}
        {activeModal === 'admin' && authUser?.role === 'admin' && <AdminPanel />}
      </Suspense>
      <HotkeysOverlay />
      <OfflineSleepModal />
      <DaySummaryModal />
      <PermadeathOverlay />
      <SystemTooltipOverlay />
    </div>
  );
};

export default App;
