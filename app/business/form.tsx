import { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useFieldArray, useForm, type Control } from 'react-hook-form';

import Colors from '@/constants/Colors';
import { radius, spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { CategoryPicker } from '@/components/CategoryPicker';
import { LabelInput } from '@/components/LabelInput';
import {
  Button,
  EmptyState,
  ErrorBanner,
  IconButton,
  LoadingState,
  SectionCard,
  TextField,
  useToast,
} from '@/components/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { isValidMobile } from '@/lib/phone';
import {
  findDuplicateBusinessContactByPhone,
  getBusinessContactById,
  saveBusinessContact,
} from '@/lib/businessQueries';

type FormValues = {
  name: string;
  categoryName: string;
  primaryNumber: string;
  notes: string;
  numbers: { phoneNumber: string; label: string }[];
};

const EMPTY_VALUES: FormValues = {
  name: '',
  categoryName: '',
  primaryNumber: '',
  notes: '',
  numbers: [],
};

function ExtraNumberRow({
  control,
  index,
  onRemove,
}: {
  control: Control<FormValues>;
  index: number;
  onRemove: () => void;
}) {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();

  return (
    <View style={[styles.extraCard, { borderColor: c.border, backgroundColor: c.bg }]}>
      <View style={styles.extraHeader}>
        <View style={styles.flexOne}>
          <Controller
            control={control}
            name={`numbers.${index}.phoneNumber`}
            render={({ field }) => (
              <TextField
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('phoneNumberPlaceholder')}
                keyboardType="phone-pad"
                style={tabularNums}
              />
            )}
          />
        </View>
        <IconButton
          icon="trash-outline"
          tone="danger"
          tinted
          visualSize={40}
          accessibilityLabel={t('removeNumberA11y')}
          onPress={onRemove}
        />
      </View>
      <Controller
        control={control}
        name={`numbers.${index}.label`}
        render={({ field }) => <LabelInput value={field.value} onChange={field.onChange} />}
      />
    </View>
  );
}

export default function BusinessContactFormScreen() {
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
  } = useForm<FormValues>({ defaultValues: EMPTY_VALUES });

  const { fields, append, remove } = useFieldArray({ control, name: 'numbers' });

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
      const contact = await getBusinessContactById(existingId);
      if (!contact) {
        setNotFound(true);
        setLoaded(true);
        return;
      }
      reset({
        name: contact.name,
        categoryName: contact.categoryName,
        primaryNumber: contact.primaryNumber,
        notes: contact.notes ?? '',
        numbers: contact.numbers.map((n) => ({ phoneNumber: n.phoneNumber, label: n.label })),
      });
      setLoaded(true);
    } catch (err) {
      console.warn('Failed to load business contact:', err);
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
      router.replace('/business');
    }
  };

  const performSave = async (values: FormValues) => {
    setIsSubmitting(true);
    try {
      await saveBusinessContact({
        id: existingId,
        name: values.name,
        categoryName: values.categoryName,
        primaryNumber: values.primaryNumber,
        notes: values.notes,
        numbers: values.numbers,
      });
      handleGoBack();
    } catch (err) {
      console.warn('Failed to save business contact:', err);
      showToast({ message: t('saveFailed'), tone: 'danger' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const duplicate = await findDuplicateBusinessContactByPhone(values.primaryNumber, existingId);
      if (duplicate) {
        setIsSubmitting(false);
        Alert.alert(t('duplicateTitle'), t('duplicateMessage', { name: duplicate.name }), [
          { text: t('cancel'), style: 'cancel' },
          {
            text: t('editExisting'),
            onPress: () => router.replace({ pathname: '/business/form', params: { id: String(duplicate.id) } }),
          },
          { text: t('saveAnyway'), onPress: () => void performSave(values) },
        ]);
        return;
      }
      await saveBusinessContact({
        id: existingId,
        name: values.name,
        categoryName: values.categoryName,
        primaryNumber: values.primaryNumber,
        notes: values.notes,
        numbers: values.numbers,
      });
      handleGoBack();
    } catch (err) {
      console.warn('Failed to save business contact:', err);
      showToast({ message: t('saveFailed'), tone: 'danger' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!loaded) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editBusinessContactTitle') : t('addBusinessContactTitle') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editBusinessContactTitle') : t('addBusinessContactTitle') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={loadError} retryLabel={t('retry')} onRetry={() => void loadInitialData()} />
        </View>
      </View>
    );
  }

  if (notFound) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('editBusinessContactTitle') }} />
        <EmptyState
          icon="business-outline"
          title={t('noBusinessContactsFound')}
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
      <Stack.Screen options={{ title: isEdit ? t('editBusinessContactTitle') : t('addBusinessContactTitle') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionCard padded contentStyle={styles.cardBody}>
          <Controller
            control={control}
            name="name"
            rules={{ required: t('errorEnterName') }}
            render={({ field }) => (
              <TextField
                label={t('name')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('businessNamePlaceholder')}
                error={errors.name?.message}
              />
            )}
          />

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: c.textSecondary }]}>{t('category')}</Text>
            <Controller
              control={control}
              name="categoryName"
              rules={{ required: t('errorSelectCategory') }}
              render={({ field }) => <CategoryPicker value={field.value} onChange={field.onChange} />}
            />
            {errors.categoryName ? (
              <Text style={[styles.error, { color: c.danger }]} accessibilityRole="alert">
                {errors.categoryName.message}
              </Text>
            ) : null}
          </View>

          <Controller
            control={control}
            name="primaryNumber"
            rules={{ validate: (value) => isValidMobile(value) || t('errorValidNumber') }}
            render={({ field }) => (
              <TextField
                label={t('primaryNumberField')}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={t('tenDigitPlaceholder')}
                keyboardType="phone-pad"
                style={tabularNums}
                error={errors.primaryNumber?.message}
              />
            )}
          />
        </SectionCard>

        <SectionCard title={t('additionalNumbers')} padded contentStyle={styles.cardBody}>
          {fields.map((item, index) => (
            <ExtraNumberRow key={item.id} control={control} index={index} onRemove={() => remove(index)} />
          ))}
          <Button
            label={t('addAnotherNumber')}
            variant="outline"
            icon="add"
            fullWidth
            onPress={() => append({ phoneNumber: '', label: '' })}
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
          label={t('saveBusinessContact')}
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
  error: { ...typography.caption },
  extraCard: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  extraHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
