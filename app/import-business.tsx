import { useCallback, useMemo } from 'react';
import { useRouter } from 'expo-router';

import {
  CsvImportFlow,
  useOptionalToast,
  type CsvImportFlowLabels,
} from '@/components/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { createSafetySnapshot } from '@/lib/backup';
import {
  parseBusinessContactsCsvWithWarnings,
  type ParsedBusinessRow,
} from '@/lib/businessCsv';
import {
  findDuplicateBusinessContactByPhone,
  importBusinessContactRow,
  type BusinessImportStrategy,
} from '@/lib/businessQueries';
import type { TranslationKey } from '@/lib/translations';

export default function ImportBusinessScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const toast = useOptionalToast();

  const parseCsv = useCallback(
    (text: string): ParsedBusinessRow[] => {
      const { rows, warnings } = parseBusinessContactsCsvWithWarnings(text);
      if (warnings.length > 0) {
        toast?.showToast({
          message: t('csvWarningsFound', { count: String(warnings.length) }),
          tone: 'default',
        });
      }
      return rows;
    },
    [t, toast]
  );

  const isDuplicate = useCallback(
    async (row: ParsedBusinessRow): Promise<boolean> =>
      Boolean(await findDuplicateBusinessContactByPhone(row.primaryNumber)),
    []
  );

  const importRow = useCallback(
    (row: ParsedBusinessRow, strategy: BusinessImportStrategy) =>
      importBusinessContactRow(
        {
          name: row.name,
          categoryName: row.categoryName,
          primaryNumber: row.primaryNumber,
          notes: row.notes,
          numbers: row.numbers,
        },
        strategy
      ),
    []
  );

  const beforeImport = useCallback(() => createSafetySnapshot('business'), []);
  const handleDone = useCallback(() => router.back(), [router]);
  const getRowTitle = useCallback((row: ParsedBusinessRow) => row.name, []);
  const getErrorMessage = useCallback(
    (error: string) => t(error as TranslationKey),
    [t]
  );

  const labels = useMemo<CsvImportFlowLabels>(
    () => ({
      title: t('stackTitleImportBusiness'),
      chooseFile: t('chooseCsvFile'),
      parsingFile: t('parsingFile'),
      noValidRows: t('noValidRowsFound'),
      readFileFailed: t('readFileFailed'),
      importFailed: t('actionFailed'),
      summaryNew: (count) => t('importSummaryNew', { count: String(count) }),
      summaryDuplicate: (count) =>
        t('importSummaryDuplicate', { count: String(count) }),
      summaryError: (count) => t('importSummaryError', { count: String(count) }),
      duplicateHandling: t('duplicateHandling'),
      strategySkip: t('strategySkip'),
      strategyUpdate: t('strategyUpdate'),
      strategyCreateNew: t('strategyCreateNew'),
      viewErrors: t('viewErrors'),
      hideErrors: t('hideErrors'),
      rowLabel: (rowNumber) => t('rowLabel', { row: String(rowNumber) }),
      confirmImport: t('confirmImport'),
      cancelLabel: t('cancel'),
      importing: t('importing'),
      doneTitle: t('importDoneTitle'),
      doneSummary: (summary) =>
        t('importDoneSummary', {
          created: String(summary.created),
          updated: String(summary.updated),
          skipped: String(summary.skipped),
        }),
      doneLabel: t('done'),
      retryLabel: t('retry'),
    }),
    [t]
  );

  return (
    <CsvImportFlow<ParsedBusinessRow, BusinessImportStrategy>
      labels={labels}
      parseCsv={parseCsv}
      isDuplicate={isDuplicate}
      importRow={importRow}
      beforeImport={beforeImport}
      onDone={handleDone}
      getRowTitle={getRowTitle}
      getErrorMessage={getErrorMessage}
    />
  );
}
