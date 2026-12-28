import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import Colors from '@/constants/Colors';
import { spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export type ListRowTone = 'default' | 'muted' | 'accent' | 'success' | 'warning' | 'danger';

export interface ListRowProps {
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  metaTone?: ListRowTone;
  leading?: ReactNode;
  /** Optional 3px semantic left rail on urgent/overdue rows. */
  railColor?: string | null;
  /** Right-aligned primary tabular figure (e.g. ₹12,500). */
  trailingValue?: string | null;
  /** Right-aligned compact meta line below `trailingValue`. */
  trailingMeta?: string | null;
  trailingTone?: ListRowTone;
  /** Slot for inline buttons/badges on the far right. */
  trailing?: ReactNode;
  /** Optional bottom content rendered beneath the main row inside the same hairline container. */
  footer?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  strikethrough?: boolean;
  showDivider?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export function ListRow({
  title,
  subtitle,
  meta,
  metaTone = 'muted',
  leading,
  railColor,
  trailingValue,
  trailingMeta,
  trailingTone = 'default',
  trailing,
  footer,
  onPress,
  onLongPress,
  selected = false,
  strikethrough = false,
  showDivider = true,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ListRowProps) {
  const c = Colors[useColorScheme()];

  const toneColor: Record<ListRowTone, string> = {
    default: c.text,
    muted: c.textMuted,
    accent: c.accent,
    success: c.whatsapp,
    warning: c.warning,
    danger: c.danger,
  };

  const inner = (
    <>
      {railColor ? (
        <View style={[styles.rail, { backgroundColor: railColor }]} accessibilityElementsHidden />
      ) : null}
      <View style={styles.contentWrap}>
        <View style={styles.mainLine}>
          {leading ? <View style={styles.leading}>{leading}</View> : null}
          <View style={styles.textCol}>
            <Text
              style={[
                styles.title,
                { color: strikethrough ? c.textMuted : c.text },
                strikethrough && styles.strike,
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: c.textMuted }]} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
            {meta ? (
              <Text style={[styles.meta, { color: toneColor[metaTone] }]} numberOfLines={1}>
                {meta}
              </Text>
            ) : null}
          </View>
          {trailingValue != null || trailingMeta != null ? (
            <View style={styles.valueCol}>
              {trailingValue != null ? (
                <Text
                  style={[styles.trailingValue, tabularNums, { color: toneColor[trailingTone] }]}
                  numberOfLines={1}
                >
                  {trailingValue}
                </Text>
              ) : null}
              {trailingMeta != null ? (
                <Text
                  style={[styles.trailingMeta, tabularNums, { color: c.textMuted }]}
                  numberOfLines={1}
                >
                  {trailingMeta}
                </Text>
              ) : null}
            </View>
          ) : null}
          {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
        </View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </>
  );

  const rowBaseStyle = [
    styles.row,
    {
      backgroundColor: selected ? c.accentBg : c.surface,
      borderBottomColor: c.border,
      borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
    },
    style,
  ];

  if (!onPress && !onLongPress) {
    return <View style={rowBaseStyle}>{inner}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={selected ? { selected: true } : undefined}
      android_ripple={Platform.OS === 'android' ? { color: c.surfaceAlt } : undefined}
      style={({ pressed }) => [
        ...rowBaseStyle,
        pressed && Platform.OS !== 'android' ? { backgroundColor: selected ? c.accentBg : c.surfaceAlt } : null,
      ]}
    >
      {inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'relative',
    minHeight: 58,
    overflow: 'hidden',
  },
  rail: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
  },
  contentWrap: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
  },
  mainLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  leading: {
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  subtitle: {
    ...typography.meta,
  },
  meta: {
    ...typography.caption,
    fontWeight: '600',
    marginTop: 1,
  },
  valueCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    flexShrink: 0,
    gap: 2,
  },
  trailingValue: {
    ...typography.body,
    fontWeight: '700',
  },
  trailingMeta: {
    ...typography.caption,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  footer: {
    marginTop: 2,
  },
});
