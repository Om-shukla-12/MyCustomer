import Papa from 'papaparse';

import type { BusinessContactDetail } from '@/lib/businessQueries';
import { parseCsvWarnings, sanitizeCsvRow } from '@/lib/core/csvUtils';
import type { ParsedCsvResult } from '@/lib/csv';
import { normalizePhone } from '@/lib/phone';
import type { TranslationKey } from '@/lib/translations';

const CSV_COLUMNS = ['Name', 'Category', 'PrimaryNumber', 'Notes', 'AdditionalNumbers'] as const;

type CsvRow = Record<(typeof CSV_COLUMNS)[number], string>;

function encodeAdditionalNumbers(numbers: BusinessContactDetail['numbers']): string {
  return numbers.map((n) => `${n.label}:${n.phoneNumber}`).join('|');
}

export function businessContactsToCsv(contacts: BusinessContactDetail[]): string {
  const rows: CsvRow[] = contacts.map((c) =>
    sanitizeCsvRow({
      Name: c.name,
      Category: c.categoryName,
      PrimaryNumber: c.primaryNumber,
      Notes: c.notes ?? '',
      AdditionalNumbers: encodeAdditionalNumbers(c.numbers),
    })
  );
  return Papa.unparse(rows, { columns: [...CSV_COLUMNS] });
}

export type ParsedNumber = { label: string; phoneNumber: string };

export type ParsedBusinessRow = {
  rowNumber: number;
  name: string;
  categoryName: string;
  primaryNumber: string;
  notes: string;
  numbers: ParsedNumber[];
  error?: TranslationKey;
};

function parseAdditionalNumbers(raw: string): ParsedNumber[] {
  return raw
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const colonIdx = pair.lastIndexOf(':');
      if (colonIdx === -1) return { label: '', phoneNumber: '' };
      const label = pair.slice(0, colonIdx).trim();
      const phoneNumber = normalizePhone(pair.slice(colonIdx + 1));
      return { label, phoneNumber };
    })
    .filter((n) => n.label && n.phoneNumber.length >= 10);
}

export function parseBusinessContactsCsvWithWarnings(text: string): ParsedCsvResult<ParsedBusinessRow> {
  const result = Papa.parse<Partial<CsvRow>>(text, { header: true, skipEmptyLines: true });
  const warnings = parseCsvWarnings(result.errors);
  if (warnings.length > 0) {
    console.warn('Business contacts CSV parse warnings:', warnings);
  }

  const rows = result.data.map((raw, i) => {
    const name = (raw.Name ?? '').trim();
    const categoryName = (raw.Category ?? '').trim();
    const primaryNumber = normalizePhone(raw.PrimaryNumber ?? '');

    let error: TranslationKey | undefined;
    if (!name) error = 'errorEnterName';
    else if (primaryNumber.length < 10) error = 'errorValidNumber';
    else if (!categoryName) error = 'errorSelectCategory';

    return {
      rowNumber: i + 2,
      name,
      categoryName,
      primaryNumber,
      notes: (raw.Notes ?? '').trim(),
      numbers: parseAdditionalNumbers(raw.AdditionalNumbers ?? ''),
      error,
    };
  });

  return { rows, warnings };
}

export function parseBusinessContactsCsv(text: string): ParsedBusinessRow[] {
  return parseBusinessContactsCsvWithWarnings(text).rows;
}
