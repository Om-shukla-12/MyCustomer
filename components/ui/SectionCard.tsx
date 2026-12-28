import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import Colors from '@/constants/Colors';
import { radius, spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export interface SectionCardProps {
  title?: string;
  trailing?: ReactNode;
  children: ReactNode;
  /** Set true to apply standard horizontal/vertical padding inside the card body. */
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function SectionCard({
  title,
  trailing,
  children,
  padded = false,
  style,
  contentStyle,
}: SectionCardProps) {
  const c = Colors[useColorScheme()];

  return (
    <View style={[styles.wrap, style]}>
      {title || trailing ? (
        <View style={styles.header}>
          {title ? (
            <Text style={[styles.title, { color: c.textSecondary }]} numberOfLines={1}>
              {title}
            </Text>
          ) : (
            <View />
          )}
          {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
        </View>
      ) : null}
      <View
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border },
          padded && styles.padded,
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs + 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    minHeight: 22,
  },
  title: {
    ...typography.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  padded: {
    padding: spacing.lg,
  },
});
