import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { SearchInput } from '@/components/SearchInput';
import { TodayVisitRow } from '@/components/TodayVisitRow';
import { EmptyState, ErrorBanner, LoadingState, useToast } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing, tabularNums, typography } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { todayDateKey } from '@/lib/date';
import {
  getTodayVisits,
  removeTodayVisit,
  reorderTodayVisit,
  updateTodayVisitStatus,
  type TodayVisitItem,
} from '@/lib/todayVisits';

export default function TodayScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [visits, setVisits] = useState<TodayVisitItem[]>([]);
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

  const loadVisits = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const id = ++reqIdRef.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const result = await getTodayVisits(todayDateKey(), query);
        if (mountedRef.current && id === reqIdRef.current) {
          setVisits(result);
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
      void loadVisits(hasLoadedRef.current ? 'silent' : 'initial');
    }, [loadVisits])
  );

  const runMutation = async (fn: () => Promise<void>) => {
    try {
      await fn();
      await loadVisits('silent');
    } catch (err) {
      console.warn('Today visit mutation failed:', err);
      showToast({ message: t('actionFailed'), tone: 'danger' });
    }
  };

  const pendingCount = visits.filter((v) => v.status === 'pending').length;

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <SearchInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('searchTodayPlaceholder')}
        clearAccessibilityLabel={t('cancel')}
      />

      {visits.length > 0 ? (
        <Text style={[styles.summary, tabularNums, { color: c.textSecondary }]}>
          {t('pendingCountSummary', { count: String(pendingCount) })}
        </Text>
      ) : null}

      {error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void loadVisits('initial')}
          />
        </View>
      ) : null}

      {loading && !hasLoadedRef.current ? (
        <LoadingState message={t('loading')} />
      ) : (
        <FlatList
          data={visits}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[
            styles.listContent,
            visits.length === 0 && styles.emptyContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadVisits('refresh')}
              tintColor={c.accent}
              colors={[c.accent]}
            />
          }
          renderItem={({ item, index }) => (
            <TodayVisitRow
              item={item}
              onPress={() =>
                router.push({ pathname: '/customer/[id]', params: { id: String(item.customerId) } })
              }
              onToggleStatus={() =>
                void runMutation(() =>
                  updateTodayVisitStatus(item.id, item.status === 'done' ? 'pending' : 'done')
                )
              }
              onRemove={() => void runMutation(() => removeTodayVisit(item.id))}
              onMoveUp={() =>
                void runMutation(() => reorderTodayVisit(todayDateKey(), item.id, 'up'))
              }
              onMoveDown={() =>
                void runMutation(() => reorderTodayVisit(todayDateKey(), item.id, 'down'))
              }
              canMoveUp={index > 0}
              canMoveDown={index < visits.length - 1}
            />
          )}
          ListEmptyComponent={
            !error ? (
              <EmptyState
                icon="calendar-outline"
                title={query.trim() ? t('noCustomersFound') : t('noVisitsToday')}
                actionLabel={query.trim() ? undefined : t('tabAreas')}
                actionIcon={query.trim() ? undefined : 'home-outline'}
                onAction={query.trim() ? undefined : () => router.push('/areas')}
              />
            ) : null
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  summary: {
    ...typography.meta,
    fontWeight: '600',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  errorWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  listContent: {
    paddingBottom: spacing['2xl'],
  },
  emptyContent: {
    flexGrow: 1,
  },
});
