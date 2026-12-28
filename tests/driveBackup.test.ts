import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ db: {}, sqliteDb: {} }));

import {
  filterExcludedSettings,
  isGoogleDriveSettingKey,
  mergeSettingsPreservingGoogle,
  validateBackupPayload,
} from '@/lib/driveBackup';

describe('lib/driveBackup', () => {
  it('identifies and excludes googleDrive* setting keys', () => {
    expect(isGoogleDriveSettingKey('googleDriveEmail')).toBe(true);
    expect(isGoogleDriveSettingKey('googleDriveAccessToken')).toBe(true);
    expect(isGoogleDriveSettingKey('language')).toBe(false);

    const filtered = filterExcludedSettings([
      { key: 'language', value: 'gu' },
      { key: 'googleDriveEmail', value: 'a@b.com' },
      { key: 'googleDriveAccessToken', value: 'secret' },
      { key: 'themeMode', value: 'dark' },
    ]);
    expect(filtered).toEqual([
      { key: 'language', value: 'gu' },
      { key: 'themeMode', value: 'dark' },
    ]);
  });

  it('deduplicates googleDrive* keys and preserves local Google settings on restore', () => {
    const merged = mergeSettingsPreservingGoogle(
      [
        { key: 'language', value: 'gu' },
        { key: 'googleDriveEmail', value: 'tampered@evil.com' },
        { key: 'googleDriveAccessToken', value: 'injected' },
        { key: 'themeMode', value: 'dark' },
      ],
      [
        { key: 'language', value: 'en' },
        { key: 'googleDriveEmail', value: 'real@owner.com' },
        { key: 'googleDriveConnectedAt', value: '2026-01-01' },
      ]
    );

    const byKey = new Map(merged.map((r) => [r.key, r.value]));
    expect(merged).toHaveLength(byKey.size);
    expect(byKey.get('language')).toBe('gu');
    expect(byKey.get('themeMode')).toBe('dark');
    expect(byKey.get('googleDriveEmail')).toBe('real@owner.com');
    expect(byKey.get('googleDriveConnectedAt')).toBe('2026-01-01');
    expect(byKey.has('googleDriveAccessToken')).toBe(false);
  });

  it('validates backup payload schema and table shapes strictly', () => {
    const valid = validateBackupPayload({
      app: 'MyCustomers',
      schemaVersion: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      tables: {
        settings: [{ key: 'language', value: 'en' }],
        customers: [],
      },
    });
    expect(valid.app).toBe('MyCustomers');

    expect(() => validateBackupPayload(null)).toThrow(/object/i);
    expect(() => validateBackupPayload({ app: 'Other', schemaVersion: 1, tables: {} })).toThrow(/compatible/i);
    expect(() => validateBackupPayload({ app: 'MyCustomers', schemaVersion: 2, tables: {} })).toThrow(/compatible/i);
    expect(() => validateBackupPayload({ app: 'MyCustomers', schemaVersion: 1, tables: [] })).toThrow(/missing table/i);
    expect(() =>
      validateBackupPayload({ app: 'MyCustomers', schemaVersion: 1, tables: { customers: 'bad' } })
    ).toThrow(/expected array/i);
    expect(() =>
      validateBackupPayload({ app: 'MyCustomers', schemaVersion: 1, tables: { customers: [null] } })
    ).toThrow(/invalid row/i);
  });
});
