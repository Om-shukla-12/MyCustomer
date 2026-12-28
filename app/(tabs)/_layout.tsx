import { useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeaderTitle } from '@/components/AppHeaderTitle';
import { IconButton } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';

export default function TabLayout() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const renderHeaderTitle = useCallback(
    (props: { children?: string }) => <AppHeaderTitle {...props} />,
    []
  );

  const renderSettingsButton = useCallback(
    () => (
      <IconButton
        icon="settings-outline"
        size={22}
        visualSize={40}
        accessibilityLabel={t('settingsA11y')}
        onPress={() => router.push('/settings')}
        style={styles.headerAction}
      />
    ),
    [router, t]
  );

  const bottomPadding = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.tabIconSelected,
        tabBarInactiveTintColor: c.tabIconDefault,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 64 + bottomPadding,
          paddingTop: 8,
          paddingBottom: bottomPadding,
        },
        tabBarIconStyle: styles.tabIcon,
        tabBarLabelStyle: styles.tabLabel,
        headerStyle: {
          backgroundColor: c.surface,
        },
        headerTintColor: c.text,
        headerShadowVisible: false,
        headerTitle: renderHeaderTitle,
        headerRight: renderSettingsButton,
      }}
    >
      <Tabs.Screen
        name="areas"
        options={{
          headerShown: false,
          title: t('tabAreas'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="today"
        options={{
          title: t('tabToday'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="business"
        options={{
          title: t('tabBusiness'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'briefcase' : 'briefcase-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="sales"
        options={{
          title: t('tabSales'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'cube' : 'cube-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="lic"
        options={{
          title: t('tabLic'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'shield-checkmark' : 'shield-checkmark-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          href: null,
          title: t('tabContacts'),
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          href: null,
          title: t('tabStock'),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerAction: {
    marginRight: spacing.xs,
  },
  tabIcon: {
    marginBottom: 1,
  },
  tabLabel: {
    ...typography.caption,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
});
