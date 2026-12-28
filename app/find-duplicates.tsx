import { useCallback, useRef } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';

import {
  EmptyState,
  ErrorBanner,
  IconButton,
  ListRow,
  LoadingState,
  SectionCard,
  useOptionalToast,
} from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAsyncQuery } from '@/hooks/useAsyncQuery';
import { useConfirmDeleteWithUndo } from '@/hooks/useConfirmDeleteWithUndo';
import { restoreBusinessContact, softDeleteBusinessContact } from '@/lib/businessQueries';
import { formatDateDisplay } from '@/lib/date';
import {
  findDuplicateBusinessContacts,
  findDuplicateCustomers,
  type DuplicateGroup,
} from '@/lib/duplicates';
import { formatPhoneDisplay } from '@/lib/phone';
import { restoreCustomer, softDeleteCustomer } from '@/lib/queries';

type DuplicateData = {
  customers: DuplicateGroup[];
  business: DuplicateGroup[];
};

function DuplicateGroupCard({
  group,
  onPressItem,
  onDelete,
}: {
  group: DuplicateGroup;
  onPressItem: (id: number) => void;
  onDelete: (id: number, name: string) => void;
}) {
  const { t, lang } = useLanguage();
  const locale = lang === 'gu' ? 'gu-IN' : 'en-IN';
  const countLabel = t('duplicateGroupCount', { count: String(group.items.length) });
  const headerTitle = `${formatPhoneDisplay(group.phoneNumber)} · ${countLabel}`;

  return (
    <SectionCard title={headerTitle}>
      {group.items.map((item, idx) => (
        <ListRow
          key={item.id}
          title={item.name}
          subtitle={`${item.subtitle} · ${formatDateDisplay(new Date(item.createdAt), locale)}`}
          showDivider={idx < group.items.length - 1}
          onPress={() => onPressItem(item.id)}
          trailing={
            <IconButton
              icon="trash-outline"
              tone="danger"
              size={18}
              accessibilityLabel={`${t('delete')} ${item.name}`}
              onPress={() => onDelete(item.id, item.name)}
            />
          }
        />
      ))}
    </SectionCard>
  );
}

export default function FindDuplicatesScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();
  const toast = useOptionalToast();
  const { confirmDelete } = useConfirmDeleteWithUndo(toast?.showToast);
  const isFirstFocus = useRef(true);

  const loadDuplicates = useCallback(async (): Promise<DuplicateData> => {
    const [customers, business] = await Promise.all([
      findDuplicateCustomers(),
      findDuplicateBusinessContacts(),
    ]);
    return { customers, business };
  }, []);

  const { data, loading, refreshing, error, reload, refresh } = useAsyncQuery<DuplicateData>(
    loadDuplicates,
    [],
    { initialData: { customers: [], business: [] } }
  );

  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      void reload();
    }, [reload])
  );

  const handleDeleteCustomer = useCallback(
    (id: number, name: string) => {
      confirmDelete({
        title: t('deleteConfirmTitle'),
        message: t('deleteConfirmMessage', { name }),
        confirmLabel: t('delete'),
        cancelLabel: t('cancel'),
        deletedTitle: t('customerDeleted'),
        deletedMessage: t('customerDeleted'),
        undoLabel: t('undo'),
        okLabel: t('ok'),
        onDelete: async () => {
          await softDeleteCustomer(id);
          await reload();
        },
        onUndo: async () => {
          await restoreCustomer(id);
          await reload();
        },
        onError: () => {
          toast?.showToast({ message: t('actionFailed'), tone: 'danger' });
        },
      });
    },
    [confirmDelete, reload, t, toast]
  );

  const handleDeleteBusiness = useCallback(
    (id: number, name: string) => {
      confirmDelete({
        title: t('deleteBusinessContactConfirmTitle'),
        message: t('deleteBusinessContactConfirmMessage', { name }),
        confirmLabel: t('delete'),
        cancelLabel: t('cancel'),
        deletedTitle: t('businessContactDeleted'),
        deletedMessage: t('businessContactDeleted'),
        undoLabel: t('undo'),
        okLabel: t('ok'),
        onDelete: async () => {
          await softDeleteBusinessContact(id);
          await reload();
        },
        onUndo: async () => {
          await restoreBusinessContact(id);
          await reload();
        },
        onError: () => {
          toast?.showToast({ message: t('actionFailed'), tone: 'danger' });
        },
      });
    },
    [confirmDelete, reload, t, toast]
  );

  const totalGroups = data.customers.length + data.business.length;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: c.bg }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={c.accent} />
      }
    >
      <Stack.Screen options={{ title: t('stackTitleDuplicates') }} />

      <View style={styles.inner}>
        {error ? (
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void reload()}
          />
        ) : null}

        {loading && totalGroups === 0 ? (
          <LoadingState message={t('loading')} />
        ) : totalGroups === 0 && !error ? (
          <EmptyState
            icon="checkmark-circle-outline"
            title={t('noDuplicatesFound')}
          />
        ) : (
          <>
            {data.customers.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionHeader, { color: c.textSecondary }]}>
                  {t('duplicateCustomers')}
                </Text>
                {data.customers.map((group) => (
                  <DuplicateGroupCard
                    key={`cust-${group.phoneNumber}`}
                    group={group}
                    onPressItem={(id) =>
                      router.push({ pathname: '/customer/[id]', params: { id: String(id) } })
                    }
                    onDelete={handleDeleteCustomer}
                  />
                ))}
              </View>
            ) : null}

            {data.business.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionHeader, { color: c.textSecondary }]}>
                  {t('duplicateBusinessContacts')}
                </Text>
                {data.business.map((group) => (
                  <DuplicateGroupCard
                    key={`biz-${group.phoneNumber}`}
                    group={group}
                    onPressItem={(id) =>
                      router.push({ pathname: '/business/[id]', params: { id: String(id) } })
                    }
                    onDelete={handleDeleteBusiness}
                  />
                ))}
              </View>
            ) : null}
          </>
        )}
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
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    ...typography.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    paddingHorizontal: spacing.xs,
  },
});
