import type { ParseError } from 'papaparse';

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Neutralize spreadsheet formula injection by prefixing risky leading characters with `'`.
 */
export function sanitizeCsvCell(value: string): string {
  if (!value) return value;
  return FORMULA_PREFIX_RE.test(value) ? `'${value}` : value;
}

export function sanitizeCsvRow<T extends Record<string, string>>(row: T): T {
  const out = {} as T;
  for (const key of Object.keys(row) as (keyof T)[]) {
    out[key] = sanitizeCsvCell(row[key]) as T[keyof T];
  }
  return out;
}

export function parseCsvWarnings(errors: ParseError[]): string[] {
  if (!errors.length) return [];
  return errors.map((err) => {
    const rowLabel = typeof err.row === 'number' ? `Row ${err.row + 2}` : 'CSV';
    return `${rowLabel}: ${err.message}`;
  });
}
