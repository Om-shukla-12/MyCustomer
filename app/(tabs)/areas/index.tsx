import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { AreaCard } from '@/components/AreaCard';
import { AreaRow } from '@/components/AreaRow';
import { Fab } from '@/components/Fab';
import { SearchInput } from '@/components/SearchInput';
import { Chip, EmptyState, ErrorBanner, LoadingState } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing, tabularNums, typography } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { getAreasWithCounts, type AreaWithCount } from '@/lib/queries';
import { getSetting, setSetting } from '@/lib/settings';

const VIEW_MODE_KEY = 'areasViewMode';
type ViewMode = 'grid' | 'list';

export default function AreasScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();
  const [areas, setAreas] = useState<AreaWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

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

  const loadAreas = useCallback(async (mode: 'initial' | 'refresh' | 'silent') => {
    const id = ++reqIdRef.current;
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    setError(null);
    try {
      const result = await getAreasWithCounts();
      if (mountedRef.current && id === reqIdRef.current) {
        setAreas(result);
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
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadAreas(hasLoadedRef.current ? 'silent' : 'initial');
    }, [loadAreas])
  );

  useEffect(() => {
    let cancelled = false;
    getSetting(VIEW_MODE_KEY)
      .then((v) => {
        if (!cancelled && (v === 'list' || v === 'grid')) setViewMode(v);
      })
      .catch((err) => console.warn('Failed to load areasViewMode:', err));
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSetViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    setSetting(VIEW_MODE_KEY, mode).catch((err) =>
      console.warn('Failed to save areasViewMode:', err)
    );
  };

  const withCustomers = useMemo(() => areas.filter((a) => a.count > 0), [areas]);
  const totalCustomers = useMemo(
    () => withCustomers.reduce((sum, a) => sum + a.count, 0),
    [withCustomers]
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return withCustomers;
    return withCustomers.filter(
      (a) => a.name.toLowerCase().includes(q) || a.nameGu?.toLowerCase().includes(q)
    );
  }, [withCustomers, query]);

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <SearchInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('searchAreasPlaceholder')}
        clearAccessibilityLabel={t('cancel')}
      />

      <View style={styles.controlsRow}>
        <View style={styles.viewToggleRow}>
          <Chip
            label={t('gridView')}
            selected={viewMode === 'grid'}
            onPress={() => handleSetViewMode('grid')}
            accessibilityLabel={t('gridView')}
          />
          <Chip
            label={t('listView')}
            selected={viewMode === 'list'}
            onPress={() => handleSetViewMode('list')}
            accessibilityLabel={t('listView')}
          />
        </View>
        {totalCustomers > 0 ? (
          <Text style={[styles.totalText, tabularNums, { color: c.textMuted }]}>
            {totalCustomers}{' '}
            {totalCustomers === 1 ? t('customerCountOne') : t('customerCountMany')}
          </Text>
        ) : null}
      </View>

      {error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void loadAreas('initial')}
          />
        </View>
      ) : null}

      {loading && !hasLoadedRef.current ? (
        <LoadingState message={t('loading')} />
      ) : (
        <FlatList
          key={viewMode}
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          numColumns={viewMode === 'grid' ? 2 : 1}
          columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
          contentContainerStyle={[
            viewMode === 'grid' ? styles.gridContent : styles.listContent,
            filtered.length === 0 && styles.emptyContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadAreas('refresh')}
              tintColor={c.accent}
              colors={[c.accent]}
            />
          }
          renderItem={({ item }) =>
            viewMode === 'grid' ? (
              <AreaCard
                area={item}
                onPress={() => router.push({ pathname: '/areas/[name]', params: { name: item.name } })}
              />
            ) : (
              <AreaRow
                area={item}
                onPress={() => router.push({ pathname: '/areas/[name]', params: { name: item.name } })}
              />
            )
          }
          ListEmptyComponent={
            !error ? (
              <EmptyState
                icon="map-outline"
                title={query.trim() ? t('noCustomersFound') : t('noAreasYet')}
                actionLabel={query.trim() ? undefined : t('addCustomerLabel')}
                actionIcon={query.trim() ? undefined : 'person-add-outline'}
                onAction={query.trim() ? undefined : () => router.push('/customer/form')}
              />
            ) : null
          }
        />
      )}
      <Fab />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm + 2,
    gap: spacing.sm,
  },
  viewToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  totalText: {
    ...typography.caption,
    fontWeight: '600',
  },
  errorWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  gridContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: 96,
  },
  listContent: {
    paddingBottom: 96,
  },
  emptyContent: {
    flexGrow: 1,
  },
  gridRow: {
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.sm + 2,
  },
});
