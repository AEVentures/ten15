export type FaithStatus = 'no_faith' | 'some_faith' | 'curious' | 'not_sure' | 'new_believer' | 'returning' | 'believer';
export type GroupInterest = 'veterans' | 'single_dads' | 'grieving' | 'seeking_jesus' | 'returning_to_jesus' | 'regional';
export type IntakeStatus = 'pending' | 'approved' | 'declined';
export type PrayerVisibility = 'private' | 'group' | 'regional' | 'national';
export type ModerationStatus = 'pending' | 'approved' | 'declined';

export interface Member {
  id: string;
  firstName: string;
  lastInitial: string;
  preferredName: string | null;
  city: string | null;
  zipCode: string | null;
  age: number | null;
  faithStatus: FaithStatus;
  groupInterest: GroupInterest;
  status: IntakeStatus;
  groupId: string | null;
  createdAt: string;
}

export interface Group {
  id: string;
  name: string;
  city: string | null;
  region: string | null;
  interest: GroupInterest;
  maxMembers: number;
  meetingUrl: string | null;
  meetingAccessCode: string | null;
  facilitatorName: string | null;
  memberCount: number;
}

export interface Devotional {
  id: string;
  date: string;
  title: string;
  scriptureReference: string;
  scriptureText: string;
  songTitle: string | null;
  songUrl: string | null;
  imageUrl: string | null;
  reflection: string;
  discussionQuestions: string[];
}

export interface PrayerRequest {
  id: string;
  memberId: string;
  memberDisplayName: string;
  body: string;
  visibility: PrayerVisibility;
  status: ModerationStatus;
  createdAt: string;
  updates: PrayerUpdate[];
}

export interface PrayerUpdate {
  id: string;
  body: string;
  isPraise: boolean;
  memberDisplayName: string;
  createdAt: string;
}

export interface Testimony {
  id: string;
  title: string;
  body: string;
  memberDisplayName: string;
  status: ModerationStatus;
  createdAt: string;
}

export interface ResourceItem {
  id: string;
  category: 'crisis' | 'church' | 'basic_needs' | 'bible' | 'discipleship';
  title: string;
  description: string;
  url: string | null;
  phone: string | null;
}

export interface Dashboard {
  member: Member;
  group: Group | null;
  devotional: Devotional | null;
  unreadNotice: string | null;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}
