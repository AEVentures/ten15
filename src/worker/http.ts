import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { z } from 'zod';
import type { StoredMemberRow } from './db';
import { randomSessionToken, sha256Hex } from './security';

export type WorkerEnv = Env & { ADMIN_ACCESS_CODE?: string };
export type WorkerContext = Context<{ Bindings: WorkerEnv }>;

export const SESSION_COOKIE = 'ten15_session';
export const DEFAULT_TENANT_ID = 'tenant_default';

export interface AuthState {
  subjectType: 'member' | 'admin';
  member: StoredMemberRow | null;
  tenantId: string;
}

export function jsonError(c: WorkerContext, status: 400 | 401 | 403 | 404 | 409 | 413 | 429 | 500, code: string, message: string) {
  return c.json({ error: { code, message } }, status);
}

export async function parseJson<Schema extends z.ZodTypeAny>(c: WorkerContext, schema: Schema): Promise<{ data: z.output<Schema> } | { response: Response }> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return { response: jsonError(c, 400, 'invalid_json', 'Request body must be valid JSON.') };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { response: jsonError(c, 400, 'invalid_input', parsed.error.issues[0]?.message ?? 'Invalid input.') };
  }
  return { data: parsed.data };
}

export async function rateLimit(c: WorkerContext, bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const ip = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
  const key = `${bucket}:${await sha256Hex(ip)}`;
  const now = Math.floor(Date.now() / 1000);
  const resetAt = now + windowSeconds;
  const row = await c.env.DB.prepare(
    `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
       reset_at = CASE WHEN rate_limits.reset_at <= ? THEN excluded.reset_at ELSE rate_limits.reset_at END
     RETURNING count, reset_at`
  ).bind(key, resetAt, now, now).first<{ count: number; reset_at: number }>();
  return Boolean(row && row.reset_at > now && row.count <= limit);
}

export async function auditEvent(
  c: WorkerContext,
  actorType: 'member' | 'admin' | 'system',
  actorId: string | null,
  action: string,
  subjectType: string,
  subjectId: string | null,
  metadata: Record<string, string | number | boolean | null> = {}
): Promise<void> {
  const ip = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
  await c.env.DB.prepare(
    `INSERT INTO audit_events (id, tenant_id, actor_type, actor_id, action, subject_type, subject_id, ip_hash, user_agent, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    crypto.randomUUID(),
    DEFAULT_TENANT_ID,
    actorType,
    actorId,
    action,
    subjectType,
    subjectId,
    await sha256Hex(ip),
    c.req.header('user-agent') ?? '',
    JSON.stringify(metadata)
  ).run();
}

export async function createSession(c: WorkerContext, subjectType: 'member' | 'admin', tenantId: string, memberId: string | null): Promise<string> {
  const token = randomSessionToken();
  const tokenHash = await sha256Hex(token);
  const ip = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
  const ipHash = await sha256Hex(ip);
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await c.env.DB.prepare(
    'INSERT INTO sessions (token_hash, subject_type, member_id, tenant_id, ip_hash, user_agent, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(tokenHash, subjectType, memberId, tenantId, ipHash, c.req.header('user-agent') ?? '', expires).run();
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: new URL(c.req.url).protocol === 'https:',
    path: '/',
    maxAge: 30 * 24 * 60 * 60
  });
  return token;
}

export async function destroySession(c: WorkerContext): Promise<void> {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
}

export async function getAuth(c: WorkerContext): Promise<AuthState | null> {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const session = await c.env.DB.prepare(
    `SELECT subject_type, member_id, tenant_id, expires_at FROM sessions WHERE token_hash = ?`
  ).bind(tokenHash).first<{ subject_type: 'member' | 'admin'; member_id: string | null; tenant_id: string; expires_at: string }>();
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  if (session.subject_type === 'admin') {
    return { subjectType: 'admin', member: null, tenantId: session.tenant_id };
  }
  if (!session.member_id) return null;
  const member = await c.env.DB.prepare('SELECT * FROM members WHERE id = ? AND tenant_id = ?').bind(session.member_id, session.tenant_id).first<StoredMemberRow>();
  if (!member) return null;
  return { subjectType: 'member', member, tenantId: session.tenant_id };
}

export async function requireMember(c: WorkerContext): Promise<{ auth: AuthState & { member: StoredMemberRow } } | { response: Response }> {
  const auth = await getAuth(c);
  if (!auth || auth.subjectType !== 'member' || !auth.member) {
    return { response: jsonError(c, 401, 'authentication_required', 'Sign in with your member ID and access code.') };
  }
  return { auth: auth as AuthState & { member: StoredMemberRow } };
}

export async function requireAdmin(c: WorkerContext): Promise<{ auth: AuthState } | { response: Response }> {
  const auth = await getAuth(c);
  if (!auth || auth.subjectType !== 'admin') {
    return { response: jsonError(c, 401, 'admin_required', 'Admin sign-in required.') };
  }
  return { auth };
}

export async function requireApprovedMember(c: WorkerContext): Promise<{ auth: AuthState & { member: StoredMemberRow } } | { response: Response }> {
  const result = await requireMember(c);
  if ('response' in result) return result;
  if (result.auth.member.status !== 'approved') {
    return { response: jsonError(c, 403, 'membership_pending', 'Your request is still being reviewed by a Ten15 administrator.') };
  }
  return result;
}

export function clientDisplayName(member: StoredMemberRow): string {
  return `${member.preferred_name?.trim() || member.first_name} ${member.last_initial.toUpperCase()}.`;
}
