import type { Devotional, Group, Member, PrayerRequest, PrayerUpdate, ResourceItem, Testimony } from '../shared/types';

export interface MemberRow {
  id: string;
  first_name: string;
  last_initial: string;
  preferred_name: string | null;
  city: string | null;
  zip_code: string | null;
  age: number | null;
  faith_status: Member['faithStatus'];
  group_interest: Member['groupInterest'];
  status: Member['status'];
  group_id: string | null;
  created_at: string;
}

export interface StoredMemberRow extends MemberRow {
  access_code_hash: string;
}

export interface GroupRow {
  id: string;
  name: string;
  city: string | null;
  region: string | null;
  interest: Group['interest'];
  max_members: number;
  meeting_url: string | null;
  meeting_access_code: string | null;
  facilitator_name: string | null;
  member_count: number | null;
}

export interface DevotionalRow {
  id: string;
  date: string;
  title: string;
  scripture_reference: string;
  scripture_text: string;
  song_title: string | null;
  song_url: string | null;
  image_url: string | null;
  reflection: string;
  discussion_questions_json: string;
}

export interface PrayerRequestRow {
  id: string;
  member_id: string;
  member_display_name: string;
  body: string;
  visibility: PrayerRequest['visibility'];
  status: PrayerRequest['status'];
  created_at: string;
}

export interface PrayerUpdateRow {
  id: string;
  request_id: string;
  body: string;
  is_praise: number;
  member_display_name: string;
  created_at: string;
}

export interface TestimonyRow {
  id: string;
  title: string;
  body: string;
  member_display_name: string;
  status: Testimony['status'];
  created_at: string;
}

export interface ResourceRow {
  id: string;
  category: ResourceItem['category'];
  title: string;
  description: string;
  url: string | null;
  phone: string | null;
}

export function mapMember(row: MemberRow): Member {
  return {
    id: row.id,
    firstName: row.first_name,
    lastInitial: row.last_initial,
    preferredName: row.preferred_name,
    city: row.city,
    zipCode: row.zip_code,
    age: row.age,
    faithStatus: row.faith_status,
    groupInterest: row.group_interest,
    status: row.status,
    groupId: row.group_id,
    createdAt: row.created_at
  };
}

export function mapGroup(row: GroupRow): Group {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    region: row.region,
    interest: row.interest,
    maxMembers: row.max_members,
    meetingUrl: row.meeting_url,
    meetingAccessCode: row.meeting_access_code,
    facilitatorName: row.facilitator_name,
    memberCount: row.member_count ?? 0
  };
}

export function mapDevotional(row: DevotionalRow): Devotional {
  let questions: string[] = [];
  try {
    const parsed = JSON.parse(row.discussion_questions_json) as unknown;
    if (Array.isArray(parsed)) questions = parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    questions = [];
  }
  return {
    id: row.id,
    date: row.date,
    title: row.title,
    scriptureReference: row.scripture_reference,
    scriptureText: row.scripture_text,
    songTitle: row.song_title,
    songUrl: row.song_url,
    imageUrl: row.image_url,
    reflection: row.reflection,
    discussionQuestions: questions
  };
}

export function displayName(firstName: string, lastInitial: string, preferredName?: string | null): string {
  const base = preferredName?.trim() || firstName.trim();
  return `${base} ${lastInitial.trim().toUpperCase()}.`;
}

export function mapPrayerRequest(row: PrayerRequestRow, updates: PrayerUpdate[] = []): PrayerRequest {
  return {
    id: row.id,
    memberId: row.member_id,
    memberDisplayName: row.member_display_name,
    body: row.body,
    visibility: row.visibility,
    status: row.status,
    createdAt: row.created_at,
    updates
  };
}

export function mapPrayerUpdate(row: PrayerUpdateRow): PrayerUpdate {
  return {
    id: row.id,
    body: row.body,
    isPraise: row.is_praise === 1,
    memberDisplayName: row.member_display_name,
    createdAt: row.created_at
  };
}

export function mapTestimony(row: TestimonyRow): Testimony {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    memberDisplayName: row.member_display_name,
    status: row.status,
    createdAt: row.created_at
  };
}

export function mapResource(row: ResourceRow): ResourceItem {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    description: row.description,
    url: row.url,
    phone: row.phone
  };
}
