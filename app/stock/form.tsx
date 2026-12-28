import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm, type Control } from 'react-hook-form';

import Colors from '@/constants/Colors';
import { spacing, tabularNums } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import {
  Button,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionCard,
  TextField,
  useToast,
} from '@/components/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { parseNonNegativeNumber } from '@/lib/core/validation';
import { todayDateKey } from '@/lib/date';
import { findDuplicateStockSerial, getStockItemById, saveStockItem } from '@/lib/salesQueries';

type FormValues = {
  itemName: string;
  serialNumber: string;
  modelNumber: string;
  dealerPrice: string;
  billingDate: string;
};

function FormField({
  control,
  name,
  label,
  placeholder,
  error,
  requiredMessage,
  validate,
  keyboardType = 'default',
  tabular = false,
  prefix,
}: {
  control: Control<FormValues>;
  name: keyof FormValues;
  label: string;
  placeholder?: string;
  error?: string;
  requiredMessage?: string;
  validate?: (value: string) => true | string;
  keyboardType?: 'default' | 'decimal-pad';
  tabular?: boolean;
  prefix?: React.ReactNode;
}) {
  return (
    <Controller
      control={control}
      name={name}
      rules={{
        required: requiredMessage ?? false,
        validate,
      }}
      render={({ field }) => (
        <TextField
          label={label}
          value={field.value}
          onChangeText={field.onChange}
          placeholder={placeholder ?? label}
          keyboardType={keyboardType}
          prefix={prefix}
          style={tabular ? tabularNums : undefined}
          error={error}
        />
      )}
    />
  );
}

export default function StockFormScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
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
  } = useForm<FormValues>({
    defaultValues: {
      itemName: '',
      serialNumber: '',
      modelNumber: '',
      dealerPrice: '',
      billingDate: todayDateKey(),
    },
  });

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
      const item = await getStockItemById(existingId);
      if (!item) {
        setNotFound(true);
        setLoaded(true);
        return;
      }
      reset({
        itemName: item.itemName,
        serialNumber: item.serialNumber,
        modelNumber: item.modelNumber,
        dealerPrice: String(item.dealerPrice),
        billingDate: item.billingDate,
      });
      setLoaded(true);
    } catch (err) {
      console.warn('Failed to load stock item:', err);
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
      router.replace('/stock');
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (isSubmitting) return;
    const price = parseNonNegativeNumber(values.dealerPrice);
    if (price === null) {
      showToast({ message: t('errorEnterDealerPrice'), tone: 'danger' });
      return;
    }

    setIsSubmitting(true);
    try {
      const duplicate = await findDuplicateStockSerial(values.serialNumber, existingId);
      if (duplicate) {
        showToast({
          message: `${t('duplicateSerialTitle')}: ${t('duplicateSerialMessage', { name: duplicate.itemName })}`,
          tone: 'danger',
        });
        return;
      }
      await saveStockItem({
        id: existingId,
        itemName: values.itemName,
        serialNumber: values.serialNumber,
        modelNumber: values.modelNumber,
        dealerPrice: price,
        billingDate: values.billingDate.trim() || todayDateKey(),
      });
      handleGoBack();
    } catch (err) {
      console.warn('Failed to save stock item:', err);
      showToast({ message: t('saveFailed'), tone: 'danger' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!loaded) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editStockTitle') : t('addStockTitle') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editStockTitle') : t('addStockTitle') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={loadError} retryLabel={t('retry')} onRetry={() => void loadInitialData()} />
        </View>
      </View>
    );
  }

  if (notFound) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('editStockTitle') }} />
        <EmptyState
          icon="archive-outline"
          title={t('noStockFound')}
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
      <Stack.Screen options={{ title: isEdit ? t('editStockTitle') : t('addStockTitle') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionCard padded contentStyle={styles.cardBody}>
          <FormField
            control={control}
            name="itemName"
            label={t('itemName')}
            placeholder={t('itemNamePlaceholder')}
            error={errors.itemName?.message}
            requiredMessage={t('errorEnterItemName')}
          />
          <FormField
            control={control}
            name="serialNumber"
            label={t('serialNumber')}
            placeholder={t('serialNumberPlaceholder')}
            error={errors.serialNumber?.message}
            requiredMessage={t('errorEnterSerialNumber')}
            tabular
          />
          <FormField
            control={control}
            name="modelNumber"
            label={t('modelNumber')}
            placeholder={t('modelNumberPlaceholder')}
            error={errors.modelNumber?.message}
            requiredMessage={t('errorEnterModelNumber')}
            tabular
          />
          <FormField
            control={control}
            name="dealerPrice"
            label={t('dealerPrice')}
            placeholder={t('dealerPricePlaceholder')}
            error={errors.dealerPrice?.message}
            keyboardType="decimal-pad"
            prefix={<Text style={{ color: c.textMuted }}>₹</Text>}
            tabular
            validate={(value) => parseNonNegativeNumber(value) !== null || t('errorEnterDealerPrice')}
          />
          <Controller
            control={control}
            name="billingDate"
            render={({ field }) => (
              <View style={styles.sinceRow}>
                <View style={styles.flexOne}>
                  <TextField
                    label={t('billingDate')}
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
        </SectionCard>

        <Button
          label={t('saveStockItem')}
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
  flexOne: { flex: 1 },
  sinceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
});
