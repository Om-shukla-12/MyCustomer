import { describe, expect, it } from 'vitest';

import {
  formatEveningHour,
  formatEveningHourShort,
  normalizeAutoBackupHour,
  shouldRunEveningAutoBackup,
} from '@/lib/core/autoBackupSchedule';

describe('autoBackupSchedule', () => {
  it('does not run when disabled or disconnected', () => {
    const evening = new Date(2026, 11, 27, 20, 0);
    expect(
      shouldRunEveningAutoBackup({
        enabled: false,
        connected: true,
        targetHour: 19,
        lastBackupAt: null,
        lastAutoBackupDate: null,
        now: evening,
      })
    ).toBe(false);

    expect(
      shouldRunEveningAutoBackup({
        enabled: true,
        connected: false,
        targetHour: 19,
        lastBackupAt: null,
        lastAutoBackupDate: null,
        now: evening,
      })
    ).toBe(false);
  });

  it('waits until the target evening hour on the first day', () => {
    expect(
      shouldRunEveningAutoBackup({
        enabled: true,
        connected: true,
        targetHour: 19,
        lastBackupAt: null,
        lastAutoBackupDate: null,
        now: new Date(2026, 11, 27, 18, 59),
      })
    ).toBe(false);

    expect(
      shouldRunEveningAutoBackup({
        enabled: true,
        connected: true,
        targetHour: 19,
        lastBackupAt: null,
        lastAutoBackupDate: null,
        now: new Date(2026, 11, 27, 19, 0),
      })
    ).toBe(true);
  });

  it('skips when a backup already succeeded today (manual or auto)', () => {
    const night = new Date(2026, 11, 27, 21, 30);
    expect(
      shouldRunEveningAutoBackup({
        enabled: true,
        connected: true,
        targetHour: 19,
        lastBackupAt: new Date(2026, 11, 27, 10, 0).toISOString(),
        lastAutoBackupDate: null,
        now: night,
      })
    ).toBe(false);

    expect(
      shouldRunEveningAutoBackup({
        enabled: true,
        connected: true,
        targetHour: 19,
        lastBackupAt: null,
        lastAutoBackupDate: '2026-12-27',
        now: night,
      })
    ).toBe(false);
  });

  it('waits until evening when yesterday succeeded, and catches up if older', () => {
    const morning = new Date(2026, 11, 27, 9, 0);
    expect(
      shouldRunEveningAutoBackup({
        enabled: true,
        connected: true,
        targetHour: 19,
        lastBackupAt: new Date(2026, 11, 26, 19, 10).toISOString(),
        lastAutoBackupDate: '2026-12-26',
        now: morning,
      })
    ).toBe(false);

    expect(
      shouldRunEveningAutoBackup({
        enabled: true,
        connected: true,
        targetHour: 19,
        lastBackupAt: new Date(2026, 11, 25, 19, 10).toISOString(),
        lastAutoBackupDate: '2026-12-25',
        now: morning,
      })
    ).toBe(true);
  });

  it('handles invalid backup timestamps and formats/normalizes hours', () => {
    expect(
      shouldRunEveningAutoBackup({
        enabled: true,
        connected: true,
        targetHour: 19,
        lastBackupAt: 'not-a-date',
        lastAutoBackupDate: null,
        now: new Date(2026, 11, 27, 19, 5),
      })
    ).toBe(true);

    expect(normalizeAutoBackupHour('20')).toBe(20);
    expect(normalizeAutoBackupHour('3')).toBe(19);
    expect(formatEveningHour(18)).toBe('6:00 PM');
    expect(formatEveningHour(21)).toBe('9:00 PM');
    expect(formatEveningHourShort(18)).toBe('6 PM');
    expect(formatEveningHourShort(21)).toBe('9 PM');
  });
});
