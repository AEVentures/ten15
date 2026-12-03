import { describe, expect, it } from 'vitest';
import { easternDate, hashSecret, newGroupId, newMemberId, randomAccessCode, randomSessionToken, sha256Hex, timingSafeHexEqual, verifySecret } from '../src/worker/security';

describe('security primitives', () => {
  it('hashes and verifies access codes without storing plaintext', async () => {
    const secret = randomAccessCode();
    const stored = await hashSecret(secret);
    expect(stored).not.toContain(secret);
    expect(await verifySecret(secret, stored)).toBe(true);
    expect(await verifySecret(`${secret}x`, stored)).toBe(false);
  });

  it('uses the documented member and group ID shapes', () => {
    expect(newMemberId()).toMatch(/^TEN15-M-\d{6}$/);
    expect(newGroupId()).toMatch(/^TEN15-G-\d{4}$/);
  });

  it('generates high-entropy distinct session tokens', () => {
    const tokens = new Set(Array.from({ length: 50 }, () => randomSessionToken()));
    expect(tokens.size).toBe(50);
    expect(randomSessionToken()).toMatch(/^[A-Za-z0-9_-]{40,50}$/);
  });

  it('compares equal hashes safely', async () => {
    const hash = await sha256Hex('ten15');
    expect(timingSafeHexEqual(hash, hash)).toBe(true);
    expect(timingSafeHexEqual(hash, await sha256Hex('other'))).toBe(false);
    expect(timingSafeHexEqual(hash, hash.slice(1))).toBe(false);
  });

  it('formats the devotional date in Eastern time', () => {
    expect(easternDate(new Date('2026-12-03T04:30:00.000Z'))).toBe('2026-12-02');
  });
});
