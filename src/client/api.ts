import type { Dashboard, Devotional, Group, PrayerRequest, ResourceItem, Testimony } from '../shared/types';
import type { GroupCreateInput, IntakeInput } from '../shared/schemas';

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

interface ErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: init?.body ? { 'Content-Type': 'application/json', ...(init.headers ?? {}) } : init?.headers,
    ...init
  });
  if (!response.ok) {
    let payload: ErrorPayload = {};
    try {
      payload = await response.json() as ErrorPayload;
    } catch {
      payload = {};
    }
    throw new ApiClientError(payload.error?.code ?? 'request_failed', payload.error?.message ?? 'Request failed.', response.status);
  }
  return response.json() as Promise<T>;
}

export interface SessionState {
  authenticated: boolean;
  subjectType?: 'member' | 'admin';
}

export interface IntakeResult {
  memberId: string;
  accessCode: string;
  message: string;
}

export interface AdminIntake {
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

export interface GroupMessage {
  id: string;
  body: string;
  created_at: string;
  member_display_name: string;
}

export const api = {
  session: () => request<SessionState>('/api/auth/session'),
  intake: (input: IntakeInput) => request<IntakeResult>('/api/intake', { method: 'POST', body: JSON.stringify(input) }),
  login: (memberId: string, accessCode: string) => request('/api/auth/login', { method: 'POST', body: JSON.stringify({ memberId, accessCode }) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  dashboard: () => request<Dashboard>('/api/me/dashboard'),
  prayerBoard: () => request<{ requests: PrayerRequest[] }>('/api/prayer-board'),
  createPrayerRequest: (body: string, visibility: 'private' | 'group' | 'regional' | 'national') =>
    request('/api/prayer-requests', { method: 'POST', body: JSON.stringify({ body, visibility }) }),
  addPrayerUpdate: (requestId: string, body: string, isPraise: boolean) =>
    request(`/api/prayer-requests/${encodeURIComponent(requestId)}/updates`, { method: 'POST', body: JSON.stringify({ body, isPraise }) }),
  testimonies: () => request<{ testimonies: Testimony[] }>('/api/testimonies'),
  createTestimony: (title: string, body: string) => request('/api/testimonies', { method: 'POST', body: JSON.stringify({ title, body }) }),
  resources: () => request<{ resources: ResourceItem[] }>('/api/resources'),
  groupMessages: () => request<{ messages: GroupMessage[] }>('/api/group/messages'),
  postGroupMessage: (body: string) => request('/api/group/messages', { method: 'POST', body: JSON.stringify({ body }) }),
  adminLogin: (accessCode: string) => request('/api/admin/login', { method: 'POST', body: JSON.stringify({ accessCode }) }),
  adminIntakes: () => request<{ intakes: AdminIntake[] }>('/api/admin/intakes'),
  adminGroups: () => request<{ groups: Group[] }>('/api/admin/groups'),
  createGroup: (input: GroupCreateInput) => request('/api/admin/groups', { method: 'POST', body: JSON.stringify(input) }),
  reviewIntake: (intakeId: string, input: { decision: 'approved' | 'declined'; groupId?: string; reviewNotes?: string }) =>
    request(`/api/admin/intakes/${encodeURIComponent(intakeId)}/review`, { method: 'POST', body: JSON.stringify(input) }),
  adminDevotionals: () => request<{ devotionals: Devotional[] }>('/api/admin/devotionals'),
  createDevotional: (input: Omit<Devotional, 'id'>) => request('/api/admin/devotionals', { method: 'POST', body: JSON.stringify(input) }),
  adminModeration: () => request<{ prayers: PrayerRequest[]; testimonies: Testimony[]; privatePrayers: PrayerRequest[] }>('/api/admin/moderation'),
  moderate: (kind: 'prayer' | 'testimony', id: string, decision: 'approved' | 'declined') =>
    request(`/api/admin/moderation/${kind}/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({ decision }) })
};
