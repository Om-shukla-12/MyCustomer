import { describe, expect, it } from 'vitest';

import { buildSearchPattern, escapeLikePattern } from '@/lib/core/search';
import {
  parseNonNegativeInt,
  parseNonNegativeNumber,
  parsePositiveInt,
  parsePositiveNumber,
} from '@/lib/core/validation';

describe('lib/core/validation', () => {
  it('parses positive numbers strictly', () => {
    expect(parsePositiveNumber('150.5')).toBe(150.5);
    expect(parsePositiveNumber(' 42 ')).toBe(42);
    expect(parsePositiveNumber('0')).toBeNull();
    expect(parsePositiveNumber('-10')).toBeNull();
    expect(parsePositiveNumber('')).toBeNull();
    expect(parsePositiveNumber('abc')).toBeNull();
    expect(parsePositiveNumber('Infinity')).toBeNull();
  });

  it('parses non-negative numbers strictly', () => {
    expect(parseNonNegativeNumber('0')).toBe(0);
    expect(parseNonNegativeNumber('12.34')).toBe(12.34);
    expect(parseNonNegativeNumber('-0.1')).toBeNull();
    expect(parseNonNegativeNumber('  ')).toBeNull();
    expect(parseNonNegativeNumber('NaN')).toBeNull();
  });

  it('parses positive and non-negative integers strictly', () => {
    expect(parsePositiveInt('5')).toBe(5);
    expect(parsePositiveInt('0')).toBeNull();
    expect(parsePositiveInt('5.5')).toBeNull();
    expect(parsePositiveInt('-3')).toBeNull();
    expect(parseNonNegativeInt('0')).toBe(0);
    expect(parseNonNegativeInt('12')).toBe(12);
    expect(parseNonNegativeInt('1.2')).toBeNull();
    expect(parseNonNegativeInt('-1')).toBeNull();
  });
});

describe('lib/core/search', () => {
  it('escapes SQL LIKE wildcards and backslashes', () => {
    expect(escapeLikePattern('50%_off\\deal')).toBe('50\\%\\_off\\\\deal');
    expect(buildSearchPattern('  50%_off  ')).toBe('%50\\%\\_off%');
    expect(buildSearchPattern('   ')).toBe('');
  });
});
