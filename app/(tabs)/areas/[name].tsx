import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { CustomerRow } from '@/components/CustomerRow';
import { EmptyState, ErrorBanner, IconButton, LoadingState, useToast } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { hitTarget, spacing, typography } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { useConfirmDeleteWithUndo } from '@/hooks/useConfirmDeleteWithUndo';
import { useSelection } from '@/hooks/useSelection';
import { getAreaDisplayName } from '@/lib/areaDisplay';
import { todayDateKey } from '@/lib/date';
import {
  bulkRestoreCustomers,
  bulkSoftDeleteCustomers,
  getAreaByName,
  getCustomersByArea,
  getCustomersByIds,
  type CustomerListItem,
} from '@/lib/queries';
import { shareCustomers } from '@/lib/share';
import { getTodayVisitCustomerIds, toggleTodayVisit } from '@/lib/todayVisits';

function decodeAreaName(raw: string | undefined): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export default function AreaDetailScreen() {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirmDeleteWithUndo(showToast);
  const router = useRouter();
  const { name } = useLocalSearchParams<{ name: string }>();
  const areaName = decodeAreaName(name);

  const [customers, setCustomers] = useState<CustomerListItem[]>([]);
  const [areaNameGu, setAreaNameGu] = useState<string | null>(null);
  const [todayIds, setTodayIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const selection = useSelection();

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

  const loadAreaData = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      if (!areaName) {
        setLoading(false);
        return;
      }
      const id = ++reqIdRef.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const [customerRows, area, todaySet] = await Promise.all([
          getCustomersByArea(areaName),
          getAreaByName(areaName),
          getTodayVisitCustomerIds(todayDateKey()),
        ]);
        if (mountedRef.current && id === reqIdRef.current) {
          setCustomers(customerRows);
          setAreaNameGu(area?.nameGu ?? null);
          setTodayIds(todaySet);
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
    [areaName]
  );

  useFocusEffect(
    useCallback(() => {
      void loadAreaData(hasLoadedRef.current ? 'silent' : 'initial');
    }, [loadAreaData])
  );

  const handleToggleToday = async (customerId: number) => {
    try {
      await toggleTodayVisit(customerId, todayDateKey());
      const updated = await getTodayVisitCustomerIds(todayDateKey());
      if (mountedRef.current) setTodayIds(updated);
    } catch (err) {
      console.warn('Failed to toggle today visit:', err);
      showToast({ message: t('actionFailed'), tone: 'danger' });
    }
  };

  const displayTitle = getAreaDisplayName({ name: areaName, nameGu: areaNameGu }, lang);

  const handleShare = async () => {
    try {
      const selected = await getCustomersByIds([...selection.selectedIds]);
      await shareCustomers(selected, t);
    } catch (err) {
      console.warn('Failed to share customers:', err);
      showToast({ message: t('actionFailed'), tone: 'danger' });
    }
  };

  const handleDelete = () => {
    const ids = [...selection.selectedIds];
    if (ids.length === 0) return;
    confirmDelete({
      title: t('deleteSelectedConfirmTitle', { count: String(ids.length) }),
      message: t('deleteSelectedConfirmMessage'),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      deletedMessage: t('customersDeleted', { count: String(ids.length) }),
      undoLabel: t('undo'),
      okLabel: t('ok'),
      onDelete: async () => {
        await bulkSoftDeleteCustomers(ids);
        selection.exit();
        await loadAreaData('silent');
      },
      onUndo: async () => {
        await bulkRestoreCustomers(ids);
        await loadAreaData('silent');
      },
      onError: () => {
        showToast({ message: t('actionFailed'), tone: 'danger' });
      },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <Stack.Screen
        options={{
          title: selection.selectionMode
            ? t('selectedCount', { count: String(selection.count) })
            : displayTitle,
          headerLeft: selection.selectionMode
            ? () => (
                <IconButton
                  icon="close"
                  size={22}
                  visualSize={40}
                  accessibilityLabel={t('cancel')}
                  onPress={selection.exit}
                  style={styles.headerLeftBtn}
                />
              )
            : undefined,
          headerRight: () =>
            selection.selectionMode ? (
              selection.count > 0 ? (
                <View style={styles.headerActions}>
                  <IconButton
                    icon="share-outline"
                    size={22}
                    visualSize={40}
                    accessibilityLabel={t('shareSelected')}
                    onPress={() => void handleShare()}
                  />
                  <IconButton
                    icon="trash-outline"
                    size={22}
                    visualSize={40}
                    tone="danger"
                    accessibilityLabel={t('deleteSelected')}
                    onPress={handleDelete}
                  />
                </View>
              ) : null
            ) : (
              <Pressable
                onPress={selection.enter}
                accessibilityRole="button"
                accessibilityLabel={t('selectAction')}
                style={({ pressed }) => [styles.selectBtn, pressed && { opacity: 0.7 }]}
              >
                <Text style={[styles.selectBtnText, { color: c.accent }]}>{t('selectAction')}</Text>
              </Pressable>
            ),
        }}
      />

      {error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void loadAreaData('initial')}
          />
        </View>
      ) : null}

      {loading && !hasLoadedRef.current ? (
        <LoadingState message={t('loading')} />
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[
            styles.listContent,
            customers.length === 0 && styles.emptyContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadAreaData('refresh')}
              tintColor={c.accent}
              colors={[c.accent]}
            />
          }
          renderItem={({ item }) => (
            <CustomerRow
              customer={item}
              selectionMode={selection.selectionMode}
              selected={selection.selectedIds.has(item.id)}
              addedToToday={todayIds.has(item.id)}
              onToggleToday={() => void handleToggleToday(item.id)}
              onPress={() =>
                selection.selectionMode
                  ? selection.toggle(item.id)
                  : router.push({ pathname: '/customer/[id]', params: { id: String(item.id) } })
              }
            />
          )}
          ListEmptyComponent={
            !error ? (
              <EmptyState
                icon="people-outline"
                title={t('noCustomersInArea')}
                actionLabel={t('addCustomerLabel')}
                actionIcon="person-add-outline"
                onAction={() => router.push('/customer/form')}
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
  errorWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  listContent: {
    paddingBottom: spacing['2xl'],
  },
  emptyContent: {
    flexGrow: 1,
  },
  headerLeftBtn: {
    marginLeft: -spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  selectBtn: {
    minHeight: hitTarget,
    minWidth: hitTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  selectBtnText: {
    ...typography.body,
    fontWeight: '600',
  },
});
