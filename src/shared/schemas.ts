import { z } from 'zod';

export const faithStatusSchema = z.enum(['no_faith', 'some_faith', 'curious', 'not_sure', 'new_believer', 'returning', 'believer']);
export const groupInterestSchema = z.enum(['veterans', 'single_dads', 'grieving', 'seeking_jesus', 'returning_to_jesus', 'regional']);
export const prayerVisibilitySchema = z.enum(['private', 'group', 'regional', 'national']);

const cleanText = (max: number) => z.string().trim().min(1).max(max);
const httpsUrl = z.string().trim().url().refine((value) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}, 'URL must use HTTPS');

export const intakeSchema = z.object({
  firstName: cleanText(60),
  lastInitial: z.string().trim().regex(/^[A-Za-z]$/, 'Last initial must be one letter'),
  preferredName: cleanText(60).optional().or(z.literal('')),
  city: cleanText(90).optional().or(z.literal('')),
  zipCode: z.string().trim().regex(/^\d{5}(-\d{4})?$/, 'ZIP code must be 5 digits').optional().or(z.literal('')),
  age: z.coerce.number().int().min(13).max(120).optional().nullable(),
  faithStatus: faithStatusSchema,
  groupInterest: groupInterestSchema,
  prayerRequest: z.string().trim().max(2000).optional().or(z.literal('')),
  agreementAccepted: z.literal(true)
});

export const loginSchema = z.object({
  memberId: z.string().trim().regex(/^TEN15-M-\d{6}$/),
  accessCode: z.string().trim().min(12).max(64)
});

export const adminLoginSchema = z.object({
  accessCode: z.string().trim().min(16).max(128)
});

export const prayerRequestSchema = z.object({
  body: cleanText(2000),
  visibility: prayerVisibilitySchema.default('group')
});

export const prayerUpdateSchema = z.object({
  body: cleanText(1200),
  isPraise: z.boolean().default(false)
});

export const testimonySchema = z.object({
  title: cleanText(120),
  body: cleanText(4000)
});

export const groupMessageSchema = z.object({
  body: cleanText(1200)
});

export const groupCreateSchema = z.object({
  name: cleanText(100),
  city: cleanText(90).optional().or(z.literal('')),
  region: cleanText(90).optional().or(z.literal('')),
  interest: groupInterestSchema,
  meetingUrl: httpsUrl.optional().or(z.literal('')),
  meetingAccessCode: z.string().trim().max(80).optional().or(z.literal('')),
  facilitatorName: cleanText(100).optional().or(z.literal(''))
});

export const reviewIntakeSchema = z.object({
  decision: z.enum(['approved', 'declined']),
  groupId: z.string().trim().max(40).optional().or(z.literal('')),
  reviewNotes: z.string().trim().max(1200).optional().or(z.literal(''))
});

export const moderationDecisionSchema = z.object({
  decision: z.enum(['approved', 'declined'])
});

export const devotionalSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  title: cleanText(140),
  scriptureReference: cleanText(120),
  scriptureText: cleanText(2000),
  songTitle: cleanText(140).optional().or(z.literal('')),
  songUrl: httpsUrl.optional().or(z.literal('')),
  imageUrl: httpsUrl.optional().or(z.literal('')),
  reflection: cleanText(4000),
  discussionQuestions: z.array(cleanText(300)).min(1).max(5)
});

export type IntakeInput = z.infer<typeof intakeSchema>;
export type GroupCreateInput = z.infer<typeof groupCreateSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type PrayerRequestInput = z.infer<typeof prayerRequestSchema>;
export type TestimonyInput = z.infer<typeof testimonySchema>;
export type DevotionalInput = z.infer<typeof devotionalSchema>;
