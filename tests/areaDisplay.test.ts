import { describe, expect, it } from 'vitest';

import { getAreaDisplayName } from '@/lib/areaDisplay';

describe('lib/areaDisplay', () => {
  it('returns Gujarati name when language is gu and nameGu exists', () => {
    expect(getAreaDisplayName({ name: 'Rajkot', nameGu: 'રાજકોટ' }, 'gu')).toBe('રાજકોટ');
  });

  it('falls back to English name when nameGu is null or language is en', () => {
    expect(getAreaDisplayName({ name: 'Rajkot', nameGu: null }, 'gu')).toBe('Rajkot');
    expect(getAreaDisplayName({ name: 'Rajkot', nameGu: 'રાજકોટ' }, 'en')).toBe('Rajkot');
  });
});
