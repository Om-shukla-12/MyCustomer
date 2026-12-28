import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import Colors from '@/constants/Colors';
import { radius, spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export type StatusBadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusBadgeTone;
  numeric?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function StatusBadge({ label, tone = 'neutral', numeric = false, style }: StatusBadgeProps) {
  const c = Colors[useColorScheme()];

  const palette: Record<StatusBadgeTone, { bg: string; fg: string; border: string }> = {
    neutral: { bg: c.surfaceAlt, fg: c.textSecondary, border: c.border },
    accent: { bg: c.accentBg, fg: c.accent, border: 'transparent' },
    success: { bg: c.whatsappBg, fg: c.whatsapp, border: 'transparent' },
    warning: { bg: c.warningBg, fg: c.warning, border: 'transparent' },
    danger: { bg: c.dangerBg, fg: c.danger, border: c.dangerBorder },
  };

  const p = palette[tone];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: p.bg, borderColor: p.border, borderWidth: p.border === 'transparent' ? 0 : StyleSheet.hairlineWidth },
        style,
      ]}
    >
      <Text style={[styles.text, { color: p.fg }, numeric && tabularNums]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    minHeight: 22,
    justifyContent: 'center',
  },
  text: {
    ...typography.caption,
    fontWeight: '600',
  },
});
