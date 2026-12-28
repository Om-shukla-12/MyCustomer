import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { Fab } from '@/components/Fab';
import { LicCustomerRow } from '@/components/LicCustomerRow';
import { SearchInput } from '@/components/SearchInput';
import { EmptyState, ErrorBanner, LoadingState, useToast } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { exportAndShareCsv } from '@/lib/core/shareCsv';
import { licCustomersToCsv } from '@/lib/licCsv';
import {
  getAllLicCustomersForExport,
  getLicCustomers,
  type LicCustomerListItem,
} from '@/lib/licQueries';

export default function LicScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LicCustomerListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const mountedRef = useRef(true);
  const reqIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      reqIdRef.current += 1;
    };
  }, []);

  const loadLic = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const id = ++reqIdRef.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const result = await getLicCustomers(query);
        if (mountedRef.current && id === reqIdRef.current) {
          setItems(result);
          hasLoadedRef.current = true;
        }
      } catch (err) {
        if (mountedRef.current && id === reqIdRef.current) {
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      } finally {
        if (mountedRef.current && id === reqIdRef.current) {
          if (mode === 'initial') setLoading(false);
          if (mode === 'refresh') setRefreshing(false);
        }
      }
    },
    [query]
  );

  useFocusEffect(
    useCallback(() => {
      void loadLic(hasLoadedRef.current ? 'silent' : 'initial');
    }, [loadLic])
  );

  const handleExport = async () => {
    try {
      const all = await getAllLicCustomersForExport();
      if (all.length === 0) {
        showToast({ message: t('noLicToExport') });
        return;
      }
      const csv = licCustomersToCsv(all);
      const dateStr = new Date().toISOString().slice(0, 10);
      await exportAndShareCsv(`lic_backup_${dateStr}.csv`, csv, t('exportToCsv'));
    } catch (err) {
      console.warn('LIC export failed:', err);
      showToast({ message: t('exportLicFailed'), tone: 'danger' });
    }
  };

  const isFiltered = Boolean(query.trim());

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <SearchInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('searchLicPlaceholder')}
        clearAccessibilityLabel={t('cancel')}
      />

      {error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void loadLic('initial')}
          />
        </View>
      ) : null}

      {loading && !hasLoadedRef.current ? (
        <LoadingState message={t('loading')} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[
            styles.listContent,
            items.length === 0 && styles.emptyContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadLic('refresh')}
              tintColor={c.accent}
              colors={[c.accent]}
            />
          }
          renderItem={({ item }) => (
            <LicCustomerRow
              item={item}
              onPress={() =>
                router.push({ pathname: '/lic/[id]', params: { id: String(item.id) } })
              }
            />
          )}
          ListEmptyComponent={
            !error ? (
              <EmptyState
                icon="shield-checkmark-outline"
                title={t(isFiltered ? 'noLicFound' : 'noLicYet')}
                actionLabel={isFiltered ? undefined : t('addLicTitle')}
                actionIcon={isFiltered ? undefined : 'person-add-outline'}
                onAction={isFiltered ? undefined : () => router.push('/lic/form')}
              />
            ) : null
          }
        />
      )}

      <Fab
        accessibilityLabel={t('addLicTitle')}
        actions={[
          {
            key: 'add',
            label: t('addLicTitle'),
            icon: 'person-add-outline',
            onPress: () => router.push('/lic/form'),
          },
          {
            key: 'export',
            label: t('exportToCsv'),
            icon: 'download-outline',
            onPress: () => void handleExport(),
          },
          {
            key: 'import',
            label: t('importFromCsv'),
            icon: 'cloud-upload-outline',
            onPress: () => router.push('/import-lic'),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  errorWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  listContent: {
    paddingBottom: 96,
  },
  emptyContent: {
    flexGrow: 1,
  },
});
