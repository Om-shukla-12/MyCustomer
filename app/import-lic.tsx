import { useCallback, useMemo } from 'react';
import { useRouter } from 'expo-router';

import {
  CsvImportFlow,
  useOptionalToast,
  type CsvImportFlowLabels,
} from '@/components/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { createSafetySnapshot } from '@/lib/backup';
import { parseLicCustomersCsvWithWarnings, type ParsedLicRow } from '@/lib/licCsv';
import {
  findDuplicatePolicyNo,
  importLicCustomerRow,
  type LicImportStrategy,
} from '@/lib/licQueries';
import type { TranslationKey } from '@/lib/translations';

export default function ImportLicScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const toast = useOptionalToast();

  const parseCsv = useCallback(
    (text: string): ParsedLicRow[] => {
      const { rows, warnings } = parseLicCustomersCsvWithWarnings(text);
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
    async (row: ParsedLicRow): Promise<boolean> =>
      Boolean(await findDuplicatePolicyNo(row.policyNo)),
    []
  );

  const importRow = useCallback(
    (row: ParsedLicRow, strategy: LicImportStrategy) =>
      importLicCustomerRow(
        {
          policyNo: row.policyNo,
          assuredName: row.assuredName,
          phoneNumber: row.phoneNumber,
          areaName: row.areaName,
          areaNameGu: row.areaNameGu,
          dateOfCommencement: row.dateOfCommencement,
          planTerm: row.planTerm,
          mode: row.mode,
          fupDate: row.fupDate,
          flag: row.flag,
          installmentPremium: row.installmentPremium,
          installmentsDue: row.installmentsDue,
          notes: row.notes,
        },
        strategy
      ),
    []
  );

  const beforeImport = useCallback(() => createSafetySnapshot('lic'), []);
  const handleDone = useCallback(() => router.back(), [router]);
  const getRowTitle = useCallback(
    (row: ParsedLicRow) => row.assuredName || row.policyNo,
    []
  );
  const getErrorMessage = useCallback(
    (error: string) => t(error as TranslationKey),
    [t]
  );

  const labels = useMemo<CsvImportFlowLabels>(
    () => ({
      title: t('stackTitleImportLic'),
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
    <CsvImportFlow<ParsedLicRow, LicImportStrategy>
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
