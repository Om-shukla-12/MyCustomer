import * as AuthSession from 'expo-auth-session';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { getSetting, setSetting } from '@/lib/settings';

export const GOOGLE_DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  userInfoEndpoint: 'https://openidconnect.googleapis.com/v1/userinfo',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

export const DRIVE_SCOPES = ['openid', 'profile', 'email', 'https://www.googleapis.com/auth/drive.appdata'];

const SECRET_KEYS = {
  accessToken: 'googleDriveAccessToken',
  refreshToken: 'googleDriveRefreshToken',
  expiresAt: 'googleDriveAccessTokenExpiresAt',
} as const;

const METADATA_KEYS = {
  email: 'googleDriveEmail',
  connectedAt: 'googleDriveConnectedAt',
  lastBackupAt: 'lastGoogleDriveBackupAt',
} as const;

const REQUEST_TIMEOUT_MS = 15_000;
const EXPIRY_SKEW_MS = 60_000;

const memoryTokenFallback = new Map<string, string>();
let secureStoreAvailabilityPromise: Promise<boolean> | null = null;
let migrationPromise: Promise<void> | null = null;
let warnedUnavailable = false;

export type GoogleDriveOAuthConfig = {
  clientId?: string;
  webClientId?: string;
  androidClientId?: string;
  iosClientId?: string;
};

export type GoogleDriveConfigStatus = {
  configured: boolean;
  platform: typeof Platform.OS;
  clientId: string | null;
  redirectUri: string;
  missingKey: keyof GoogleDriveOAuthConfig | null;
  message: string | null;
};

export type GoogleDriveTokenPayload = {
  accessToken: string;
  refreshToken?: string | null;
  expiresIn?: number | null;
};

export type GoogleDriveMetadata = {
  email: string | null;
  connectedAt: string | null;
  lastBackupAt: string | null;
};

type GoogleTokenApiResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

type GoogleUserInfoResponse = {
  email?: string;
};

function isSecureStoreAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(false);
  }
  if (!secureStoreAvailabilityPromise) {
    secureStoreAvailabilityPromise = SecureStore.isAvailableAsync().catch((err) => {
      console.warn('SecureStore availability check failed:', err);
      return false;
    });
  }
  return secureStoreAvailabilityPromise;
}

function warnMemoryFallbackOnce(): void {
  if (warnedUnavailable) return;
  warnedUnavailable = true;
  console.warn(
    'expo-secure-store is unavailable on this platform. Google Drive tokens are kept in memory only for this session.'
  );
}

async function readSecretRaw(key: string): Promise<string | null> {
  const available = await isSecureStoreAvailable();
  if (!available) {
    warnMemoryFallbackOnce();
    return memoryTokenFallback.get(key) ?? null;
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch (err) {
    console.warn(`Failed to read ${key} from SecureStore:`, err);
    return null;
  }
}

async function writeSecretRaw(key: string, value: string): Promise<void> {
  const available = await isSecureStoreAvailable();
  if (!available) {
    warnMemoryFallbackOnce();
    if (value) {
      memoryTokenFallback.set(key, value);
    } else {
      memoryTokenFallback.delete(key);
    }
    return;
  }
  if (value) {
    await SecureStore.setItemAsync(key, value);
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}

async function deleteSecretRaw(key: string): Promise<void> {
  memoryTokenFallback.delete(key);
  const available = await isSecureStoreAvailable();
  if (!available) return;
  try {
    await SecureStore.deleteItemAsync(key);
  } catch (err) {
    console.warn(`Failed to delete ${key} from SecureStore:`, err);
  }
}

async function migrateLegacyTokensIfNeeded(): Promise<void> {
  if (!migrationPromise) {
    migrationPromise = (async () => {
      const legacyKeys = [SECRET_KEYS.accessToken, SECRET_KEYS.refreshToken, SECRET_KEYS.expiresAt];
      for (const key of legacyKeys) {
        try {
          const legacyValue = await getSetting(key);
          if (legacyValue) {
            const existingSecure = await readSecretRaw(key);
            if (!existingSecure) {
              await writeSecretRaw(key, legacyValue);
            }
            // Clear plaintext token from SQLite settings after migration.
            await setSetting(key, '');
          }
        } catch (err) {
          console.warn(`Failed to migrate legacy Google Drive token key "${key}":`, err);
        }
      }
    })();
  }
  return migrationPromise;
}

async function readSecret(key: string): Promise<string | null> {
  await migrateLegacyTokensIfNeeded();
  const value = await readSecretRaw(key);
  return value ? value : null;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Google Drive request timed out. Check your connection and try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function parseTokenResponse(response: Response, fallbackMessage: string): Promise<GoogleTokenApiResponse> {
  let body: GoogleTokenApiResponse | null = null;
  try {
    body = (await response.json()) as GoogleTokenApiResponse;
  } catch {
    body = null;
  }

  if (!response.ok) {
    const message = body?.error_description || body?.error || fallbackMessage;
    throw new Error(message);
  }

  if (!body?.access_token) {
    throw new Error(fallbackMessage);
  }

  return body;
}

export function getGoogleDriveOAuthConfig(): GoogleDriveOAuthConfig {
  return (Constants.expoConfig?.extra?.googleDriveOAuth ?? {}) as GoogleDriveOAuthConfig;
}

function getReversedGoogleClientId(clientId: string | undefined): string | null {
  const match = clientId?.trim().match(/^(.+)\.apps\.googleusercontent\.com$/i);
  return match?.[1] ? `com.googleusercontent.apps.${match[1].toLowerCase()}` : null;
}

export function getGoogleDriveRedirectUri(): string {
  if (Platform.OS === 'web') {
    return AuthSession.makeRedirectUri({ path: 'google-drive-auth' });
  }
  const config = getGoogleDriveOAuthConfig();
  if (Platform.OS === 'android') {
    const reversedClientId = getReversedGoogleClientId(config.androidClientId);
    if (reversedClientId) {
      // Official all-lowercase Google reverse-DNS scheme; avoids RFC 3986 / Chrome case mismatch.
      return AuthSession.makeRedirectUri({ native: `${reversedClientId}:/oauth2redirect` });
    }
    const androidPackage = Constants.expoConfig?.android?.package?.trim();
    if (androidPackage) {
      return AuthSession.makeRedirectUri({ native: `${androidPackage.toLowerCase()}:/oauth2redirect` });
    }
  }
  if (Platform.OS === 'ios') {
    const reversedClientId = getReversedGoogleClientId(config.iosClientId);
    if (reversedClientId) {
      return AuthSession.makeRedirectUri({ native: `${reversedClientId}:/oauth2redirect` });
    }
  }
  return AuthSession.makeRedirectUri({ native: 'mycustomers://google-drive-auth' });
}

export function getGoogleDriveClientId(): string | null {
  const config = getGoogleDriveOAuthConfig();
  if (Platform.OS === 'web') {
    return config.webClientId?.trim() || config.clientId?.trim() || null;
  }
  if (Platform.OS === 'android') {
    // Do NOT fall back to webClientId: Google rejects custom scheme redirects for Web clients.
    return config.androidClientId?.trim() || null;
  }
  if (Platform.OS === 'ios') {
    // Do NOT fall back to webClientId: Google rejects custom scheme redirects for Web clients.
    return config.iosClientId?.trim() || null;
  }
  return config.clientId?.trim() || config.webClientId?.trim() || null;
}

export function getGoogleDriveConfigStatus(): GoogleDriveConfigStatus {
  const redirectUri = getGoogleDriveRedirectUri();
  const clientId = getGoogleDriveClientId();

  if (clientId) {
    return {
      configured: true,
      platform: Platform.OS,
      clientId,
      redirectUri,
      missingKey: null,
      message: null,
    };
  }

  if (Platform.OS === 'android') {
    return {
      configured: false,
      platform: Platform.OS,
      clientId: null,
      redirectUri,
      missingKey: 'androidClientId',
      message:
        'Add your Android OAuth client ID in app.json under extra.googleDriveOAuth.androidClientId (Web client IDs cannot be used for native custom scheme redirects).',
    };
  }

  if (Platform.OS === 'ios') {
    return {
      configured: false,
      platform: Platform.OS,
      clientId: null,
      redirectUri,
      missingKey: 'iosClientId',
      message:
        'Add your iOS OAuth client ID in app.json under extra.googleDriveOAuth.iosClientId (Web client IDs cannot be used for native custom scheme redirects).',
    };
  }

  if (Platform.OS === 'web') {
    return {
      configured: false,
      platform: Platform.OS,
      clientId: null,
      redirectUri,
      missingKey: 'webClientId',
      message: 'Add your Web OAuth client ID in app.json under extra.googleDriveOAuth.webClientId.',
    };
  }

  return {
    configured: false,
    platform: Platform.OS,
    clientId: null,
    redirectUri,
    missingKey: 'clientId',
    message: 'Add your Google OAuth client ID in app.json under extra.googleDriveOAuth.',
  };
}

export async function saveGoogleDriveToken(token: GoogleDriveTokenPayload, email: string | null): Promise<void> {
  await migrateLegacyTokensIfNeeded();
  await writeSecretRaw(SECRET_KEYS.accessToken, token.accessToken);

  if (token.refreshToken) {
    await writeSecretRaw(SECRET_KEYS.refreshToken, token.refreshToken);
  }

  const expiresAt = token.expiresIn ? String(Date.now() + token.expiresIn * 1000) : '';
  await writeSecretRaw(SECRET_KEYS.expiresAt, expiresAt);

  await setSetting(METADATA_KEYS.email, email ?? '');
  await setSetting(METADATA_KEYS.connectedAt, new Date().toISOString());
}

export async function fetchGoogleUserEmail(accessToken: string): Promise<string | null> {
  const endpoint = GOOGLE_DISCOVERY.userInfoEndpoint;
  if (!endpoint) return null;

  const response = await fetchWithTimeout(endpoint, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw new Error('Could not fetch Google account profile.');
  }
  const info = (await response.json()) as GoogleUserInfoResponse;
  return typeof info.email === 'string' && info.email.trim() ? info.email.trim() : null;
}

export async function exchangeGoogleAuthCode(params: {
  code: string;
  codeVerifier: string | null | undefined;
  redirectUri?: string;
  clientId?: string | null;
}): Promise<GoogleDriveTokenPayload> {
  const status = getGoogleDriveConfigStatus();
  const clientId = params.clientId ?? status.clientId;
  if (!clientId) {
    throw new Error(status.message ?? 'Google Drive OAuth client ID is not configured.');
  }

  if (!params.code || !params.code.trim()) {
    throw new Error('Missing Google authorization code.');
  }

  if (!params.codeVerifier || !params.codeVerifier.trim()) {
    throw new Error('Missing PKCE code verifier. Please restart Google sign-in.');
  }

  const tokenEndpoint = GOOGLE_DISCOVERY.tokenEndpoint;
  if (!tokenEndpoint) {
    throw new Error('Google OAuth token endpoint is unavailable.');
  }

  const redirectUri = params.redirectUri ?? status.redirectUri;
  const form = new URLSearchParams({
    client_id: clientId,
    code: params.code,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
    code_verifier: params.codeVerifier,
  });

  const response = await fetchWithTimeout(tokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  const data = await parseTokenResponse(response, 'Could not complete Google Drive sign-in.');
  return {
    accessToken: data.access_token as string,
    refreshToken: data.refresh_token ?? null,
    expiresIn: typeof data.expires_in === 'number' ? data.expires_in : null,
  };
}

export async function refreshGoogleDriveToken(refreshToken: string): Promise<GoogleDriveTokenPayload> {
  const status = getGoogleDriveConfigStatus();
  if (!status.clientId) {
    throw new Error(status.message ?? 'Google Drive OAuth client ID is not configured.');
  }

  const tokenEndpoint = GOOGLE_DISCOVERY.tokenEndpoint;
  if (!tokenEndpoint) {
    throw new Error('Google OAuth token endpoint is unavailable.');
  }

  const form = new URLSearchParams({
    client_id: status.clientId,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const response = await fetchWithTimeout(tokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  const data = await parseTokenResponse(response, 'Google Drive session expired. Please reconnect.');
  return {
    accessToken: data.access_token as string,
    refreshToken: data.refresh_token ?? refreshToken,
    expiresIn: typeof data.expires_in === 'number' ? data.expires_in : null,
  };
}

export async function getGoogleDriveAccessToken(): Promise<string> {
  const status = getGoogleDriveConfigStatus();
  if (!status.configured) {
    throw new Error(status.message ?? 'Google Drive is not configured.');
  }

  const accessToken = await readSecret(SECRET_KEYS.accessToken);
  const expiresAtRaw = await readSecret(SECRET_KEYS.expiresAt);
  const expiresAt = expiresAtRaw ? Number(expiresAtRaw) : 0;

  if (accessToken && (!expiresAt || expiresAt > Date.now() + EXPIRY_SKEW_MS)) {
    return accessToken;
  }

  const refreshToken = await readSecret(SECRET_KEYS.refreshToken);
  if (refreshToken) {
    const refreshed = await refreshGoogleDriveToken(refreshToken);
    const existingEmail = await getSetting(METADATA_KEYS.email);
    await saveGoogleDriveToken(refreshed, existingEmail);
    return refreshed.accessToken;
  }

  throw new Error('Connect Google Drive first.');
}

export async function getGoogleDriveMetadata(): Promise<GoogleDriveMetadata> {
  const [email, connectedAt, lastBackupAt] = await Promise.all([
    getSetting(METADATA_KEYS.email),
    getSetting(METADATA_KEYS.connectedAt),
    getSetting(METADATA_KEYS.lastBackupAt),
  ]);

  return {
    email: email || null,
    connectedAt: connectedAt || null,
    lastBackupAt: lastBackupAt || null,
  };
}

export async function setLastGoogleDriveBackupAt(iso: string): Promise<void> {
  await setSetting(METADATA_KEYS.lastBackupAt, iso);
}

async function revokeTokenRemote(token: string): Promise<boolean> {
  const revocationUrl = `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`;
  try {
    const response = await fetchWithTimeout(revocationUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    if (!response.ok) {
      console.warn(`Google token revocation returned HTTP ${response.status}.`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Google token revocation failed:', err);
    return false;
  }
}

export async function disconnectGoogleDrive(): Promise<{ revoked: boolean }> {
  await migrateLegacyTokensIfNeeded();

  const [refreshToken, accessToken] = await Promise.all([
    readSecretRaw(SECRET_KEYS.refreshToken),
    readSecretRaw(SECRET_KEYS.accessToken),
  ]);

  let revoked = false;
  const tokenToRevoke = refreshToken || accessToken;
  if (tokenToRevoke) {
    revoked = await revokeTokenRemote(tokenToRevoke);
  }

  await Promise.all([
    deleteSecretRaw(SECRET_KEYS.accessToken),
    deleteSecretRaw(SECRET_KEYS.refreshToken),
    deleteSecretRaw(SECRET_KEYS.expiresAt),
  ]);

  // Clear legacy SQLite token keys and all non-secret Google Drive metadata.
  await Promise.all([
    setSetting(SECRET_KEYS.accessToken, ''),
    setSetting(SECRET_KEYS.refreshToken, ''),
    setSetting(SECRET_KEYS.expiresAt, ''),
    setSetting(METADATA_KEYS.email, ''),
    setSetting(METADATA_KEYS.connectedAt, ''),
    setSetting(METADATA_KEYS.lastBackupAt, ''),
  ]);

  return { revoked };
}
