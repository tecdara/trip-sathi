import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: 'user' | 'admin';
  home_city: string;
  created_at: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionToken?: string;
  csrfToken?: string;
}

export const SESSION_COOKIE_NAME = 'tripsaathi_sid';

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(plain, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createSession(userId: number): { sessionToken: string; csrfToken: string } {
  const sessionToken = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  db.prepare(
    `INSERT INTO sessions (token, user_id, csrf_token, expires_at) VALUES (?, ?, ?, ?)`
  ).run(sessionToken, userId, csrfToken, expiresAt);

  return { sessionToken, csrfToken };
}

export function deleteSession(sessionToken: string): void {
  db.prepare(`DELETE FROM sessions WHERE token = ?`).run(sessionToken);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    out[k] = v;
  }
  return out;
}

export function attachSession(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  if (!sid) {
    return next();
  }

  const row = db
    .prepare(
      `SELECT s.token, s.csrf_token, s.expires_at,
              u.id, u.full_name, u.email, u.role, u.home_city, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(sid) as
    | (AuthUser & { token: string; csrf_token: string; expires_at: string })
    | undefined;

  if (!row) {
    return next();
  }

  if (row.expires_at < new Date().toISOString()) {
    deleteSession(sid);
    return next();
  }

  req.user = {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    home_city: row.home_city,
    created_at: row.created_at,
  };
  req.sessionToken = row.token;
  req.csrfToken = row.csrf_token;
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  next();
}

export function requireCsrf(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || !req.csrfToken) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const headerToken = req.headers['x-csrf-token'];
  if (typeof headerToken !== 'string' || headerToken !== req.csrfToken) {
    res.status(403).json({ error: 'Invalid or missing security token. Please refresh and try again.' });
    return;
  }
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges are required for this action.' });
    return;
  }
  next();
}
