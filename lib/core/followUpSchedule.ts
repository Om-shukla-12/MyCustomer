export const FOLLOW_UP_NOTIFICATIONS_ENABLED_KEY = 'followUpNotificationsEnabled';
export const FOLLOW_UP_NOTIFICATION_HOUR_KEY = 'followUpNotificationHour';
export const FOLLOW_UP_NOTIFICATION_CHANNEL_ID = 'follow-up-reminders';

export const DEFAULT_FOLLOW_UP_HOUR = 10;
export const FOLLOW_UP_HOUR_OPTIONS = [8, 9, 10, 11] as const;

export type FollowUpReminderHour = (typeof FOLLOW_UP_HOUR_OPTIONS)[number];

export type ParsedFollowUpDate = {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
};

export function normalizeFollowUpHour(raw: string | number | null | undefined): FollowUpReminderHour {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (FOLLOW_UP_HOUR_OPTIONS.includes(num as FollowUpReminderHour)) {
    return num as FollowUpReminderHour;
  }
  return DEFAULT_FOLLOW_UP_HOUR;
}

export function formatReminderHour(hour: number): string {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  const period = normalized >= 12 ? 'PM' : 'AM';
  const display12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${display12}:00 ${period}`;
}

export function formatReminderHourShort(hour: number): string {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  const period = normalized >= 12 ? 'PM' : 'AM';
  const display12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${display12} ${period}`;
}

export function buildFollowUpNotificationId(productId: number): string {
  return `follow-up-product-${productId}`;
}

/**
 * Parses `YYYY-MM-DD` (canonical) or `DD/MM/YYYY` / `DD-MM-YYYY` into calendar parts.
 */
export function parseFollowUpDate(raw: string | null | undefined): ParsedFollowUpDate | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  let year: number;
  let month: number;
  let day: number;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
  } else {
    return null;
  }

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

/**
 * Computes the exact local `Date` when the phone notification should fire.
 * Returns `null` if the date is invalid or the trigger time has already passed.
 */
export function computeFollowUpTriggerDate(
  dateStr: string | null | undefined,
  hour: number,
  now = new Date()
): Date | null {
  const parts = parseFollowUpDate(dateStr);
  if (!parts) return null;

  const safeHour = normalizeFollowUpHour(hour);
  const trigger = new Date(parts.year, parts.month - 1, parts.day, safeHour, 0, 0, 0);
  if (trigger.getTime() <= now.getTime()) {
    return null;
  }
  return trigger;
}

export function buildFollowUpNotificationContent(input: {
  productName: string;
  customerName: string;
  amountDue: number;
}): { title: string; body: string } {
  const customer = input.customerName.trim() || 'Customer';
  const product = input.productName.trim() || 'Product';
  const due = Math.max(0, Math.round(input.amountDue));
  const dueText = due > 0 ? ` • ₹${due.toLocaleString('en-IN')} due` : '';
  return {
    title: `Follow-up due: ${customer}`,
    body: `${product}${dueText} — tap to send WhatsApp or SMS`,
  };
}
