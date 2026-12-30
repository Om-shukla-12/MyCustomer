import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';

import Colors from '@/constants/Colors';
import { spacing, tabularNums } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { Button, EmptyState, SectionCard, TextField, useToast } from '@/components/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { parsePositiveNumber } from '@/lib/core/validation';
import { todayDateKey } from '@/lib/date';
import { syncProductFollowUpNotification } from '@/services/followUpNotifications';
import { addProductPayment } from '@/lib/salesQueries';

type FormValues = {
  amountReceived: string;
  dateReceived: string;
  notes: string;
};

export default function ProductPaymentScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const productId = Number(id);
  const isValidId = Number.isInteger(productId) && productId > 0;

  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { amountReceived: '', dateReceived: todayDateKey(), notes: '' },
  });

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/sales');
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (isSubmitting || !isValidId) return;
    const amount = parsePositiveNumber(values.amountReceived);
    if (amount === null) {
      showToast({ message: t('errorEnterAmountPaid'), tone: 'danger' });
      return;
    }

    setIsSubmitting(true);
    try {
      await addProductPayment({
        productId,
        amountReceived: amount,
        dateReceived: values.dateReceived.trim() || todayDateKey(),
        notes: values.notes || undefined,
      });
      await syncProductFollowUpNotification(productId);
      handleGoBack();
    } catch (err) {
      console.warn('Failed to add product payment:', err);
      showToast({ message: t('saveFailed'), tone: 'danger' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isValidId) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('recordPayment') }} />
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
      <Stack.Screen options={{ title: t('recordPayment') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionCard padded contentStyle={styles.cardBody}>
          <Controller
            control={control}
            name="amountReceived"
            rules={{
              validate: (value) => parsePositiveNumber(value) !== null || t('errorEnterAmountPaid'),
            }}
            render={({ field }) => (
              <TextField
                label={t('amountReceived')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('amountPaidPlaceholder')}
                keyboardType="decimal-pad"
                prefix={<Text style={{ color: c.textMuted }}>₹</Text>}
                style={tabularNums}
                error={errors.amountReceived?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="dateReceived"
            render={({ field }) => (
              <View style={styles.sinceRow}>
                <View style={styles.flexOne}>
                  <TextField
                    label={t('dateReceived')}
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
          label={t('savePayment')}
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
