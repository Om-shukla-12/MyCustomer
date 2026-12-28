import { useCallback, useMemo } from 'react';
import { useRouter } from 'expo-router';

import {
  CsvImportFlow,
  useOptionalToast,
  type CsvImportFlowLabels,
} from '@/components/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { createSafetySnapshot } from '@/lib/backup';
import { parseCustomersCsvWithWarnings, type ParsedCsvRow } from '@/lib/csv';
import {
  findDuplicateByPhone,
  importCustomerRow,
  type ImportStrategy,
} from '@/lib/queries';
import type { TranslationKey } from '@/lib/translations';

export default function ImportScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const toast = useOptionalToast();

  const parseCsv = useCallback(
    (text: string): ParsedCsvRow[] => {
      const { rows, warnings } = parseCustomersCsvWithWarnings(text);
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
    async (row: ParsedCsvRow): Promise<boolean> =>
      Boolean(await findDuplicateByPhone(row.primaryMobile)),
    []
  );

  const importRow = useCallback(
    (row: ParsedCsvRow, strategy: ImportStrategy) =>
      importCustomerRow(
        {
          name: row.name,
          primaryMobile: row.primaryMobile,
          areaName: row.areaName,
          areaNameGu: row.areaNameGu,
          customerSince: row.customerSince,
          address: row.address,
          notes: row.notes,
          additionalContacts: row.additionalContacts,
        },
        strategy
      ),
    []
  );

  const beforeImport = useCallback(() => createSafetySnapshot('customers'), []);
  const handleDone = useCallback(() => router.back(), [router]);
  const getRowTitle = useCallback((row: ParsedCsvRow) => row.name, []);
  const getErrorMessage = useCallback(
    (error: string) => t(error as TranslationKey),
    [t]
  );

  const labels = useMemo<CsvImportFlowLabels>(
    () => ({
      title: t('stackTitleImportCustomers'),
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
    <CsvImportFlow<ParsedCsvRow, ImportStrategy>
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
