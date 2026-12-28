import {
  AUTO_BACKUP_ENABLED_KEY,
  AUTO_BACKUP_HOUR_KEY,
  AUTO_BACKUP_LAST_DATE_KEY,
  DEFAULT_AUTO_BACKUP_HOUR,
  dateKeyFromDate,
  normalizeAutoBackupHour,
  shouldRunEveningAutoBackup,
  type EveningBackupHour,
} from '@/lib/core/autoBackupSchedule';
import { uploadBackupToDrive } from '@/lib/driveBackup';
import { getSetting, setSetting } from '@/lib/settings';
import {
  getGoogleDriveAccessToken,
  getGoogleDriveConfigStatus,
  getGoogleDriveMetadata,
  setLastGoogleDriveBackupAt,
} from '@/services/googleDriveAuth';

export type AutoBackupConfig = {
  enabled: boolean;
  hour: EveningBackupHour;
  lastDate: string | null;
};

export type AutoBackupRunResult =
  | { ran: false; skippedReason: string }
  | { ran: true; backedUpAt: string };

let inFlight = false;

export async function getAutoBackupConfig(): Promise<AutoBackupConfig> {
  const [enabledRaw, hourRaw, lastDateRaw] = await Promise.all([
    getSetting(AUTO_BACKUP_ENABLED_KEY),
    getSetting(AUTO_BACKUP_HOUR_KEY),
    getSetting(AUTO_BACKUP_LAST_DATE_KEY),
  ]);

  return {
    enabled: enabledRaw === 'true',
    hour: hourRaw ? normalizeAutoBackupHour(hourRaw) : DEFAULT_AUTO_BACKUP_HOUR,
    lastDate: lastDateRaw || null,
  };
}

export async function setAutoBackupEnabled(enabled: boolean): Promise<void> {
  await setSetting(AUTO_BACKUP_ENABLED_KEY, enabled ? 'true' : 'false');
}

export async function setAutoBackupHour(hour: EveningBackupHour): Promise<void> {
  await setSetting(AUTO_BACKUP_HOUR_KEY, String(normalizeAutoBackupHour(hour)));
}

export async function runEveningAutoBackupIfDue(now = new Date()): Promise<AutoBackupRunResult> {
  if (inFlight) {
    return { ran: false, skippedReason: 'in-flight' };
  }

  inFlight = true;
  try {
    const config = await getAutoBackupConfig();
    if (!config.enabled) {
      return { ran: false, skippedReason: 'disabled' };
    }

    const driveStatus = getGoogleDriveConfigStatus();
    if (!driveStatus.configured) {
      return { ran: false, skippedReason: 'unconfigured' };
    }

    const driveMeta = await getGoogleDriveMetadata();
    const due = shouldRunEveningAutoBackup({
      enabled: config.enabled,
      connected: Boolean(driveMeta.email),
      targetHour: config.hour,
      lastBackupAt: driveMeta.lastBackupAt,
      lastAutoBackupDate: config.lastDate,
      now,
    });

    if (!due) {
      return { ran: false, skippedReason: 'not-due' };
    }

    const accessToken = await getGoogleDriveAccessToken();
    const uploaded = await uploadBackupToDrive(accessToken);
    const backedUpAt = uploaded.createdTime || new Date().toISOString();
    await setLastGoogleDriveBackupAt(backedUpAt);
    await setSetting(AUTO_BACKUP_LAST_DATE_KEY, dateKeyFromDate(now));
    return { ran: true, backedUpAt };
  } catch (err) {
    console.warn('Automatic evening Google Drive backup failed:', err);
    return { ran: false, skippedReason: 'error' };
  } finally {
    inFlight = false;
  }
}
