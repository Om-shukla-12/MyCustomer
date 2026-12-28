import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatDateDisplay, formatDateTimeDisplay, localDayRange, todayDateKey } from '@/lib/date';

describe('lib/date', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns local YYYY-MM-DD key without UTC drift', () => {
    vi.useFakeTimers();
    // 01:30 local time on Jan 5, 2026
    vi.setSystemTime(new Date(2026, 0, 5, 1, 30, 0));
    expect(todayDateKey()).toBe('2026-01-05');

    // 23:59 local time on Dec 31, 2026
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
    expect(todayDateKey()).toBe('2026-12-31');
  });

  it('computes a 24-hour local day range', () => {
    const sample = new Date(2026, 5, 15, 14, 22, 10);
    const range = localDayRange(sample);
    const start = new Date(range.startISO);
    const end = new Date(range.endISO);

    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(5);
    expect(start.getDate()).toBe(15);
    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
    expect(end.getTime() - start.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it('formats dates and date-times using the provided locale', () => {
    const date = new Date(2026, 2, 10, 9, 30, 0);
    expect(formatDateDisplay(date, 'en-IN')).toContain('2026');
    expect(formatDateTimeDisplay(date, 'en-IN')).toContain('2026');
  });
});
