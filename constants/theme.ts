import { Platform, type Insets, type TextStyle, type ViewStyle } from 'react-native';
import { DarkTheme, DefaultTheme, type Theme } from 'expo-router';

import Colors, { type ColorScheme } from '@/constants/Colors';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  caption: {
    fontSize: 12,
    lineHeight: 16,
  } satisfies TextStyle,
  meta: {
    fontSize: 13,
    lineHeight: 18,
  } satisfies TextStyle,
  body: {
    fontSize: 15,
    lineHeight: 20,
  } satisfies TextStyle,
  rowTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  } satisfies TextStyle,
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
  } satisfies TextStyle,
  hero: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  } satisfies TextStyle,
} as const;

export const tabularNums: TextStyle = {
  fontVariant: ['tabular-nums'],
};

export const hitTarget = 44;

export const defaultHitSlop: Insets = {
  top: 8,
  bottom: 8,
  left: 8,
  right: 8,
};

/**
 * Returns symmetric hitSlop that expands a smaller control to at least `minSize` (default 44).
 */
export function makeHitSlop(visualSize: number, minSize: number = hitTarget): Insets {
  const pad = Math.max(0, Math.ceil((minSize - visualSize) / 2));
  return { top: pad, bottom: pad, left: pad, right: pad };
}

/**
 * Subtle elevation reserved for floating chrome (FAB, popovers, toasts).
 * List rows and cards stay flat with hairline borders.
 */
export function elevation(scheme: ColorScheme, level: 'none' | 'popover' | 'floating' = 'floating'): ViewStyle {
  if (level === 'none') return {};

  const shadowColor = Colors[scheme].shadow;
  const isDark = scheme === 'dark';

  if (level === 'popover') {
    return Platform.select<ViewStyle>({
      ios: {
        shadowColor,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: isDark ? 0.36 : 0.12,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
      default: {
        boxShadow: isDark
          ? '0px 3px 10px rgba(0, 0, 0, 0.42)'
          : '0px 3px 10px rgba(20, 22, 26, 0.12)',
      } as ViewStyle,
    }) ?? {};
  }

  return Platform.select<ViewStyle>({
    ios: {
      shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.44 : 0.16,
      shadowRadius: 12,
    },
    android: {
      elevation: 6,
    },
    default: {
      boxShadow: isDark
        ? '0px 6px 16px rgba(0, 0, 0, 0.5)'
        : '0px 6px 16px rgba(20, 22, 26, 0.16)',
    } as ViewStyle,
  }) ?? {};
}

export function getNavigationTheme(scheme: ColorScheme): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const c = Colors[scheme];

  return {
    ...base,
    dark: scheme === 'dark',
    colors: {
      ...base.colors,
      primary: c.accent,
      background: c.bg,
      card: c.surface,
      text: c.text,
      border: c.border,
      notification: c.danger,
    },
  };
}
