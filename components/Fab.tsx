import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';

import Colors from '@/constants/Colors';
import { elevation, hitTarget, radius, spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useLanguage } from '@/contexts/LanguageContext';

export type FabAction = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
};

type Props = {
  href?: Href;
  accessibilityLabel?: string;
  actions?: FabAction[];
};

export function Fab({ href = '/customer/form', accessibilityLabel, actions }: Props) {
  const scheme = useColorScheme();
  const c = Colors[scheme];
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  const resolvedLabel = accessibilityLabel ?? t('addCustomerLabel');

  const handlePrimaryPress = () => {
    if (actions) {
      setOpen(true);
    } else {
      router.push(href);
    }
  };

  return (
    <>
      {actions ? (
        <Modal
          visible={open}
          transparent
          animationType="fade"
          onRequestClose={() => setOpen(false)}
        >
          <Pressable
            style={[styles.backdrop, { backgroundColor: c.scrim }]}
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel={t('cancel')}
          >
            <View style={styles.menuWrap}>
              {actions.map((action) => (
                <Pressable
                  key={action.key}
                  onPress={() => {
                    setOpen(false);
                    action.onPress();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  android_ripple={Platform.OS === 'android' ? { color: c.surfaceAlt } : undefined}
                  style={({ pressed }) => [
                    styles.menuItem,
                    {
                      backgroundColor: c.surface,
                      borderColor: c.border,
                      transform: [{ scale: pressed ? 0.97 : 1 }],
                    },
                    elevation(scheme, 'popover'),
                  ]}
                >
                  <Text style={[styles.menuLabel, { color: c.text }]}>{action.label}</Text>
                  <View style={[styles.menuIcon, { backgroundColor: c.accentBg }]}>
                    <Ionicons name={action.icon} size={18} color={c.accent} />
                  </View>
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Modal>
      ) : null}
      <Pressable
        onPress={handlePrimaryPress}
        accessibilityRole="button"
        accessibilityLabel={resolvedLabel}
        accessibilityState={actions ? { expanded: open } : undefined}
        android_ripple={
          Platform.OS === 'android'
            ? { color: 'rgba(255, 255, 255, 0.25)', borderless: true, radius: 28 }
            : undefined
        }
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: c.accent,
            opacity: pressed ? 0.9 : 1,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
          elevation(scheme, 'floating'),
        ]}
      >
        <Ionicons name="add" size={28} color={c.accentSolidText} />
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing['2xl'],
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  backdrop: {
    flex: 1,
  },
  menuWrap: {
    position: 'absolute',
    right: spacing.xl,
    bottom: 92,
    gap: spacing.sm + 2,
    alignItems: 'flex-end',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: hitTarget + 2,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: 5,
    overflow: 'hidden',
  },
  menuLabel: {
    ...typography.meta,
    fontWeight: '600',
  },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
