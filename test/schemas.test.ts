import { describe, expect, it } from 'vitest';
import { devotionalSchema, groupCreateSchema, intakeSchema, prayerRequestSchema, reviewIntakeSchema } from '../src/shared/schemas';

describe('boundary validation', () => {
  it('accepts the documented minimal intake', () => {
    const parsed = intakeSchema.parse({
      firstName: 'Michael',
      lastInitial: 'C',
      faithStatus: 'believer',
      groupInterest: 'regional',
      agreementAccepted: true
    });
    expect(parsed.firstName).toBe('Michael');
    expect(parsed.groupInterest).toBe('regional');
  });

  it('rejects intake without the safety agreement', () => {
    expect(intakeSchema.safeParse({
      firstName: 'Michael',
      lastInitial: 'C',
      faithStatus: 'believer',
      groupInterest: 'regional',
      agreementAccepted: false
    }).success).toBe(false);
  });

  it('rejects invalid ZIP codes and oversized prayer requests', () => {
    expect(intakeSchema.safeParse({
      firstName: 'Michael',
      lastInitial: 'C',
      zipCode: 'ABC',
      faithStatus: 'believer',
      groupInterest: 'regional',
      agreementAccepted: true
    }).success).toBe(false);
    expect(prayerRequestSchema.safeParse({ body: 'x'.repeat(2001), visibility: 'private' }).success).toBe(false);
  });

  it('requires an explicit approval or decline decision', () => {
    expect(reviewIntakeSchema.safeParse({ decision: 'approved', groupId: 'TEN15-G-1234' }).success).toBe(true);
    expect(reviewIntakeSchema.safeParse({ decision: 'pending' }).success).toBe(false);
  });

  it('rejects non-HTTPS and non-HTTP URL schemes at trust boundaries', () => {
    const groupBase = { name: 'Lake Worth', interest: 'regional' };
    expect(groupCreateSchema.safeParse({ ...groupBase, meetingUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(groupCreateSchema.safeParse({ ...groupBase, meetingUrl: 'https://example.com/meet' }).success).toBe(true);
    expect(devotionalSchema.safeParse({
      date: '2026-12-03',
      title: 'Test',
      scriptureReference: 'Romans 10:15',
      scriptureText: 'Test',
      songUrl: 'javascript:alert(1)',
      reflection: 'Test',
      discussionQuestions: ['Question?']
    }).success).toBe(false);
  });
});
