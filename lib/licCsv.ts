import Papa from 'papaparse';

import { parseCsvWarnings, sanitizeCsvRow } from '@/lib/core/csvUtils';
import type { ParsedCsvResult } from '@/lib/csv';
import type { LicCustomerDetail } from '@/lib/licQueries';
import { normalizePhone } from '@/lib/phone';
import type { TranslationKey } from '@/lib/translations';

const CSV_COLUMNS = [
  'PolicyNo',
  'AssuredName',
  'PhoneNumber',
  'Area',
  'AreaNameGu',
  'DateOfCommencement',
  'PlanTerm',
  'Mode',
  'FupDate',
  'Flag',
  'InstallmentPremium',
  'InstallmentsDue',
  'Notes',
] as const;

type CsvRow = Record<(typeof CSV_COLUMNS)[number], string>;

export function licCustomersToCsv(items: LicCustomerDetail[]): string {
  const rows: CsvRow[] = items.map((item) =>
    sanitizeCsvRow({
      PolicyNo: item.policyNo,
      AssuredName: item.assuredName,
      PhoneNumber: item.phoneNumber ?? '',
      Area: item.areaName ?? '',
      AreaNameGu: item.areaNameGu ?? '',
      DateOfCommencement: item.dateOfCommencement ?? '',
      PlanTerm: item.planTerm ?? '',
      Mode: item.mode ?? '',
      FupDate: item.fupDate ?? '',
      Flag: item.flag ?? '',
      InstallmentPremium: item.installmentPremium != null ? String(item.installmentPremium) : '',
      InstallmentsDue: item.installmentsDue != null ? String(item.installmentsDue) : '',
      Notes: item.notes ?? '',
    })
  );
  return Papa.unparse(rows, { columns: [...CSV_COLUMNS] });
}

export type ParsedLicRow = {
  rowNumber: number;
  policyNo: string;
  assuredName: string;
  phoneNumber: string;
  areaName: string;
  areaNameGu: string;
  dateOfCommencement: string;
  planTerm: string;
  mode: string;
  fupDate: string;
  flag: string;
  installmentPremium: number | undefined;
  installmentsDue: number | undefined;
  notes: string;
  error?: TranslationKey;
};

function parseNumber(raw: string | undefined): { value: number | undefined; invalid: boolean } {
  const trimmed = raw?.trim();
  if (!trimmed) return { value: undefined, invalid: false };
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { value: undefined, invalid: true };
  return { value, invalid: false };
}

export function parseLicCustomersCsvWithWarnings(text: string): ParsedCsvResult<ParsedLicRow> {
  const result = Papa.parse<Partial<CsvRow>>(text, { header: true, skipEmptyLines: true });
  const warnings = parseCsvWarnings(result.errors);
  if (warnings.length > 0) {
    console.warn('LIC CSV parse warnings:', warnings);
  }

  const rows = result.data.map((raw, i) => {
    const policyNo = (raw.PolicyNo ?? '').trim();
    const assuredName = (raw.AssuredName ?? '').trim();
    const phoneNumber = raw.PhoneNumber?.trim() ? normalizePhone(raw.PhoneNumber) : '';
    const parsedPremium = parseNumber(raw.InstallmentPremium);
    const parsedDue = parseNumber(raw.InstallmentsDue);

    let error: TranslationKey | undefined;
    if (!policyNo) error = 'errorEnterPolicyNo';
    else if (!assuredName) error = 'errorEnterAssuredName';
    else if (parsedPremium.invalid || (parsedPremium.value != null && parsedPremium.value < 0)) {
      error = 'errorInvalidPremium';
    } else if (parsedDue.invalid || (parsedDue.value != null && parsedDue.value < 0)) {
      error = 'errorInvalidInstallmentsDue';
    }

    return {
      rowNumber: i + 2,
      policyNo,
      assuredName,
      phoneNumber,
      areaName: (raw.Area ?? '').trim(),
      areaNameGu: (raw.AreaNameGu ?? '').trim(),
      dateOfCommencement: (raw.DateOfCommencement ?? '').trim(),
      planTerm: (raw.PlanTerm ?? '').trim(),
      mode: (raw.Mode ?? '').trim(),
      fupDate: (raw.FupDate ?? '').trim(),
      flag: (raw.Flag ?? '').trim(),
      installmentPremium: parsedPremium.value,
      installmentsDue: parsedDue.value != null ? Math.round(parsedDue.value) : undefined,
      notes: (raw.Notes ?? '').trim(),
      error,
    };
  });

  return { rows, warnings };
}

export function parseLicCustomersCsv(text: string): ParsedLicRow[] {
  return parseLicCustomersCsvWithWarnings(text).rows;
}
