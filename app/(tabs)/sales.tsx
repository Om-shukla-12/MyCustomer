import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { Fab } from '@/components/Fab';
import { ProductRow } from '@/components/ProductRow';
import { SearchInput } from '@/components/SearchInput';
import { StockRow } from '@/components/StockRow';
import {
  Chip,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SegmentedControl,
  type ChipTone,
} from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  getFollowUpProducts,
  getProducts,
  getStockItems,
  type FollowUpBucket,
  type ProductListItem,
  type StockListItem,
} from '@/lib/salesQueries';

type Segment = 'sales' | 'stock';
type FollowUpFilter = 'all' | FollowUpBucket;

export default function SalesScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();

  const [segment, setSegment] = useState<Segment>('sales');
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FollowUpFilter>('all');

  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [stockItems, setStockItems] = useState<StockListItem[]>([]);
  const [salesCount, setSalesCount] = useState<number>(0);
  const [stockCount, setStockCount] = useState<number>(0);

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

  const loadData = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const id = ++reqIdRef.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const [allSales, bucketSales, allStock] = await Promise.all([
          getProducts(query),
          filterMode === 'all' ? Promise.resolve(null) : getFollowUpProducts(filterMode),
          getStockItems(query),
        ]);
        if (mountedRef.current && id === reqIdRef.current) {
          const trimmed = query.trim().toLowerCase();
          const filteredBucket =
            bucketSales && trimmed
              ? bucketSales.filter(
                  (p) =>
                    p.productName.toLowerCase().includes(trimmed) ||
                    p.modelNumber.toLowerCase().includes(trimmed) ||
                    p.serialNumber.toLowerCase().includes(trimmed) ||
                    p.customerName.toLowerCase().includes(trimmed) ||
                    p.primaryMobile.toLowerCase().includes(trimmed)
                )
              : bucketSales;

          setProducts(filteredBucket ?? allSales);
          setStockItems(allStock);
          if (!trimmed) {
            setSalesCount(allSales.length);
            setStockCount(allStock.length);
          }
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
    [query, filterMode]
  );

  useFocusEffect(
    useCallback(() => {
      void loadData(hasLoadedRef.current ? 'silent' : 'initial');
    }, [loadData])
  );

  const followUpFilters: { key: FollowUpFilter; label: string; tone: ChipTone }[] = useMemo(
    () => [
      { key: 'all', label: t('tabSales'), tone: 'accent' },
      { key: 'overdue', label: t('followUpOverdue'), tone: 'danger' },
      { key: 'today', label: t('followUpToday'), tone: 'warning' },
      { key: 'upcoming', label: t('followUpUpcoming'), tone: 'accent' },
    ],
    [t]
  );

  const isFiltered = Boolean(query.trim()) || (segment === 'sales' && filterMode !== 'all');

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <View style={styles.segmentWrap}>
        <SegmentedControl<Segment>
          value={segment}
          onChange={setSegment}
          accessibilityLabel={t('salesTitle')}
          options={[
            { value: 'sales', label: t('tabSales'), count: salesCount },
            { value: 'stock', label: t('tabStock'), count: stockCount },
          ]}
        />
      </View>

      <SearchInput
        value={query}
        onChangeText={setQuery}
        placeholder={
          segment === 'sales' ? t('searchSalesPlaceholder') : t('searchStockPlaceholder')
        }
        clearAccessibilityLabel={t('cancel')}
      />

      {segment === 'sales' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
          contentContainerStyle={styles.filterRow}
        >
          {followUpFilters.map((filter) => (
            <Chip
              key={filter.key}
              label={filter.label}
              tone={filter.tone}
              selected={filterMode === filter.key}
              onPress={() => setFilterMode(filter.key)}
            />
          ))}
        </ScrollView>
      ) : null}

      {error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void loadData('initial')}
          />
        </View>
      ) : null}

      {loading && !hasLoadedRef.current ? (
        <LoadingState message={t('loading')} />
      ) : segment === 'sales' ? (
        <FlatList
          key="sales-list"
          data={products}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[
            styles.listContent,
            products.length === 0 && styles.emptyContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadData('refresh')}
              tintColor={c.accent}
              colors={[c.accent]}
            />
          }
          renderItem={({ item }) => (
            <ProductRow
              item={item}
              onPress={() =>
                router.push({ pathname: '/product/[id]', params: { id: String(item.id) } })
              }
            />
          )}
          ListEmptyComponent={
            !error ? (
              <EmptyState
                icon="cube-outline"
                title={t(isFiltered ? 'noProductsFound' : 'noProductsYet')}
                actionLabel={isFiltered ? undefined : t('addProductTitle')}
                actionIcon={isFiltered ? undefined : 'add-circle-outline'}
                onAction={isFiltered ? undefined : () => router.push('/product/form')}
              />
            ) : null
          }
        />
      ) : (
        <FlatList
          key="stock-list"
          data={stockItems}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[
            styles.listContent,
            stockItems.length === 0 && styles.emptyContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadData('refresh')}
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
                title={t(query.trim() ? 'noStockFound' : 'noStockYet')}
                actionLabel={query.trim() ? undefined : t('addStockTitle')}
                actionIcon={query.trim() ? undefined : 'add-circle-outline'}
                onAction={query.trim() ? undefined : () => router.push('/stock/form')}
              />
            ) : null
          }
        />
      )}

      {segment === 'sales' ? (
        <Fab
          accessibilityLabel={t('addProductTitle')}
          actions={[
            {
              key: 'sale',
              label: t('addProductTitle'),
              icon: 'cube-outline',
              onPress: () => router.push('/product/form'),
            },
            {
              key: 'stock',
              label: t('addStockTitle'),
              icon: 'archive-outline',
              onPress: () => router.push('/stock/form'),
            },
          ]}
        />
      ) : (
        <Fab href="/stock/form" accessibilityLabel={t('addStockTitle')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  segmentWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  chipScroll: { flexGrow: 0 },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm + 2,
  },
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
