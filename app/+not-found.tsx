import { Stack, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useLanguage } from '@/contexts/LanguageContext';

export default function NotFoundScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();

  return (
    <>
      <Stack.Screen options={{ title: t('screenNotFoundTitle') }} />
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <EmptyState
          icon="compass-outline"
          title={t('screenNotFoundTitle')}
          actionLabel={t('goToHomeScreen')}
          actionIcon="home-outline"
          onAction={() => router.replace('/areas')}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
