import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { StatusBadge, type StatusBadgeTone } from '@/components/ui/StatusBadge';
import { getInitials } from '@/components/utils/initials';

export interface DetailHeaderProps {
  title: string;
  subtitle?: string | null;
  /** Shows initials inside a circular avatar badge when provided without `icon`. */
  initials?: string;
  /** Shows an Ionicon inside the circular badge instead of initials. */
  icon?: keyof typeof Ionicons.glyphMap;
  badgeLabel?: string | null;
  badgeTone?: StatusBadgeTone;
  badge?: ReactNode;
  /** Slot for primary action buttons (e.g. Call / WhatsApp / Record payment). */
  actions?: ReactNode;
  tone?: 'accent' | 'success' | 'warning' | 'danger' | 'neutral';
  style?: StyleProp<ViewStyle>;
}

export function DetailHeader({
  title,
  subtitle,
  initials,
  icon,
  badgeLabel,
  badgeTone = 'accent',
  badge,
  actions,
  tone = 'accent',
  style,
}: DetailHeaderProps) {
  const c = Colors[useColorScheme()];

  const badgePalette: Record<NonNullable<DetailHeaderProps['tone']>, { bg: string; fg: string }> = {
    accent: { bg: c.accentBg, fg: c.accent },
    success: { bg: c.whatsappBg, fg: c.whatsapp },
    warning: { bg: c.warningBg, fg: c.warning },
    danger: { bg: c.dangerBg, fg: c.danger },
    neutral: { bg: c.surfaceAlt, fg: c.textSecondary },
  };

  const p = badgePalette[tone];
  const resolvedInitials = initials ?? getInitials(title);

  return (
    <View style={[styles.container, style]}>
      <View style={[styles.avatar, { backgroundColor: p.bg }]}>
        {icon ? (
          <Ionicons name={icon} size={30} color={p.fg} />
        ) : (
          <Text style={[styles.avatarText, { color: p.fg }]}>{resolvedInitials}</Text>
        )}
      </View>
      <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: c.textSecondary }]} numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
      {badge ? (
        <View style={styles.badgeWrap}>{badge}</View>
      ) : badgeLabel ? (
        <View style={styles.badgeWrap}>
          <StatusBadge label={badgeLabel} tone={badgeTone} />
        </View>
      ) : null}
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs + 2,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '700',
  },
  title: {
    ...typography.hero,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    textAlign: 'center',
  },
  badgeWrap: {
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
