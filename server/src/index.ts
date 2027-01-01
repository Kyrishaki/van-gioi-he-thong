import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import cors from 'cors';
import express from 'express';
import { initDatabase } from './db';
import { createAuthRouter } from './routes/auth';
import { createCharactersRouter } from './routes/characters';
import { createMarketRouter } from './routes/market';
import { createLeaderboardRouter } from './routes/leaderboard';
import { createWorldEventsRouter, ensureTodayWorldEvent } from './routes/worldEvents';
import { createWorldBossRouter } from './routes/worldBoss';
import { createSocialRouter } from './routes/social';
import { createExpeditionsRouter } from './routes/expeditions';
import { attachWebSocketHub } from './ws/hub';

export function createGameServer(options?: { dbPath?: string; port?: number }) {
  const db = initDatabase(options?.dbPath);
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  const server = http.createServer(app);
  const hub = attachWebSocketHub(server, db);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, name: 'Vạn Giới Hệ Thống API', ts: Date.now() });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/characters', createCharactersRouter(db));
  app.use('/api/market', createMarketRouter(db, hub));
  app.use('/api/world-events', createWorldEventsRouter(db, hub));
  app.use('/api/world-boss', createWorldBossRouter(db, hub));
  app.use('/api/social', createSocialRouter(db, hub));
  app.use('/api/expeditions', createExpeditionsRouter(db, hub));
  app.use('/api', createLeaderboardRouter(db));

  // Ensure daily random relic event exists & roll over automatically at midnight
  ensureTodayWorldEvent(db, hub, false);
  const dailyEventTimer = setInterval(() => {
    try {
      ensureTodayWorldEvent(db, hub, false);
    } catch {
      // ignore background timer errors
    }
  }, 60_000);
  dailyEventTimer.unref?.();

  // Serve built static frontend in production if present
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = options?.port ?? Number(process.env.PORT ?? 3001);

  return {
    app,
    server,
    db,
    hub,
    start: () =>
      new Promise<number>((resolve) => {
        server.listen(port, '0.0.0.0', () => {
          const addr = server.address();
          const actualPort = typeof addr === 'object' && addr ? addr.port : port;
          resolve(actualPort);
        });
      }),
    stop: () =>
      new Promise<void>((resolve) => {
        clearInterval(dailyEventTimer);
        hub.close();
        server.close(() => {
          db.close();
          resolve();
        });
      }),
  };
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  const gameServer = createGameServer();
  gameServer.start().then((actualPort) => {
    console.log(`[API] Vạn Giới Hệ Thống Server đang chạy tại http://localhost:${actualPort}`);
    const nets = os.networkInterfaces();
    for (const iface of Object.values(nets)) {
      for (const info of iface ?? []) {
        if (info.family === 'IPv4' && !info.internal) {
          console.log(`[LAN] Mở trên điện thoại cùng Wi-Fi: http://${info.address}:${actualPort}`);
        }
      }
    }
  });
}
