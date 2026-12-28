import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import Colors from '@/constants/Colors';
import { spacing } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { CallButton } from '@/components/CallButton';
import {
  DetailHeader,
  EmptyState,
  ErrorBanner,
  IconButton,
  InfoRow,
  LoadingState,
  SectionCard,
  useToast,
} from '@/components/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { useConfirmDeleteWithUndo } from '@/hooks/useConfirmDeleteWithUndo';
import {
  getBusinessContactById,
  restoreBusinessContact,
  softDeleteBusinessContact,
  type BusinessContactDetail,
} from '@/lib/businessQueries';
import { shareBusinessContact } from '@/lib/businessShare';
import { formatPhoneDisplay } from '@/lib/phone';

export default function BusinessContactDetailScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirmDeleteWithUndo(showToast);
  const { id } = useLocalSearchParams<{ id: string }>();
  const contactId = Number(id);
  const isValidId = Number.isInteger(contactId) && contactId > 0;

  const [contact, setContact] = useState<BusinessContactDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef(0);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (!isValidId) {
        setContact(null);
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
        const detail = await getBusinessContactById(contactId);
        if (reqId !== reqIdRef.current) return;
        setContact(detail);
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        console.warn('Failed to load business contact:', err);
        setError(t('loadFailed'));
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [contactId, isValidId, t]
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
      router.replace('/business');
    }
  };

  const handleShare = async () => {
    if (!contact) return;
    try {
      await shareBusinessContact(contact, t);
    } catch (err) {
      console.warn('Failed to share business contact:', err);
      showToast({ message: t('actionFailed'), tone: 'danger' });
    }
  };

  const handleDelete = () => {
    if (!contact) return;
    confirmDelete({
      title: t('deleteBusinessContactConfirmTitle'),
      message: t('deleteBusinessContactConfirmMessage', { name: contact.name }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      deletedMessage: t('businessContactDeleted'),
      undoLabel: t('undo'),
      okLabel: t('ok'),
      onDelete: async () => {
        await softDeleteBusinessContact(contactId);
        setTimeout(() => handleGoBack(), 0);
      },
      onUndo: () => restoreBusinessContact(contactId),
      onError: () => {
        showToast({ message: t('actionFailed'), tone: 'danger' });
      },
    });
  };

  if (loading && !contact) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleBusinessDetail') }} />
        <LoadingState message={t('loading')} />
      </View>
    );
  }

  if (error && !contact) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleBusinessDetail') }} />
        <View style={styles.centeredWrap}>
          <ErrorBanner message={error} retryLabel={t('retry')} onRetry={() => void loadData(false)} />
        </View>
      </View>
    );
  }

  if (!contact) {
    return (
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: t('stackTitleBusinessDetail') }} />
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
          title: contact.name,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon="share-outline"
                visualSize={36}
                size={21}
                accessibilityLabel={t('shareBusinessContactA11y')}
                onPress={() => void handleShare()}
              />
              <IconButton
                icon="create-outline"
                visualSize={36}
                size={21}
                accessibilityLabel={t('editBusinessContactTitle')}
                onPress={() => router.push({ pathname: '/business/form', params: { id: String(contactId) } })}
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
        title={contact.name}
        icon="business-outline"
        badgeLabel={contact.categoryName}
        badgeTone="accent"
        actions={
          <CallButton
            phoneNumber={contact.primaryNumber}
            size="lg"
            accessibilityLabel={`${t('call')} ${contact.name}`}
          />
        }
      />

      <SectionCard title={t('primary')}>
        <InfoRow
          label={t('primaryNumberField')}
          value={formatPhoneDisplay(contact.primaryNumber)}
          tabular
          showDivider={contact.numbers.length > 0}
        />
        {contact.numbers.map((n, idx) => (
          <InfoRow
            key={n.id}
            label={n.label}
            value={formatPhoneDisplay(n.phoneNumber)}
            tabular
            showDivider={idx < contact.numbers.length - 1}
            trailing={
              <CallButton phoneNumber={n.phoneNumber} accessibilityLabel={`${t('call')} ${n.label}`} />
            }
          />
        ))}
      </SectionCard>

      {contact.notes ? (
        <SectionCard title={t('notes')}>
          <InfoRow label={t('notes')} value={contact.notes} stacked showDivider={false} />
        </SectionCard>
      ) : null}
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
});
