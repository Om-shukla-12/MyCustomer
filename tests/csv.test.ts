import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Alert: { alert: vi.fn() },
  Linking: { canOpenURL: vi.fn(), openURL: vi.fn() },
}));

import { businessContactsToCsv, parseBusinessContactsCsv, parseBusinessContactsCsvWithWarnings } from '@/lib/businessCsv';
import { parseCsvWarnings, sanitizeCsvCell, sanitizeCsvRow } from '@/lib/core/csvUtils';
import { customersToCsv, parseCustomersCsv, parseCustomersCsvWithWarnings } from '@/lib/csv';
import { licCustomersToCsv, parseLicCustomersCsv, parseLicCustomersCsvWithWarnings } from '@/lib/licCsv';

describe('lib/core/csvUtils', () => {
  it('neutralizes formula injection prefixes', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell('+cmd|"/C calc"!A0')).toBe("'+cmd|\"/C calc\"!A0");
    expect(sanitizeCsvCell('-1+2')).toBe("'-1+2");
    expect(sanitizeCsvCell('@evil')).toBe("'@evil");
    expect(sanitizeCsvCell('\tfoo')).toBe("'\tfoo");
    expect(sanitizeCsvCell('\rbar')).toBe("'\rbar");
    expect(sanitizeCsvCell('Normal Name')).toBe('Normal Name');
    expect(sanitizeCsvCell('')).toBe('');
  });

  it('sanitizes every field in a row object', () => {
    expect(sanitizeCsvRow({ a: '=1', b: 'safe' })).toEqual({ a: "'=1", b: 'safe' });
  });

  it('formats Papa.parse errors as human-readable warnings', () => {
    const warnings = parseCsvWarnings([
      { type: 'FieldMismatch', code: 'TooFewFields', message: 'Too few fields', row: 0 },
    ]);
    expect(warnings).toEqual(['Row 2: Too few fields']);
  });
});

describe('CSV modules round-trip & edge cases', () => {
  it('customers CSV round-trips and preserves colons inside customLabel', () => {
    const csv = customersToCsv([
      {
        id: 1,
        name: '=Ramesh',
        primaryMobile: '9876543210',
        areaId: 1,
        areaName: 'Rajkot',
        areaNameGu: 'રાજકોટ',
        notes: '+note',
        address: 'Lane 2',
        customerSince: '2020',
        additionalContacts: [
          { id: 10, phoneNumber: '9123456789', tagName: 'Other', customLabel: 'Shop: Main Branch' },
          { id: 11, phoneNumber: '9988776655', tagName: 'Brother', customLabel: null },
        ],
      },
    ]);

    expect(csv).toContain("'=Ramesh");
    expect(csv).toContain("'+note");

    const parsed = parseCustomersCsv(csv);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].primaryMobile).toBe('9876543210');
    expect(parsed[0].additionalContacts).toEqual([
      { tagName: 'Other', phoneNumber: '9123456789', customLabel: 'Shop: Main Branch' },
      { tagName: 'Brother', phoneNumber: '9988776655', customLabel: undefined },
    ]);
  });

  it('customers CSV reports validation errors and Papa warnings', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rows, warnings } = parseCustomersCsvWithWarnings(
      'Name,PrimaryMobile,Area\n"Unclosed,123,Rajkot\n,9876543210,Rajkot'
    );
    expect(warnings.length).toBeGreaterThan(0);
    expect(rows.some((r) => Boolean(r.error))).toBe(true);
    warnSpy.mockRestore();
  });

  it('business CSV escapes formulas and round-trips additional numbers', () => {
    const csv = businessContactsToCsv([
      {
        id: 1,
        name: '@Supplier',
        categoryId: 2,
        categoryName: 'Electronics',
        primaryNumber: '9876543210',
        notes: '-discount',
        numbers: [{ id: 1, label: 'Sales: Desk', phoneNumber: '9988776655' }],
      },
    ]);

    expect(csv).toContain("'@Supplier");
    expect(csv).toContain("'-discount");

    const { rows } = parseBusinessContactsCsvWithWarnings(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].numbers).toEqual([{ label: 'Sales: Desk', phoneNumber: '9988776655' }]);
    expect(parseBusinessContactsCsv('Name,Category,PrimaryNumber\nShop,Cat,123')[0].error).toBe('errorValidNumber');
  });

  it('LIC CSV escapes formulas and rejects negative or invalid numeric fields', () => {
    const csv = licCustomersToCsv([
      {
        id: 1,
        policyNo: '123456789',
        assuredName: '=Policy Holder',
        phoneNumber: '9876543210',
        areaId: 1,
        areaName: 'Rajkot',
        areaNameGu: null,
        dateOfCommencement: '01/2020',
        planTerm: '815-21',
        mode: 'Yearly',
        fupDate: '01/2026',
        flag: 'IF',
        installmentPremium: 12000,
        installmentsDue: 2,
        notes: '@memo',
      },
    ]);
    expect(csv).toContain("'=Policy Holder");
    expect(csv).toContain("'@memo");

    const ok = parseLicCustomersCsv(csv);
    expect(ok).toHaveLength(1);
    expect(ok[0].error).toBeUndefined();
    expect(ok[0].installmentPremium).toBe(12000);
    expect(ok[0].installmentsDue).toBe(2);

    const bad = parseLicCustomersCsvWithWarnings(
      [
        'PolicyNo,AssuredName,InstallmentPremium,InstallmentsDue',
        'P1,Asha,-500,1',
        'P2,Bharat,1000,-2',
        'P3,Chirag,abc,1',
        'P4,Deepak,1000,xyz',
      ].join('\n')
    );
    expect(bad.rows.map((r) => r.error)).toEqual([
      'errorInvalidPremium',
      'errorInvalidInstallmentsDue',
      'errorInvalidPremium',
      'errorInvalidInstallmentsDue',
    ]);
  });
});
