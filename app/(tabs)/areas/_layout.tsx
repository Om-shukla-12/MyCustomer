import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';

import { AppHeaderTitle } from '@/components/AppHeaderTitle';
import { IconButton } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';

export default function AreasStackLayout() {
  const c = Colors[useColorScheme()];
  const router = useRouter();
  const { t } = useLanguage();

  const renderHeaderTitle = useCallback(
    (props: { children?: string }) => <AppHeaderTitle {...props} />,
    []
  );

  return (
    <Stack
      screenOptions={{
        headerTitle: renderHeaderTitle,
        headerStyle: { backgroundColor: c.surface },
        headerTintColor: c.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: t('tabAreas'),
          headerBackVisible: false,
          headerLeft: () => null,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon="search-outline"
                size={22}
                visualSize={40}
                accessibilityLabel={t('tabContacts')}
                onPress={() => router.push('/contacts')}
              />
              <IconButton
                icon="settings-outline"
                size={22}
                visualSize={40}
                accessibilityLabel={t('settingsA11y')}
                onPress={() => router.push('/settings')}
              />
            </View>
          ),
        }}
      />
      <Stack.Screen name="[name]" />
    </Stack>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginRight: spacing.xs,
  },
});
