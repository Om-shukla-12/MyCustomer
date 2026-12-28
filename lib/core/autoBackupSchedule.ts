export const AUTO_BACKUP_ENABLED_KEY = 'googleDriveAutoBackupEnabled';
export const AUTO_BACKUP_HOUR_KEY = 'googleDriveAutoBackupHour';
export const AUTO_BACKUP_LAST_DATE_KEY = 'googleDriveAutoBackupLastDate';

export const DEFAULT_AUTO_BACKUP_HOUR = 19;
export const EVENING_HOUR_OPTIONS = [18, 19, 20, 21] as const;

export type EveningBackupHour = (typeof EVENING_HOUR_OPTIONS)[number];

export function normalizeAutoBackupHour(raw: string | number | null | undefined): EveningBackupHour {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (EVENING_HOUR_OPTIONS.includes(num as EveningBackupHour)) {
    return num as EveningBackupHour;
  }
  return DEFAULT_AUTO_BACKUP_HOUR;
}

export function dateKeyFromDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatEveningHour(hour: number): string {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  const period = normalized >= 12 ? 'PM' : 'AM';
  const display12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${display12}:00 ${period}`;
}

export function formatEveningHourShort(hour: number): string {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  const period = normalized >= 12 ? 'PM' : 'AM';
  const display12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${display12} ${period}`;
}

export type AutoBackupCheckInput = {
  enabled: boolean;
  connected: boolean;
  targetHour: number;
  lastBackupAt: string | null;
  lastAutoBackupDate: string | null;
  now: Date;
};

/**
 * Returns true when an automatic evening Google Drive backup is due:
 * - auto-backup is enabled and Drive is connected
 * - no backup has succeeded today (manual or automatic)
 * - either local time has reached `targetHour` today, OR the previous evening was missed
 */
export function shouldRunEveningAutoBackup({
  enabled,
  connected,
  targetHour,
  lastBackupAt,
  lastAutoBackupDate,
  now,
}: AutoBackupCheckInput): boolean {
  if (!enabled || !connected) return false;

  const todayKey = dateKeyFromDate(now);
  if (lastAutoBackupDate === todayKey) return false;

  let lastBackupDateKey: string | null = null;
  if (lastBackupAt) {
    const parsed = new Date(lastBackupAt);
    if (!Number.isNaN(parsed.getTime())) {
      lastBackupDateKey = dateKeyFromDate(parsed);
      if (lastBackupDateKey === todayKey) return false;
    }
  }

  // Run once the evening cutoff is reached today.
  if (now.getHours() >= targetHour) return true;

  // Catch up on next launch if the most recent backup is older than yesterday.
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = dateKeyFromDate(yesterday);
  const mostRecentKey =
    lastBackupDateKey && lastAutoBackupDate
      ? lastBackupDateKey > lastAutoBackupDate
        ? lastBackupDateKey
        : lastAutoBackupDate
      : lastBackupDateKey ?? lastAutoBackupDate;

  return Boolean(mostRecentKey && mostRecentKey < yesterdayKey);
}
