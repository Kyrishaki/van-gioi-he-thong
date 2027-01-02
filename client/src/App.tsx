import React, { Suspense, lazy, useEffect, useState } from 'react';
import { SHIFT_TAP_THRESHOLD_MS } from '../../shared/controls';
import { api, getStoredAuthToken, HttpError, setStoredAuthToken } from './api/http';
import { wsClient } from './api/wsClient';
import { type ModalId, useGameStore } from './store/useGameStore';
import { AuthScreen } from './components/AuthScreen';
import { CharacterSelect } from './components/CharacterSelect';
import { CreationScreen } from './components/CreationScreen';
import { NumericDashboard } from './components/NumericDashboard';
import { PermadeathOverlay } from './components/PermadeathOverlay';
import { OfflineSleepModal } from './components/OfflineSleepModal';
import { DaySummaryModal } from './components/DaySummaryModal';
import { HotkeysOverlay } from './components/HotkeysOverlay';
import { hideSystemTooltip, SystemTooltipOverlay } from './components/SystemTooltip';
import { AppErrorBoundary, ErrorRetryBanner, PanelSkeleton } from './components/UiStates';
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
const ProgressionPanel = lazy(() => import('./components/ProgressionPanel').then((m) => ({ default: m.ProgressionPanel })));
const CityPlazaPanel = lazy(() => import('./components/CityPlazaPanel').then((m) => ({ default: m.CityPlazaPanel })));
const ExpeditionPanel = lazy(() => import('./components/ExpeditionPanel').then((m) => ({ default: m.ExpeditionPanel })));

export const App: React.FC = () => {
  const authUser = useGameStore((s) => s.authUser);
  const authChecked = useGameStore((s) => s.authChecked);
  const character = useGameStore((s) => s.character);
  const activeModal = useGameStore((s) => s.activeModal);
  const [creating, setCreating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const checkSession = () => {
    const store = useGameStore.getState();
    const token = getStoredAuthToken();
    setAuthError(null);
    if (!token) {
      store.setAuthChecked(true);
      return;
    }
    store.setAuthChecked(false);
    api
      .getMe()
      .then((res) => {
        store.setAuthUser(res.user);
        setAuthError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof HttpError && (err.status === 401 || err.status === 403)) {
          setStoredAuthToken(null);
          store.setAuthUser(null);
          setAuthError(null);
        } else {
          setAuthError(
            err instanceof Error
              ? err.message
              : 'Không thể kết nối máy chủ. Kiểm tra mạng và thử lại.'
          );
        }
      })
      .finally(() => {
        store.setAuthChecked(true);
      });
  };

  // Restore auth session on mount
  useEffect(() => {
    checkSession();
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
          store.pushToast('Có Thư Mới Thương Hội!', msg.title, 'loot');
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
        case 'pvp:duel':
          store.setDuelView({
            roomId: msg.roomId,
            you: msg.you,
            round: msg.round,
            endsAt: Date.now() + msg.endsInMs,
            fighters: msg.fighters,
            events: msg.events,
            youReady: msg.youReady,
            foeReady: msg.foeReady,
            receivedAt: Date.now(),
          });
          break;
        case 'auth:ok': {
          // After a reconnect the server replays a running duel; if it does not, the duel is gone
          const connectedAt = Date.now();
          if (store.activePvp?.mode !== 'live' || store.duelResult) break;
          window.setTimeout(() => {
            const s = useGameStore.getState();
            if (s.activePvp?.mode === 'live' && !s.duelResult && (s.duelView?.receivedAt ?? 0) < connectedAt) {
              s.closeDuel();
              s.pushToast('Trận đấu đã dừng', 'Mất kết nối quá lâu nên trận không còn nữa.', 'warn');
            }
          }, 1500);
          break;
        }
        case 'error':
          store.pushToast('Chưa thực hiện được', msg.message, 'warn');
          break;
        case 'pvp:end': {
          const myId = store.character?.id;
          const won = msg.winnerId === myId;
          store.finishDuel({ won, reason: msg.reason, gold: msg.goldReward, rating: msg.ratingDelta });
          break;
        }
        case 'world:event_announce':
          store.setWorldEvent(msg.event);
          store.showGlobalBanner('BẢO VẬT SỰ KIỆN HÀNG NGÀY XUẤT THẾ!', msg.message, 'event');
          store.pushToast('Sự Kiện Toàn Server!', msg.message, 'system');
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
          store.showGlobalBanner('Sự Kiện Đã Có Chủ!', msg.message, 'event');
          store.pushToast('Dị Bảo Đã Được Nhặt!', msg.message, 'loot');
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
            'WORLD BOSS ĐÃ BỊ TIÊU DIỆT!',
            `${msg.bossName} bị hạ bởi ${msg.killerName}! ${msg.message}`,
            'event'
          );
          store.pushToast('World Boss Gục Ngã!', `${msg.bossName} bị hạ bởi ${msg.killerName}!`, 'loot');
          sfx.playLevelUp();
          api.getCurrentWorldBoss().then(store.setWorldBoss).catch(() => {});
          break;
        case 'expedition:invited':
          store.setIncomingExpeditionInvite(msg.invite);
          store.pushToast(
            `Lời mời Thám hiểm đội`,
            `${msg.invite.fromName} mời bạn tham gia ${msg.invite.expeditionName}`,
            'system'
          );
          sfx.playSystemDing();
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

  // Clear floating hover tooltip when modal or character switches
  useEffect(() => {
    hideSystemTooltip();
  }, [activeModal, character?.id]);

  if (!authChecked) {
    return (
      <>
        <div className="min-h-screen w-full flex items-center justify-center bg-[#24110e] p-4">
          <div className="w-full max-w-md">
            <PanelSkeleton compact label="Đang kết nối Thiên Đạo Hệ Thống..." />
          </div>
        </div>
        <SystemTooltipOverlay />
      </>
    );
  }

  if (authError && !authUser) {
    return (
      <>
        <div className="min-h-screen w-full flex items-center justify-center bg-[#24110e] p-4">
          <div className="w-full max-w-md space-y-3">
            <ErrorRetryBanner
              title="Kết nối máy chủ gián đoạn"
              message={authError}
              onRetry={checkSession}
              secondaryLabel="Đăng nhập lại"
              onSecondary={() => {
                setStoredAuthToken(null);
                setAuthError(null);
                useGameStore.getState().setAuthUser(null);
              }}
            />
          </div>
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

  const renderPage = (modal: Exclude<ModalId, null>) => (
    <AppErrorBoundary key={modal} fallbackTitle="Không thể tải màn hình này">
      <Suspense key={modal} fallback={<PanelSkeleton label="Đang tải giao diện..." />}>
        {modal === 'progress' && <ProgressionPanel />}
        {modal === 'city' && <CityPlazaPanel />}
        {modal === 'expedition' && <ExpeditionPanel />}
        {modal === 'system' && <SystemPanel />}
        {modal === 'inventory' && <InventoryPanel />}
        {modal === 'pets' && <PetPanel />}
        {modal === 'farm' && <FarmPanel />}
        {modal === 'fishing' && <FishingPanel />}
        {modal === 'craft' && <CraftPanel />}
        {modal === 'market' && <MarketPanel />}
        {modal === 'pvp' && <PvpPanel />}
        {modal === 'rift' && <RiftModal />}
        {modal === 'guild' && <AdventurerGuildPanel />}
        {modal === 'faction' && <FactionCityPanel />}
        {modal === 'leaderboard' && <LeaderboardModal />}
        {modal === 'admin' && authUser?.role === 'admin' && <AdminPanel />}
      </Suspense>
    </AppErrorBoundary>
  );

  return (
    <div className="relative min-h-screen w-full bg-[#1b0d0a]">
      <NumericDashboard renderPage={renderPage} />
      <HotkeysOverlay />
      <OfflineSleepModal />
      <DaySummaryModal />
      <PermadeathOverlay />
      <SystemTooltipOverlay />
    </div>
  );
};

export default App;
