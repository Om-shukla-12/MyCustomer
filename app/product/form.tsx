import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm, type Control } from 'react-hook-form';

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
  TextField,
  useToast,
} from '@/components/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { parsePositiveNumber } from '@/lib/core/validation';
import { todayDateKey } from '@/lib/date';
import { formatReminderHour } from '@/lib/core/followUpSchedule';
import { syncProductFollowUpNotification } from '@/services/followUpNotifications';
import { isValidMobile } from '@/lib/phone';
import { getCustomerById } from '@/lib/queries';
import {
  findDuplicateProductSerial,
  getAvailableStockItems,
  getProductById,
  getStockItemById,
  saveProduct,
  type StockListItem,
} from '@/lib/salesQueries';

type FormValues = {
  productName: string;
  modelNumber: string;
  serialNumber: string;
  purchaseDate: string;
  salePrice: string;
  nextFollowUpDate: string;
  productNote: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  guarantorName: string;
  guarantorMobile: string;
  guarantorAddress: string;
  guarantorVillage: string;
};

const EMPTY_VALUES: FormValues = {
  productName: '',
  modelNumber: '',
  serialNumber: '',
  purchaseDate: todayDateKey(),
  salePrice: '',
  nextFollowUpDate: '',
  productNote: '',
  customerName: '',
  customerPhone: '',
  customerAddress: '',
  guarantorName: '',
  guarantorMobile: '',
  guarantorAddress: '',
  guarantorVillage: '',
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
  multiline = false,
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
  keyboardType?: 'default' | 'decimal-pad' | 'phone-pad';
  multiline?: boolean;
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
          multiline={multiline}
          numberOfLines={multiline ? 3 : undefined}
          prefix={prefix}
          style={tabular ? tabularNums : undefined}
          error={error}
        />
      )}
    />
  );
}

export default function ProductFormScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { id, customerId, stockItemId } = useLocalSearchParams<{
    id?: string;
    customerId?: string;
    stockItemId?: string;
  }>();
  const existingId = id ? Number(id) : undefined;
  const linkedCustomerId = customerId ? Number(customerId) : undefined;
  const preselectedStockId = stockItemId ? Number(stockItemId) : undefined;
  const isEdit = existingId !== undefined;
  const isValidEditId = !isEdit || (Number.isInteger(existingId) && existingId > 0);

  const [loaded, setLoaded] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stockItems, setStockItems] = useState<StockListItem[]>([]);
  const [selectedStockId, setSelectedStockId] = useState<number | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: EMPTY_VALUES });

  const loadInitialData = useCallback(async () => {
    setLoadError(null);
    setNotFound(false);
    try {
      const availableStock = await getAvailableStockItems();
      setStockItems(availableStock);

      if (isEdit) {
        if (!isValidEditId || !existingId) {
          setNotFound(true);
          setLoaded(true);
          return;
        }
        const item = await getProductById(existingId);
        if (!item) {
          setNotFound(true);
          setLoaded(true);
          return;
        }
        reset({
          productName: item.productName,
          modelNumber: item.modelNumber,
          serialNumber: item.serialNumber,
          purchaseDate: item.purchaseDate,
          salePrice: String(item.salePrice),
          nextFollowUpDate: item.nextFollowUpDate ?? '',
          productNote: item.productNote ?? '',
          customerName: item.customerName,
          customerPhone: item.primaryMobile,
          customerAddress: item.customerAddress ?? '',
          guarantorName: item.guarantorName ?? '',
          guarantorMobile: item.guarantorMobile ?? '',
          guarantorAddress: item.guarantorAddress ?? '',
          guarantorVillage: item.guarantorVillage ?? '',
        });
        setSelectedStockId(item.stockItemId);
        setLoaded(true);
        return;
      }

      let nextValues: FormValues = { ...EMPTY_VALUES, purchaseDate: todayDateKey() };

      if (linkedCustomerId && Number.isInteger(linkedCustomerId) && linkedCustomerId > 0) {
        const customer = await getCustomerById(linkedCustomerId);
        if (customer) {
          nextValues = {
            ...nextValues,
            customerName: customer.name,
            customerPhone: customer.primaryMobile,
            customerAddress: customer.address ?? '',
          };
        }
      }

      if (preselectedStockId && Number.isInteger(preselectedStockId) && preselectedStockId > 0) {
        const stock = await getStockItemById(preselectedStockId);
        if (stock && stock.status === 'In Stock') {
          setSelectedStockId(stock.id);
          nextValues = {
            ...nextValues,
            productName: stock.itemName,
            modelNumber: stock.modelNumber,
            serialNumber: stock.serialNumber,
          };
        }
      }

      reset(nextValues);
      setLoaded(true);
    } catch (err) {
      console.warn('Failed to load product form:', err);
      setLoadError(t('loadFailed'));
      setLoaded(true);
    }
  }, [isEdit, isValidEditId, existingId, linkedCustomerId, preselectedStockId, reset, t]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/sales');
    }
  };

  const toggleStock = (item: StockListItem) => {
    if (selectedStockId === item.id) {
      setSelectedStockId(null);
      return;
    }
    setSelectedStockId(item.id);
    setValue('productName', item.itemName);
    setValue('modelNumber', item.modelNumber);
    setValue('serialNumber', item.serialNumber);
  };

  const onSubmit = async (values: FormValues) => {
    if (isSubmitting) return;
    const price = parsePositiveNumber(values.salePrice);
    if (price === null) {
      showToast({ message: t('errorEnterSalePrice'), tone: 'danger' });
      return;
    }

    setIsSubmitting(true);
    try {
      const duplicate = await findDuplicateProductSerial(values.serialNumber, existingId);
      if (duplicate) {
        showToast({
          message: `${t('duplicateSerialTitle')}: ${t('duplicateSerialMessage', { name: duplicate.productName })}`,
          tone: 'danger',
        });
        return;
      }

      const savedId = await saveProduct({
        id: existingId,
        productName: values.productName,
        modelNumber: values.modelNumber,
        serialNumber: values.serialNumber,
        purchaseDate: values.purchaseDate.trim() || todayDateKey(),
        salePrice: price,
        nextFollowUpDate: values.nextFollowUpDate || undefined,
        productNote: values.productNote || undefined,
        customerId: linkedCustomerId,
        customerName: values.customerName,
        customerPhone: values.customerPhone,
        customerAddress: values.customerAddress || undefined,
        guarantorName: values.guarantorName || undefined,
        guarantorMobile: values.guarantorMobile || undefined,
        guarantorAddress: values.guarantorAddress || undefined,
        guarantorVillage: values.guarantorVillage || undefined,
        stockItemId: selectedStockId,
      });

      const followUpDate = values.nextFollowUpDate.trim();
      const syncResult = await syncProductFollowUpNotification(savedId, {
        requestPermission: Boolean(followUpDate),
      });
      if (syncResult.scheduled) {
        showToast({
          message: t('followUpReminderScheduled', {
            date: followUpDate,
            time: formatReminderHour(syncResult.triggerDate.getHours()),
          }),
          tone: 'success',
        });
      } else if (followUpDate && syncResult.reason === 'no-permission') {
        showToast({ message: t('followUpReminderPermissionPrompt'), tone: 'default' });
      }

      handleGoBack();
    } catch (err) {
      console.warn('Failed to save product:', err);
      const code = err instanceof Error ? err.message : '';
      if (code === 'stock_already_sold') {
        showToast({ message: t('stockAlreadySold'), tone: 'danger' });
      } else if (code === 'stock_not_found') {
        showToast({ message: t('stockNotFound'), tone: 'danger' });
      } else {
        showToast({ message: t('saveFailed'), tone: 'danger' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!loaded) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editProductTitle') : t('addProductTitle') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editProductTitle') : t('addProductTitle') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={loadError} retryLabel={t('retry')} onRetry={() => void loadInitialData()} />
        </View>
      </View>
    );
  }

  if (notFound) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('editProductTitle') }} />
        <EmptyState
          icon="cube-outline"
          title={t('noProductsFound')}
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
      <Stack.Screen options={{ title: isEdit ? t('editProductTitle') : t('addProductTitle') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!isEdit && stockItems.length > 0 ? (
          <SectionCard title={t('linkStockItem')} padded contentStyle={styles.stockSection}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stockRow}>
              {stockItems.map((item) => {
                const selected = selectedStockId === item.id;
                return (
                  <Chip
                    key={item.id}
                    label={`${item.itemName} · ${item.serialNumber}`}
                    selected={selected}
                    onPress={() => toggleStock(item)}
                  />
                );
              })}
            </ScrollView>
            {selectedStockId === null ? (
              <Text style={[styles.helperText, { color: c.textMuted }]}>{t('noStockLinked')}</Text>
            ) : null}
          </SectionCard>
        ) : null}

        <SectionCard title={t('productDetailsTitle')} padded contentStyle={styles.cardBody}>
          <FormField
            control={control}
            name="productName"
            label={t('productName')}
            placeholder={t('productNamePlaceholder')}
            error={errors.productName?.message}
            requiredMessage={t('errorEnterProductName')}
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
            name="serialNumber"
            label={t('serialNumber')}
            placeholder={t('serialNumberPlaceholder')}
            error={errors.serialNumber?.message}
            requiredMessage={t('errorEnterSerialNumber')}
            tabular
          />
          <Controller
            control={control}
            name="purchaseDate"
            render={({ field }) => (
              <View style={styles.sinceRow}>
                <View style={styles.flexOne}>
                  <TextField
                    label={t('purchaseDate')}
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
          <FormField
            control={control}
            name="salePrice"
            label={t('salePrice')}
            placeholder={t('salePricePlaceholder')}
            error={errors.salePrice?.message}
            keyboardType="decimal-pad"
            prefix={<Text style={{ color: c.textMuted }}>₹</Text>}
            tabular
            validate={(value) => parsePositiveNumber(value) !== null || t('errorEnterSalePrice')}
          />
          <FormField
            control={control}
            name="nextFollowUpDate"
            label={t('nextFollowUpDate')}
            placeholder="YYYY-MM-DD"
            tabular
          />
          <FormField
            control={control}
            name="productNote"
            label={t('productNote')}
            placeholder={t('productNotePlaceholder')}
            multiline
          />
        </SectionCard>

        <SectionCard title={t('stackTitleCustomerDetail')} padded contentStyle={styles.cardBody}>
          <FormField
            control={control}
            name="customerName"
            label={t('name')}
            placeholder={t('fullNamePlaceholder')}
            error={errors.customerName?.message}
            requiredMessage={t('errorEnterName')}
          />
          <FormField
            control={control}
            name="customerPhone"
            label={t('primaryMobile')}
            placeholder={t('tenDigitPlaceholder')}
            error={errors.customerPhone?.message}
            keyboardType="phone-pad"
            tabular
            validate={(value) => isValidMobile(value) || t('errorValidMobile')}
          />
          <FormField
            control={control}
            name="customerAddress"
            label={t('address')}
            placeholder={t('addressPlaceholder')}
            multiline
          />
        </SectionCard>

        <SectionCard title={t('guarantorSection')} padded contentStyle={styles.cardBody}>
          <FormField
            control={control}
            name="guarantorName"
            label={t('guarantorName')}
            placeholder={t('fullNamePlaceholder')}
          />
          <FormField
            control={control}
            name="guarantorMobile"
            label={t('guarantorMobile')}
            placeholder={t('tenDigitPlaceholder')}
            error={errors.guarantorMobile?.message}
            keyboardType="phone-pad"
            tabular
            validate={(value) => !value.trim() || isValidMobile(value) || t('errorValidMobile')}
          />
          <FormField
            control={control}
            name="guarantorVillage"
            label={t('guarantorVillage')}
            placeholder={t('locationNamePlaceholder')}
          />
          <FormField
            control={control}
            name="guarantorAddress"
            label={t('guarantorAddress')}
            placeholder={t('addressPlaceholder')}
            multiline
          />
        </SectionCard>

        <Button
          label={t('saveProduct')}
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
  stockSection: { gap: spacing.sm },
  stockRow: { gap: spacing.sm },
  helperText: { ...typography.caption },
  flexOne: { flex: 1 },
  sinceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
});
