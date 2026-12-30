import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { eq } from 'drizzle-orm';

import Colors from '@/constants/Colors';
import { spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { CallButton } from '@/components/CallButton';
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
  StatusBadge,
  TextField,
  useToast,
} from '@/components/ui';
import { formatINR } from '@/components/utils/formatCurrency';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/db/client';
import { products, stockItems } from '@/db/schema';
import { useConfirmDeleteWithUndo } from '@/hooks/useConfirmDeleteWithUndo';
import { formatDateTimeDisplay, todayDateKey } from '@/lib/date';
import { formatReminderHour } from '@/lib/core/followUpSchedule';
import {
  cancelProductFollowUpNotification,
  syncProductFollowUpNotification,
} from '@/services/followUpNotifications';
import { formatPhoneDisplay, openSmsUrl, openWhatsApp } from '@/lib/phone';
import {
  deleteProductPayment,
  getFollowUpHistory,
  getProductById,
  getProductPayments,
  rescheduleFollowUp,
  softDeleteProduct,
  type FollowUpEntry,
  type PaymentEntry,
  type ProductDetail,
} from '@/lib/salesQueries';

function formatAmountOnly(amount: number): string {
  return formatINR(Math.abs(amount)).replace(/^₹/, '');
}

async function restoreProductById(id: number): Promise<void> {
  const now = new Date().toISOString();
  db.transaction((tx) => {
    const existing = tx
      .select({ stockItemId: products.stockItemId })
      .from(products)
      .where(eq(products.id, id))
      .get();
    if (!existing) return;
    tx.update(products).set({ isDeleted: false, updatedAt: now }).where(eq(products.id, id)).run();
    if (existing.stockItemId != null) {
      tx.update(stockItems)
        .set({ status: 'Sold', updatedAt: now })
        .where(eq(stockItems.id, existing.stockItemId))
        .run();
    }
  });
}

export default function ProductDetailScreen() {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirmDeleteWithUndo(showToast);
  const { id } = useLocalSearchParams<{ id: string }>();
  const productId = Number(id);
  const isValidId = Number.isInteger(productId) && productId > 0;

  const [item, setItem] = useState<ProductDetail | null>(null);
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [history, setHistory] = useState<FollowUpEntry[]>([]);
  const [newFollowUpDate, setNewFollowUpDate] = useState('');
  const [newNote, setNewNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingFollowUp, setSavingFollowUp] = useState(false);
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
        const [product, paymentRows, historyRows] = await Promise.all([
          getProductById(productId),
          getProductPayments(productId),
          getFollowUpHistory(productId),
        ]);
        if (reqId !== reqIdRef.current) return;
        setItem(product);
        setPayments(paymentRows);
        setHistory(historyRows);
        setNewFollowUpDate(product?.nextFollowUpDate ?? '');
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        console.warn('Failed to load product detail:', err);
        setError(t('loadFailed'));
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [productId, isValidId, t]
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
      router.replace('/sales');
    }
  };

  const handleDelete = () => {
    if (!item) return;
    confirmDelete({
      title: t('deleteProductConfirmTitle'),
      message: t('deleteProductConfirmMessage', { name: item.productName }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      deletedMessage: t('productDeleted'),
      undoLabel: t('undo'),
      okLabel: t('ok'),
      onDelete: async () => {
        await softDeleteProduct(productId);
        await cancelProductFollowUpNotification(productId);
        setTimeout(() => handleGoBack(), 0);
      },
      onUndo: async () => {
        await restoreProductById(productId);
        await syncProductFollowUpNotification(productId);
      },
      onError: () => {
        showToast({ message: t('actionFailed'), tone: 'danger' });
      },
    });
  };

  const handleDeletePayment = (paymentId: number) => {
    confirmDelete({
      title: t('deletePaymentConfirmTitle'),
      message: t('deletePaymentConfirmMessage'),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      deletedMessage: t('paymentDeleted'),
      okLabel: t('ok'),
      onDelete: async () => {
        await deleteProductPayment(paymentId);
        await syncProductFollowUpNotification(productId);
        await loadData(true);
      },
      onError: () => {
        showToast({ message: t('actionFailed'), tone: 'danger' });
      },
    });
  };

  const handleReschedule = async () => {
    if (savingFollowUp) return;
    setSavingFollowUp(true);
    try {
      await rescheduleFollowUp(productId, newFollowUpDate.trim(), newNote.trim() || undefined);
      setNewNote('');
      await loadData(true);
      const syncResult = await syncProductFollowUpNotification(productId, {
        requestPermission: Boolean(newFollowUpDate.trim()),
      });
      if (syncResult.scheduled) {
        showToast({
          message: t('followUpReminderScheduled', {
            date: newFollowUpDate.trim(),
            time: formatReminderHour(syncResult.triggerDate.getHours()),
          }),
          tone: 'success',
        });
      } else if (newFollowUpDate.trim() && syncResult.reason === 'no-permission') {
        showToast({ message: t('followUpReminderPermissionPrompt'), tone: 'default' });
      }
    } catch (err) {
      console.warn('Failed to reschedule follow-up:', err);
      showToast({ message: t('saveFailed'), tone: 'danger' });
    } finally {
      setSavingFollowUp(false);
    }
  };

  if (loading && !item) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleProductDetail') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (error && !item) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleProductDetail') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={error} retryLabel={t('retry')} onRetry={() => void loadData(false)} />
        </View>
      </View>
    );
  }

  if (!item) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleProductDetail') }} />
        <EmptyState
          icon="cube-outline"
          title={t('noProductsFound')}
          actionLabel={t('goToHomeScreen')}
          onAction={handleGoBack}
        />
      </View>
    );
  }

  const paid = item.paid;
  const remaining = Math.max(item.salePrice - paid, 0);
  const today = todayDateKey();
  const followUpTone =
    remaining === 0
      ? 'success'
      : !item.nextFollowUpDate
        ? 'neutral'
        : item.nextFollowUpDate < today
          ? 'danger'
          : item.nextFollowUpDate === today
            ? 'warning'
            : 'accent';
  const followUpLabel =
    remaining === 0
      ? t('fullyPaid')
      : !item.nextFollowUpDate
        ? t('noFollowUpScheduled')
        : item.nextFollowUpDate < today
          ? t('followUpOverdue')
          : item.nextFollowUpDate === today
            ? t('followUpToday')
            : t('followUpUpcoming');

  const reminderText = t('paymentReminderMessage', {
    due: formatAmountOnly(remaining),
    product: item.productName,
    serial: item.serialNumber,
  });

  const handleWhatsAppReminder = async () => {
    await openWhatsApp(item.primaryMobile, reminderText, {
      title: t('cannotOpenWhatsApp'),
      message: t('whatsappUnavailable'),
    });
  };

  const handleSmsReminder = async () => {
    await openSmsUrl(item.primaryMobile, reminderText, {
      title: t('cannotOpenSms'),
      message: t('smsUnavailable'),
    });
  };

  const locale = lang === 'gu' ? 'gu-IN' : 'en-IN';
  const hasGuarantor = Boolean(
    item.guarantorName || item.guarantorMobile || item.guarantorAddress || item.guarantorVillage
  );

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
          title: item.productName,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon="create-outline"
                visualSize={36}
                size={21}
                accessibilityLabel={t('editProductTitle')}
                onPress={() => router.push({ pathname: '/product/form', params: { id: String(productId) } })}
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
        title={item.productName}
        subtitle={`${item.modelNumber} · ${item.serialNumber}`}
        icon="cube-outline"
        tone={remaining === 0 ? 'success' : item.nextFollowUpDate && item.nextFollowUpDate < today ? 'danger' : 'accent'}
        badgeLabel={followUpLabel}
        badgeTone={followUpTone}
        actions={
          <Button
            label={t('addPayment')}
            variant="primary"
            icon="cash-outline"
            onPress={() => router.push({ pathname: '/product/payment', params: { id: String(productId) } })}
          />
        }
      />

      <SectionCard title={t('stackTitleCustomerDetail')}>
        <InfoRow
          label={t('name')}
          value={item.customerName}
          subvalue={formatPhoneDisplay(item.primaryMobile)}
          showDivider={Boolean(item.customerAddress)}
          trailing={
            <CallButton
              phoneNumber={item.primaryMobile}
              accessibilityLabel={`${t('call')} ${item.customerName}`}
            />
          }
        />
        {item.customerAddress ? (
          <InfoRow label={t('address')} value={item.customerAddress} stacked showDivider={false} />
        ) : null}
      </SectionCard>

      <SectionCard title={t('productDetailsTitle')}>
        <InfoRow label={t('purchaseDate')} value={item.purchaseDate} tabular />
        <InfoRow label={t('salePrice')} value={formatINR(item.salePrice)} tabular />
        <InfoRow label={t('amountPaidSoFar')} value={formatINR(paid)} tabular tone="success" />
        <InfoRow
          label={t('amountDue')}
          value={remaining === 0 ? t('fullyPaid') : formatINR(remaining)}
          tabular
          tone={remaining > 0 ? 'danger' : 'success'}
          showDivider={Boolean(item.nextFollowUpDate)}
        />
        {item.nextFollowUpDate ? (
          <InfoRow
            label={t('nextFollowUpDate')}
            value={item.nextFollowUpDate}
            tabular
            showDivider={false}
          />
        ) : null}
      </SectionCard>

      {remaining > 0 ? (
        <SectionCard padded contentStyle={styles.reminderRow}>
          <View style={styles.flexOne}>
            <Button
              label={t('sendWhatsAppReminder')}
              variant="secondary"
              icon="logo-whatsapp"
              fullWidth
              onPress={() => void handleWhatsAppReminder()}
            />
          </View>
          <View style={styles.flexOne}>
            <Button
              label={t('sendSmsReminder')}
              variant="outline"
              icon="chatbubble-outline"
              fullWidth
              onPress={() => void handleSmsReminder()}
            />
          </View>
        </SectionCard>
      ) : null}

      {item.productNote ? (
        <SectionCard title={t('productNote')}>
          <InfoRow label={t('productNote')} value={item.productNote} stacked showDivider={false} />
        </SectionCard>
      ) : null}

      {hasGuarantor ? (
        <SectionCard title={t('guarantorSection')}>
          {item.guarantorName ? (
            <InfoRow
              label={t('guarantorName')}
              value={item.guarantorName}
              subvalue={item.guarantorMobile ? formatPhoneDisplay(item.guarantorMobile) : null}
              showDivider={Boolean(item.guarantorVillage || item.guarantorAddress)}
              trailing={
                item.guarantorMobile ? (
                  <CallButton
                    phoneNumber={item.guarantorMobile}
                    accessibilityLabel={`${t('call')} ${item.guarantorName}`}
                  />
                ) : undefined
              }
            />
          ) : item.guarantorMobile ? (
            <InfoRow
              label={t('guarantorMobile')}
              value={formatPhoneDisplay(item.guarantorMobile)}
              tabular
              showDivider={Boolean(item.guarantorVillage || item.guarantorAddress)}
              trailing={
                <CallButton
                  phoneNumber={item.guarantorMobile}
                  accessibilityLabel={`${t('call')} ${t('guarantorMobile')}`}
                />
              }
            />
          ) : null}
          {item.guarantorVillage ? (
            <InfoRow
              label={t('guarantorVillage')}
              value={item.guarantorVillage}
              showDivider={Boolean(item.guarantorAddress)}
            />
          ) : null}
          {item.guarantorAddress ? (
            <InfoRow
              label={t('guarantorAddress')}
              value={item.guarantorAddress}
              stacked
              showDivider={false}
            />
          ) : null}
        </SectionCard>
      ) : null}

      <SectionCard title={t('rescheduleFollowUp')} padded contentStyle={styles.cardBody}>
        <View style={styles.sinceRow}>
          <View style={styles.flexOne}>
            <TextField
              label={t('nextFollowUpDate')}
              value={newFollowUpDate}
              onChangeText={setNewFollowUpDate}
              placeholder="YYYY-MM-DD"
              style={tabularNums}
            />
          </View>
          <Button
            label={t('today')}
            variant="outline"
            size="md"
            onPress={() => setNewFollowUpDate(todayDateKey())}
          />
        </View>
        <TextField
          label={t('notes')}
          value={newNote}
          onChangeText={setNewNote}
          placeholder={t('followUpNotePlaceholder')}
          multiline
          numberOfLines={3}
        />
        <Button
          label={t('rescheduleFollowUp')}
          variant="secondary"
          icon="calendar-outline"
          fullWidth
          loading={savingFollowUp}
          disabled={savingFollowUp}
          onPress={() => void handleReschedule()}
        />
      </SectionCard>

      <SectionCard
        title={t('paymentHistory')}
        trailing={
          payments.length > 0 ? <StatusBadge label={String(payments.length)} numeric /> : undefined
        }
      >
        {payments.length === 0 ? (
          <View style={styles.emptySection}>
            <Text style={[styles.emptyText, { color: c.textSecondary }]}>{t('noTransactionsYet')}</Text>
          </View>
        ) : (
          payments.map((payment, idx) => (
            <ListRow
              key={payment.id}
              title={formatINR(payment.amountReceived)}
              subtitle={payment.dateReceived}
              meta={payment.notes}
              showDivider={idx < payments.length - 1}
              trailing={
                <IconButton
                  icon="trash-outline"
                  tone="danger"
                  visualSize={36}
                  size={18}
                  accessibilityLabel={t('delete')}
                  onPress={() => handleDeletePayment(payment.id)}
                />
              }
            />
          ))
        )}
      </SectionCard>

      <SectionCard
        title={t('followUpHistory')}
        trailing={
          history.length > 0 ? <StatusBadge label={String(history.length)} numeric /> : undefined
        }
      >
        {history.length === 0 ? (
          <View style={styles.emptySection}>
            <Text style={[styles.emptyText, { color: c.textSecondary }]}>{t('noFollowUpHistory')}</Text>
          </View>
        ) : (
          history.map((entry, idx) => (
            <ListRow
              key={entry.id}
              title={`${entry.previousDate || '—'} → ${entry.newDate || '—'}`}
              subtitle={entry.note}
              meta={formatDateTimeDisplay(new Date(entry.createdAt), locale)}
              showDivider={idx < history.length - 1}
            />
          ))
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
  cardBody: { gap: spacing.lg },
  flexOne: { flex: 1 },
  sinceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  reminderRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  emptySection: {
    padding: spacing.lg,
  },
  emptyText: {
    ...typography.meta,
  },
});
