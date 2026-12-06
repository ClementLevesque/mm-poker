import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { eq, and, gt } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { db } from './db/index.js';
import { sessions, users } from './db/schema.js';

export const SESSION_COOKIE_NAME = 'mm_poker_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export type SafeUser = {
  id: number;
  email: string;
  displayName: string;
  role: 'player' | 'admin';
  cardTheme: 'pokemon' | 'mtg' | 'classic';
  isBot: boolean;
};

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hashHex] = stored.split(':');
  if (!salt || !hashHex) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export async function createUserSession(
  userId: number,
  reply: FastifyReply,
): Promise<string> {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({ token, userId, expiresAt });

  reply.setCookie(SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    expires: expiresAt,
  });

  return token;
}

export async function clearUserSession(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const token = request.cookies[SESSION_COOKIE_NAME];
  if (token) {
    await db.delete(sessions).where(eq(sessions.token, token));
  }
  reply.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

export async function getCurrentUser(
  request: FastifyRequest,
): Promise<SafeUser | null> {
  const token = request.cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      cardTheme: users.cardTheme,
      isBot: users.isBot,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())))
    .limit(1);

  return rows[0] ?? null;
}

export async function requireUser(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<SafeUser | null> {
  const user = await getCurrentUser(request);
  if (!user) {
    reply.code(401).send({ error: 'Authentification requise' });
    return null;
  }
  return user;
}

export async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<SafeUser | null> {
  const user = await requireUser(request, reply);
  if (!user) return null;
  if (user.role !== 'admin' && process.env.DEMO_MODE !== 'true') {
    reply.code(403).send({ error: 'Accès administrateur requis' });
    return null;
  }
  return user;
}
