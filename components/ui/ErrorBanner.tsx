import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { radius, spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { Button } from '@/components/ui/Button';

export interface ErrorBannerProps {
  message: string;
  title?: string;
  retryLabel?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function ErrorBanner({
  message,
  title,
  retryLabel = 'Retry',
  onRetry,
  style,
}: ErrorBannerProps) {
  const c = Colors[useColorScheme()];

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        { backgroundColor: c.dangerBg, borderColor: c.dangerBorder },
        style,
      ]}
    >
      <Ionicons name="alert-circle-outline" size={20} color={c.danger} style={styles.icon} />
      <View style={styles.textCol}>
        {title ? (
          <Text style={[styles.title, { color: c.danger }]}>{title}</Text>
        ) : null}
        <Text style={[styles.message, { color: c.danger }]}>{message}</Text>
        {onRetry ? (
          <View style={styles.retryWrap}>
            <Button
              label={retryLabel}
              variant="danger"
              size="sm"
              onPress={onRetry}
              icon="refresh-outline"
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  icon: {
    marginTop: 1,
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.meta,
    fontWeight: '700',
  },
  message: {
    ...typography.meta,
  },
  retryWrap: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
});
