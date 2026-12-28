import { Platform, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import Colors from '@/constants/Colors';
import { radius, spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export type ChipTone = 'accent' | 'danger' | 'warning' | 'success';

export interface ChipProps {
  label: string;
  selected?: boolean;
  count?: number;
  tone?: ChipTone;
  onPress: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Chip({
  label,
  selected = false,
  count,
  tone = 'accent',
  onPress,
  accessibilityLabel,
  style,
}: ChipProps) {
  const c = Colors[useColorScheme()];

  const tonePalette: Record<ChipTone, { bg: string; border: string; fg: string }> = {
    accent: { bg: c.accentBg, border: c.accent, fg: c.accent },
    danger: { bg: c.dangerBg, border: c.danger, fg: c.danger },
    warning: { bg: c.warningBg, border: c.warning, fg: c.warning },
    success: { bg: c.whatsappBg, border: c.whatsapp, fg: c.whatsapp },
  };

  const active = tonePalette[tone];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (count != null ? `${label} ${count}` : label)}
      accessibilityState={{ selected }}
      hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
      android_ripple={Platform.OS === 'android' ? { color: active.bg, borderless: false } : undefined}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? active.bg : c.surface,
          borderColor: selected ? active.border : c.border,
          opacity: pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: selected ? active.fg : c.textSecondary, fontWeight: selected ? '600' : '500' },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {count != null ? (
        <Text
          style={[
            styles.count,
            tabularNums,
            { color: selected ? active.fg : c.textMuted },
          ]}
          numberOfLines={1}
        >
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    overflow: 'hidden',
  },
  label: {
    ...typography.meta,
  },
  count: {
    ...typography.caption,
    fontWeight: '600',
  },
});
