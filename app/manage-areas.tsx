import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect } from 'expo-router';

import {
  Button,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionCard,
  StatusBadge,
  TextField,
  useOptionalToast,
} from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { radius, spacing, typography } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAsyncQuery } from '@/hooks/useAsyncQuery';
import {
  createArea,
  getAreasWithCounts,
  updateAreaNameGu,
  type AreaWithCount,
} from '@/lib/queries';

function AddLocationCard({ onAdded }: { onAdded: () => void }) {
  const { t } = useLanguage();
  const toast = useOptionalToast();
  const [name, setName] = useState('');
  const [nameGu, setNameGu] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAdd = async () => {
    if (!name.trim()) {
      setError(t('errorEnterName'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createArea(name, nameGu);
      setName('');
      setNameGu('');
      toast?.showToast({ message: t('save'), tone: 'success' });
      onAdded();
    } catch (e) {
      if (e instanceof Error && e.message === 'duplicate') {
        setError(t('locationAlreadyExists'));
      } else {
        setError(t('saveFailed'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard title={t('addLocation')} padded contentStyle={styles.addCardBody}>
      <TextField
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (error) setError('');
        }}
        placeholder={t('locationNamePlaceholder')}
        error={error || null}
        clearable
        clearAccessibilityLabel={t('cancel')}
        returnKeyType="next"
      />
      <TextField
        value={nameGu}
        onChangeText={setNameGu}
        placeholder={t('gujaratiNamePlaceholder')}
        clearable
        clearAccessibilityLabel={t('cancel')}
        returnKeyType="done"
        onSubmitEditing={() => void handleAdd()}
      />
      <Button
        label={t('addLocation')}
        icon="add"
        variant="secondary"
        loading={saving}
        fullWidth
        onPress={() => void handleAdd()}
      />
    </SectionCard>
  );
}

function AreaTranslationRow({
  area,
  isFirst,
  isLast,
}: {
  area: AreaWithCount;
  isFirst: boolean;
  isLast: boolean;
}) {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const toast = useOptionalToast();
  const [value, setValue] = useState(area.nameGu ?? '');
  const [savedValue, setSavedValue] = useState(area.nameGu ?? '');
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = value.trim() !== savedValue;

  useEffect(() => {
    setValue(area.nameGu ?? '');
    setSavedValue(area.nameGu ?? '');
  }, [area.nameGu]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const handleSave = async () => {
    const trimmed = value.trim();
    setSaving(true);
    try {
      await updateAreaNameGu(area.id, trimmed || null);
      setSavedValue(trimmed);
      setJustSaved(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setJustSaved(false);
      }, 1500);
      toast?.showToast({ message: t('save'), tone: 'success' });
    } catch {
      if (toast) {
        toast.showToast({ message: t('saveFailed'), tone: 'danger' });
      } else {
        Alert.alert(t('gujaratiNamePlaceholder'), t('saveFailed'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: c.surface,
          borderColor: c.border,
          borderTopWidth: isFirst ? 1 : 0,
          borderBottomWidth: isLast ? 1 : StyleSheet.hairlineWidth,
          borderTopLeftRadius: isFirst ? radius.md : 0,
          borderTopRightRadius: isFirst ? radius.md : 0,
          borderBottomLeftRadius: isLast ? radius.md : 0,
          borderBottomRightRadius: isLast ? radius.md : 0,
        },
      ]}
    >
      <View style={styles.rowHeader}>
        <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
          {area.name}
        </Text>
        <StatusBadge label={String(area.count)} tone="neutral" numeric />
      </View>
      <View style={styles.inputRow}>
        <TextField
          value={value}
          onChangeText={setValue}
          placeholder={t('gujaratiNamePlaceholder')}
          containerStyle={styles.rowInput}
          returnKeyType="done"
          onSubmitEditing={() => {
            if (dirty && !saving) void handleSave();
          }}
        />
        {dirty ? (
          <Button
            label={t('save')}
            variant="secondary"
            size="sm"
            loading={saving}
            accessibilityLabel={`${t('save')} ${area.name}`}
            onPress={() => void handleSave()}
          />
        ) : justSaved ? (
          <View style={styles.savedIndicator} accessibilityLabel={t('save')}>
            <Ionicons name="checkmark-circle" size={22} color={c.accent} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function ManageAreasScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const isFirstFocus = useRef(true);

  const loadAreas = useCallback(() => getAreasWithCounts(), []);
  const {
    data: areas,
    loading,
    refreshing,
    error,
    reload,
    refresh,
  } = useAsyncQuery<AreaWithCount[]>(loadAreas, [], { initialData: [] });

  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      void reload();
    }, [reload])
  );

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <Stack.Screen options={{ title: t('stackTitleManageAreas') }} />
      <FlatList
        data={areas}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={c.accent}
          />
        }
        renderItem={({ item, index }) => (
          <View style={styles.itemWrap}>
            <AreaTranslationRow
              area={item}
              isFirst={index === 0}
              isLast={index === areas.length - 1}
            />
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <Text style={[styles.hint, { color: c.textSecondary }]}>
              {t('manageAreasHint')}
            </Text>
            {error ? (
              <ErrorBanner
                message={t('loadFailed')}
                retryLabel={t('retry')}
                onRetry={() => void reload()}
              />
            ) : null}
            <AddLocationCard onAdded={() => void reload()} />
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <LoadingState message={t('loading')} compact />
          ) : error ? null : (
            <EmptyState icon="location-outline" title={t('noAreasManageYet')} />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  headerWrap: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  hint: {
    ...typography.meta,
  },
  addCardBody: {
    gap: spacing.sm + 2,
  },
  itemWrap: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: {
    ...typography.rowTitle,
    flex: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowInput: {
    flex: 1,
  },
  savedIndicator: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
