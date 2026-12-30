import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import * as AuthSession from 'expo-auth-session';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import * as WebBrowser from 'expo-web-browser';

import {
  Button,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionCard,
  SegmentedControl,
  TextField,
  useOptionalToast,
} from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import { ANDROID_APK_URL, DOWNLOAD_PAGE_URL } from '@/constants/appLinks';
import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useBusinessName } from '@/contexts/BusinessNameContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useThemeMode } from '@/contexts/ThemeContext';
import { useAsyncQuery } from '@/hooks/useAsyncQuery';
import { businessContactsToCsv } from '@/lib/businessCsv';
import {
  clearAllBusinessContacts,
  getActiveBusinessContactCount,
  getAllBusinessContactsForExport,
  getLastBusinessUpdateTimestamp,
} from '@/lib/businessQueries';
import { USE_DEVICE_CONTACTS_KEY, ensureContactsPermission } from '@/lib/contactsSync';
import { exportAndShareCsv } from '@/lib/core/shareCsv';
import { customersToCsv } from '@/lib/csv';
import { formatDateTimeDisplay } from '@/lib/date';
import {
  downloadLatestBackupFromDrive,
  restoreBackupPayload,
  uploadBackupToDrive,
} from '@/lib/driveBackup';
import { licCustomersToCsv } from '@/lib/licCsv';
import {
  clearAllLicCustomers,
  getActiveLicCustomerCount,
  getAllLicCustomersForExport,
} from '@/lib/licQueries';
import {
  clearAllCustomers,
  getActiveCustomerCount,
  getAllCustomersForExport,
  getLastCustomerUpdateTimestamp,
} from '@/lib/queries';
import { getActiveProductCount, getActiveStockCount } from '@/lib/salesQueries';
import { getSetting, setSetting } from '@/lib/settings';
import { EVENING_HOUR_OPTIONS, formatEveningHour, formatEveningHourShort, normalizeAutoBackupHour, type EveningBackupHour } from '@/lib/core/autoBackupSchedule';
import {
  FOLLOW_UP_HOUR_OPTIONS,
  formatReminderHour,
  formatReminderHourShort,
  normalizeFollowUpHour,
  type FollowUpReminderHour,
} from '@/lib/core/followUpSchedule';
import { getAutoBackupConfig, setAutoBackupEnabled, setAutoBackupHour } from '@/services/autoBackup';
import {
  getFollowUpNotificationConfig,
  hasFollowUpNotificationPermission,
  isNotificationsSupported,
  requestFollowUpNotificationPermission,
  rescheduleAllFollowUpNotifications,
  sendTestFollowUpNotification,
  setFollowUpNotificationHour,
  setFollowUpNotificationsEnabled,
} from '@/services/followUpNotifications';
import {
  DRIVE_SCOPES,
  GOOGLE_DISCOVERY,
  disconnectGoogleDrive,
  exchangeGoogleAuthCode,
  fetchGoogleUserEmail,
  getGoogleDriveAccessToken,
  getGoogleDriveConfigStatus,
  getGoogleDriveMetadata,
  saveGoogleDriveToken,
  setLastGoogleDriveBackupAt,
} from '@/services/googleDriveAuth';

WebBrowser.maybeCompleteAuthSession();

type SettingsOverview = {
  useDeviceContacts: boolean;
  lastDataUpdate: string | null;
  lastCustomerExport: string | null;
  lastBusinessExport: string | null;
  lastLicExport: string | null;
  counts: {
    customers: number;
    business: number;
    lic: number;
    products: number;
    stock: number;
  };
  drive: {
    email: string | null;
    connectedAt: string | null;
    lastBackupAt: string | null;
  };
  autoBackup: {
    enabled: boolean;
    hour: EveningBackupHour;
  };
  followUpNotifications: {
    enabled: boolean;
    hour: FollowUpReminderHour;
    permissionGranted: boolean;
  };
};

const INITIAL_OVERVIEW: SettingsOverview = {
  useDeviceContacts: false,
  lastDataUpdate: null,
  lastCustomerExport: null,
  lastBusinessExport: null,
  lastLicExport: null,
  counts: {
    customers: 0,
    business: 0,
    lic: 0,
    products: 0,
    stock: 0,
  },
  drive: {
    email: null,
    connectedAt: null,
    lastBackupAt: null,
  },
  autoBackup: {
    enabled: false,
    hour: 19,
  },
  followUpNotifications: {
    enabled: true,
    hour: 10,
    permissionGranted: false,
  },
};

const LAST_CUSTOMER_EXPORT_KEY = 'lastCustomerExportAt';
const LAST_BUSINESS_EXPORT_KEY = 'lastBusinessExportAt';
const LAST_LIC_EXPORT_KEY = 'lastLicExportAt';

function SettingsRowButton({
  icon,
  label,
  onPress,
  disabled = false,
  busy = false,
  danger = false,
  chevron = false,
  showDivider = true,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  danger?: boolean;
  chevron?: boolean;
  showDivider?: boolean;
}) {
  const c = Colors[useColorScheme()];
  const fg = danger ? c.danger : c.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      android_ripple={
        Platform.OS === 'android'
          ? { color: danger ? c.dangerBg : c.surfaceAlt }
          : undefined
      }
      style={({ pressed }) => [
        styles.actionRow,
        {
          borderBottomColor: c.border,
          borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
          opacity: disabled ? 0.5 : 1,
          backgroundColor:
            pressed && Platform.OS !== 'android'
              ? danger
                ? c.dangerBg
                : c.surfaceAlt
              : 'transparent',
        },
      ]}
    >
      <View style={styles.actionRowGroup}>
        {busy ? (
          <ActivityIndicator size="small" color={danger ? c.danger : c.accent} />
        ) : (
          <Ionicons name={icon} size={18} color={fg} />
        )}
        <Text style={[styles.actionLabel, { color: fg }]} numberOfLines={2}>
          {label}
        </Text>
      </View>
      {chevron ? <Ionicons name="chevron-forward" size={18} color={c.textMuted} /> : null}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const c = Colors[useColorScheme()];
  const { lang, setLang, t } = useLanguage();
  const { scheme, setScheme } = useThemeMode();
  const { businessName, setBusinessName } = useBusinessName();
  const router = useRouter();
  const toast = useOptionalToast();

  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [businessNameInput, setBusinessNameInput] = useState(businessName);
  const [nameJustSaved, setNameJustSaved] = useState(false);
  const [exportingDomain, setExportingDomain] = useState<
    'customers' | 'business' | 'lic' | null
  >(null);
  const [clearingDomain, setClearingDomain] = useState<
    'customers' | 'business' | 'lic' | null
  >(null);
  const [driveBusyMode, setDriveBusyMode] = useState<
    'auth' | 'backup' | 'restore' | 'disconnect' | null
  >(null);

  const nameSavedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handledAuthCodeRef = useRef<string | null>(null);
  const isFirstFocusRef = useRef(true);
  const businessNameDirty = businessNameInput.trim() !== businessName;

  const notify = useCallback(
    (title: string, message: string, tone: 'default' | 'success' | 'danger' = 'default') => {
      if (toast) {
        toast.showToast({ message, tone });
      } else {
        Alert.alert(title, message);
      }
    },
    [toast]
  );

  const driveConfig = useMemo(() => getGoogleDriveConfigStatus(), []);

  const [authRequest, authResponse, promptGoogleAuth] = AuthSession.useAuthRequest(
    {
      clientId: driveConfig.clientId ?? 'missing-google-client-id',
      redirectUri: driveConfig.redirectUri,
      responseType: AuthSession.ResponseType.Code,
      scopes: DRIVE_SCOPES,
      usePKCE: true,
      extraParams: { access_type: 'offline' },
      prompt: AuthSession.Prompt.Consent,
    },
    GOOGLE_DISCOVERY
  );

  const loadOverview = useCallback(async (): Promise<SettingsOverview> => {
    const [
      deviceContactsVal,
      customerTs,
      businessTs,
      lastCustomerExport,
      lastBusinessExport,
      lastLicExport,
      customersCount,
      businessCount,
      licCount,
      productsCount,
      stockCount,
      driveMeta,
      autoBackupCfg,
      followUpCfg,
      followUpPermission,
    ] = await Promise.all([
      getSetting(USE_DEVICE_CONTACTS_KEY),
      getLastCustomerUpdateTimestamp(),
      getLastBusinessUpdateTimestamp(),
      getSetting(LAST_CUSTOMER_EXPORT_KEY),
      getSetting(LAST_BUSINESS_EXPORT_KEY),
      getSetting(LAST_LIC_EXPORT_KEY),
      getActiveCustomerCount(),
      getActiveBusinessContactCount(),
      getActiveLicCustomerCount(),
      getActiveProductCount(),
      getActiveStockCount(),
      getGoogleDriveMetadata(),
      getAutoBackupConfig(),
      getFollowUpNotificationConfig(),
      hasFollowUpNotificationPermission(),
    ]);

    const latest =
      [customerTs, businessTs]
        .filter((v): v is string => Boolean(v))
        .sort()
        .at(-1) ?? null;

    return {
      useDeviceContacts: deviceContactsVal === 'true',
      lastDataUpdate: latest,
      lastCustomerExport: lastCustomerExport || null,
      lastBusinessExport: lastBusinessExport || null,
      lastLicExport: lastLicExport || null,
      counts: {
        customers: customersCount,
        business: businessCount,
        lic: licCount,
        products: productsCount,
        stock: stockCount,
      },
      drive: driveMeta,
      autoBackup: {
        enabled: autoBackupCfg.enabled,
        hour: autoBackupCfg.hour,
      },
      followUpNotifications: {
        enabled: followUpCfg.enabled,
        hour: followUpCfg.hour,
        permissionGranted: followUpPermission,
      },
    };
  }, []);

  const {
    data: overview,
    loading: overviewLoading,
    error: overviewError,
    reload: reloadOverview,
  } = useAsyncQuery<SettingsOverview>(loadOverview, [], {
    initialData: INITIAL_OVERVIEW,
  });

  useEffect(() => {
    setBusinessNameInput(businessName);
  }, [businessName]);

  useEffect(() => {
    return () => {
      if (nameSavedTimerRef.current) {
        clearTimeout(nameSavedTimerRef.current);
        nameSavedTimerRef.current = null;
      }
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isFirstFocusRef.current) {
        isFirstFocusRef.current = false;
        return;
      }
      void reloadOverview();
    }, [reloadOverview])
  );

  useEffect(() => {
    if (!authResponse) return;

    if (authResponse.type === 'error') {
      const msg =
        authResponse.params?.error_description ||
        authResponse.params?.error ||
        authResponse.error?.message ||
        t('googleDriveAuthFailed');
      notify(t('googleDriveSection'), msg, 'danger');
      return;
    }

    if (authResponse.type !== 'success') return;

    const code = authResponse.params.code;
    if (!code || !driveConfig.configured || handledAuthCodeRef.current === code) {
      return;
    }
    handledAuthCodeRef.current = code;

    let cancelled = false;
    const completeGoogleLink = async () => {
      setDriveBusyMode('auth');
      try {
        const token = await exchangeGoogleAuthCode({
          code,
          codeVerifier: authRequest?.codeVerifier,
          redirectUri: driveConfig.redirectUri,
          clientId: driveConfig.clientId,
        });
        const email = await fetchGoogleUserEmail(token.accessToken);
        await saveGoogleDriveToken(token, email);
        if (cancelled) return;
        await reloadOverview();
        notify(
          t('googleDriveSection'),
          email
            ? t('googleDriveConnectedAs', { email })
            : t('googleDriveSection'),
          'success'
        );
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error && err.message
            ? err.message
            : t('googleDriveAuthFailed');
        notify(t('googleDriveSection'), msg, 'danger');
      } finally {
        if (!cancelled) setDriveBusyMode(null);
      }
    };

    void completeGoogleLink();
    return () => {
      cancelled = true;
    };
  }, [
    authRequest?.codeVerifier,
    authResponse,
    driveConfig.clientId,
    driveConfig.configured,
    driveConfig.redirectUri,
    notify,
    reloadOverview,
    t,
  ]);

  const locale = lang === 'gu' ? 'gu-IN' : 'en-IN';
  const formatTimestamp = (
    iso: string | null,
    emptyKey: 'neverUpdated' | 'neverExported' | 'googleDriveNeverBackedUp'
  ) => (iso ? formatDateTimeDisplay(new Date(iso), locale) : t(emptyKey));

  const handleSaveBusinessName = () => {
    setBusinessName(businessNameInput.trim());
    setNameJustSaved(true);
    if (nameSavedTimerRef.current) clearTimeout(nameSavedTimerRef.current);
    nameSavedTimerRef.current = setTimeout(() => {
      nameSavedTimerRef.current = null;
      setNameJustSaved(false);
    }, 1500);
    toast?.showToast({ message: t('save'), tone: 'success' });
  };

  const handleToggleAutoBackup = async (value: boolean) => {
    try {
      await setAutoBackupEnabled(value);
      await reloadOverview();
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : t('actionFailed');
      notify(t('googleDriveAutoBackupTitle'), msg, 'danger');
    }
  };

  const handleChangeAutoBackupHour = async (hour: EveningBackupHour) => {
    try {
      await setAutoBackupHour(hour);
      await reloadOverview();
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : t('actionFailed');
      notify(t('googleDriveAutoBackupTitle'), msg, 'danger');
    }
  };

  const handleToggleFollowUpNotifications = async (value: boolean) => {
    try {
      if (value && isNotificationsSupported()) {
        const granted = await requestFollowUpNotificationPermission();
        if (!granted) {
          notify(
            t('followUpNotificationsSection'),
            t('followUpNotificationsPermissionDenied'),
            'danger'
          );
          await reloadOverview();
          return;
        }
      }
      await setFollowUpNotificationsEnabled(value);
      await rescheduleAllFollowUpNotifications();
      await reloadOverview();
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : t('actionFailed');
      notify(t('followUpNotificationsSection'), msg, 'danger');
    }
  };

  const handleChangeFollowUpHour = async (hour: FollowUpReminderHour) => {
    try {
      await setFollowUpNotificationHour(hour);
      await rescheduleAllFollowUpNotifications();
      await reloadOverview();
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : t('actionFailed');
      notify(t('followUpNotificationsSection'), msg, 'danger');
    }
  };

  const handleSendTestNotification = async () => {
    try {
      const sent = await sendTestFollowUpNotification();
      if (!sent) {
        notify(
          t('followUpNotificationsSection'),
          isNotificationsSupported()
            ? t('followUpNotificationsPermissionDenied')
            : t('followUpNotificationsWebHint'),
          isNotificationsSupported() ? 'danger' : 'default'
        );
        return;
      }
      await reloadOverview();
      notify(t('followUpNotificationsSection'), t('followUpNotificationsTestSent'), 'success');
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : t('actionFailed');
      notify(t('followUpNotificationsSection'), msg, 'danger');
    }
  };

  const handleToggleDeviceContacts = async (value: boolean) => {
    try {
      if (value) {
        const granted = await ensureContactsPermission();
        if (!granted) {
          Alert.alert(t('useDeviceContactsTitle'), t('contactsPermissionDenied'));
          return;
        }
      }
      await setSetting(USE_DEVICE_CONTACTS_KEY, value ? 'true' : 'false');
      await reloadOverview();
    } catch {
      notify(t('useDeviceContactsTitle'), t('saveFailed'), 'danger');
    }
  };

  const runCsvExport = async (domain: 'customers' | 'business' | 'lic') => {
    setExportingDomain(domain);
    const dateStr = new Date().toISOString().slice(0, 10);
    try {
      if (domain === 'customers') {
        const rows = await getAllCustomersForExport();
        if (rows.length === 0) {
          notify(t('exportToCsv'), t('noCustomersToExport'), 'default');
          return;
        }
        await exportAndShareCsv(
          `backup_${dateStr}.csv`,
          customersToCsv(rows),
          t('exportToCsv')
        );
        await setSetting(LAST_CUSTOMER_EXPORT_KEY, new Date().toISOString());
      } else if (domain === 'business') {
        const rows = await getAllBusinessContactsForExport();
        if (rows.length === 0) {
          notify(t('exportToCsv'), t('noBusinessContactsToExport'), 'default');
          return;
        }
        await exportAndShareCsv(
          `business_backup_${dateStr}.csv`,
          businessContactsToCsv(rows),
          t('exportToCsv')
        );
        await setSetting(LAST_BUSINESS_EXPORT_KEY, new Date().toISOString());
      } else {
        const rows = await getAllLicCustomersForExport();
        if (rows.length === 0) {
          notify(t('exportToCsv'), t('noLicToExport'), 'default');
          return;
        }
        await exportAndShareCsv(
          `lic_backup_${dateStr}.csv`,
          licCustomersToCsv(rows),
          t('exportToCsv')
        );
        await setSetting(LAST_LIC_EXPORT_KEY, new Date().toISOString());
      }
      await reloadOverview();
    } catch {
      const errorKey =
        domain === 'business'
          ? 'exportBusinessFailed'
          : domain === 'lic'
            ? 'exportLicFailed'
            : 'exportFailed';
      notify(t('exportToCsv'), t(errorKey), 'danger');
    } finally {
      setExportingDomain(null);
    }
  };

  const runClearData = async (domain: 'customers' | 'business' | 'lic') => {
    const config =
      domain === 'customers'
        ? {
            label: t('clearCustomers'),
            confirmTitle: t('clearCustomersConfirmTitle'),
            confirmMsg: (count: number) =>
              t('clearCustomersConfirmMessage', { count: String(count) }),
            clearedMsg: (count: number) =>
              t('customersCleared', { count: String(count) }),
            getCount: getActiveCustomerCount,
            clearAll: clearAllCustomers,
          }
        : domain === 'business'
          ? {
              label: t('clearBusinessContacts'),
              confirmTitle: t('clearBusinessConfirmTitle'),
              confirmMsg: (count: number) =>
                t('clearBusinessConfirmMessage', { count: String(count) }),
              clearedMsg: (count: number) =>
                t('businessContactsCleared', { count: String(count) }),
              getCount: getActiveBusinessContactCount,
              clearAll: clearAllBusinessContacts,
            }
          : {
              label: t('clearLicPolicies'),
              confirmTitle: t('clearLicConfirmTitle'),
              confirmMsg: (count: number) =>
                t('clearLicConfirmMessage', { count: String(count) }),
              clearedMsg: (count: number) =>
                t('licPoliciesCleared', { count: String(count) }),
              getCount: getActiveLicCustomerCount,
              clearAll: clearAllLicCustomers,
            };

    try {
      const count = await config.getCount();
      if (count === 0) {
        notify(config.label, t('noDataToClear'), 'default');
        return;
      }

      Alert.alert(config.confirmTitle, config.confirmMsg(count), [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('delete'),
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setClearingDomain(domain);
              try {
                const cleared = await config.clearAll();
                await reloadOverview();
                notify(config.label, config.clearedMsg(cleared), 'success');
              } catch {
                notify(config.label, t('actionFailed'), 'danger');
              } finally {
                setClearingDomain(null);
              }
            })();
          },
        },
      ]);
    } catch {
      notify(config.label, t('actionFailed'), 'danger');
    }
  };

  const handleConnectGoogleDrive = async () => {
    if (!driveConfig.configured) {
      Alert.alert(
        t('googleDriveSection'),
        `${t('googleDriveNotConfigured')}\n\n${driveConfig.message ?? ''}\n\n${driveConfig.redirectUri}`
      );
      return;
    }
    if (!authRequest) {
      notify(t('googleDriveSection'), t('loading'), 'default');
      return;
    }
    setDriveBusyMode('auth');
    try {
      await promptGoogleAuth();
    } catch {
      notify(t('googleDriveSection'), t('googleDriveAuthFailed'), 'danger');
    } finally {
      setDriveBusyMode(null);
    }
  };

  const handleGoogleDriveBackup = async () => {
    setDriveBusyMode('backup');
    try {
      const token = await getGoogleDriveAccessToken();
      await uploadBackupToDrive(token);
      await setLastGoogleDriveBackupAt(new Date().toISOString());
      await reloadOverview();
      notify(t('googleDriveSection'), t('googleDriveBackupSuccess'), 'success');
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : t('googleDriveBackupFailed');
      notify(t('googleDriveSection'), message, 'danger');
    } finally {
      setDriveBusyMode(null);
    }
  };

  const handleRestoreGoogleDriveBackup = () => {
    Alert.alert(
      t('googleDriveRestoreConfirmTitle'),
      t('googleDriveRestoreConfirmMessage'),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('googleDriveRestoreLatest'),
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDriveBusyMode('restore');
              try {
                const token = await getGoogleDriveAccessToken();
                const payload = await downloadLatestBackupFromDrive(token);
                await restoreBackupPayload(payload);
                await reloadOverview();
                notify(
                  t('googleDriveSection'),
                  t('googleDriveRestoreSuccess'),
                  'success'
                );
              } catch (err) {
                const message =
                  err instanceof Error && err.message
                    ? err.message
                    : t('googleDriveRestoreFailed');
                notify(t('googleDriveSection'), message, 'danger');
              } finally {
                setDriveBusyMode(null);
              }
            })();
          },
        },
      ]
    );
  };

  const handleDisconnectGoogleDrive = () => {
    Alert.alert(
      t('googleDriveDisconnectConfirmTitle'),
      t('googleDriveDisconnectConfirmMessage'),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('googleDriveDisconnect'),
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDriveBusyMode('disconnect');
              try {
                await disconnectGoogleDrive();
                await reloadOverview();
                notify(
                  t('googleDriveSection'),
                  t('googleDriveDisconnected'),
                  'success'
                );
              } catch {
                notify(t('googleDriveSection'), t('actionFailed'), 'danger');
              } finally {
                setDriveBusyMode(null);
              }
            })();
          },
        },
      ]
    );
  };

  const handleOpenApkDownload = async () => {
    try {
      const supported = await Linking.canOpenURL(ANDROID_APK_URL);
      if (!supported) {
        notify(t('downloadLatestApk'), t('downloadOpenFailed'), 'danger');
        return;
      }
      await Linking.openURL(ANDROID_APK_URL);
    } catch {
      notify(t('downloadLatestApk'), t('downloadOpenFailed'), 'danger');
    }
  };

  const handleShareDownloadLink = async () => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(DOWNLOAD_PAGE_URL);
        notify(t('shareDownloadLink'), t('downloadLinkCopied'), 'success');
        return;
      }
      await Share.share({
        message: t('shareDownloadMessage', { url: DOWNLOAD_PAGE_URL }),
        url: DOWNLOAD_PAGE_URL,
      });
    } catch {
      notify(t('shareDownloadLink'), t('actionFailed'), 'danger');
    }
  };

  const handleCheckForUpdates = async () => {
    if (!Updates.isEnabled) {
      notify(t('checkForUpdates'), t('updatesUnavailableDev'), 'default');
      return;
    }
    setCheckingUpdate(true);
    try {
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        notify(t('checkForUpdates'), t('upToDate'), 'success');
        return;
      }
      await Updates.fetchUpdateAsync();
      Alert.alert(t('updateReadyTitle'), t('updateReadyMessage'), [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('restartNow'),
          onPress: () => {
            void Updates.reloadAsync().catch(() => {
              notify(t('checkForUpdates'), t('updateCheckFailed'), 'danger');
            });
          },
        },
      ]);
    } catch {
      notify(t('checkForUpdates'), t('updateCheckFailed'), 'danger');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const driveBusy = driveBusyMode !== null;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: c.bg }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: t('stackTitleSettings') }} />

      <View style={styles.inner}>
        {overviewError ? (
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void reloadOverview()}
          />
        ) : null}

        {overviewLoading && !overview.lastDataUpdate && overview.counts.customers === 0 ? (
          <LoadingState message={t('loading')} compact />
        ) : null}

        <SectionCard title={t('businessNameSection')} padded contentStyle={styles.cardPadded}>
          <View style={styles.businessNameRow}>
            <TextField
              value={businessNameInput}
              onChangeText={setBusinessNameInput}
              placeholder={t('businessNameSettingsPlaceholder')}
              containerStyle={styles.flexInput}
              returnKeyType="done"
              onSubmitEditing={() => {
                if (businessNameDirty) handleSaveBusinessName();
              }}
            />
            {businessNameDirty ? (
              <Button
                label={t('save')}
                variant="secondary"
                size="sm"
                onPress={handleSaveBusinessName}
              />
            ) : nameJustSaved ? (
              <View style={styles.savedIndicator} accessibilityLabel={t('save')}>
                <Ionicons name="checkmark-circle" size={22} color={c.accent} />
              </View>
            ) : null}
          </View>
          <Text style={[styles.hintText, { color: c.textMuted }]}>
            {t('businessNameHint')}
          </Text>
        </SectionCard>

        <SectionCard title={t('useDeviceContactsTitle')} padded contentStyle={styles.cardPadded}>
          <View style={styles.switchRow}>
            <View style={styles.actionRowGroup}>
              <Ionicons name="person-add-outline" size={18} color={c.text} />
              <Text style={[styles.actionLabel, { color: c.text }]}>
                {t('useDeviceContactsTitle')}
              </Text>
            </View>
            <Switch
              value={overview.useDeviceContacts}
              onValueChange={(value) => void handleToggleDeviceContacts(value)}
              accessibilityLabel={t('useDeviceContactsTitle')}
              trackColor={{ true: c.accent }}
            />
          </View>
          <Text style={[styles.hintText, { color: c.textMuted }]}>
            {t('useDeviceContactsHint')}
          </Text>
        </SectionCard>

        <SectionCard title={t('followUpNotificationsSection')} padded contentStyle={styles.cardPadded}>
          <View style={styles.switchRow}>
            <View style={styles.actionRowGroup}>
              <Ionicons name="notifications-outline" size={18} color={c.text} />
              <Text style={[styles.actionLabel, { color: c.text }]}>
                {t('followUpNotificationsToggle')}
              </Text>
            </View>
            <Switch
              value={overview.followUpNotifications.enabled}
              onValueChange={(value) => void handleToggleFollowUpNotifications(value)}
              accessibilityLabel={t('followUpNotificationsToggle')}
              trackColor={{ true: c.accent }}
            />
          </View>
          {overview.followUpNotifications.enabled ? (
            <View style={styles.autoBackupSchedule}>
              <Text style={[styles.hintText, { color: c.textSecondary }]}>
                {t('followUpNotificationsTimeLabel')}
              </Text>
              <SegmentedControl
                options={FOLLOW_UP_HOUR_OPTIONS.map((hour) => ({
                  value: String(hour),
                  label: formatReminderHourShort(hour),
                }))}
                value={String(overview.followUpNotifications.hour)}
                onChange={(val) => void handleChangeFollowUpHour(normalizeFollowUpHour(val))}
                accessibilityLabel={t('followUpNotificationsTimeLabel')}
              />
            </View>
          ) : null}
          <Text style={[styles.hintText, { color: c.textMuted }]}>
            {isNotificationsSupported()
              ? t('followUpNotificationsHint', {
                  time: formatReminderHour(overview.followUpNotifications.hour),
                })
              : t('followUpNotificationsWebHint')}
          </Text>
          {isNotificationsSupported() ? (
            <Button
              label={t('followUpNotificationsTestButton')}
              icon="notifications-outline"
              variant="secondary"
              size="sm"
              onPress={() => void handleSendTestNotification()}
            />
          ) : null}
        </SectionCard>

        <SectionCard title={t('language')} padded>
          <SegmentedControl
            options={[
              { value: 'en', label: t('english') },
              { value: 'gu', label: t('gujarati') },
            ]}
            value={lang}
            onChange={(value) => setLang(value)}
            accessibilityLabel={t('language')}
          />
        </SectionCard>

        <SectionCard title={t('theme')} padded>
          <SegmentedControl
            options={[
              { value: 'light', label: t('light') },
              { value: 'dark', label: t('dark') },
            ]}
            value={scheme}
            onChange={(value) => setScheme(value)}
            accessibilityLabel={t('theme')}
          />
        </SectionCard>

        <SectionCard title={t('dataToolsSection')}>
          <SettingsRowButton
            icon="location-outline"
            label={t('manageAreas')}
            chevron
            onPress={() => router.push('/manage-areas')}
          />
          <SettingsRowButton
            icon="pricetag-outline"
            label={t('manageCategories')}
            chevron
            onPress={() => router.push('/manage-categories')}
          />
          <SettingsRowButton
            icon="copy-outline"
            label={t('findDuplicates')}
            chevron
            showDivider={false}
            onPress={() => router.push('/find-duplicates')}
          />
        </SectionCard>

        <SectionCard title={t('backupRestoreCustomers')}>
          <SettingsRowButton
            icon="download-outline"
            label={t('exportToCsv')}
            busy={exportingDomain === 'customers'}
            disabled={exportingDomain !== null}
            onPress={() => void runCsvExport('customers')}
          />
          <SettingsRowButton
            icon="cloud-upload-outline"
            label={t('importFromCsv')}
            chevron
            onPress={() => router.push('/import')}
          />
          <InfoRow
            label={t('lastExported')}
            value={formatTimestamp(overview.lastCustomerExport, 'neverExported')}
            tabular
            showDivider={false}
          />
        </SectionCard>

        <SectionCard title={t('backupRestoreBusiness')}>
          <SettingsRowButton
            icon="download-outline"
            label={t('exportToCsv')}
            busy={exportingDomain === 'business'}
            disabled={exportingDomain !== null}
            onPress={() => void runCsvExport('business')}
          />
          <SettingsRowButton
            icon="cloud-upload-outline"
            label={t('importFromCsv')}
            chevron
            onPress={() => router.push('/import-business')}
          />
          <InfoRow
            label={t('lastExported')}
            value={formatTimestamp(overview.lastBusinessExport, 'neverExported')}
            tabular
            showDivider={false}
          />
        </SectionCard>

        <SectionCard title={t('backupRestoreLic')}>
          <SettingsRowButton
            icon="download-outline"
            label={t('exportToCsv')}
            busy={exportingDomain === 'lic'}
            disabled={exportingDomain !== null}
            onPress={() => void runCsvExport('lic')}
          />
          <SettingsRowButton
            icon="cloud-upload-outline"
            label={t('importFromCsv')}
            chevron
            onPress={() => router.push('/import-lic')}
          />
          <InfoRow
            label={t('lastExported')}
            value={formatTimestamp(overview.lastLicExport, 'neverExported')}
            tabular
            showDivider={false}
          />
        </SectionCard>

        <SectionCard title={t('googleDriveSection')}>
          <View style={[styles.driveHintBox, { borderBottomColor: c.border }]}>
            <Text style={[styles.hintText, { color: c.textSecondary }]}>
              {t('googleDriveHint')}
            </Text>
            {!driveConfig.configured ? (
              <Text style={[styles.hintText, { color: c.warning }]}>
                {t('googleDriveNotConfigured')}
                {driveConfig.message ? ` ${driveConfig.message}` : ''}
              </Text>
            ) : null}
          </View>
          <SettingsRowButton
            icon="logo-google"
            label={
              overview.drive.email
                ? t('googleDriveConnectedAs', { email: overview.drive.email })
                : t('googleDriveConnect')
            }
            busy={driveBusyMode === 'auth'}
            disabled={driveBusy && driveBusyMode !== 'auth'}
            onPress={() => void handleConnectGoogleDrive()}
          />
          <SettingsRowButton
            icon="cloud-upload-outline"
            label={
              driveBusyMode === 'backup'
                ? t('googleDriveBackingUp')
                : t('googleDriveBackupNow')
            }
            busy={driveBusyMode === 'backup'}
            disabled={driveBusy || !overview.drive.email}
            onPress={() => void handleGoogleDriveBackup()}
          />
          <SettingsRowButton
            icon="cloud-download-outline"
            label={
              driveBusyMode === 'restore'
                ? t('googleDriveRestoring')
                : t('googleDriveRestoreLatest')
            }
            busy={driveBusyMode === 'restore'}
            disabled={driveBusy || !overview.drive.email}
            onPress={handleRestoreGoogleDriveBackup}
          />
          {overview.drive.email ? (
            <SettingsRowButton
              icon="unlink-outline"
              label={t('googleDriveDisconnect')}
              danger
              busy={driveBusyMode === 'disconnect'}
              disabled={driveBusy && driveBusyMode !== 'disconnect'}
              onPress={handleDisconnectGoogleDrive}
            />
          ) : null}
          <View style={[styles.autoBackupBox, { borderBottomColor: c.border }]}>
            <View style={styles.switchRow}>
              <View style={styles.actionRowGroup}>
                <Ionicons name="time-outline" size={18} color={c.text} />
                <Text style={[styles.actionLabel, { color: c.text }]}>
                  {t('googleDriveAutoBackupTitle')}
                </Text>
              </View>
              <Switch
                value={overview.autoBackup.enabled}
                onValueChange={(value) => void handleToggleAutoBackup(value)}
                accessibilityLabel={t('googleDriveAutoBackupTitle')}
                trackColor={{ true: c.accent }}
              />
            </View>
            {overview.autoBackup.enabled ? (
              <View style={styles.autoBackupSchedule}>
                <Text style={[styles.hintText, { color: c.textSecondary }]}>
                  {t('googleDriveAutoBackupTimeLabel')}
                </Text>
                <SegmentedControl
                  options={EVENING_HOUR_OPTIONS.map((hour) => ({
                    value: String(hour),
                    label: formatEveningHourShort(hour),
                  }))}
                  value={String(overview.autoBackup.hour)}
                  onChange={(val) => void handleChangeAutoBackupHour(normalizeAutoBackupHour(val))}
                  accessibilityLabel={t('googleDriveAutoBackupTimeLabel')}
                />
              </View>
            ) : null}
            <Text style={[styles.hintText, { color: c.textMuted }]}>
              {overview.drive.email
                ? t('googleDriveAutoBackupHint', {
                    time: formatEveningHour(overview.autoBackup.hour),
                  })
                : overview.autoBackup.enabled
                  ? t('googleDriveAutoBackupPendingConnectHint', {
                      time: formatEveningHour(overview.autoBackup.hour),
                    })
                  : t('googleDriveAutoBackupConnectHint')}
            </Text>
          </View>
          {overview.drive.connectedAt ? (
            <InfoRow
              label={t('googleDriveConnectedAt')}
              value={formatTimestamp(
                overview.drive.connectedAt,
                'googleDriveNeverBackedUp'
              )}
              tabular
            />
          ) : null}
          <InfoRow
            label={t('googleDriveLastBackup')}
            value={formatTimestamp(
              overview.drive.lastBackupAt,
              'googleDriveNeverBackedUp'
            )}
            tabular
            showDivider={false}
          />
        </SectionCard>

        <SectionCard title={t('dangerZoneSection')} contentStyle={{ borderColor: c.dangerBorder }}>
          <SettingsRowButton
            icon="trash-outline"
            label={t('clearCustomers')}
            danger
            busy={clearingDomain === 'customers'}
            disabled={clearingDomain !== null}
            onPress={() => void runClearData('customers')}
          />
          <SettingsRowButton
            icon="trash-outline"
            label={t('clearBusinessContacts')}
            danger
            busy={clearingDomain === 'business'}
            disabled={clearingDomain !== null}
            onPress={() => void runClearData('business')}
          />
          <SettingsRowButton
            icon="trash-outline"
            label={t('clearLicPolicies')}
            danger
            busy={clearingDomain === 'lic'}
            disabled={clearingDomain !== null}
            showDivider={false}
            onPress={() => void runClearData('lic')}
          />
        </SectionCard>

        <SectionCard title={t('appVersion')}>
          <InfoRow label={t('appVersion')} value={appVersion} tabular />
          <InfoRow
            label={t('lastDataUpdated')}
            value={formatTimestamp(overview.lastDataUpdate, 'neverUpdated')}
            tabular
          />
          <InfoRow label={t('tabContacts')} value={overview.counts.customers} tabular />
          <InfoRow label={t('tabBusiness')} value={overview.counts.business} tabular />
          <InfoRow label={t('tabLic')} value={overview.counts.lic} tabular />
          <InfoRow label={t('tabSales')} value={overview.counts.products} tabular />
          <InfoRow label={t('tabStock')} value={overview.counts.stock} tabular />
          <SettingsRowButton
            icon="download-outline"
            label={t('downloadLatestApk')}
            chevron
            onPress={() => void handleOpenApkDownload()}
          />
          <SettingsRowButton
            icon="share-social-outline"
            label={t('shareDownloadLink')}
            chevron
            onPress={() => void handleShareDownloadLink()}
          />
          <SettingsRowButton
            icon="refresh-outline"
            label={checkingUpdate ? t('checkingForUpdates') : t('checkForUpdates')}
            busy={checkingUpdate}
            showDivider={false}
            onPress={() => void handleCheckForUpdates()}
          />
        </SectionCard>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['3xl'],
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 600,
    gap: spacing.xl,
  },
  cardPadded: {
    gap: spacing.sm,
  },
  businessNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flexInput: {
    flex: 1,
  },
  savedIndicator: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 44,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 48,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  actionRowGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
    minWidth: 0,
  },
  actionLabel: {
    ...typography.body,
    flexShrink: 1,
  },
  driveHintBox: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xs + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  autoBackupBox: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  autoBackupSchedule: {
    gap: spacing.xs + 2,
  },
  hintText: {
    ...typography.caption,
  },
});
