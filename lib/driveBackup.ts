import { db, sqliteDb } from '@/db/client';
import {
  additionalContacts,
  areas,
  businessCategories,
  businessContactNumbers,
  businessContacts,
  customers,
  licCustomers,
  licLedgerEntries,
  productFollowUps,
  productPayments,
  products,
  relationshipTags,
  settings,
  stockItems,
  todayVisits,
} from '@/db/schema';

const BACKUP_PREFIX = 'mycustomers-backup-';
const BACKUP_SCHEMA_VERSION = 1;
const DRIVE_TIMEOUT_MS = 20_000;
const INSERT_BATCH_SIZE = 50;

const BACKUP_TABLE_KEYS = [
  'settings',
  'areas',
  'relationshipTags',
  'customers',
  'additionalContacts',
  'businessCategories',
  'businessContacts',
  'businessContactNumbers',
  'todayVisits',
  'licCustomers',
  'licLedgerEntries',
  'stockItems',
  'products',
  'productPayments',
  'productFollowUps',
] as const;

type BackupTableKey = (typeof BACKUP_TABLE_KEYS)[number];

type SettingRow = typeof settings.$inferSelect;
type AreaRow = typeof areas.$inferSelect;
type RelationshipTagRow = typeof relationshipTags.$inferSelect;
type CustomerRow = typeof customers.$inferSelect;
type AdditionalContactRow = typeof additionalContacts.$inferSelect;
type BusinessCategoryRow = typeof businessCategories.$inferSelect;
type BusinessContactRow = typeof businessContacts.$inferSelect;
type BusinessContactNumberRow = typeof businessContactNumbers.$inferSelect;
type TodayVisitRow = typeof todayVisits.$inferSelect;
type LicCustomerRow = typeof licCustomers.$inferSelect;
type LicLedgerEntryRow = typeof licLedgerEntries.$inferSelect;
type StockItemRow = typeof stockItems.$inferSelect;
type ProductRow = typeof products.$inferSelect;
type ProductPaymentRow = typeof productPayments.$inferSelect;
type ProductFollowUpRow = typeof productFollowUps.$inferSelect;

export type BackupTables = {
  settings: SettingRow[];
  areas: AreaRow[];
  relationshipTags: RelationshipTagRow[];
  customers: CustomerRow[];
  additionalContacts: AdditionalContactRow[];
  businessCategories: BusinessCategoryRow[];
  businessContacts: BusinessContactRow[];
  businessContactNumbers: BusinessContactNumberRow[];
  todayVisits: TodayVisitRow[];
  licCustomers: LicCustomerRow[];
  licLedgerEntries: LicLedgerEntryRow[];
  stockItems: StockItemRow[];
  products: ProductRow[];
  productPayments: ProductPaymentRow[];
  productFollowUps: ProductFollowUpRow[];
};

export type BackupPayload = {
  schemaVersion: number;
  createdAt: string;
  app: 'MyCustomers';
  tables: Partial<BackupTables>;
};

type DriveFile = {
  id: string;
  name: string;
  createdTime?: string;
};

type DriveListResponse = {
  files?: DriveFile[];
};

type DriveUploadResponse = DriveFile;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isGoogleDriveSettingKey(key: string): boolean {
  return key.startsWith('googleDrive');
}

export function filterExcludedSettings(rows: SettingRow[]): SettingRow[] {
  return rows.filter((row) => !isGoogleDriveSettingKey(row.key));
}

export function mergeSettingsPreservingGoogle(
  backupSettings: SettingRow[],
  localSettings: SettingRow[]
): SettingRow[] {
  const merged = new Map<string, SettingRow>();
  for (const row of backupSettings) {
    if (!isGoogleDriveSettingKey(row.key)) {
      merged.set(row.key, row);
    }
  }
  for (const row of localSettings) {
    if (isGoogleDriveSettingKey(row.key)) {
      merged.set(row.key, row);
    }
  }
  return Array.from(merged.values());
}

export function validateBackupPayload(raw: unknown): BackupPayload {
  if (!isPlainObject(raw)) {
    throw new Error('Backup payload is not a valid object.');
  }
  if (raw.app !== 'MyCustomers' || raw.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new Error('The latest backup is not compatible with this app version.');
  }
  if (!isPlainObject(raw.tables)) {
    throw new Error('Backup payload is missing table data.');
  }

  const tablesObj = raw.tables;
  for (const key of BACKUP_TABLE_KEYS) {
    const tableValue = tablesObj[key];
    if (tableValue === undefined) continue;
    if (!Array.isArray(tableValue)) {
      throw new Error(`Backup table "${key}" is malformed (expected array).`);
    }
    for (let i = 0; i < tableValue.length; i++) {
      if (!isPlainObject(tableValue[i])) {
        throw new Error(`Backup table "${key}" contains an invalid row at index ${i}.`);
      }
    }
  }

  return raw as BackupPayload;
}

function backupFileName(date = new Date()): string {
  return `${BACKUP_PREFIX}${date.toISOString().replace(/[:.]/g, '-')}.json`;
}

export async function createBackupPayload(): Promise<BackupPayload> {
  const allSettings = filterExcludedSettings(await db.select().from(settings));

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    app: 'MyCustomers',
    tables: {
      settings: allSettings,
      areas: await db.select().from(areas),
      relationshipTags: await db.select().from(relationshipTags),
      customers: await db.select().from(customers),
      additionalContacts: await db.select().from(additionalContacts),
      businessCategories: await db.select().from(businessCategories),
      businessContacts: await db.select().from(businessContacts),
      businessContactNumbers: await db.select().from(businessContactNumbers),
      todayVisits: await db.select().from(todayVisits),
      licCustomers: await db.select().from(licCustomers),
      licLedgerEntries: await db.select().from(licLedgerEntries),
      stockItems: await db.select().from(stockItems),
      products: await db.select().from(products),
      productPayments: await db.select().from(productPayments),
      productFollowUps: await db.select().from(productFollowUps),
    },
  };
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DRIVE_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Google Drive request timed out. Please check your connection and try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

async function requireOk(response: Response, fallback: string): Promise<Response> {
  if (response.ok) return response;
  const body = await response.text().catch(() => '');
  throw new Error(body || fallback);
}

export async function uploadBackupToDrive(accessToken: string): Promise<DriveUploadResponse> {
  const payload = await createBackupPayload();
  const boundary = `mycustomers-${Date.now()}`;
  const metadata = {
    name: backupFileName(),
    mimeType: 'application/json',
    parents: ['appDataFolder'],
  };

  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(payload),
    `--${boundary}--`,
    '',
  ].join('\r\n');

  const response = await fetchWithTimeout(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  await requireOk(response, 'Google Drive backup failed.');
  return (await response.json()) as DriveUploadResponse;
}

export async function downloadLatestBackupFromDrive(accessToken: string): Promise<BackupPayload> {
  const params = new URLSearchParams({
    spaces: 'appDataFolder',
    pageSize: '1',
    orderBy: 'createdTime desc',
    fields: 'files(id,name,createdTime)',
    q: `name contains '${BACKUP_PREFIX}'`,
  });
  const listResponse = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await requireOk(listResponse, 'Could not find Google Drive backups.');
  const list = (await listResponse.json()) as DriveListResponse;
  const file = list.files?.[0];
  if (!file) {
    throw new Error('No Google Drive backup found for this app.');
  }

  const encodedId = encodeURIComponent(file.id);
  const mediaResponse = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${encodedId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await requireOk(mediaResponse, 'Could not download the latest Google Drive backup.');
  const rawPayload: unknown = await mediaResponse.json();
  return validateBackupPayload(rawPayload);
}

const DELETE_ORDER = [
  'product_follow_ups',
  'product_payments',
  'products',
  'stock_items',
  'lic_ledger_entries',
  'lic_customers',
  'today_visits',
  'business_contact_numbers',
  'business_contacts',
  'business_categories',
  'additional_contacts',
  'customers',
  'relationship_tags',
  'areas',
  'settings',
] as const;

function insertInBatches<TRow extends Record<string, unknown>>(
  rows: readonly TRow[] | undefined,
  insertBatch: (batch: TRow[]) => void
): void {
  if (!rows || rows.length === 0) return;
  for (let i = 0; i < rows.length; i += INSERT_BATCH_SIZE) {
    insertBatch(rows.slice(i, i + INSERT_BATCH_SIZE));
  }
}

export async function restoreBackupPayload(payloadInput: BackupPayload): Promise<void> {
  const payload = validateBackupPayload(payloadInput);
  const localSettings = await db.select().from(settings);
  const tableRows = payload.tables;
  const mergedSettings = mergeSettingsPreservingGoogle(tableRows.settings ?? [], localSettings);

  sqliteDb.execSync('PRAGMA foreign_keys = OFF;');
  try {
    db.transaction((tx) => {
      for (const tableName of DELETE_ORDER) {
        sqliteDb.execSync(`DELETE FROM ${tableName}`);
      }

      insertInBatches(mergedSettings, (batch) => tx.insert(settings).values(batch).run());
      insertInBatches(tableRows.areas, (batch) => tx.insert(areas).values(batch).run());
      insertInBatches(tableRows.relationshipTags, (batch) => tx.insert(relationshipTags).values(batch).run());
      insertInBatches(tableRows.customers, (batch) => tx.insert(customers).values(batch).run());
      insertInBatches(tableRows.additionalContacts, (batch) => tx.insert(additionalContacts).values(batch).run());
      insertInBatches(tableRows.businessCategories, (batch) => tx.insert(businessCategories).values(batch).run());
      insertInBatches(tableRows.businessContacts, (batch) => tx.insert(businessContacts).values(batch).run());
      insertInBatches(tableRows.businessContactNumbers, (batch) =>
        tx.insert(businessContactNumbers).values(batch).run()
      );
      insertInBatches(tableRows.todayVisits, (batch) => tx.insert(todayVisits).values(batch).run());
      insertInBatches(tableRows.licCustomers, (batch) => tx.insert(licCustomers).values(batch).run());
      insertInBatches(tableRows.licLedgerEntries, (batch) => tx.insert(licLedgerEntries).values(batch).run());
      insertInBatches(tableRows.stockItems, (batch) => tx.insert(stockItems).values(batch).run());
      insertInBatches(tableRows.products, (batch) => tx.insert(products).values(batch).run());
      insertInBatches(tableRows.productPayments, (batch) => tx.insert(productPayments).values(batch).run());
      insertInBatches(tableRows.productFollowUps, (batch) => tx.insert(productFollowUps).values(batch).run());
    });
  } finally {
    sqliteDb.execSync('PRAGMA foreign_keys = ON;');
  }
}

export type { BackupTableKey, SettingRow };
