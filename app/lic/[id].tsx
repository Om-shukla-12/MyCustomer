import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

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
  useToast,
  type ListRowTone,
} from '@/components/ui';
import { formatINR } from '@/components/utils/formatCurrency';
import { useLanguage } from '@/contexts/LanguageContext';
import { useConfirmDeleteWithUndo } from '@/hooks/useConfirmDeleteWithUndo';
import { getAreaDisplayName } from '@/lib/areaDisplay';
import { formatPhoneDisplay } from '@/lib/phone';
import { shareLicCustomer } from '@/lib/licShare';
import { licModeTranslationKey, paymentMethodTranslationKey } from '@/lib/translations';
import {
  deleteLicLedgerEntry,
  getLicBalance,
  getLicCustomerById,
  getLicLedgerEntries,
  restoreLicCustomer,
  softDeleteLicCustomer,
  type LicCustomerDetail,
  type LicLedgerEntry,
} from '@/lib/licQueries';

function formatAmountOnly(amount: number): string {
  return formatINR(Math.abs(amount)).replace(/^₹/, '');
}

export default function LicCustomerDetailScreen() {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirmDeleteWithUndo(showToast);
  const { id } = useLocalSearchParams<{ id: string }>();
  const customerId = Number(id);
  const isValidId = Number.isInteger(customerId) && customerId > 0;

  const [item, setItem] = useState<LicCustomerDetail | null>(null);
  const [balance, setBalance] = useState(0);
  const [ledgerEntries, setLedgerEntries] = useState<LicLedgerEntry[]>([]);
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
        const [detail, bal, entries] = await Promise.all([
          getLicCustomerById(customerId),
          getLicBalance(customerId),
          getLicLedgerEntries(customerId),
        ]);
        if (reqId !== reqIdRef.current) return;
        setItem(detail);
        setBalance(bal);
        setLedgerEntries(entries);
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        console.warn('Failed to load LIC policy:', err);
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
      router.replace('/lic');
    }
  };

  const handleDeleteEntry = (entryId: number) => {
    confirmDelete({
      title: t('deleteLedgerEntryConfirmTitle'),
      message: t('deleteLedgerEntryConfirmMessage'),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      deletedMessage: t('ledgerEntryDeleted'),
      okLabel: t('ok'),
      onDelete: async () => {
        await deleteLicLedgerEntry(entryId);
        await loadData(true);
      },
      onError: () => {
        showToast({ message: t('actionFailed'), tone: 'danger' });
      },
    });
  };

  const handleDelete = () => {
    if (!item) return;
    confirmDelete({
      title: t('deleteLicConfirmTitle'),
      message: t('deleteLicConfirmMessage', { name: item.assuredName }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      deletedMessage: t('licCustomerDeleted'),
      undoLabel: t('undo'),
      okLabel: t('ok'),
      onDelete: async () => {
        await softDeleteLicCustomer(customerId);
        setTimeout(() => handleGoBack(), 0);
      },
      onUndo: () => restoreLicCustomer(customerId),
      onError: () => {
        showToast({ message: t('actionFailed'), tone: 'danger' });
      },
    });
  };

  if (loading && !item) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleLicDetail') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (error && !item) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleLicDetail') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={error} retryLabel={t('retry')} onRetry={() => void loadData(false)} />
        </View>
      </View>
    );
  }

  if (!item) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleLicDetail') }} />
        <EmptyState
          icon="shield-outline"
          title={t('noLicFound')}
          actionLabel={t('goToHomeScreen')}
          onAction={handleGoBack}
        />
      </View>
    );
  }

  const areaLabel = item.areaName
    ? getAreaDisplayName({ name: item.areaName, nameGu: item.areaNameGu }, lang)
    : null;
  const modeKey = item.mode ? licModeTranslationKey(item.mode) : null;
  const modeLabel = item.mode ? (modeKey ? t(modeKey) : item.mode) : null;
  const totalPremium =
    item.installmentPremium != null && item.installmentsDue != null
      ? item.installmentPremium * item.installmentsDue
      : null;

  const handleShare = async () => {
    try {
      await shareLicCustomer(item, areaLabel, modeLabel, totalPremium, t);
    } catch (err) {
      console.warn('Failed to share LIC policy:', err);
      showToast({ message: t('actionFailed'), tone: 'danger' });
    }
  };

  const balanceTone: ListRowTone =
    balance > 10000 ? 'danger' : balance > 5000 ? 'warning' : balance < 0 ? 'success' : 'default';
  const balanceColor =
    balance > 10000 ? c.danger : balance > 5000 ? c.warning : balance < 0 ? c.whatsapp : c.text;

  const policyRows: { label: string; value: string; tabular?: boolean }[] = [];
  if (item.dateOfCommencement) {
    policyRows.push({ label: t('dateOfCommencement'), value: item.dateOfCommencement, tabular: true });
  }
  if (item.planTerm) {
    policyRows.push({ label: t('planTerm'), value: item.planTerm, tabular: true });
  }
  if (modeLabel) {
    policyRows.push({ label: t('mode'), value: modeLabel });
  }
  if (item.fupDate) {
    policyRows.push({ label: t('fupLabel'), value: item.fupDate, tabular: true });
  }
  if (item.flag) {
    policyRows.push({ label: t('flag'), value: item.flag });
  }
  if (item.installmentPremium != null) {
    policyRows.push({ label: t('installmentPremium'), value: formatINR(item.installmentPremium), tabular: true });
  }
  if (item.installmentsDue != null) {
    policyRows.push({ label: t('installmentsDue'), value: String(item.installmentsDue), tabular: true });
  }
  if (totalPremium != null) {
    policyRows.push({ label: t('totalPremium'), value: formatINR(totalPremium), tabular: true });
  }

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
          title: item.assuredName,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon="share-outline"
                visualSize={36}
                size={21}
                accessibilityLabel={t('shareLicA11y')}
                onPress={() => void handleShare()}
              />
              <IconButton
                icon="create-outline"
                visualSize={36}
                size={21}
                accessibilityLabel={t('editLicTitle')}
                onPress={() => router.push({ pathname: '/lic/form', params: { id: String(customerId) } })}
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
        title={item.assuredName}
        subtitle={areaLabel ? `${item.policyNo} · ${areaLabel}` : item.policyNo}
        icon="shield-checkmark-outline"
        tone={balance > 10000 ? 'danger' : balance > 5000 ? 'warning' : 'accent'}
        badgeLabel={
          item.installmentsDue != null && item.installmentsDue > 0
            ? t('installmentsDueShort', { count: String(item.installmentsDue) })
            : null
        }
        badgeTone={item.installmentsDue && item.installmentsDue > 1 ? 'warning' : 'neutral'}
        actions={
          <Button
            label={t('recordPayment')}
            variant="primary"
            icon="cash-outline"
            onPress={() => router.push({ pathname: '/lic/payment', params: { id: String(customerId) } })}
          />
        }
      />

      <SectionCard title={t('balanceLabel')} padded>
        <View style={styles.balanceRow}>
          <View style={styles.balanceText}>
            <Text style={[styles.balanceValue, tabularNums, { color: balanceColor }]}>
              {balance === 0 ? t('settledLabel') : formatINR(Math.abs(balance))}
            </Text>
            {balance !== 0 ? (
              <Text style={[styles.balanceHint, { color: c.textSecondary }]}>
                {balance > 0 ? t('remainingToCollect') : t('creditToAdjust')}
              </Text>
            ) : null}
          </View>
          <StatusBadge
            label={balance === 0 ? t('settledLabel') : balance > 0 ? t('amountDue') : t('creditToAdjust')}
            tone={balanceTone === 'default' ? 'neutral' : balanceTone}
          />
        </View>
      </SectionCard>

      {item.phoneNumber ? (
        <SectionCard title={t('primary')}>
          <InfoRow
            label={t('primaryMobile')}
            value={formatPhoneDisplay(item.phoneNumber)}
            tabular
            showDivider={false}
            trailing={
              <CallButton
                phoneNumber={item.phoneNumber}
                accessibilityLabel={`${t('call')} ${item.assuredName}`}
              />
            }
          />
        </SectionCard>
      ) : null}

      {policyRows.length > 0 ? (
        <SectionCard title={t('stackTitleLicDetail')}>
          {policyRows.map((row, idx) => (
            <InfoRow
              key={row.label}
              label={row.label}
              value={row.value}
              tabular={row.tabular}
              showDivider={idx < policyRows.length - 1}
            />
          ))}
        </SectionCard>
      ) : null}

      {item.notes ? (
        <SectionCard title={t('notes')}>
          <InfoRow label={t('notes')} value={item.notes} stacked showDivider={false} />
        </SectionCard>
      ) : null}

      <SectionCard
        title={t('transactionHistory')}
        trailing={
          ledgerEntries.length > 0 ? <StatusBadge label={String(ledgerEntries.length)} numeric /> : undefined
        }
      >
        {ledgerEntries.length === 0 ? (
          <View style={styles.emptySection}>
            <Text style={[styles.emptyText, { color: c.textSecondary }]}>{t('noTransactionsYet')}</Text>
          </View>
        ) : (
          ledgerEntries.map((entry, idx) => {
            const methodKey = entry.paymentMethod ? paymentMethodTranslationKey(entry.paymentMethod) : null;
            const methodLabel = entry.paymentMethod ? (methodKey ? t(methodKey) : entry.paymentMethod) : null;
            const entryTone: ListRowTone =
              entry.balanceAfter > 10000
                ? 'danger'
                : entry.balanceAfter > 5000
                  ? 'warning'
                  : entry.balanceAfter < 0
                    ? 'success'
                    : 'muted';
            return (
              <ListRow
                key={entry.id}
                title={formatINR(entry.amountPaid)}
                subtitle={methodLabel ? `${entry.date} · ${methodLabel}` : entry.date}
                meta={
                  entry.notes
                    ? `${entry.notes} · ${
                        entry.balanceAfter === 0
                          ? t('settledLabel')
                          : t('balanceAfterShort', { amount: formatAmountOnly(entry.balanceAfter) })
                      }`
                    : entry.balanceAfter === 0
                      ? t('settledLabel')
                      : t('balanceAfterShort', { amount: formatAmountOnly(entry.balanceAfter) })
                }
                metaTone={entryTone}
                showDivider={idx < ledgerEntries.length - 1}
                trailing={
                  <IconButton
                    icon="trash-outline"
                    tone="danger"
                    visualSize={36}
                    size={18}
                    accessibilityLabel={t('delete')}
                    onPress={() => handleDeleteEntry(entry.id)}
                  />
                }
              />
            );
          })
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
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  balanceText: {
    flex: 1,
    gap: 2,
  },
  balanceValue: {
    ...typography.hero,
  },
  balanceHint: {
    ...typography.meta,
  },
  emptySection: {
    padding: spacing.lg,
  },
  emptyText: {
    ...typography.meta,
  },
});
