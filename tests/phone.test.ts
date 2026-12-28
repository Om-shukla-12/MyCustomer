import { describe, expect, it, vi } from 'vitest';

const mockCanOpenURL = vi.fn<(url: string) => Promise<boolean>>();
const mockOpenURL = vi.fn<(url: string) => Promise<void>>();
const mockAlert = vi.fn();

vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Alert: { alert: (...args: unknown[]) => mockAlert(...args) },
  Linking: {
    canOpenURL: (url: string) => mockCanOpenURL(url),
    openURL: (url: string) => mockOpenURL(url),
  },
}));

import {
  buildSmsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  callNumber,
  formatPhoneDisplay,
  isValidMobile,
  normalizePhone,
  openSmsUrl,
  openWhatsApp,
  phoneMatchSuffix,
  toCanonicalPhone,
  toWhatsAppNumber,
} from '@/lib/phone';

describe('lib/phone', () => {
  it('canonicalizes Indian 0, +91, 91, 910, and 0091 prefixes to 10 digits', () => {
    expect(normalizePhone('9876543210')).toBe('9876543210');
    expect(normalizePhone('09876543210')).toBe('9876543210');
    expect(normalizePhone('+91 98765 43210')).toBe('9876543210');
    expect(normalizePhone('91-98765-43210')).toBe('9876543210');
    expect(normalizePhone('+91 098765 43210')).toBe('9876543210');
    expect(normalizePhone('0091 9876543210')).toBe('9876543210');
    expect(toCanonicalPhone('+91 98765 43210')).toBe('9876543210');
  });

  it('preserves international numbers and short search fragments', () => {
    expect(normalizePhone('+1 (415) 555-0100')).toBe('14155550100');
    expect(normalizePhone('+44 7700 900077')).toBe('447700900077');
    expect(normalizePhone('98765')).toBe('98765');
    expect(normalizePhone('Patel')).toBe('');
  });

  it('computes 10-digit suffix for device contact matching', () => {
    expect(phoneMatchSuffix('+91 98765 43210')).toBe('9876543210');
    expect(phoneMatchSuffix('+1 415 555 0100')).toBe('4155550100');
    expect(phoneMatchSuffix('12345')).toBe('12345');
  });

  it('validates and formats mobile numbers', () => {
    expect(isValidMobile('9876543210')).toBe(true);
    expect(isValidMobile('+91 98765 43210')).toBe(true);
    expect(isValidMobile('98765')).toBe(false);
    expect(formatPhoneDisplay('9876543210')).toBe('98765 43210');
    expect(formatPhoneDisplay('+91 98765 43210')).toBe('98765 43210');
    expect(formatPhoneDisplay('+1 415 555 0100')).toBe('14155550100');
  });

  it('builds WhatsApp, tel, and SMS URLs cleanly', () => {
    expect(toWhatsAppNumber('9876543210')).toBe('919876543210');
    expect(toWhatsAppNumber('09876543210')).toBe('919876543210');
    expect(toWhatsAppNumber('+91 98765 43210')).toBe('919876543210');
    expect(toWhatsAppNumber('+1 415 555 0100')).toBe('14155550100');

    expect(buildTelUrl('+91 98765 43210')).toBe('tel:9876543210');
    expect(buildTelUrl('abc')).toBeNull();
    expect(buildWhatsAppUrl('9876543210')).toBe('https://wa.me/919876543210');
    expect(buildWhatsAppUrl('9876543210', 'Hi there')).toBe('https://wa.me/919876543210?text=Hi%20there');
    expect(buildWhatsAppUrl('123')).toBeNull();
    expect(buildSmsUrl('+91 98765 43210', 'Due ₹500')).toBe('sms:9876543210?body=Due%20%E2%82%B9500');
    expect(buildSmsUrl('987')).toBeNull();
  });

  it('guards external links with canOpenURL and catches failures', async () => {
    mockCanOpenURL.mockResolvedValueOnce(true);
    mockOpenURL.mockResolvedValueOnce();
    expect(await callNumber('9876543210')).toBe(true);
    expect(mockOpenURL).toHaveBeenCalledWith('tel:9876543210');

    mockCanOpenURL.mockResolvedValueOnce(false);
    expect(await openWhatsApp('9876543210')).toBe(false);
    expect(mockAlert).toHaveBeenCalled();

    mockCanOpenURL.mockResolvedValueOnce(true);
    mockOpenURL.mockRejectedValueOnce(new Error('boom'));
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await openSmsUrl('9876543210', 'Reminder')).toBe(false);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
