import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useFieldArray, useForm, useWatch, type Control } from 'react-hook-form';

import Colors from '@/constants/Colors';
import { radius, spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { AreaPicker } from '@/components/AreaPicker';
import { RelationshipTagPicker } from '@/components/RelationshipTagPicker';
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
import { USE_DEVICE_CONTACTS_KEY, findDeviceContactByPhone } from '@/lib/contactsSync';
import { formatDateDisplay } from '@/lib/date';
import { isValidMobile, normalizePhone } from '@/lib/phone';
import {
  findCustomerByName,
  findDuplicateByPhone,
  getCustomerById,
  getRelationshipTags,
  saveCustomer,
} from '@/lib/queries';
import { getSetting } from '@/lib/settings';

type FormValues = {
  name: string;
  primaryMobile: string;
  areaName: string;
  notes: string;
  address: string;
  customerSince: string;
  additionalContacts: { phoneNumber: string; tagName: string; customLabel: string }[];
};

const EMPTY_VALUES: FormValues = {
  name: '',
  primaryMobile: '',
  areaName: '',
  notes: '',
  address: '',
  customerSince: '',
  additionalContacts: [],
};

function AdditionalContactRow({
  control,
  index,
  tags,
  onRemove,
}: {
  control: Control<FormValues>;
  index: number;
  tags: { id: number; name: string }[];
  onRemove: () => void;
}) {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const tagName = useWatch({ control, name: `additionalContacts.${index}.tagName` });

  return (
    <View style={[styles.extraCard, { borderColor: c.border, backgroundColor: c.bg }]}>
      <View style={styles.extraHeader}>
        <View style={styles.flexOne}>
          <Controller
            control={control}
            name={`additionalContacts.${index}.phoneNumber`}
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
        name={`additionalContacts.${index}.tagName`}
        render={({ field }) => <RelationshipTagPicker tags={tags} value={field.value} onChange={field.onChange} />}
      />

      {tagName === 'Other' ? (
        <Controller
          control={control}
          name={`additionalContacts.${index}.customLabel`}
          render={({ field }) => (
            <TextField
              value={field.value}
              onChangeText={field.onChange}
              placeholder={t('labelPlaceholder')}
            />
          )}
        />
      ) : null}
    </View>
  );
}

export default function CustomerFormScreen() {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existingId = id ? Number(id) : undefined;
  const isEdit = existingId !== undefined;
  const isValidEditId = !isEdit || (Number.isInteger(existingId) && existingId > 0);

  const [tags, setTags] = useState<{ id: number; name: string }[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [loaded, setLoaded] = useState(!isEdit);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deviceContactsEnabled, setDeviceContactsEnabled] = useState(false);
  const [deviceMatch, setDeviceMatch] = useState<{ id: string; name: string } | null>(null);
  const [dismissedForNumber, setDismissedForNumber] = useState<string | null>(null);
  const [linkedDeviceContactId, setLinkedDeviceContactId] = useState<string | undefined>(undefined);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: EMPTY_VALUES });

  const { fields, append, remove } = useFieldArray({ control, name: 'additionalContacts' });
  const watchedMobile = useWatch({ control, name: 'primaryMobile' });

  const loadInitialData = useCallback(async () => {
    setLoadError(null);
    setNotFound(false);
    try {
      const [loadedTags, contactsSetting] = await Promise.all([
        getRelationshipTags(),
        getSetting(USE_DEVICE_CONTACTS_KEY),
      ]);
      setTags(loadedTags);
      setDeviceContactsEnabled(contactsSetting === 'true');

      if (!isEdit) {
        setLoaded(true);
        return;
      }
      if (!isValidEditId || !existingId) {
        setNotFound(true);
        setLoaded(true);
        return;
      }
      const customer = await getCustomerById(existingId);
      if (!customer) {
        setNotFound(true);
        setLoaded(true);
        return;
      }
      reset({
        name: customer.name,
        primaryMobile: customer.primaryMobile,
        areaName: customer.areaName,
        notes: customer.notes ?? '',
        address: customer.address ?? '',
        customerSince: customer.customerSince ?? '',
        additionalContacts: customer.additionalContacts.map((contact) => ({
          phoneNumber: contact.phoneNumber,
          tagName: contact.tagName,
          customLabel: contact.customLabel ?? '',
        })),
      });
      if (customer.address || customer.notes || customer.customerSince) setMoreOpen(true);
      setLoaded(true);
    } catch (err) {
      console.warn('Failed to load customer form:', err);
      setLoadError(t('loadFailed'));
      setLoaded(true);
    }
  }, [isEdit, isValidEditId, existingId, reset, t]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    setLinkedDeviceContactId(undefined);
  }, [watchedMobile]);

  useEffect(() => {
    if (isEdit || !deviceContactsEnabled || !isValidMobile(watchedMobile)) {
      setDeviceMatch(null);
      return;
    }
    const normalized = normalizePhone(watchedMobile);
    if (normalized === dismissedForNumber) return;

    let cancelled = false;
    findDeviceContactByPhone(watchedMobile)
      .then((match) => {
        if (!cancelled) setDeviceMatch(match);
      })
      .catch((err) => {
        console.warn('Device contact lookup failed:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [watchedMobile, isEdit, deviceContactsEnabled, dismissedForNumber]);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/areas');
    }
  };

  const handleAcceptDeviceMatch = () => {
    if (!deviceMatch) return;
    setValue('name', deviceMatch.name);
    setLinkedDeviceContactId(deviceMatch.id);
    setDeviceMatch(null);
  };

  const handleDismissDeviceMatch = () => {
    setDismissedForNumber(normalizePhone(watchedMobile));
    setDeviceMatch(null);
  };

  const performSave = async (values: FormValues) => {
    setIsSubmitting(true);
    try {
      await saveCustomer({
        id: existingId,
        name: values.name,
        primaryMobile: values.primaryMobile,
        areaName: values.areaName,
        notes: values.notes,
        address: values.address,
        customerSince: values.customerSince || undefined,
        additionalContacts: values.additionalContacts,
        linkedDeviceContactId,
      });
      handleGoBack();
    } catch (err) {
      console.warn('Failed to save customer:', err);
      showToast({ message: t('saveFailed'), tone: 'danger' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const proceedToPhoneCheck = async (values: FormValues) => {
    try {
      const duplicate = await findDuplicateByPhone(values.primaryMobile, existingId);
      if (duplicate) {
        Alert.alert(t('duplicateTitle'), t('duplicateMessage', { name: duplicate.name }), [
          { text: t('cancel'), style: 'cancel' },
          {
            text: t('editExisting'),
            onPress: () => router.replace({ pathname: '/customer/form', params: { id: String(duplicate.id) } }),
          },
          { text: t('saveAnyway'), onPress: () => void performSave(values) },
        ]);
        return;
      }
      await performSave(values);
    } catch (err) {
      console.warn('Failed to check duplicate phone:', err);
      showToast({ message: t('saveFailed'), tone: 'danger' });
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const nameMatch = await findCustomerByName(values.name, existingId);
      if (nameMatch) {
        const sameArea = nameMatch.areaName.trim().toLowerCase() === values.areaName.trim().toLowerCase();
        setIsSubmitting(false);
        if (sameArea) {
          Alert.alert(
            t('possibleSameCustomerTitle'),
            t('possibleSameCustomerMessage', { name: values.name, area: nameMatch.areaName }),
            [
              { text: t('cancel'), style: 'cancel' },
              {
                text: t('viewExisting'),
                onPress: () => router.replace({ pathname: '/customer/[id]', params: { id: String(nameMatch.id) } }),
              },
              { text: t('saveAnyway'), onPress: () => void proceedToPhoneCheck(values) },
            ]
          );
          return;
        }

        const disambiguatedName = `${values.name.trim()} - ${values.areaName.trim()}`;
        Alert.alert(
          t('nameDisambiguatedTitle'),
          t('nameDisambiguatedMessage', { name: values.name, area: nameMatch.areaName, newName: disambiguatedName }),
          [{ text: t('ok'), onPress: () => void proceedToPhoneCheck({ ...values, name: disambiguatedName }) }]
        );
        return;
      }

      const duplicate = await findDuplicateByPhone(values.primaryMobile, existingId);
      if (duplicate) {
        setIsSubmitting(false);
        Alert.alert(t('duplicateTitle'), t('duplicateMessage', { name: duplicate.name }), [
          { text: t('cancel'), style: 'cancel' },
          {
            text: t('editExisting'),
            onPress: () => router.replace({ pathname: '/customer/form', params: { id: String(duplicate.id) } }),
          },
          { text: t('saveAnyway'), onPress: () => void performSave(values) },
        ]);
        return;
      }

      await saveCustomer({
        id: existingId,
        name: values.name,
        primaryMobile: values.primaryMobile,
        areaName: values.areaName,
        notes: values.notes,
        address: values.address,
        customerSince: values.customerSince || undefined,
        additionalContacts: values.additionalContacts,
        linkedDeviceContactId,
      });
      handleGoBack();
    } catch (err) {
      console.warn('Failed to submit customer form:', err);
      showToast({ message: t('saveFailed'), tone: 'danger' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!loaded) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editCustomerTitle') : t('addCustomerTitle') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: isEdit ? t('editCustomerTitle') : t('addCustomerTitle') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={loadError} retryLabel={t('retry')} onRetry={() => void loadInitialData()} />
        </View>
      </View>
    );
  }

  if (notFound) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('editCustomerTitle') }} />
        <EmptyState
          icon="person-outline"
          title={t('noCustomersFound')}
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
      <Stack.Screen options={{ title: isEdit ? t('editCustomerTitle') : t('addCustomerTitle') }} />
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
                placeholder={t('fullNamePlaceholder')}
                error={errors.name?.message}
              />
            )}
          />

          <View style={styles.fieldGroup}>
            <Controller
              control={control}
              name="primaryMobile"
              rules={{ validate: (value) => isValidMobile(value) || t('errorValidMobile') }}
              render={({ field }) => (
                <TextField
                  label={t('primaryMobile')}
                  value={field.value}
                  onChangeText={field.onChange}
                  placeholder={t('tenDigitPlaceholder')}
                  keyboardType="phone-pad"
                  style={tabularNums}
                  error={errors.primaryMobile?.message}
                />
              )}
            />
            {deviceMatch ? (
              <View style={[styles.deviceMatchCard, { backgroundColor: c.accentBg, borderColor: c.accent }]}>
                <Ionicons name="person-circle-outline" size={22} color={c.accent} />
                <View style={styles.flexOne}>
                  <Text style={[styles.deviceMatchTitle, { color: c.accent }]}>
                    {t('existingContactFoundTitle')}
                  </Text>
                  <Text style={[styles.deviceMatchName, { color: c.accent }]} numberOfLines={1}>
                    {deviceMatch.name}
                  </Text>
                </View>
                <Button label={t('useDetails')} variant="outline" size="sm" onPress={handleAcceptDeviceMatch} />
                <IconButton
                  icon="close"
                  tone="accent"
                  visualSize={32}
                  size={16}
                  accessibilityLabel={t('cancel')}
                  onPress={handleDismissDeviceMatch}
                />
              </View>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: c.textSecondary }]}>{t('area')}</Text>
            <Controller
              control={control}
              name="areaName"
              rules={{ required: t('errorSelectArea') }}
              render={({ field }) => (
                <AreaPicker value={field.value} onChange={field.onChange} />
              )}
            />
            {errors.areaName ? (
              <Text style={[styles.error, { color: c.danger }]} accessibilityRole="alert">
                {errors.areaName.message}
              </Text>
            ) : null}
          </View>
        </SectionCard>

        <SectionCard title={t('additionalNumbers')} padded contentStyle={styles.cardBody}>
          {fields.map((item, index) => (
            <AdditionalContactRow
              key={item.id}
              control={control}
              index={index}
              tags={tags}
              onRemove={() => remove(index)}
            />
          ))}
          <Button
            label={t('addAnotherNumber')}
            variant="outline"
            icon="add"
            fullWidth
            onPress={() => append({ phoneNumber: '', tagName: tags[0]?.name ?? 'Other', customLabel: '' })}
          />
        </SectionCard>

        <SectionCard>
          <Pressable
            onPress={() => setMoreOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: moreOpen }}
            style={styles.moreToggle}
          >
            <Text style={[styles.moreToggleText, { color: c.text }]}>{t('moreDetails')}</Text>
            <Ionicons name={moreOpen ? 'chevron-up' : 'chevron-down'} size={18} color={c.textMuted} />
          </Pressable>

          {moreOpen ? (
            <View style={[styles.moreFields, { borderTopColor: c.border }]}>
              <Controller
                control={control}
                name="customerSince"
                render={({ field }) => (
                  <View style={styles.sinceRow}>
                    <View style={styles.flexOne}>
                      <TextField
                        label={t('customerSinceField')}
                        value={field.value}
                        onChangeText={field.onChange}
                        placeholder={t('customerSincePlaceholder')}
                        style={tabularNums}
                      />
                    </View>
                    <View style={styles.todayBtnWrap}>
                      <Button
                        label={t('today')}
                        variant="outline"
                        size="md"
                        onPress={() =>
                          field.onChange(formatDateDisplay(new Date(), lang === 'gu' ? 'gu-IN' : 'en-IN'))
                        }
                      />
                    </View>
                  </View>
                )}
              />

              <Controller
                control={control}
                name="address"
                render={({ field }) => (
                  <TextField
                    label={t('addressLandmark')}
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder={t('addressPlaceholder')}
                  />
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
            </View>
          ) : null}
        </SectionCard>

        <Button
          label={t('saveCustomer')}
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
  deviceMatchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: spacing.sm + 2,
    marginTop: spacing.xs,
  },
  deviceMatchTitle: { ...typography.caption, fontWeight: '700' },
  deviceMatchName: { ...typography.meta },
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
  moreToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  moreToggleText: { ...typography.body, fontWeight: '600' },
  moreFields: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  sinceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  todayBtnWrap: {
    paddingBottom: 0,
  },
});
