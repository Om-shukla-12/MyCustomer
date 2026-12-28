import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { eq } from 'drizzle-orm';

import Colors from '@/constants/Colors';
import { spacing } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import {
  Button,
  DetailHeader,
  EmptyState,
  ErrorBanner,
  IconButton,
  InfoRow,
  ListRow,
  LoadingState,
  SectionCard,
  useToast,
} from '@/components/ui';
import { formatINR } from '@/components/utils/formatCurrency';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/db/client';
import { stockItems } from '@/db/schema';
import { useConfirmDeleteWithUndo } from '@/hooks/useConfirmDeleteWithUndo';
import { getStockItemById, softDeleteStockItem, type StockListItem } from '@/lib/salesQueries';

async function restoreStockItemById(id: number): Promise<void> {
  await db
    .update(stockItems)
    .set({ isDeleted: false, updatedAt: new Date().toISOString() })
    .where(eq(stockItems.id, id));
}

export default function StockDetailScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirmDeleteWithUndo(showToast);
  const { id } = useLocalSearchParams<{ id: string }>();
  const stockId = Number(id);
  const isValidId = Number.isInteger(stockId) && stockId > 0;

  const [item, setItem] = useState<StockListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef(0);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (!isValidId) {
        setItem(null);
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
        const detail = await getStockItemById(stockId);
        if (reqId !== reqIdRef.current) return;
        setItem(detail);
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        console.warn('Failed to load stock item:', err);
        setError(t('loadFailed'));
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [stockId, isValidId, t]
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
      router.replace('/stock');
    }
  };

  const handleDelete = () => {
    if (!item) return;
    confirmDelete({
      title: t('deleteStockConfirmTitle'),
      message: t('deleteStockConfirmMessage', { name: item.itemName }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      deletedMessage: t('stockDeleted'),
      undoLabel: t('undo'),
      okLabel: t('ok'),
      onDelete: async () => {
        await softDeleteStockItem(stockId);
        setTimeout(() => handleGoBack(), 0);
      },
      onUndo: () => restoreStockItemById(stockId),
      onError: () => {
        showToast({ message: t('actionFailed'), tone: 'danger' });
      },
    });
  };

  if (loading && !item) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stockDetailsTitle') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (error && !item) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stockDetailsTitle') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={error} retryLabel={t('retry')} onRetry={() => void loadData(false)} />
        </View>
      </View>
    );
  }

  if (!item) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stockDetailsTitle') }} />
        <EmptyState
          icon="archive-outline"
          title={t('noStockFound')}
          actionLabel={t('goToHomeScreen')}
          onAction={handleGoBack}
        />
      </View>
    );
  }

  const isSold = item.status === 'Sold';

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
          title: item.itemName,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon="create-outline"
                visualSize={36}
                size={21}
                accessibilityLabel={t('editStockTitle')}
                onPress={() => router.push({ pathname: '/stock/form', params: { id: String(stockId) } })}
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
        title={item.itemName}
        subtitle={`${item.modelNumber} · ${item.serialNumber}`}
        icon="archive-outline"
        tone={isSold ? 'neutral' : 'success'}
        badgeLabel={isSold ? t('statusSold') : t('statusInStock')}
        badgeTone={isSold ? 'neutral' : 'success'}
        actions={
          !isSold ? (
            <Button
              label={t('sellFromStock')}
              variant="primary"
              icon="cart-outline"
              onPress={() =>
                router.push({ pathname: '/product/form', params: { stockItemId: String(stockId) } })
              }
            />
          ) : undefined
        }
      />

      <SectionCard title={t('stockDetailsTitle')}>
        <InfoRow label={t('stockStatus')} value={isSold ? t('statusSold') : t('statusInStock')} />
        <InfoRow label={t('dealerPrice')} value={formatINR(item.dealerPrice)} tabular />
        <InfoRow label={t('billingDate')} value={item.billingDate} tabular />
        <InfoRow label={t('modelNumber')} value={item.modelNumber} tabular />
        <InfoRow label={t('serialNumber')} value={item.serialNumber} tabular showDivider={false} />
      </SectionCard>

      {item.soldProductId ? (
        <SectionCard title={t('linkedSale')}>
          <ListRow
            title={t('viewLinkedSale')}
            subtitle={item.serialNumber}
            showDivider={false}
            onPress={() =>
              router.push({ pathname: '/product/[id]', params: { id: String(item.soldProductId) } })
            }
          />
        </SectionCard>
      ) : null}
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
});
