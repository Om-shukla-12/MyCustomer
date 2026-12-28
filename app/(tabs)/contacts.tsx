import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';

import { CustomerRow } from '@/components/CustomerRow';
import { Fab } from '@/components/Fab';
import { SearchInput } from '@/components/SearchInput';
import {
  Button,
  EmptyState,
  ErrorBanner,
  IconButton,
  LoadingState,
  useToast,
} from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { elevation, hitTarget, radius, spacing, typography } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { useConfirmDeleteWithUndo } from '@/hooks/useConfirmDeleteWithUndo';
import { useSelection } from '@/hooks/useSelection';
import { formatDateDisplay, localDayRange, todayDateKey } from '@/lib/date';
import {
  bulkRestoreCustomers,
  bulkSoftDeleteCustomers,
  getCustomersByIds,
  searchCustomers,
  type CustomerListItem,
} from '@/lib/queries';
import { shareCustomers } from '@/lib/share';
import { getTodayVisitCustomerIds, toggleTodayVisit } from '@/lib/todayVisits';

export default function ContactsScreen() {
  const scheme = useColorScheme();
  const c = Colors[scheme];
  const { t, lang } = useLanguage();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirmDeleteWithUndo(showToast);
  const router = useRouter();
  const navigation = useNavigation();

  const [customers, setCustomers] = useState<CustomerListItem[]>([]);
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<Date | null>(null);
  const [iosPickerVisible, setIosPickerVisible] = useState(false);
  const [iosDraftDate, setIosDraftDate] = useState<Date>(new Date());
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

  const loadContacts = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const id = ++reqIdRef.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const [list, todaySet] = await Promise.all([
          searchCustomers(query, dateFilter ? localDayRange(dateFilter) : undefined),
          getTodayVisitCustomerIds(todayDateKey()),
        ]);
        if (mountedRef.current && id === reqIdRef.current) {
          setCustomers(list);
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
    [query, dateFilter]
  );

  useFocusEffect(
    useCallback(() => {
      void loadContacts(hasLoadedRef.current ? 'silent' : 'initial');
    }, [loadContacts])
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

  const openDatePicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: dateFilter ?? new Date(),
        mode: 'date',
        onValueChange: (_event, selectedDate) => {
          if (selectedDate) setDateFilter(selectedDate);
        },
      });
    } else if (Platform.OS === 'ios') {
      setIosDraftDate(dateFilter ?? new Date());
      setIosPickerVisible(true);
    }
  };

  const handleIosDateChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (selectedDate) setIosDraftDate(selectedDate);
  };

  const handleShare = useCallback(async () => {
    const ids = [...selection.selectedIds];
    if (ids.length === 0) return;
    try {
      const selected = await getCustomersByIds(ids);
      await shareCustomers(selected, t);
    } catch (err) {
      console.warn('Failed to share customers:', err);
      showToast({ message: t('actionFailed'), tone: 'danger' });
    }
  }, [selection.selectedIds, t, showToast]);

  const handleDelete = useCallback(() => {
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
        await loadContacts('silent');
      },
      onUndo: async () => {
        await bulkRestoreCustomers(ids);
        await loadContacts('silent');
      },
      onError: () => {
        showToast({ message: t('actionFailed'), tone: 'danger' });
      },
    });
  }, [selection.selectedIds, selection.exit, confirmDelete, t, loadContacts, showToast]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/areas');
    }
  }, [router]);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: selection.selectionMode
        ? t('selectedCount', { count: String(selection.count) })
        : t('tabContacts'),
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
        : () => (
            <IconButton
              icon="arrow-back"
              size={22}
              visualSize={40}
              accessibilityLabel={t('tabAreas')}
              onPress={handleBack}
              style={styles.headerLeftBtn}
            />
          ),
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
    });
  }, [
    navigation,
    selection.selectionMode,
    selection.count,
    selection.exit,
    selection.enter,
    handleShare,
    handleDelete,
    handleBack,
    c.accent,
    t,
  ]);

  const supportsDatePicker = Platform.OS === 'android' || Platform.OS === 'ios';
  const isFiltered = Boolean(query.trim()) || dateFilter !== null;

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <SearchInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('searchContactsPlaceholder')}
        clearAccessibilityLabel={t('cancel')}
      />

      {supportsDatePicker ? (
        <View style={styles.filterRow}>
          <Pressable
            onPress={openDatePicker}
            accessibilityRole="button"
            accessibilityLabel={t('filterByDateAdded')}
            hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
            style={({ pressed }) => [
              styles.filterChip,
              {
                borderColor: dateFilter ? c.accent : c.border,
                backgroundColor: dateFilter ? c.accentBg : c.surface,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons
              name="calendar-outline"
              size={15}
              color={dateFilter ? c.accent : c.textSecondary}
            />
            <Text
              style={[
                styles.filterLabel,
                { color: dateFilter ? c.accent : c.textSecondary, fontWeight: dateFilter ? '600' : '500' },
              ]}
            >
              {dateFilter
                ? formatDateDisplay(dateFilter, lang === 'gu' ? 'gu-IN' : 'en-IN')
                : t('filterByDateAdded')}
            </Text>
          </Pressable>
          {dateFilter ? (
            <IconButton
              icon="close-circle"
              size={20}
              visualSize={32}
              tone="muted"
              accessibilityLabel={t('clearDateFilter')}
              onPress={() => setDateFilter(null)}
            />
          ) : null}
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void loadContacts('initial')}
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
              onRefresh={() => void loadContacts('refresh')}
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
                title={t('noCustomersFound')}
                actionLabel={isFiltered ? undefined : t('addCustomerLabel')}
                actionIcon={isFiltered ? undefined : 'person-add-outline'}
                onAction={isFiltered ? undefined : () => router.push('/customer/form')}
              />
            ) : null
          }
        />
      )}

      {!selection.selectionMode ? <Fab /> : null}

      {Platform.OS === 'ios' ? (
        <Modal
          visible={iosPickerVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIosPickerVisible(false)}
        >
          <Pressable
            style={[styles.modalBackdrop, { backgroundColor: c.scrim }]}
            onPress={() => setIosPickerVisible(false)}
          >
            <Pressable
              style={[
                styles.modalCard,
                { backgroundColor: c.surface, borderColor: c.border },
                elevation(scheme, 'floating'),
              ]}
              onPress={() => {}}
            >
              <Text style={[styles.modalTitle, { color: c.text }]}>{t('filterByDateAdded')}</Text>
              <DateTimePicker
                value={iosDraftDate}
                mode="date"
                display="inline"
                onChange={handleIosDateChange}
                themeVariant={scheme}
              />
              <View style={styles.modalActions}>
                <Button
                  label={t('cancel')}
                  variant="ghost"
                  size="sm"
                  onPress={() => setIosPickerVisible(false)}
                />
                <Button
                  label={t('ok')}
                  variant="primary"
                  size="sm"
                  onPress={() => {
                    setDateFilter(iosDraftDate);
                    setIosPickerVisible(false);
                  }}
                />
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerLeftBtn: {
    marginLeft: spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginRight: spacing.xs,
  },
  selectBtn: {
    minHeight: hitTarget,
    minWidth: hitTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  selectBtnText: {
    ...typography.body,
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
  },
  filterLabel: {
    ...typography.meta,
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
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  modalTitle: {
    ...typography.sectionTitle,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
});
