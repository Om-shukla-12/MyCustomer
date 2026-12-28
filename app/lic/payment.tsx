import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';

import Colors from '@/constants/Colors';
import { spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import {
  Button,
  Chip,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionCard,
  StatusBadge,
  TextField,
  useToast,
} from '@/components/ui';
import { formatINR } from '@/components/utils/formatCurrency';
import { useLanguage } from '@/contexts/LanguageContext';
import { parseNonNegativeNumber } from '@/lib/core/validation';
import { todayDateKey } from '@/lib/date';
import { addLicLedgerEntry, getLicBalance, getLicCustomerById } from '@/lib/licQueries';
import type { TranslationKey } from '@/lib/translations';

type FormValues = {
  date: string;
  requiredAmount: string;
  amountPaid: string;
  paymentMethod: string;
  notes: string;
};

const METHOD_OPTIONS: { value: string; labelKey: TranslationKey }[] = [
  { value: 'Cash', labelKey: 'methodCash' },
  { value: 'UPI', labelKey: 'methodUpi' },
  { value: 'Bank Transfer', labelKey: 'methodBankTransfer' },
  { value: 'Cheque', labelKey: 'methodCheque' },
  { value: 'Other', labelKey: 'methodOther' },
];

function formatAmountOnly(amount: number): string {
  return formatINR(Math.abs(amount)).replace(/^₹/, '');
}

export default function LicPaymentFormScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const licCustomerId = Number(id);
  const isValidId = Number.isInteger(licCustomerId) && licCustomerId > 0;

  const [loaded, setLoaded] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [assuredName, setAssuredName] = useState('');
  const [currentBalance, setCurrentBalance] = useState(0);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { date: todayDateKey(), requiredAmount: '', amountPaid: '', paymentMethod: '', notes: '' },
  });

  const loadInitialData = useCallback(async () => {
    setLoadError(null);
    setNotFound(false);
    if (!isValidId) {
      setNotFound(true);
      setLoaded(true);
      return;
    }
    try {
      const [item, balance] = await Promise.all([
        getLicCustomerById(licCustomerId),
        getLicBalance(licCustomerId),
      ]);
      if (!item) {
        setNotFound(true);
        setLoaded(true);
        return;
      }
      setAssuredName(item.assuredName);
      setCurrentBalance(balance);
      reset({
        date: todayDateKey(),
        requiredAmount: item.installmentPremium != null ? String(item.installmentPremium) : '',
        amountPaid: '',
        paymentMethod: '',
        notes: '',
      });
      setLoaded(true);
    } catch (err) {
      console.warn('Failed to load LIC payment screen:', err);
      setLoadError(t('loadFailed'));
      setLoaded(true);
    }
  }, [isValidId, licCustomerId, reset, t]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/lic');
    }
  };

  const requiredAmountWatch = useWatch({ control, name: 'requiredAmount' });
  const amountPaidWatch = useWatch({ control, name: 'amountPaid' });

  const requiredNum = parseNonNegativeNumber(requiredAmountWatch);
  const paidNum = parseNonNegativeNumber(amountPaidWatch);
  const hasPreview = requiredNum !== null && paidNum !== null;
  const diff = hasPreview ? requiredNum - paidNum : 0;

  const performSave = async (values: FormValues) => {
    if (isSubmitting) return;
    const reqAmount = parseNonNegativeNumber(values.requiredAmount);
    const paidAmount = parseNonNegativeNumber(values.amountPaid);
    if (reqAmount === null || paidAmount === null) {
      showToast({
        message: reqAmount === null ? t('errorEnterRequiredAmount') : t('errorEnterAmountPaid'),
        tone: 'danger',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await addLicLedgerEntry({
        licCustomerId,
        date: values.date.trim() || todayDateKey(),
        requiredAmount: reqAmount,
        amountPaid: paidAmount,
        paymentMethod: values.paymentMethod || undefined,
        notes: values.notes || undefined,
      });
      handleGoBack();
    } catch (err) {
      console.warn('Failed to record LIC payment:', err);
      showToast({ message: t('saveFailed'), tone: 'danger' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!loaded) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('recordPayment') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('recordPayment') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={loadError} retryLabel={t('retry')} onRetry={() => void loadInitialData()} />
        </View>
      </View>
    );
  }

  if (notFound) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('recordPayment') }} />
        <EmptyState
          icon="shield-outline"
          title={t('noLicFound')}
          actionLabel={t('goToHomeScreen')}
          onAction={handleGoBack}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: c.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('recordPayment') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionCard padded>
          <View style={styles.contextRow}>
            <View style={styles.flexOne}>
              <Text style={[styles.contextName, { color: c.text }]} numberOfLines={1}>
                {assuredName}
              </Text>
              <Text style={[styles.contextBalance, tabularNums, { color: c.textSecondary }]}>
                {t('balanceLabel')}: {formatINR(currentBalance)}
              </Text>
            </View>
            <StatusBadge
              label={currentBalance === 0 ? t('settledLabel') : formatINR(Math.abs(currentBalance))}
              tone={currentBalance > 0 ? 'warning' : currentBalance < 0 ? 'success' : 'neutral'}
              numeric
            />
          </View>
        </SectionCard>

        <SectionCard padded contentStyle={styles.cardBody}>
          <Controller
            control={control}
            name="date"
            render={({ field }) => (
              <View style={styles.sinceRow}>
                <View style={styles.flexOne}>
                  <TextField
                    label={t('dateLabel')}
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder="YYYY-MM-DD"
                    style={tabularNums}
                  />
                </View>
                <Button
                  label={t('today')}
                  variant="outline"
                  size="md"
                  onPress={() => field.onChange(todayDateKey())}
                />
              </View>
            )}
          />

          <Controller
            control={control}
            name="requiredAmount"
            rules={{
              validate: (value) => parseNonNegativeNumber(value) !== null || t('errorEnterRequiredAmount'),
            }}
            render={({ field }) => (
              <TextField
                label={t('requiredAmount')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('requiredAmountPlaceholder')}
                keyboardType="decimal-pad"
                prefix={<Text style={{ color: c.textMuted }}>₹</Text>}
                style={tabularNums}
                error={errors.requiredAmount?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="amountPaid"
            rules={{
              validate: (value) => parseNonNegativeNumber(value) !== null || t('errorEnterAmountPaid'),
            }}
            render={({ field }) => (
              <TextField
                label={t('amountPaid')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('amountPaidPlaceholder')}
                keyboardType="decimal-pad"
                prefix={<Text style={{ color: c.textMuted }}>₹</Text>}
                style={tabularNums}
                error={errors.amountPaid?.message}
              />
            )}
          />

          {hasPreview ? (
            <StatusBadge
              label={
                diff > 0
                  ? t('shortfallPreview', { amount: formatAmountOnly(diff) })
                  : diff < 0
                    ? t('creditPreview', { amount: formatAmountOnly(diff) })
                    : t('settledPreview')
              }
              tone={diff > 0 ? 'danger' : diff < 0 ? 'success' : 'neutral'}
              numeric
            />
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: c.textSecondary }]}>{t('paymentMethod')}</Text>
            <Controller
              control={control}
              name="paymentMethod"
              render={({ field }) => (
                <View style={styles.modeWrap}>
                  {METHOD_OPTIONS.map((opt) => {
                    const selected = field.value === opt.value;
                    return (
                      <Chip
                        key={opt.value}
                        label={t(opt.labelKey)}
                        selected={selected}
                        onPress={() => field.onChange(selected ? '' : opt.value)}
                      />
                    );
                  })}
                </View>
              )}
            />
          </View>

          <Controller
            control={control}
            name="notes"
            render={({ field }) => (
              <TextField
                label={t('notes')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('referenceNotesPlaceholder')}
                multiline
                numberOfLines={3}
              />
            )}
          />
        </SectionCard>

        <Button
          label={t('savePayment')}
          variant="primary"
          size="lg"
          fullWidth
          loading={isSubmitting}
          disabled={isSubmitting}
          onPress={handleSubmit(performSave)}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centeredWrap: { padding: spacing.lg, maxWidth: 600, width: '100%', alignSelf: 'center' },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  contextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  contextName: { ...typography.rowTitle },
  contextBalance: { ...typography.meta, marginTop: 2 },
  cardBody: { gap: spacing.lg },
  fieldGroup: { gap: spacing.xs + 2 },
  flexOne: { flex: 1 },
  label: { ...typography.meta, fontWeight: '600' },
  sinceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  modeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
