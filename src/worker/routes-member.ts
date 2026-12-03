import type { Hono } from 'hono';
import {
  groupMessageSchema,
  intakeSchema,
  loginSchema,
  prayerRequestSchema,
  prayerUpdateSchema,
  testimonySchema
} from '../shared/schemas';
import type { Dashboard } from '../shared/types';
import {
  auditEvent,
  createSession,
  DEFAULT_TENANT_ID,
  destroySession,
  getAuth,
  jsonError,
  parseJson,
  rateLimit,
  requireApprovedMember,
  requireMember,
  type WorkerEnv
} from './http';
import {
  displayName,
  mapDevotional,
  mapGroup,
  mapMember,
  mapPrayerRequest,
  mapPrayerUpdate,
  mapResource,
  mapTestimony,
  type DevotionalRow,
  type GroupRow,
  type MemberRow,
  type PrayerRequestRow,
  type PrayerUpdateRow,
  type ResourceRow,
  type StoredMemberRow,
  type TestimonyRow
} from './db';
import { easternDate, hashSecret, newMemberId, randomAccessCode, verifySecret } from './security';

const GROUP_SELECT = `
  SELECT g.*, (SELECT COUNT(*) FROM members m WHERE m.group_id = g.id AND m.status = 'approved') AS member_count
  FROM groups g
`;

export function registerMemberRoutes(app: Hono<{ Bindings: WorkerEnv }>): void {
  app.post('/api/intake', async (c) => {
    if (!(await rateLimit(c, 'intake', 8, 60 * 60))) return jsonError(c, 429, 'rate_limited', 'Too many intake attempts. Please try again later.');
    const parsed = await parseJson(c, intakeSchema);
    if ('response' in parsed) return parsed.response;
    const input = parsed.data;

    let memberId = newMemberId();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const existing = await c.env.DB.prepare('SELECT id FROM members WHERE id = ?').bind(memberId).first<{ id: string }>();
      if (!existing) break;
      memberId = newMemberId();
    }

    const accessCode = randomAccessCode();
    const accessCodeHash = await hashSecret(accessCode);
    const now = new Date().toISOString();
    const emptyToNull = (value: string | undefined) => value?.trim() ? value.trim() : null;

    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO members (
          id, tenant_id, first_name, last_initial, preferred_name, city, zip_code, age, faith_status,
          group_interest, confidential_prayer_request, access_code_hash, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      ).bind(
        memberId,
        DEFAULT_TENANT_ID,
        input.firstName.trim(),
        input.lastInitial.trim().toUpperCase(),
        emptyToNull(input.preferredName),
        emptyToNull(input.city),
        emptyToNull(input.zipCode),
        input.age ?? null,
        input.faithStatus,
        input.groupInterest,
        input.prayerRequest?.trim() || null,
        accessCodeHash,
        now,
        now
      ),
      c.env.DB.prepare('INSERT INTO intakes (id, tenant_id, member_id) VALUES (?, ?, ?)').bind(crypto.randomUUID(), DEFAULT_TENANT_ID, memberId)
    ]);

    await auditEvent(c, 'member', memberId, 'intake_submitted', 'member', memberId, { groupInterest: input.groupInterest, faithStatus: input.faithStatus });
    await createSession(c, 'member', DEFAULT_TENANT_ID, memberId);
    return c.json({
      memberId,
      accessCode,
      message: 'Your request has been received. Save your member ID and access code now; the access code is shown only once. A group leader will contact you within 24 hours after review.'
    }, 201);
  });

  app.post('/api/auth/login', async (c) => {
    if (!(await rateLimit(c, 'member-login', 10, 15 * 60))) return jsonError(c, 429, 'rate_limited', 'Too many sign-in attempts. Please try again later.');
    const parsed = await parseJson(c, loginSchema);
    if ('response' in parsed) return parsed.response;
    const member = await c.env.DB.prepare('SELECT * FROM members WHERE id = ?').bind(parsed.data.memberId).first<StoredMemberRow>();
    if (!member || !(await verifySecret(parsed.data.accessCode, member.access_code_hash))) {
      return jsonError(c, 401, 'invalid_credentials', 'Member ID or access code is incorrect.');
    }
    await createSession(c, 'member', DEFAULT_TENANT_ID, member.id);
    await auditEvent(c, 'member', member.id, 'member_login', 'member', member.id);
    await c.env.DB.prepare('UPDATE members SET last_login_at = ? WHERE id = ?').bind(new Date().toISOString(), member.id).run();
    return c.json({ member: mapMember(member) });
  });

  app.post('/api/auth/logout', async (c) => {
    await destroySession(c);
    return c.json({ ok: true });
  });

  app.get('/api/me/dashboard', async (c) => {
    const required = await requireMember(c);
    if ('response' in required) return required.response;
    const { member } = required.auth;

    const group = member.group_id
      ? await c.env.DB.prepare(`${GROUP_SELECT} WHERE g.id = ?`).bind(member.group_id).first<GroupRow>()
      : null;
    const today = easternDate();
    const devotional = await c.env.DB.prepare(
      `SELECT * FROM devotionals WHERE tenant_id = ? AND date <= ? ORDER BY date DESC LIMIT 1`
    ).bind(DEFAULT_TENANT_ID, today).first<DevotionalRow>();

    const payload: Dashboard = {
      member: mapMember(member),
      group: group ? mapGroup(group) : null,
      devotional: devotional ? mapDevotional(devotional) : null,
      unreadNotice: member.status === 'pending'
        ? 'Your request is being reviewed. A group leader will contact you within 24 hours after approval.'
        : member.status === 'declined'
          ? 'Your intake needs follow-up from Ten15 leadership. Please reach out to the group facilitator.'
          : null
    };
    return c.json(payload);
  });

  app.get('/api/prayer-board', async (c) => {
    const required = await requireApprovedMember(c);
    if ('response' in required) return required.response;
    const { member } = required.auth;
    const requests = await c.env.DB.prepare(
      `SELECT pr.id, pr.member_id, pr.body, pr.visibility, pr.status, pr.created_at,
              TRIM(COALESCE(m.preferred_name, m.first_name) || ' ' || m.last_initial || '.') AS member_display_name
       FROM prayer_requests pr
       JOIN members m ON m.id = pr.member_id
       LEFT JOIN groups author_group ON author_group.id = m.group_id
       LEFT JOIN groups viewer_group ON viewer_group.id = ?
       WHERE pr.tenant_id = ? AND (
         pr.member_id = ? OR (
           pr.status = 'approved' AND (
             pr.visibility = 'national' OR
             (pr.visibility = 'regional' AND author_group.region IS NOT NULL AND author_group.region = viewer_group.region) OR
             (pr.visibility = 'group' AND m.group_id = ?)
           )
         )
       )
       ORDER BY pr.created_at DESC LIMIT 100`
    ).bind(member.group_id, DEFAULT_TENANT_ID, member.id, member.group_id).all<PrayerRequestRow>();

    const requestRows = requests.results ?? [];
    const requestIds = requestRows.map((row) => row.id);
    const updateRows = requestIds.length === 0 ? [] : (await c.env.DB.prepare(
      `SELECT pu.id, pu.request_id, pu.body, pu.is_praise, pu.created_at,
              TRIM(COALESCE(m.preferred_name, m.first_name) || ' ' || m.last_initial || '.') AS member_display_name
       FROM prayer_updates pu JOIN members m ON m.id = pu.member_id
       WHERE pu.request_id IN (${requestIds.map(() => '?').join(',')})
       ORDER BY pu.created_at ASC LIMIT 500`
    ).bind(...requestIds).all<PrayerUpdateRow>()).results ?? [];
    const updatesByRequest = new Map<string, ReturnType<typeof mapPrayerUpdate>[]>();
    for (const row of updateRows) {
      const list = updatesByRequest.get(row.request_id) ?? [];
      list.push(mapPrayerUpdate(row));
      updatesByRequest.set(row.request_id, list);
    }
    return c.json({ requests: requestRows.map((row) => mapPrayerRequest(row, updatesByRequest.get(row.id) ?? [])) });
  });

  app.post('/api/prayer-requests', async (c) => {
    const required = await requireApprovedMember(c);
    if ('response' in required) return required.response;
    if (!(await rateLimit(c, 'prayer-write', 30, 60 * 60))) return jsonError(c, 429, 'rate_limited', 'Too many prayer submissions. Please try again later.');
    const parsed = await parseJson(c, prayerRequestSchema);
    if ('response' in parsed) return parsed.response;
    const id = crypto.randomUUID();
    const status = parsed.data.visibility === 'private' ? 'approved' : 'pending';
    await c.env.DB.prepare(
      'INSERT INTO prayer_requests (id, tenant_id, member_id, body, visibility, status) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(id, DEFAULT_TENANT_ID, required.auth.member.id, parsed.data.body, parsed.data.visibility, status).run();
    await auditEvent(c, 'member', required.auth.member.id, 'prayer_request_created', 'prayer_request', id, { visibility: parsed.data.visibility ?? 'group', status });
    return c.json({ id, status }, 201);
  });

  app.post('/api/prayer-requests/:id/updates', async (c) => {
    const required = await requireApprovedMember(c);
    if ('response' in required) return required.response;
    if (!(await rateLimit(c, 'prayer-write', 30, 60 * 60))) return jsonError(c, 429, 'rate_limited', 'Too many prayer submissions. Please try again later.');
    const parsed = await parseJson(c, prayerUpdateSchema);
    if ('response' in parsed) return parsed.response;
    const requestId = c.req.param('id');
    const viewer = required.auth.member;
    const request = await c.env.DB.prepare(
      `SELECT pr.id, pr.member_id, pr.status, pr.visibility, author.group_id AS author_group_id,
              author_group.region AS author_region, viewer_group.region AS viewer_region
       FROM prayer_requests pr
       JOIN members author ON author.id = pr.member_id
       LEFT JOIN groups author_group ON author_group.id = author.group_id
       LEFT JOIN groups viewer_group ON viewer_group.id = ?
       WHERE pr.id = ? AND pr.tenant_id = ?`
    ).bind(viewer.group_id, requestId, DEFAULT_TENANT_ID).first<{
      id: string;
      member_id: string;
      status: 'pending' | 'approved' | 'declined';
      visibility: 'private' | 'group' | 'regional' | 'national';
      author_group_id: string | null;
      author_region: string | null;
      viewer_region: string | null;
    }>();
    const allowed = request && (
      request.member_id === viewer.id || (
        request.status === 'approved' && (
          request.visibility === 'national' ||
          (request.visibility === 'regional' && request.author_region !== null && request.author_region === request.viewer_region) ||
          (request.visibility === 'group' && request.author_group_id !== null && request.author_group_id === viewer.group_id)
        )
      )
    );
    if (!allowed) return jsonError(c, 404, 'not_found', 'Prayer request not found.');
    const id = crypto.randomUUID();
    await c.env.DB.prepare('INSERT INTO prayer_updates (id, request_id, member_id, body, is_praise) VALUES (?, ?, ?, ?, ?)')
      .bind(id, requestId, viewer.id, parsed.data.body, parsed.data.isPraise ? 1 : 0).run();
    return c.json({ id }, 201);
  });

  app.get('/api/testimonies', async (c) => {
    const required = await requireApprovedMember(c);
    if ('response' in required) return required.response;
    const rows = await c.env.DB.prepare(
      `SELECT t.id, t.title, t.body, t.status, t.created_at,
              TRIM(COALESCE(m.preferred_name, m.first_name) || ' ' || m.last_initial || '.') AS member_display_name
       FROM testimonies t JOIN members m ON m.id = t.member_id
       WHERE t.tenant_id = ? AND t.status = 'approved'
       ORDER BY t.created_at DESC LIMIT 50`
    ).bind(DEFAULT_TENANT_ID).all<TestimonyRow>();
    return c.json({ testimonies: (rows.results ?? []).map(mapTestimony) });
  });

  app.post('/api/testimonies', async (c) => {
    const required = await requireApprovedMember(c);
    if ('response' in required) return required.response;
    if (!(await rateLimit(c, 'testimony-write', 10, 60 * 60))) return jsonError(c, 429, 'rate_limited', 'Too many testimony submissions. Please try again later.');
    const parsed = await parseJson(c, testimonySchema);
    if ('response' in parsed) return parsed.response;
    const id = crypto.randomUUID();
    await c.env.DB.prepare('INSERT INTO testimonies (id, tenant_id, member_id, title, body) VALUES (?, ?, ?, ?, ?)')
      .bind(id, DEFAULT_TENANT_ID, required.auth.member.id, parsed.data.title, parsed.data.body).run();
    await auditEvent(c, 'member', required.auth.member.id, 'testimony_submitted', 'testimony', id);
    return c.json({ id, status: 'pending' }, 201);
  });

  app.get('/api/resources', async (c) => {
    const rows = await c.env.DB.prepare('SELECT * FROM resources WHERE tenant_id = ? ORDER BY sort_order ASC').bind(DEFAULT_TENANT_ID).all<ResourceRow>();
    return c.json({ resources: (rows.results ?? []).map(mapResource) });
  });

  app.get('/api/group/messages', async (c) => {
    const required = await requireApprovedMember(c);
    if ('response' in required) return required.response;
    const groupId = required.auth.member.group_id;
    if (!groupId) return jsonError(c, 404, 'no_group', 'You are not assigned to a group yet.');
    const rows = await c.env.DB.prepare(
      `SELECT gm.id, gm.body, gm.created_at,
              TRIM(COALESCE(m.preferred_name, m.first_name) || ' ' || m.last_initial || '.') AS member_display_name
       FROM group_messages gm JOIN members m ON m.id = gm.member_id
       WHERE gm.group_id = ? ORDER BY gm.created_at ASC LIMIT 200`
    ).bind(groupId).all<{ id: string; body: string; created_at: string; member_display_name: string }>();
    return c.json({ messages: rows.results ?? [] });
  });

  app.post('/api/group/messages', async (c) => {
    const required = await requireApprovedMember(c);
    if ('response' in required) return required.response;
    if (!(await rateLimit(c, 'group-message-write', 60, 60 * 60))) return jsonError(c, 429, 'rate_limited', 'Too many messages. Please pause and try again later.');
    const groupId = required.auth.member.group_id;
    if (!groupId) return jsonError(c, 404, 'no_group', 'You are not assigned to a group yet.');
    const parsed = await parseJson(c, groupMessageSchema);
    if ('response' in parsed) return parsed.response;
    const id = crypto.randomUUID();
    await c.env.DB.prepare('INSERT INTO group_messages (id, group_id, member_id, body) VALUES (?, ?, ?, ?)')
      .bind(id, groupId, required.auth.member.id, parsed.data.body).run();
    return c.json({ id }, 201);
  });

  app.get('/api/me/export', async (c) => {
    const required = await requireMember(c);
    if ('response' in required) return required.response;
    const member = required.auth.member;
    return c.json({
      member: mapMember(member),
      displayName: displayName(member.first_name, member.last_initial, member.preferred_name)
    });
  });

  app.get('/api/auth/session', async (c) => {
    const auth = await getAuth(c);
    if (!auth) return c.json({ authenticated: false });
    if (auth.subjectType === 'admin') return c.json({ authenticated: true, subjectType: 'admin' });
    return c.json({ authenticated: true, subjectType: 'member', member: mapMember(auth.member as MemberRow & StoredMemberRow) });
  });
}
