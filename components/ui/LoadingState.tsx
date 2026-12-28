import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export interface LoadingStateProps {
  message?: string;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function LoadingState({ message, compact = false, style }: LoadingStateProps) {
  const c = Colors[useColorScheme()];

  return (
    <View
      style={[
        styles.container,
        compact ? styles.compact : styles.full,
        { backgroundColor: compact ? 'transparent' : c.bg },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel={message ?? 'Loading'}
    >
      <ActivityIndicator size={compact ? 'small' : 'large'} color={c.accent} />
      {message ? (
        <Text style={[styles.message, { color: c.textMuted }]}>{message}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  full: {
    flex: 1,
    padding: spacing['2xl'],
  },
  compact: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  message: {
    ...typography.meta,
    textAlign: 'center',
  },
});
