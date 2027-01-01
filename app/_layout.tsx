import { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, useColorScheme as useSystemColorScheme, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, ThemeProvider as NavigationThemeProvider, usePathname, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';

import { AppHeaderTitle } from '@/components/AppHeaderTitle';
import { Button, ToastProvider, useOptionalToast } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { getNavigationTheme, spacing, typography } from '@/constants/theme';
import { BusinessNameProvider } from '@/contexts/BusinessNameContext';
import { LanguageProvider, useLanguage } from '@/contexts/LanguageContext';
import { ThemeProvider as AppThemeProvider } from '@/contexts/ThemeContext';
import { db, initializeDatabase } from '@/db/client';
import { seedRelationshipTags } from '@/db/seed';
import migrations from '@/drizzle/migrations';
import { runEveningAutoBackupIfDue } from '@/services/autoBackup';
import {
  configureNotificationHandler,
  extractProductIdFromNotificationData,
  isNotificationsSupported,
  rescheduleAllFollowUpNotifications,
} from '@/services/followUpNotifications';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotificationHandler();

function hideSplash() {
  SplashScreen.hideAsync().catch(() => {});
}

export default function RootLayout() {
  const systemScheme = useSystemColorScheme() === 'dark' ? 'dark' : 'light';
  const [databaseReady, setDatabaseReady] = useState(false);
  const [databaseError, setDatabaseError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setDatabaseError(null);
    initializeDatabase()
      .then(() => {
        if (!cancelled) setDatabaseReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setDatabaseError(err instanceof Error ? err : new Error(String(err)));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(() => {
    if (databaseError) {
      hideSplash();
    }
  }, [databaseError]);

  if (databaseError) {
    return (
      <RootErrorView
        scheme={systemScheme}
        title="Could not open the database"
        message={databaseError.message}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }

  if (!databaseReady) {
    return null;
  }

  return <MigratedRootLayout />;
}

function MigratedRootLayout() {
  const systemScheme = useSystemColorScheme() === 'dark' ? 'dark' : 'light';
  const { success: migrated, error: migrationError } = useMigrations(db, migrations);
  const [seeded, setSeeded] = useState(false);
  const [seedError, setSeedError] = useState<Error | null>(null);
  const [seedAttempt, setSeedAttempt] = useState(0);

  useEffect(() => {
    if (!migrated) return;
    let cancelled = false;
    setSeedError(null);
    seedRelationshipTags()
      .then(() => {
        if (!cancelled) setSeeded(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setSeedError(err instanceof Error ? err : new Error(String(err)));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [migrated, seedAttempt]);

  useEffect(() => {
    if ((migrated && seeded) || migrationError || seedError) {
      hideSplash();
    }
  }, [migrated, seeded, migrationError, seedError]);

  if (migrationError || seedError) {
    const err = migrationError ?? seedError;
    return (
      <RootErrorView
        scheme={systemScheme}
        title="Something went wrong setting up the database"
        message={err?.message ?? 'Unknown error'}
        onRetry={seedError && !migrationError ? () => setSeedAttempt((n) => n + 1) : undefined}
      />
    );
  }

  if (!migrated || !seeded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <LanguageProvider>
          <BusinessNameProvider>
            <ToastProvider bottomOffset={72}>
              <RootLayoutNav />
            </ToastProvider>
          </BusinessNameProvider>
        </LanguageProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

function RootErrorView({
  scheme,
  title,
  message,
  onRetry,
  retryLabel = 'Retry',
}: {
  scheme: 'light' | 'dark';
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const c = Colors[scheme];
  return (
    <View style={[styles.errorContainer, { backgroundColor: c.bg }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.errorIconWrap, { backgroundColor: c.dangerBg, borderColor: c.dangerBorder }]}>
        <Ionicons name="alert-circle-outline" size={28} color={c.danger} />
      </View>
      <Text style={[styles.errorTitle, { color: c.text }]}>{title}</Text>
      <Text style={[styles.errorMessage, { color: c.textSecondary }]}>{message}</Text>
      {onRetry ? (
        <Button label={retryLabel} icon="refresh-outline" variant="primary" onPress={onRetry} style={styles.retryBtn} />
      ) : null}
    </View>
  );
}

type BoundaryProps = {
  children: ReactNode;
  scheme: 'light' | 'dark';
  title: string;
  retryLabel: string;
};

type BoundaryState = {
  error: Error | null;
};

class AppErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <RootErrorView
          scheme={this.props.scheme}
          title={this.props.title}
          message={this.state.error.message}
          retryLabel={this.props.retryLabel}
          onRetry={this.handleRetry}
        />
      );
    }
    return this.props.children;
  }
}

function RootLayoutNav() {
  const scheme = useColorScheme();
  const c = Colors[scheme];
  const { t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const toast = useOptionalToast();
  const renderHeaderTitle = useCallback(
    (props: { children?: string }) => <AppHeaderTitle {...props} />,
    []
  );

  useEffect(() => {
    if (!isNotificationsSupported()) return;

    void rescheduleAllFollowUpNotifications();

    const openFromResponse = (response: Notifications.NotificationResponse | null | undefined) => {
      const productId = extractProductIdFromNotificationData(
        response?.notification.request.content.data
      );
      if (productId) {
        router.push(`/product/${productId}`);
      }
    };

    void Notifications.getLastNotificationResponseAsync()
      .then((response) => openFromResponse(response))
      .catch(() => {});

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      openFromResponse(response);
    });

    return () => {
      subscription.remove();
    };
  }, [router]);

  useEffect(() => {
    let active = true;
    const checkAutoBackup = () => {
      void runEveningAutoBackupIfDue().then((result) => {
        if (active && result.ran) {
          toast?.showToast({ message: t('googleDriveAutoBackupSuccess'), tone: 'success' });
        }
      });
    };

    checkAutoBackup();
    const interval = setInterval(checkAutoBackup, 15 * 60 * 1000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkAutoBackup();
    });

    return () => {
      active = false;
      clearInterval(interval);
      sub.remove();
    };
  }, [t, toast]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.colorScheme = scheme;
    document.body.style.backgroundColor = c.bg;

    let pageTitle = '';
    if (pathname === '/') {
      document.title = 'MyCustomers — Offline Customer, Sales, Stock & LIC App';
      return;
    }
    if (pathname === '/areas') pageTitle = t('tabAreas');
    else if (pathname === '/today') pageTitle = t('tabToday');
    else if (pathname === '/business') pageTitle = t('tabBusiness');
    else if (pathname === '/sales') pageTitle = t('tabSales');
    else if (pathname === '/stock') pageTitle = t('tabStock');
    else if (pathname === '/lic') pageTitle = t('tabLic');
    else if (pathname === '/contacts') pageTitle = t('tabContacts');
    else if (pathname === '/settings') pageTitle = t('stackTitleSettings');
    else if (pathname === '/manage-areas') pageTitle = t('stackTitleManageAreas');
    else if (pathname === '/manage-categories') pageTitle = t('stackTitleManageCategories');
    else if (pathname === '/find-duplicates') pageTitle = t('stackTitleDuplicates');
    else if (pathname === '/privacy') pageTitle = t('stackTitlePrivacy');
    else if (pathname === '/import') pageTitle = t('stackTitleImportCustomers');
    else if (pathname === '/import-business') pageTitle = t('stackTitleImportBusiness');
    else if (pathname === '/import-lic') pageTitle = t('stackTitleImportLic');
    else if (pathname.startsWith('/customer/form')) pageTitle = t('stackTitleCustomerForm');
    else if (pathname.startsWith('/customer/')) pageTitle = t('stackTitleCustomerDetail');
    else if (pathname.startsWith('/business/form')) pageTitle = t('stackTitleBusinessForm');
    else if (pathname.startsWith('/business/')) pageTitle = t('stackTitleBusinessDetail');
    else if (pathname.startsWith('/lic/form')) pageTitle = t('stackTitleLicForm');
    else if (pathname.startsWith('/lic/payment')) pageTitle = t('stackTitleLicPayment');
    else if (pathname.startsWith('/lic/')) pageTitle = t('stackTitleLicDetail');
    else if (pathname.startsWith('/product/form')) pageTitle = t('stackTitleProductForm');
    else if (pathname.startsWith('/product/payment')) pageTitle = t('stackTitleProductPayment');
    else if (pathname.startsWith('/product/')) pageTitle = t('stackTitleProductDetail');
    else if (pathname.startsWith('/stock/form')) pageTitle = t('stackTitleStockForm');
    else if (pathname.startsWith('/stock/')) pageTitle = t('stackTitleStockDetail');

    document.title = pageTitle ? `${pageTitle} — MyCustomers` : 'MyCustomers';
  }, [scheme, c.bg, pathname, t]);

  return (
    <NavigationThemeProvider value={getNavigationTheme(scheme)}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AppErrorBoundary scheme={scheme} title={t('somethingWentWrong')} retryLabel={t('retry')}>
        <Stack
          screenOptions={{
            headerTitle: renderHeaderTitle,
            headerStyle: { backgroundColor: c.surface },
            headerTintColor: c.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: c.bg },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="customer/[id]" options={{ title: t('stackTitleCustomerDetail') }} />
          <Stack.Screen
            name="customer/form"
            options={{ presentation: 'modal', title: t('stackTitleCustomerForm') }}
          />
          <Stack.Screen name="settings" options={{ title: t('stackTitleSettings') }} />
          <Stack.Screen name="import" options={{ title: t('stackTitleImportCustomers') }} />
          <Stack.Screen name="import-business" options={{ title: t('stackTitleImportBusiness') }} />
          <Stack.Screen name="import-lic" options={{ title: t('stackTitleImportLic') }} />
          <Stack.Screen name="manage-areas" options={{ title: t('stackTitleManageAreas') }} />
          <Stack.Screen name="manage-categories" options={{ title: t('stackTitleManageCategories') }} />
          <Stack.Screen name="find-duplicates" options={{ title: t('stackTitleDuplicates') }} />
          <Stack.Screen name="privacy" options={{ title: t('stackTitlePrivacy') }} />
          <Stack.Screen name="business/[id]" options={{ title: t('stackTitleBusinessDetail') }} />
          <Stack.Screen
            name="business/form"
            options={{ presentation: 'modal', title: t('stackTitleBusinessForm') }}
          />
          <Stack.Screen name="lic/[id]" options={{ title: t('stackTitleLicDetail') }} />
          <Stack.Screen
            name="lic/form"
            options={{ presentation: 'modal', title: t('stackTitleLicForm') }}
          />
          <Stack.Screen
            name="lic/payment"
            options={{ presentation: 'modal', title: t('stackTitleLicPayment') }}
          />
          <Stack.Screen name="product/[id]" options={{ title: t('stackTitleProductDetail') }} />
          <Stack.Screen
            name="product/form"
            options={{ presentation: 'modal', title: t('stackTitleProductForm') }}
          />
          <Stack.Screen
            name="product/payment"
            options={{ presentation: 'modal', title: t('stackTitleProductPayment') }}
          />
          <Stack.Screen name="stock/[id]" options={{ title: t('stackTitleStockDetail') }} />
          <Stack.Screen
            name="stock/form"
            options={{ presentation: 'modal', title: t('stackTitleStockForm') }}
          />
        </Stack>
      </AppErrorBoundary>
    </NavigationThemeProvider>
  );
}

const styles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing['2xl'],
    gap: spacing.sm,
  },
  errorIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  errorTitle: {
    ...typography.sectionTitle,
    textAlign: 'center',
  },
  errorMessage: {
    ...typography.body,
    textAlign: 'center',
    maxWidth: 320,
  },
  retryBtn: {
    marginTop: spacing.md,
  },
});
