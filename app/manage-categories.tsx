import { useCallback, useRef } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';

import {
  EmptyState,
  ErrorBanner,
  IconButton,
  ListRow,
  LoadingState,
  SectionCard,
  StatusBadge,
  useOptionalToast,
} from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAsyncQuery } from '@/hooks/useAsyncQuery';
import {
  deleteBusinessCategory,
  getBusinessCategoriesWithCounts,
  type BusinessCategoryWithCount,
} from '@/lib/businessQueries';

export default function ManageCategoriesScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const toast = useOptionalToast();
  const isFirstFocus = useRef(true);

  const loadCategories = useCallback(() => getBusinessCategoriesWithCounts(), []);
  const {
    data: categories,
    loading,
    refreshing,
    error,
    reload,
    refresh,
  } = useAsyncQuery<BusinessCategoryWithCount[]>(loadCategories, [], {
    initialData: [],
  });

  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      void reload();
    }, [reload])
  );

  const handleDelete = useCallback(
    (category: BusinessCategoryWithCount) => {
      if (category.count > 0) {
        Alert.alert(
          t('categoryInUseTitle'),
          t('categoryInUseMessage', { count: String(category.count) })
        );
        return;
      }
      Alert.alert(
        t('deleteCategoryConfirmTitle', { name: category.name }),
        t('deleteCategoryConfirmMessage'),
        [
          { text: t('cancel'), style: 'cancel' },
          {
            text: t('delete'),
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteBusinessCategory(category.id);
                await reload();
                toast?.showToast({ message: t('delete'), tone: 'success' });
              } catch {
                if (toast) {
                  toast.showToast({ message: t('saveFailed'), tone: 'danger' });
                } else {
                  Alert.alert(t('category'), t('saveFailed'));
                }
              }
            },
          },
        ]
      );
    },
    [reload, t, toast]
  );

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: c.bg }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          tintColor={c.accent}
        />
      }
    >
      <Stack.Screen options={{ title: t('stackTitleManageCategories') }} />

      <View style={styles.inner}>
        {error ? (
          <ErrorBanner
            message={t('loadFailed')}
            retryLabel={t('retry')}
            onRetry={() => void reload()}
          />
        ) : null}

        {loading && categories.length === 0 ? (
          <LoadingState message={t('loading')} />
        ) : categories.length === 0 && !error ? (
          <EmptyState icon="pricetag-outline" title={t('noCategoriesYet')} />
        ) : categories.length > 0 ? (
          <SectionCard>
            {categories.map((item, idx) => {
              const countLabel = `${item.count} ${
                item.count === 1 ? t('customerCountOne') : t('customerCountMany')
              }`;
              return (
                <ListRow
                  key={item.id}
                  title={item.name}
                  subtitle={countLabel}
                  showDivider={idx < categories.length - 1}
                  trailing={
                    <View style={styles.trailing}>
                      <StatusBadge
                        label={String(item.count)}
                        tone={item.count > 0 ? 'accent' : 'neutral'}
                        numeric
                      />
                      <IconButton
                        icon="trash-outline"
                        tone={item.count > 0 ? 'muted' : 'danger'}
                        size={18}
                        accessibilityLabel={`${t('delete')} ${item.name}`}
                        onPress={() => handleDelete(item)}
                      />
                    </View>
                  }
                />
              );
            })}
          </SectionCard>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['3xl'],
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 600,
    gap: spacing.lg,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
