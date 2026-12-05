import { describe, expect, it } from 'vitest';
import { isTen15Theme } from '../src/client/theme';

describe('theme helpers', () => {
  it('accepts the supported Ten15 themes', () => {
    for (const theme of ['light', 'dark', 'sanctuary', 'holiday']) {
      expect(isTen15Theme(theme)).toBe(true);
    }
  });

  it('rejects unsupported theme values', () => {
    for (const theme of ['system', 'vims', '', null, undefined, 0]) {
      expect(isTen15Theme(theme)).toBe(false);
    }
  });
});
