import { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';

import Colors from '@/constants/Colors';
import { spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { AreaPicker } from '@/components/AreaPicker';
import {
  Button,
  Chip,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionCard,
  TextField,
  useToast,
} from '@/components/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { parseNonNegativeInt, parseNonNegativeNumber } from '@/lib/core/validation';
import { formatDateDisplay } from '@/lib/date';
import { isValidMobile } from '@/lib/phone';
import { findDuplicatePolicyNo, getLicCustomerById, saveLicCustomer } from '@/lib/licQueries';
import type { TranslationKey } from '@/lib/translations';

type FormValues = {
  policyNo: string;
  assuredName: string;
  phoneNumber: string;
  areaName: string;
  dateOfCommencement: string;
  planTerm: string;
  mode: string;
  fupDate: string;
  flag: string;
  installmentPremium: string;
  installmentsDue: string;
  notes: string;
};

const EMPTY_VALUES: FormValues = {
  policyNo: '',
  assuredName: '',
  phoneNumber: '',
  areaName: '',
  dateOfCommencement: '',
  planTerm: '',
  mode: '',
  fupDate: '',
  flag: '',
  installmentPremium: '',
  installmentsDue: '',
  notes: '',
};

const MODE_OPTIONS: { value: string; labelKey: TranslationKey }[] = [
  { value: 'Monthly', labelKey: 'modeMonthly' },
  { value: 'Quarterly', labelKey: 'modeQuarterly' },
  { value: 'Half-Yearly', labelKey: 'modeHalfYearly' },
  { value: 'Yearly', labelKey: 'modeYearly' },
];

export default function LicFormScreen() {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existingId = id ? Number(id) : undefined;
  const isEdit = existingId !== undefined;
  const isValidEditId = !isEdit || (Number.isInteger(existingId) && existingId > 0);

  const [loaded, setLoaded] = useState(!isEdit);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: EMPTY_VALUES });

  const loadInitialData = useCallback(async () => {
    if (!isEdit) {
      setLoaded(true);
      return;
    }
    setLoadError(null);
    setNotFound(false);
    if (!isValidEditId || !existingId) {
      setNotFound(true);
      setLoaded(true);
      return;
    }
    try {
      const item = await getLicCustomerById(existingId);
      if (!item) {
        setNotFound(true);
        setLoaded(true);
        return;
      }
      reset({
        policyNo: item.policyNo,
        assuredName: item.assuredName,
        phoneNumber: item.phoneNumber ?? '',
        areaName: item.areaName ?? '',
        dateOfCommencement: item.dateOfCommencement ?? '',
        planTerm: item.planTerm ?? '',
        mode: item.mode ?? '',
        fupDate: item.fupDate ?? '',
        flag: item.flag ?? '',
        installmentPremium: item.installmentPremium != null ? String(item.installmentPremium) : '',
        installmentsDue: item.installmentsDue != null ? String(item.installmentsDue) : '',
        notes: item.notes ?? '',
      });
      setLoaded(true);
    } catch (err) {
      console.warn('Failed to load LIC policy form:', err);
      setLoadError(t('loadFailed'));
      setLoaded(true);
    }
  }, [isEdit, isValidEditId, existingId, reset, t]);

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

  const buildPayload = (values: FormValues) => {
    const premiumRaw = values.installmentPremium.trim();
    const dueRaw = values.installmentsDue.trim();
    const parsedPremium = premiumRaw ? parseNonNegativeNumber(premiumRaw) : undefined;
    const parsedDue = dueRaw ? parseNonNegativeInt(dueRaw) : undefined;

    if (premiumRaw && parsedPremium === null) {
      throw new Error(t('errorInvalidPremium'));
    }
    if (dueRaw && parsedDue === null) {
      throw new Error(t('errorInvalidInstallmentsDue'));
    }

    return {
      id: existingId,
      policyNo: values.policyNo,
      assuredName: values.assuredName,
      phoneNumber: values.phoneNumber || undefined,
      areaName: values.areaName || undefined,
      dateOfCommencement: values.dateOfCommencement || undefined,
      planTerm: values.planTerm || undefined,
      mode: values.mode || undefined,
      fupDate: values.fupDate || undefined,
      flag: values.flag || undefined,
      installmentPremium: parsedPremium ?? undefined,
      installmentsDue: parsedDue ?? undefined,
      notes: values.notes || undefined,
    };
  };

  const performSave = async (values: FormValues) => {
    setIsSubmitting(true);
    try {
      await saveLicCustomer(buildPayload(values));
      handleGoBack();
    } catch (err) {
      console.warn('Failed to save LIC policy:', err);
      showToast({
        message: err instanceof Error && err.message ? err.message : t('saveFailed'),
        tone: 'danger',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const duplicate = await findDuplicatePolicyNo(values.policyNo, existingId);
      if (duplicate) {
        setIsSubmitting(false);
        Alert.alert(t('duplicatePolicyTitle'), t('duplicatePolicyMessage', { name: duplicate.assuredName }), [
          { text: t('cancel'), style: 'cancel' },
          {
            text: t('editExisting'),
            onPress: () => router.replace({ pathname: '/lic/form', params: { id: String(duplicate.id) } }),
          },
          { text: t('saveAnyway'), onPress: () => void performSave(values) },
        ]);
        return;
      }
      await saveLicCustomer(buildPayload(values));
      handleGoBack();
    } catch (err) {
      console.warn('Failed to submit LIC policy:', err);
      showToast({
        message: err instanceof Error && err.message ? err.message : t('saveFailed'),
        tone: 'danger',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!loaded) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editLicTitle') : t('addLicTitle') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editLicTitle') : t('addLicTitle') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={loadError} retryLabel={t('retry')} onRetry={() => void loadInitialData()} />
        </View>
      </View>
    );
  }

  if (notFound) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('editLicTitle') }} />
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
      <Stack.Screen options={{ title: isEdit ? t('editLicTitle') : t('addLicTitle') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionCard padded contentStyle={styles.cardBody}>
          <Controller
            control={control}
            name="policyNo"
            rules={{ required: t('errorEnterPolicyNo') }}
            render={({ field }) => (
              <TextField
                label={t('policyNo')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('policyNoPlaceholder')}
                keyboardType="number-pad"
                style={tabularNums}
                error={errors.policyNo?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="assuredName"
            rules={{ required: t('errorEnterAssuredName') }}
            render={({ field }) => (
              <TextField
                label={t('name')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('assuredNamePlaceholder')}
                error={errors.assuredName?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="phoneNumber"
            rules={{ validate: (value) => !value || isValidMobile(value) || t('errorValidMobile') }}
            render={({ field }) => (
              <TextField
                label={t('phoneOptionalLabel')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('tenDigitPlaceholder')}
                keyboardType="phone-pad"
                style={tabularNums}
                error={errors.phoneNumber?.message}
              />
            )}
          />

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: c.textSecondary }]}>{t('area')}</Text>
            <Controller
              control={control}
              name="areaName"
              render={({ field }) => <AreaPicker value={field.value} onChange={field.onChange} />}
            />
          </View>
        </SectionCard>

        <SectionCard title={t('stackTitleLicDetail')} padded contentStyle={styles.cardBody}>
          <Controller
            control={control}
            name="dateOfCommencement"
            render={({ field }) => (
              <View style={styles.sinceRow}>
                <View style={styles.flexOne}>
                  <TextField
                    label={t('dateOfCommencement')}
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder={t('dateOfCommencementPlaceholder')}
                    style={tabularNums}
                  />
                </View>
                <Button
                  label={t('today')}
                  variant="outline"
                  size="md"
                  onPress={() =>
                    field.onChange(formatDateDisplay(new Date(), lang === 'gu' ? 'gu-IN' : 'en-GB'))
                  }
                />
              </View>
            )}
          />

          <View style={styles.row}>
            <View style={styles.flexOne}>
              <Controller
                control={control}
                name="planTerm"
                render={({ field }) => (
                  <TextField
                    label={t('planTerm')}
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder={t('planTermPlaceholder')}
                    style={tabularNums}
                  />
                )}
              />
            </View>
            <View style={styles.flexOne}>
              <Controller
                control={control}
                name="fupDate"
                render={({ field }) => (
                  <TextField
                    label={t('fupLabel')}
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder={t('fupDatePlaceholder')}
                    style={tabularNums}
                  />
                )}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: c.textSecondary }]}>{t('mode')}</Text>
            <Controller
              control={control}
              name="mode"
              render={({ field }) => (
                <View style={styles.modeWrap}>
                  {MODE_OPTIONS.map((opt) => {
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

          <View style={styles.row}>
            <View style={styles.flexOne}>
              <Controller
                control={control}
                name="installmentPremium"
                rules={{
                  validate: (value) =>
                    !value.trim() || parseNonNegativeNumber(value) !== null || t('errorInvalidPremium'),
                }}
                render={({ field }) => (
                  <TextField
                    label={t('installmentPremium')}
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder={t('installmentPremiumPlaceholder')}
                    keyboardType="decimal-pad"
                    prefix={<Text style={{ color: c.textMuted }}>₹</Text>}
                    style={tabularNums}
                    error={errors.installmentPremium?.message}
                  />
                )}
              />
            </View>

            <View style={styles.flexOne}>
              <Controller
                control={control}
                name="installmentsDue"
                rules={{
                  validate: (value) =>
                    !value.trim() || parseNonNegativeInt(value) !== null || t('errorInvalidInstallmentsDue'),
                }}
                render={({ field }) => (
                  <TextField
                    label={t('installmentsDue')}
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder={t('installmentsDuePlaceholder')}
                    keyboardType="number-pad"
                    style={tabularNums}
                    error={errors.installmentsDue?.message}
                  />
                )}
              />
            </View>
          </View>

          <Controller
            control={control}
            name="flag"
            render={({ field }) => (
              <TextField
                label={t('flag')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('flagPlaceholder')}
              />
            )}
          />
        </SectionCard>

        <SectionCard padded contentStyle={styles.cardBody}>
          <Controller
            control={control}
            name="notes"
            render={({ field }) => (
              <TextField
                label={t('notes')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('notesPlaceholder')}
                multiline
                numberOfLines={3}
              />
            )}
          />
        </SectionCard>

        <Button
          label={t('saveLic')}
          variant="primary"
          size="lg"
          fullWidth
          loading={isSubmitting}
          disabled={isSubmitting}
          onPress={handleSubmit(onSubmit)}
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
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
});
