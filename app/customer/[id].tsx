import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { CallButton } from '@/components/CallButton';
import { ProductRow } from '@/components/ProductRow';
import {
  Button,
  DetailHeader,
  EmptyState,
  ErrorBanner,
  IconButton,
  InfoRow,
  LoadingState,
  SectionCard,
  StatusBadge,
  useToast,
} from '@/components/ui';
import { getInitials } from '@/components/utils/initials';
import { useLanguage } from '@/contexts/LanguageContext';
import { useConfirmDeleteWithUndo } from '@/hooks/useConfirmDeleteWithUndo';
import { getAreaDisplayName } from '@/lib/areaDisplay';
import { todayDateKey } from '@/lib/date';
import { formatPhoneDisplay } from '@/lib/phone';
import { getCustomerById, restoreCustomer, softDeleteCustomer, type CustomerDetail } from '@/lib/queries';
import { getProductsByCustomerId, type ProductListItem } from '@/lib/salesQueries';
import { tagTranslationKey } from '@/lib/translations';
import { getTodayVisitCustomerIds, toggleTodayVisit } from '@/lib/todayVisits';

export default function CustomerDetailScreen() {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirmDeleteWithUndo(showToast);
  const { id } = useLocalSearchParams<{ id: string }>();
  const customerId = Number(id);
  const isValidId = Number.isInteger(customerId) && customerId > 0;

  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [addedToToday, setAddedToToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [togglingToday, setTogglingToday] = useState(false);
  const reqIdRef = useRef(0);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (!isValidId) {
        setCustomer(null);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      const reqId = ++reqIdRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const [detail, customerProducts, todayIds] = await Promise.all([
          getCustomerById(customerId),
          getProductsByCustomerId(customerId),
          getTodayVisitCustomerIds(todayDateKey()),
        ]);
        if (reqId !== reqIdRef.current) return;
        setCustomer(detail);
        setProducts(customerProducts);
        setAddedToToday(todayIds.has(customerId));
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        console.warn('Failed to load customer detail:', err);
        setError(t('loadFailed'));
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [customerId, isValidId, t]
  );

  useFocusEffect(
    useCallback(() => {
      void loadData(false);
      return () => {
        reqIdRef.current += 1;
      };
    }, [loadData])
  );

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/areas');
    }
  };

  const handleToggleToday = async () => {
    if (togglingToday) return;
    setTogglingToday(true);
    try {
      await toggleTodayVisit(customerId, todayDateKey());
      setAddedToToday((v) => !v);
    } catch (err) {
      console.warn('Failed to toggle today visit:', err);
      showToast({ message: t('actionFailed'), tone: 'danger' });
    } finally {
      setTogglingToday(false);
    }
  };

  const handleDelete = () => {
    if (!customer) return;
    confirmDelete({
      title: t('deleteConfirmTitle'),
      message: t('deleteConfirmMessage', { name: customer.name }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      deletedMessage: t('customerDeleted'),
      undoLabel: t('undo'),
      okLabel: t('ok'),
      onDelete: async () => {
        await softDeleteCustomer(customerId);
        setTimeout(() => handleGoBack(), 0);
      },
      onUndo: () => restoreCustomer(customerId),
      onError: () => {
        showToast({ message: t('actionFailed'), tone: 'danger' });
      },
    });
  };

  const tagLabel = (tagName: string) => {
    const key = tagTranslationKey(tagName);
    return key ? t(key) : tagName;
  };

  if (loading && !customer) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleCustomerDetail') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (error && !customer) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleCustomerDetail') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={error} retryLabel={t('retry')} onRetry={() => void loadData(false)} />
        </View>
      </View>
    );
  }

  if (!customer) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleCustomerDetail') }} />
        <EmptyState
          icon="person-outline"
          title={t('noCustomersFound')}
          actionLabel={t('goToHomeScreen')}
          onAction={handleGoBack}
        />
      </View>
    );
  }

  const areaLabel = getAreaDisplayName({ name: customer.areaName, nameGu: customer.areaNameGu }, lang);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: c.bg }]}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadData(true)}
          tintColor={c.accent}
          colors={[c.accent]}
        />
      }
    >
      <Stack.Screen
        options={{
          title: customer.name,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon={addedToToday ? 'calendar' : 'calendar-outline'}
                tone={addedToToday ? 'accent' : 'default'}
                visualSize={36}
                size={21}
                disabled={togglingToday}
                accessibilityLabel={t(addedToToday ? 'removeFromToday' : 'addToToday')}
                onPress={() => void handleToggleToday()}
              />
              <IconButton
                icon="cube-outline"
                visualSize={36}
                size={21}
                accessibilityLabel={t('addProductTitle')}
                onPress={() =>
                  router.push({ pathname: '/product/form', params: { customerId: String(customerId) } })
                }
              />
              <IconButton
                icon="create-outline"
                visualSize={36}
                size={21}
                accessibilityLabel={t('editCustomerTitle')}
                onPress={() =>
                  router.push({ pathname: '/customer/form', params: { id: String(customerId) } })
                }
              />
              <IconButton
                icon="trash-outline"
                tone="danger"
                visualSize={36}
                size={21}
                accessibilityLabel={t('delete')}
                onPress={handleDelete}
              />
            </View>
          ),
        }}
      />

      {error ? (
        <ErrorBanner message={error} retryLabel={t('retry')} onRetry={() => void loadData(false)} />
      ) : null}

      <DetailHeader
        title={customer.name}
        subtitle={areaLabel}
        initials={getInitials(customer.name)}
        badgeLabel={
          customer.customerSince
            ? `${t('customerSincePrefix')} ${customer.customerSince}`
            : addedToToday
              ? t('tabToday')
              : null
        }
        badgeTone={addedToToday ? 'accent' : 'neutral'}
        actions={
          <CallButton
            phoneNumber={customer.primaryMobile}
            size="lg"
            accessibilityLabel={`${t('call')} ${customer.name}`}
          />
        }
      />

      <SectionCard title={t('primary')}>
        <InfoRow
          label={t('primaryMobile')}
          value={formatPhoneDisplay(customer.primaryMobile)}
          tabular
          showDivider={customer.additionalContacts.length > 0}
        />
        {customer.additionalContacts.map((contact, idx) => (
          <InfoRow
            key={contact.id}
            label={
              contact.tagName === 'Other' && contact.customLabel
                ? contact.customLabel
                : tagLabel(contact.tagName)
            }
            value={formatPhoneDisplay(contact.phoneNumber)}
            tabular
            showDivider={idx < customer.additionalContacts.length - 1}
            trailing={
              <CallButton
                phoneNumber={contact.phoneNumber}
                accessibilityLabel={`${t('call')} ${tagLabel(contact.tagName)}`}
              />
            }
          />
        ))}
      </SectionCard>

      {customer.address || customer.notes ? (
        <SectionCard title={t('moreDetails')}>
          {customer.address ? (
            <InfoRow
              label={t('address')}
              value={customer.address}
              stacked
              showDivider={Boolean(customer.notes)}
            />
          ) : null}
          {customer.notes ? (
            <InfoRow label={t('notes')} value={customer.notes} stacked showDivider={false} />
          ) : null}
        </SectionCard>
      ) : null}

      <SectionCard
        title={t('salesTitle')}
        trailing={
          products.length > 0 ? <StatusBadge label={String(products.length)} numeric /> : undefined
        }
      >
        {products.length === 0 ? (
          <View style={styles.emptySection}>
            <Text style={[styles.emptyText, { color: c.textSecondary }]}>{t('noProductsYet')}</Text>
            <Button
              label={t('addProductTitle')}
              variant="secondary"
              size="sm"
              icon="add"
              onPress={() =>
                router.push({ pathname: '/product/form', params: { customerId: String(customerId) } })
              }
            />
          </View>
        ) : (
          <View>
            {products.map((product) => (
              <ProductRow
                key={product.id}
                item={product}
                onPress={() =>
                  router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })
                }
              />
            ))}
            <View style={[styles.sectionFooter, { borderTopColor: c.border }]}>
              <Button
                label={t('addProductTitle')}
                variant="ghost"
                size="sm"
                icon="add"
                fullWidth
                onPress={() =>
                  router.push({ pathname: '/product/form', params: { customerId: String(customerId) } })
                }
              />
            </View>
          </View>
        )}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centeredWrap: { padding: spacing.lg, maxWidth: 600, width: '100%', alignSelf: 'center' },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing['3xl'],
    gap: spacing.lg,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginRight: spacing.xs,
  },
  emptySection: {
    padding: spacing.lg,
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  emptyText: {
    ...typography.meta,
  },
  sectionFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
});
