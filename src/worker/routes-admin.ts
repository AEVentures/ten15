import type { Hono } from 'hono';
import { adminLoginSchema, devotionalSchema, groupCreateSchema, moderationDecisionSchema, reviewIntakeSchema } from '../shared/schemas';
import {
  auditEvent,
  createSession,
  DEFAULT_TENANT_ID,
  jsonError,
  parseJson,
  rateLimit,
  requireAdmin,
  type WorkerEnv
} from './http';
import { mapDevotional, mapGroup, mapPrayerRequest, mapTestimony, type DevotionalRow, type GroupRow, type PrayerRequestRow, type TestimonyRow } from './db';
import { newGroupId, sha256Hex, timingSafeHexEqual } from './security';

interface IntakeAdminRow {
  intake_id: string;
  member_id: string;
  first_name: string;
  last_initial: string;
  preferred_name: string | null;
  city: string | null;
  zip_code: string | null;
  age: number | null;
  faith_status: string;
  group_interest: string;
  confidential_prayer_request: string | null;
  status: 'pending' | 'approved' | 'declined';
  group_id: string | null;
  review_notes: string | null;
  created_at: string;
}

const GROUP_SELECT = `
  SELECT g.*, (SELECT COUNT(*) FROM members m WHERE m.group_id = g.id AND m.status = 'approved') AS member_count
  FROM groups g
`;

async function adminCodeMatches(input: string, configured: string | undefined): Promise<boolean> {
  if (!configured) return false;
  const [inputHash, configuredHash] = await Promise.all([sha256Hex(input), sha256Hex(configured)]);
  return timingSafeHexEqual(inputHash, configuredHash);
}

export function registerAdminRoutes(app: Hono<{ Bindings: WorkerEnv }>): void {
  app.post('/api/admin/login', async (c) => {
    if (!(await rateLimit(c, 'admin-login', 6, 15 * 60))) return jsonError(c, 429, 'rate_limited', 'Too many admin sign-in attempts. Please try again later.');
    const parsed = await parseJson(c, adminLoginSchema);
    if ('response' in parsed) return parsed.response;
    if (!c.env.ADMIN_ACCESS_CODE) return jsonError(c, 500, 'admin_not_configured', 'ADMIN_ACCESS_CODE is not configured on the Worker.');
    if (!(await adminCodeMatches(parsed.data.accessCode, c.env.ADMIN_ACCESS_CODE))) {
      return jsonError(c, 401, 'invalid_credentials', 'Admin access code is incorrect.');
    }
    await createSession(c, 'admin', DEFAULT_TENANT_ID, null);
    await auditEvent(c, 'admin', null, 'admin_login', 'session', null);
    return c.json({ ok: true });
  });

  app.get('/api/admin/intakes', async (c) => {
    const required = await requireAdmin(c);
    if ('response' in required) return required.response;
    const rows = await c.env.DB.prepare(
      `SELECT i.id AS intake_id, m.id AS member_id, m.first_name, m.last_initial, m.preferred_name, m.city, m.zip_code,
              m.age, m.faith_status, m.group_interest, m.confidential_prayer_request, i.status, i.group_id, i.review_notes, i.created_at
       FROM intakes i JOIN members m ON m.id = i.member_id
       WHERE i.tenant_id = ? ORDER BY i.created_at DESC LIMIT 200`
    ).bind(DEFAULT_TENANT_ID).all<IntakeAdminRow>();
    return c.json({ intakes: rows.results ?? [] });
  });

  app.post('/api/admin/intakes/:id/review', async (c) => {
    const required = await requireAdmin(c);
    if ('response' in required) return required.response;
    const parsed = await parseJson(c, reviewIntakeSchema);
    if ('response' in parsed) return parsed.response;
    const intakeId = c.req.param('id');
    const intake = await c.env.DB.prepare('SELECT id, member_id FROM intakes WHERE id = ? AND tenant_id = ?')
      .bind(intakeId, DEFAULT_TENANT_ID).first<{ id: string; member_id: string }>();
    if (!intake) return jsonError(c, 404, 'not_found', 'Intake request not found.');

    const groupId = parsed.data.decision === 'approved' ? parsed.data.groupId?.trim() || null : null;
    if (parsed.data.decision === 'approved') {
      if (!groupId) return jsonError(c, 400, 'group_required', 'Choose a group before approving this request.');
      const group = await c.env.DB.prepare(`${GROUP_SELECT} WHERE g.id = ? AND g.tenant_id = ?`).bind(groupId, DEFAULT_TENANT_ID).first<GroupRow>();
      if (!group) return jsonError(c, 404, 'group_not_found', 'Selected group does not exist.');
      if ((group.member_count ?? 0) >= group.max_members) return jsonError(c, 409, 'group_full', 'That group already has six men. Create or choose another group.');
    }

    const now = new Date().toISOString();
    const capacityCondition = `(? IS NULL OR (
      SELECT COUNT(*) FROM members existing
      WHERE existing.group_id = ? AND existing.status = 'approved'
    ) < (SELECT max_members FROM groups WHERE groups.id = ?))`;
    const results = await c.env.DB.batch([
      c.env.DB.prepare(`UPDATE intakes SET status = ?, group_id = ?, review_notes = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ? AND ${capacityCondition}`)
        .bind(parsed.data.decision, groupId, parsed.data.reviewNotes?.trim() || null, now, 'admin', intakeId, groupId, groupId, groupId),
      c.env.DB.prepare(`UPDATE members SET status = ?, group_id = ?, updated_at = ? WHERE id = ? AND ${capacityCondition}`)
        .bind(parsed.data.decision, groupId, now, intake.member_id, groupId, groupId, groupId)
    ]);
    if (parsed.data.decision === 'approved' && results.some((result) => (result.meta.changes ?? 0) === 0)) {
      return jsonError(c, 409, 'group_full', 'That group filled while the request was being reviewed. Choose another group.');
    }
    await auditEvent(c, 'admin', null, 'intake_reviewed', 'intake', intakeId, { decision: parsed.data.decision, groupId });
    return c.json({ ok: true });
  });

  app.get('/api/admin/groups', async (c) => {
    const required = await requireAdmin(c);
    if ('response' in required) return required.response;
    const rows = await c.env.DB.prepare(`${GROUP_SELECT} WHERE g.tenant_id = ? ORDER BY g.created_at ASC`).bind(DEFAULT_TENANT_ID).all<GroupRow>();
    return c.json({ groups: (rows.results ?? []).map(mapGroup) });
  });

  app.post('/api/admin/groups', async (c) => {
    const required = await requireAdmin(c);
    if ('response' in required) return required.response;
    const parsed = await parseJson(c, groupCreateSchema);
    if ('response' in parsed) return parsed.response;
    const groupId = newGroupId();
    const emptyToNull = (value: string | undefined) => value?.trim() ? value.trim() : null;
    await c.env.DB.prepare(
      'INSERT INTO groups (id, tenant_id, name, city, region, interest, meeting_url, meeting_access_code, facilitator_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(
      groupId,
      DEFAULT_TENANT_ID,
      parsed.data.name,
      emptyToNull(parsed.data.city),
      emptyToNull(parsed.data.region),
      parsed.data.interest,
      emptyToNull(parsed.data.meetingUrl),
      emptyToNull(parsed.data.meetingAccessCode),
      emptyToNull(parsed.data.facilitatorName)
    ).run();
    await auditEvent(c, 'admin', null, 'group_created', 'group', groupId, { interest: parsed.data.interest });
    return c.json({ id: groupId }, 201);
  });

  app.post('/api/admin/devotionals', async (c) => {
    const required = await requireAdmin(c);
    if ('response' in required) return required.response;
    const parsed = await parseJson(c, devotionalSchema);
    if ('response' in parsed) return parsed.response;
    const emptyToNull = (value: string | undefined) => value?.trim() ? value.trim() : null;
    const id = crypto.randomUUID();
    await c.env.DB.prepare(
      `INSERT INTO devotionals (
        id, tenant_id, date, title, scripture_reference, scripture_text, song_title, song_url, image_url,
        reflection, discussion_questions_json, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(tenant_id, date) DO UPDATE SET
        title = excluded.title,
        scripture_reference = excluded.scripture_reference,
        scripture_text = excluded.scripture_text,
        song_title = excluded.song_title,
        song_url = excluded.song_url,
        image_url = excluded.image_url,
        reflection = excluded.reflection,
        discussion_questions_json = excluded.discussion_questions_json,
        updated_at = CURRENT_TIMESTAMP`
    ).bind(
      id,
      DEFAULT_TENANT_ID,
      parsed.data.date,
      parsed.data.title,
      parsed.data.scriptureReference,
      parsed.data.scriptureText,
      emptyToNull(parsed.data.songTitle),
      emptyToNull(parsed.data.songUrl),
      emptyToNull(parsed.data.imageUrl),
      parsed.data.reflection,
      JSON.stringify(parsed.data.discussionQuestions),
      'admin'
    ).run();
    await auditEvent(c, 'admin', null, 'devotional_upserted', 'devotional', id, { date: parsed.data.date });
    return c.json({ id }, 201);
  });

  app.get('/api/admin/devotionals', async (c) => {
    const required = await requireAdmin(c);
    if ('response' in required) return required.response;
    const rows = await c.env.DB.prepare('SELECT * FROM devotionals WHERE tenant_id = ? ORDER BY date DESC LIMIT 60').bind(DEFAULT_TENANT_ID).all<DevotionalRow>();
    return c.json({ devotionals: (rows.results ?? []).map(mapDevotional) });
  });

  app.get('/api/admin/moderation', async (c) => {
    const required = await requireAdmin(c);
    if ('response' in required) return required.response;
    const prayers = await c.env.DB.prepare(
      `SELECT pr.id, pr.member_id, pr.body, pr.visibility, pr.status, pr.created_at,
              TRIM(COALESCE(m.preferred_name, m.first_name) || ' ' || m.last_initial || '.') AS member_display_name
       FROM prayer_requests pr JOIN members m ON m.id = pr.member_id
       WHERE pr.tenant_id = ? AND pr.status = 'pending' ORDER BY pr.created_at ASC LIMIT 100`
    ).bind(DEFAULT_TENANT_ID).all<PrayerRequestRow>();
    const testimonies = await c.env.DB.prepare(
      `SELECT t.id, t.title, t.body, t.status, t.created_at,
              TRIM(COALESCE(m.preferred_name, m.first_name) || ' ' || m.last_initial || '.') AS member_display_name
       FROM testimonies t JOIN members m ON m.id = t.member_id
       WHERE t.tenant_id = ? AND t.status = 'pending' ORDER BY t.created_at ASC LIMIT 100`
    ).bind(DEFAULT_TENANT_ID).all<TestimonyRow>();
    const privatePrayers = await c.env.DB.prepare(
      `SELECT pr.id, pr.member_id, pr.body, pr.visibility, pr.status, pr.created_at,
              TRIM(COALESCE(m.preferred_name, m.first_name) || ' ' || m.last_initial || '.') AS member_display_name
       FROM prayer_requests pr JOIN members m ON m.id = pr.member_id
       WHERE pr.tenant_id = ? AND pr.visibility = 'private' AND pr.status = 'approved'
       ORDER BY pr.created_at DESC LIMIT 100`
    ).bind(DEFAULT_TENANT_ID).all<PrayerRequestRow>();
    return c.json({
      prayers: (prayers.results ?? []).map((row) => mapPrayerRequest(row)),
      testimonies: (testimonies.results ?? []).map(mapTestimony),
      privatePrayers: (privatePrayers.results ?? []).map((row) => mapPrayerRequest(row))
    });
  });

  app.post('/api/admin/moderation/:kind/:id', async (c) => {
    const required = await requireAdmin(c);
    if ('response' in required) return required.response;
    const parsed = await parseJson(c, moderationDecisionSchema);
    if ('response' in parsed) return parsed.response;
    const kind = c.req.param('kind');
    const id = c.req.param('id');
    if (!['prayer', 'testimony'].includes(kind)) {
      return jsonError(c, 400, 'invalid_moderation_request', 'Invalid moderation request.');
    }
    const table = kind === 'prayer' ? 'prayer_requests' : 'testimonies';
    const result = await c.env.DB.prepare(`UPDATE ${table} SET status = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?`)
      .bind(parsed.data.decision, id, DEFAULT_TENANT_ID).run();
    if ((result.meta.changes ?? 0) === 0) return jsonError(c, 404, 'not_found', 'Moderation item not found.');
    await auditEvent(c, 'admin', null, 'moderation_decision', kind, id, { decision: parsed.data.decision });
    return c.json({ ok: true });
  });
}
