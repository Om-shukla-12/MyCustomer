import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { Fab } from '@/components/Fab';
import { SearchInput } from '@/components/SearchInput';
import { StockRow } from '@/components/StockRow';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { getStockItems, type StockListItem } from '@/lib/salesQueries';

export default function StockScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<StockListItem[]>([]);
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

  const loadStock = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const id = ++reqIdRef.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const result = await getStockItems(query);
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
      void loadStock(hasLoadedRef.current ? 'silent' : 'initial');
    }, [loadStock])
  );

  const isFiltered = Boolean(query.trim());

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <SearchInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('searchStockPlaceholder')}
        clearAccessibilityLabel={t('cancel')}
      />

      {error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void loadStock('initial')}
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
              onRefresh={() => void loadStock('refresh')}
              tintColor={c.accent}
              colors={[c.accent]}
            />
          }
          renderItem={({ item }) => (
            <StockRow
              item={item}
              onPress={() =>
                router.push({ pathname: '/stock/[id]', params: { id: String(item.id) } })
              }
            />
          )}
          ListEmptyComponent={
            !error ? (
              <EmptyState
                icon="archive-outline"
                title={t(isFiltered ? 'noStockFound' : 'noStockYet')}
                actionLabel={isFiltered ? undefined : t('addStockTitle')}
                actionIcon={isFiltered ? undefined : 'add-circle-outline'}
                onAction={isFiltered ? undefined : () => router.push('/stock/form')}
              />
            ) : null
          }
        />
      )}
      <Fab href="/stock/form" accessibilityLabel={t('addStockTitle')} />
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
