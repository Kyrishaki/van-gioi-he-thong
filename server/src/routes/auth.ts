import { randomBytes } from 'node:crypto';
import { Router, type Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AuthUser } from '../../../shared/types';
import { hashPassword, normalizeName, verifyPassword } from '../db';

export const MAX_CHARACTERS_PER_USER = 3;
export const MAX_ADMIN_CHARACTERS = 20;
const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;

export function getMaxCharactersForRole(role: AuthUser['role']): number {
  return role === 'admin' ? MAX_ADMIN_CHARACTERS : MAX_CHARACTERS_PER_USER;
}

function issueSessionToken(db: DatabaseSync, userId: string): string {
  const token = randomBytes(24).toString('hex');
  const now = Date.now();
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
    token,
    userId,
    now,
    now + SESSION_TTL_MS
  );
  return token;
}

export function extractBearerToken(req: Request): string | null {
  const raw = req.headers.authorization;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  const token = raw.slice(7).trim();
  return token || null;
}

export function getAuthUser(db: DatabaseSync, req: Request): AuthUser | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.role, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as { id: string; username: string; role?: string; expires_at: number } | undefined;
  if (!row || Number(row.expires_at) < Date.now()) {
    return null;
  }
  const role: AuthUser['role'] = row.role === 'admin' ? 'admin' : 'player';
  return { id: String(row.id), username: String(row.username), role };
}

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  router.post('/register', (req, res) => {
    const body = req.body as { username?: string; password?: string };
    const username = typeof body?.username === 'string' ? body.username.trim().replace(/\s+/g, ' ') : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (username.length < 3 || username.length > 20 || /[\r\n\t<>]/.test(username)) {
      res.status(400).json({ error: 'Tên tài khoản phải từ 3–20 ký tự hợp lệ.' });
      return;
    }
    if (password.length < 4) {
      res.status(400).json({ error: 'Mật khẩu phải có ít nhất 4 ký tự.' });
      return;
    }

    const norm = normalizeName(username);
    const existing = db.prepare('SELECT id FROM users WHERE username_normalized = ?').get(norm);
    if (existing) {
      res.status(409).json({ error: 'Tên tài khoản đã tồn tại! Vui lòng chọn tên khác.' });
      return;
    }

    const userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = Date.now();
    db.prepare(
      'INSERT INTO users (id, username, username_normalized, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(userId, username, norm, hashPassword(password), 'player', now);

    const token = issueSessionToken(db, userId);
    res.status(201).json({
      token,
      user: { id: userId, username, role: 'player' },
      maxCharacters: MAX_CHARACTERS_PER_USER,
    });
  });

  router.post('/login', (req, res) => {
    const body = req.body as { username?: string; password?: string };
    const username = typeof body?.username === 'string' ? body.username.trim().replace(/\s+/g, ' ') : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ tài khoản và mật khẩu.' });
      return;
    }

    const norm = normalizeName(username);
    const row = db
      .prepare('SELECT id, username, role, password_hash FROM users WHERE username_normalized = ?')
      .get(norm) as { id: string; username: string; role?: string; password_hash: string } | undefined;

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu.' });
      return;
    }

    const role: AuthUser['role'] = row.role === 'admin' ? 'admin' : 'player';
    const token = issueSessionToken(db, String(row.id));
    res.json({
      token,
      user: { id: String(row.id), username: String(row.username), role },
      maxCharacters: getMaxCharactersForRole(role),
    });
  });

  router.post('/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    }
    res.json({ ok: true });
  });

  router.get('/me', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Chưa đăng nhập.' });
      return;
    }
    res.json({ user, maxCharacters: getMaxCharactersForRole(user.role) });
  });

  return router;
}
