import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { hitTarget, radius, spacing } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  trailingIcon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  icon,
  trailingIcon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  textStyle,
  accessibilityLabel,
  ...rest
}: ButtonProps) {
  const c = Colors[useColorScheme()];
  const isDisabled = disabled || loading;

  const palette: Record<ButtonVariant, { bg: string; border: string; text: string; ripple: string; borderWidth: number }> = {
    primary: {
      bg: c.accent,
      border: c.accent,
      text: c.accentSolidText,
      ripple: 'rgba(255, 255, 255, 0.22)',
      borderWidth: 0,
    },
    secondary: {
      bg: c.accentBg,
      border: c.accentBg,
      text: c.accent,
      ripple: c.focusRing,
      borderWidth: 0,
    },
    outline: {
      bg: c.surface,
      border: c.border,
      text: c.text,
      ripple: c.surfaceAlt,
      borderWidth: 1,
    },
    ghost: {
      bg: 'transparent',
      border: 'transparent',
      text: c.accent,
      ripple: c.accentBg,
      borderWidth: 0,
    },
    danger: {
      bg: c.dangerBg,
      border: c.dangerBorder,
      text: c.danger,
      ripple: c.dangerBorder,
      borderWidth: 1,
    },
  };

  const p = palette[variant];
  const sizeStyle =
    size === 'sm'
      ? { minHeight: hitTarget, paddingHorizontal: spacing.md, fontSize: 14, iconSize: 16 }
      : size === 'lg'
        ? { minHeight: 50, paddingHorizontal: spacing.xl, fontSize: 16, iconSize: 20 }
        : { minHeight: hitTarget, paddingHorizontal: spacing.lg, fontSize: 15, iconSize: 18 };

  return (
    <Pressable
      {...rest}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      android_ripple={Platform.OS === 'android' ? { color: p.ripple, borderless: false } : undefined}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: sizeStyle.minHeight,
          paddingHorizontal: sizeStyle.paddingHorizontal,
          backgroundColor: p.bg,
          borderColor: p.border,
          borderWidth: p.borderWidth,
          opacity: isDisabled ? 0.52 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.97 : 1 }],
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="small" color={p.text} />
        ) : icon ? (
          <Ionicons name={icon} size={sizeStyle.iconSize} color={p.text} />
        ) : null}
        <Text
          style={[
            styles.label,
            { color: p.text, fontSize: sizeStyle.fontSize },
            textStyle,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {!loading && trailingIcon ? (
          <Ionicons name={trailingIcon} size={sizeStyle.iconSize} color={p.text} />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  label: {
    fontWeight: '600',
    lineHeight: 20,
  },
});
