import { Alert, Linking, Platform } from 'react-native';

const DEFAULT_COUNTRY_CODE = '91';

/**
 * Strips non-digits and canonicalizes Indian 0/91/0091 prefixes to the 10-digit local form
 * while keeping international numbers (e.g. +1, +44) and short search fragments intact.
 */
export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 14 && digits.startsWith('0091')) return digits.slice(4);
  if (digits.length === 13 && digits.startsWith('910')) return digits.slice(3);
  if (digits.length === 12 && digits.startsWith(DEFAULT_COUNTRY_CODE)) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function toCanonicalPhone(input: string): string {
  return normalizePhone(input);
}

export function phoneMatchSuffix(input: string): string {
  const canonical = normalizePhone(input);
  return canonical.length >= 10 ? canonical.slice(-10) : canonical;
}

export function isValidMobile(input: string): boolean {
  return normalizePhone(input).length >= 10;
}

export function formatPhoneDisplay(digits: string): string {
  const clean = normalizePhone(digits);
  if (clean.length === 10) return `${clean.slice(0, 5)} ${clean.slice(5)}`;
  return clean;
}

export function buildTelUrl(rawNumber: string): string | null {
  const clean = normalizePhone(rawNumber);
  if (!clean) return null;
  return `tel:${clean}`;
}

export function toWhatsAppNumber(rawNumber: string): string {
  const digits = normalizePhone(rawNumber);
  if (digits.length === 10) {
    return `${DEFAULT_COUNTRY_CODE}${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(rawNumber: string, message?: string): string | null {
  const waNumber = toWhatsAppNumber(rawNumber);
  if (waNumber.length < 10) return null;
  const base = `https://wa.me/${waNumber}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function buildSmsUrl(rawNumber: string, message?: string): string | null {
  const clean = normalizePhone(rawNumber);
  if (clean.length < 10) return null;
  if (!message) return `sms:${clean}`;
  const separator = Platform.OS === 'ios' ? '&' : '?';
  return `sms:${clean}${separator}body=${encodeURIComponent(message)}`;
}

async function openExternalUrl(
  url: string | null,
  fallbackTitle: string,
  fallbackMessage: string
): Promise<boolean> {
  if (!url) {
    Alert.alert(fallbackTitle, fallbackMessage);
    return false;
  }
  try {
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      Alert.alert(fallbackTitle, fallbackMessage);
      return false;
    }
    await Linking.openURL(url);
    return true;
  } catch (err) {
    console.warn(`Failed to open URL "${url}":`, err);
    Alert.alert(fallbackTitle, fallbackMessage);
    return false;
  }
}

export async function callNumber(
  digits: string,
  errorAlert?: { title: string; message: string }
): Promise<boolean> {
  return openExternalUrl(
    buildTelUrl(digits),
    errorAlert?.title ?? "Can't place call",
    errorAlert?.message ?? 'This device cannot open the phone dialer.'
  );
}

export async function openWhatsApp(
  rawNumber: string,
  message?: string,
  errorAlert?: { title: string; message: string }
): Promise<boolean> {
  return openExternalUrl(
    buildWhatsAppUrl(rawNumber, message),
    errorAlert?.title ?? "Can't open WhatsApp",
    errorAlert?.message ?? 'WhatsApp is not available or the phone number is invalid.'
  );
}

export async function openSmsUrl(
  rawNumber: string,
  message?: string,
  errorAlert?: { title: string; message: string }
): Promise<boolean> {
  return openExternalUrl(
    buildSmsUrl(rawNumber, message),
    errorAlert?.title ?? "Can't open SMS",
    errorAlert?.message ?? 'This device cannot open the messaging app for this number.'
  );
}
