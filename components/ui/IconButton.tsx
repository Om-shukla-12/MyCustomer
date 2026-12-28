import { Platform, Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { hitTarget, makeHitSlop } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export type IconButtonTone = 'default' | 'muted' | 'accent' | 'whatsapp' | 'danger';

export interface IconButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  icon: keyof typeof Ionicons.glyphMap;
  accessibilityLabel: string;
  size?: number;
  visualSize?: number;
  tone?: IconButtonTone;
  tinted?: boolean;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  accessibilityLabel,
  size = 20,
  visualSize = 38,
  tone = 'default',
  tinted = false,
  color,
  disabled = false,
  style,
  hitSlop,
  ...rest
}: IconButtonProps) {
  const c = Colors[useColorScheme()];

  const toneMap: Record<IconButtonTone, { fg: string; bg: string }> = {
    default: { fg: c.text, bg: c.surfaceAlt },
    muted: { fg: c.textMuted, bg: c.surfaceAlt },
    accent: { fg: c.accent, bg: c.accentBg },
    whatsapp: { fg: c.whatsapp, bg: c.whatsappBg },
    danger: { fg: c.danger, bg: c.dangerBg },
  };

  const resolvedColor = color ?? (disabled ? c.textMuted : toneMap[tone].fg);
  const resolvedBg = tinted ? toneMap[tone].bg : 'transparent';
  const computedHitSlop = hitSlop ?? makeHitSlop(visualSize, hitTarget);

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      hitSlop={computedHitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      android_ripple={
        Platform.OS === 'android'
          ? { color: tone === 'default' || tone === 'muted' ? c.surfaceAlt : toneMap[tone].bg, borderless: true, radius: Math.max(visualSize, hitTarget) / 2 }
          : undefined
      }
      style={({ pressed }) => [
        styles.base,
        {
          width: visualSize,
          height: visualSize,
          borderRadius: visualSize / 2,
          backgroundColor: resolvedBg,
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
          transform: [{ scale: pressed && !disabled ? 0.94 : 1 }],
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={size} color={resolvedColor} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
