import { Directory, File, Paths } from 'expo-file-system';

import { businessContactsToCsv } from '@/lib/businessCsv';
import { getAllBusinessContactsForExport } from '@/lib/businessQueries';
import { customersToCsv } from '@/lib/csv';
import { licCustomersToCsv } from '@/lib/licCsv';
import { getAllLicCustomersForExport } from '@/lib/licQueries';
import { getAllCustomersForExport } from '@/lib/queries';

export type SafetySnapshotDomain = 'customers' | 'business' | 'lic';

const MAX_SNAPSHOTS_TO_KEEP = 5;
const SNAPSHOT_PREFIX = 'pre-import-';

function pruneOldSnapshots(backupsDir: Directory): void {
  try {
    const entries = backupsDir.list();
    const snapshots = entries
      .filter((entry): entry is File => entry instanceof File && entry.name.startsWith(SNAPSHOT_PREFIX) && entry.name.endsWith('.csv'))
      .sort((a, b) => b.name.localeCompare(a.name));

    for (const stale of snapshots.slice(MAX_SNAPSHOTS_TO_KEEP)) {
      try {
        stale.delete();
      } catch (err) {
        console.warn(`Failed to prune old snapshot "${stale.name}":`, err);
      }
    }
  } catch (err) {
    console.warn('Failed to prune old safety snapshots:', err);
  }
}

async function buildSnapshotCsv(domain: SafetySnapshotDomain): Promise<string> {
  if (domain === 'business') {
    const rows = await getAllBusinessContactsForExport();
    return businessContactsToCsv(rows);
  }
  if (domain === 'lic') {
    const rows = await getAllLicCustomersForExport();
    return licCustomersToCsv(rows);
  }
  const rows = await getAllCustomersForExport();
  return customersToCsv(rows);
}

export async function createSafetySnapshot(domain: SafetySnapshotDomain = 'customers'): Promise<void> {
  try {
    const csv = await buildSnapshotCsv(domain);

    const backupsDir = new Directory(Paths.document, 'backups');
    backupsDir.create({ intermediates: true, idempotent: true });

    const file = new File(backupsDir, `${SNAPSHOT_PREFIX}${domain}-${Date.now()}.csv`);
    file.create({ overwrite: true });
    file.write(csv);

    pruneOldSnapshots(backupsDir);
  } catch (err) {
    console.warn(`Failed to create ${domain} safety snapshot:`, err);
    throw err instanceof Error ? err : new Error(`Could not create ${domain} safety snapshot.`);
  }
}
