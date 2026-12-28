import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Alert: { alert: vi.fn() },
  Linking: { canOpenURL: vi.fn(), openURL: vi.fn() },
}));
vi.mock('@/db/client', () => ({ db: {} }));
vi.mock('@/lib/contactsSync', () => ({
  USE_DEVICE_CONTACTS_KEY: 'useDeviceContacts',
  syncCustomerToContacts: vi.fn(),
}));

import { computeInstallmentsDelta } from '@/lib/licQueries';

describe('lib/licQueries computeInstallmentsDelta', () => {
  it('does not decrement installmentsDue when amountPaid is 0 or negative', () => {
    expect(computeInstallmentsDelta(0, 5000)).toBe(0);
    expect(computeInstallmentsDelta(-500, 5000)).toBe(0);
  });

  it('computes installments proportionally when installmentPremium is positive', () => {
    expect(computeInstallmentsDelta(5000, 5000)).toBe(1);
    expect(computeInstallmentsDelta(10000, 5000)).toBe(2);
    expect(computeInstallmentsDelta(2000, 5000)).toBe(0);
    expect(computeInstallmentsDelta(3000, 5000)).toBe(1);
  });

  it('falls back to 1 when amountPaid > 0 and premium is unset', () => {
    expect(computeInstallmentsDelta(1500, null)).toBe(1);
    expect(computeInstallmentsDelta(1500, 0)).toBe(1);
  });

  it('respects explicit installmentsPaid override', () => {
    expect(computeInstallmentsDelta(2000, 5000, 1)).toBe(1);
    expect(computeInstallmentsDelta(0, 5000, 0)).toBe(0);
    expect(computeInstallmentsDelta(5000, 5000, -2)).toBe(0);
  });
});
