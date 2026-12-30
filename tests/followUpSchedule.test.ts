import { describe, expect, it } from 'vitest';

import {
  buildFollowUpNotificationContent,
  buildFollowUpNotificationId,
  computeFollowUpTriggerDate,
  formatReminderHour,
  formatReminderHourShort,
  normalizeFollowUpHour,
  parseFollowUpDate,
} from '@/lib/core/followUpSchedule';

describe('followUpSchedule', () => {
  it('parses ISO and DD/MM/YYYY dates and rejects invalid calendar dates', () => {
    expect(parseFollowUpDate('2026-12-31')).toEqual({ year: 2026, month: 12, day: 31 });
    expect(parseFollowUpDate('05/01/2027')).toEqual({ year: 2027, month: 1, day: 5 });
    expect(parseFollowUpDate('2026-02-30')).toBeNull();
    expect(parseFollowUpDate('not-a-date')).toBeNull();
    expect(parseFollowUpDate('')).toBeNull();
  });

  it('computes future local trigger dates and skips past times', () => {
    const now = new Date(2026, 11, 30, 14, 0, 0);

    // Same day after reminder hour -> null
    expect(computeFollowUpTriggerDate('2026-12-30', 10, now)).toBeNull();

    // Same day before reminder hour -> scheduled
    const morningNow = new Date(2026, 11, 30, 8, 30, 0);
    const sameDay = computeFollowUpTriggerDate('2026-12-30', 10, morningNow);
    expect(sameDay).toEqual(new Date(2026, 11, 30, 10, 0, 0));

    // Future date -> scheduled at target hour
    const tomorrow = computeFollowUpTriggerDate('2026-12-31', 9, now);
    expect(tomorrow).toEqual(new Date(2026, 11, 31, 9, 0, 0));

    // Past date -> null
    expect(computeFollowUpTriggerDate('2026-12-29', 10, now)).toBeNull();
  });

  it('builds deterministic notification IDs and clean reminder content', () => {
    expect(buildFollowUpNotificationId(42)).toBe('follow-up-product-42');
    expect(normalizeFollowUpHour('9')).toBe(9);
    expect(normalizeFollowUpHour('23')).toBe(10);
    expect(formatReminderHour(10)).toBe('10:00 AM');
    expect(formatReminderHourShort(10)).toBe('10 AM');

    expect(
      buildFollowUpNotificationContent({
        productName: 'AC Split 1.5T',
        customerName: 'Ramesh Patel',
        amountDue: 12500,
      })
    ).toEqual({
      title: 'Follow-up due: Ramesh Patel',
      body: 'AC Split 1.5T • ₹12,500 due — tap to send WhatsApp or SMS',
    });
  });
});
