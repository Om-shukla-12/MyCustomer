import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const CACHE_CLEANUP_DELAY_MS = 60_000;

function safeDeleteFile(file: File): void {
  try {
    if (file.exists) {
      file.delete();
    }
  } catch (err) {
    console.warn('Failed to clean up temporary CSV file:', err);
  }
}

/**
 * Writes CSV content to a temporary cache file, opens the native share sheet,
 * and cleans up the cached file afterwards.
 */
export async function exportAndShareCsv(
  filename: string,
  csvContent: string,
  dialogTitle?: string
): Promise<void> {
  const safeName = filename.replace(/[\\/:*?"<>|]/g, '_');
  const file = new File(Paths.cache, safeName);
  let shared = false;

  try {
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      throw new Error('Sharing is not available on this device.');
    }

    file.create({ overwrite: true });
    file.write(csvContent);

    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle,
      UTI: 'public.comma-separated-values-text',
    });
    shared = true;
  } finally {
    if (shared) {
      // Allow receiving apps on Android/iOS time to read the shared content URI before removal.
      const timer: unknown = setTimeout(() => safeDeleteFile(file), CACHE_CLEANUP_DELAY_MS);
      if (timer && typeof timer === 'object' && 'unref' in timer) {
        const { unref } = timer as { unref?: () => void };
        if (typeof unref === 'function') unref.call(timer);
      }
    } else {
      safeDeleteFile(file);
    }
  }
}
