import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { hitTarget, makeHitSlop, radius, spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useLanguage } from '@/contexts/LanguageContext';
import { callNumber, openWhatsApp } from '@/lib/phone';

type Props = {
  phoneNumber: string;
  size?: 'sm' | 'lg';
  accessibilityLabel?: string;
};

const SM_VISUAL_SIZE = 38;
const SM_HIT_SLOP = makeHitSlop(SM_VISUAL_SIZE, hitTarget);

export function CallButton({ phoneNumber, size = 'sm', accessibilityLabel }: Props) {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();

  if (size === 'lg') {
    return (
      <View style={styles.lgGroup}>
        <Pressable
          onPress={() => openWhatsApp(phoneNumber)}
          accessibilityRole="button"
          accessibilityLabel={`${t('whatsapp')} ${phoneNumber}`}
          android_ripple={Platform.OS === 'android' ? { color: c.whatsappBg, borderless: false } : undefined}
          style={({ pressed }) => [
            styles.lgButton,
            {
              backgroundColor: c.whatsappBg,
              borderColor: c.whatsapp,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}
        >
          <Ionicons name="logo-whatsapp" size={18} color={c.whatsapp} />
          <Text style={[styles.lgLabel, { color: c.whatsapp }]}>{t('whatsapp')}</Text>
        </Pressable>
        <Pressable
          onPress={() => callNumber(phoneNumber)}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? `${t('call')} ${phoneNumber}`}
          android_ripple={Platform.OS === 'android' ? { color: 'rgba(255,255,255,0.22)', borderless: false } : undefined}
          style={({ pressed }) => [
            styles.lgButton,
            {
              backgroundColor: c.accent,
              borderColor: c.accent,
              opacity: pressed ? 0.9 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}
        >
          <Ionicons name="call" size={18} color={c.accentSolidText} />
          <Text style={[styles.lgLabel, { color: c.accentSolidText }]}>{t('call')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.smGroup}>
      <Pressable
        onPress={() => openWhatsApp(phoneNumber)}
        hitSlop={SM_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={`${t('whatsapp')} ${phoneNumber}`}
        android_ripple={
          Platform.OS === 'android'
            ? { color: c.whatsapp, borderless: true, radius: hitTarget / 2 }
            : undefined
        }
        style={({ pressed }) => [
          styles.smButton,
          {
            backgroundColor: c.whatsappBg,
            opacity: pressed ? 0.78 : 1,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
        ]}
      >
        <Ionicons name="logo-whatsapp" size={17} color={c.whatsapp} />
      </Pressable>
      <Pressable
        onPress={() => callNumber(phoneNumber)}
        hitSlop={SM_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? `${t('call')} ${phoneNumber}`}
        android_ripple={
          Platform.OS === 'android'
            ? { color: c.accent, borderless: true, radius: hitTarget / 2 }
            : undefined
        }
        style={({ pressed }) => [
          styles.smButton,
          {
            backgroundColor: c.accentBg,
            opacity: pressed ? 0.78 : 1,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
        ]}
      >
        <Ionicons name="call" size={18} color={c.accent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  smGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  smButton: {
    width: SM_VISUAL_SIZE,
    height: SM_VISUAL_SIZE,
    borderRadius: SM_VISUAL_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lgGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  lgButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: hitTarget,
    paddingVertical: 10,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  lgLabel: {
    ...typography.body,
    fontWeight: '600',
  },
});
