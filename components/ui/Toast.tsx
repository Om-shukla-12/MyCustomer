import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Colors from '@/constants/Colors';
import { elevation, hitTarget, radius, spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export type ToastTone = 'default' | 'success' | 'danger';

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

interface ActiveToast extends ToastOptions {
  id: number;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (options: ToastOptions | string) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export interface ToastProviderProps {
  children: ReactNode;
  bottomOffset?: number;
}

export function ToastProvider({ children, bottomOffset = 16 }: ToastProviderProps) {
  const scheme = useColorScheme();
  const c = Colors[scheme];
  const insets = useSafeAreaInsets();

  const [toast, setToast] = useState<ActiveToast | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  const idRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animValue = useRef(new Animated.Value(0)).current;
  const activeIdRef = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(enabled);
    });

    return () => {
      mounted = false;
      sub.remove();
      if (timerRef.current) clearTimeout(timerRef.current);
      animValue.stopAnimation();
    };
  }, [animValue]);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideToast = useCallback(() => {
    clearTimer();
    const dismissingId = activeIdRef.current;
    if (dismissingId === null) return;

    if (reduceMotion) {
      animValue.setValue(0);
      activeIdRef.current = null;
      setToast(null);
      return;
    }

    Animated.timing(animValue, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && activeIdRef.current === dismissingId) {
        activeIdRef.current = null;
        setToast(null);
      }
    });
  }, [animValue, clearTimer, reduceMotion]);

  const showToast = useCallback(
    (input: ToastOptions | string) => {
      clearTimer();
      animValue.stopAnimation();

      const options: ToastOptions = typeof input === 'string' ? { message: input } : input;
      const id = ++idRef.current;
      activeIdRef.current = id;

      const next: ActiveToast = {
        ...options,
        id,
        tone: options.tone ?? 'default',
      };
      setToast(next);

      if (reduceMotion) {
        animValue.setValue(1);
      } else {
        animValue.setValue(0);
        Animated.spring(animValue, {
          toValue: 1,
          damping: 22,
          stiffness: 260,
          mass: 0.9,
          useNativeDriver: true,
        }).start();
      }

      const timeoutMs = options.duration ?? (options.actionLabel ? 4500 : 3200);
      timerRef.current = setTimeout(() => {
        if (activeIdRef.current === id) {
          hideToast();
        }
      }, timeoutMs);
    },
    [animValue, clearTimer, hideToast, reduceMotion]
  );

  const value = useMemo<ToastContextValue>(
    () => ({ showToast, hideToast }),
    [showToast, hideToast]
  );

  const tonePalette = useMemo(() => {
    if (!toast || toast.tone === 'default') {
      return {
        bg: scheme === 'dark' ? c.surfaceAlt : '#1e2228',
        fg: '#f5f4f0',
        border: scheme === 'dark' ? c.border : 'transparent',
        actionColor: scheme === 'dark' ? c.accent : '#8bc4ff',
        icon: null as keyof typeof Ionicons.glyphMap | null,
      };
    }
    if (toast.tone === 'success') {
      return {
        bg: c.whatsappBg,
        fg: c.whatsapp,
        border: c.whatsapp,
        actionColor: c.whatsapp,
        icon: 'checkmark-circle-outline' as const,
      };
    }
    return {
      bg: c.dangerBg,
      fg: c.danger,
      border: c.dangerBorder,
      actionColor: c.danger,
      icon: 'alert-circle-outline' as const,
    };
  }, [c, scheme, toast]);

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <Animated.View
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            style={[
              styles.toastWrap,
              {
                bottom: Math.max(insets.bottom, 12) + bottomOffset,
                opacity: animValue,
                transform: [{ translateY }],
              },
            ]}
          >
            <View
              style={[
                styles.toast,
                {
                  backgroundColor: tonePalette.bg,
                  borderColor: tonePalette.border,
                  borderWidth: tonePalette.border === 'transparent' ? 0 : 1,
                },
                elevation(scheme, 'floating'),
              ]}
            >
              {tonePalette.icon ? (
                <Ionicons name={tonePalette.icon} size={18} color={tonePalette.fg} />
              ) : null}
              <Text style={[styles.message, { color: tonePalette.fg }]} numberOfLines={2}>
                {toast.message}
              </Text>
              {toast.actionLabel && toast.onAction ? (
                <Pressable
                  onPress={() => {
                    const cb = toast.onAction;
                    hideToast();
                    cb?.();
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={toast.actionLabel}
                  android_ripple={Platform.OS === 'android' ? { color: 'rgba(255,255,255,0.2)', borderless: true } : undefined}
                  style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.7 }]}
                >
                  <Text style={[styles.actionLabel, { color: tonePalette.actionColor }]}>
                    {toast.actionLabel}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

export function useOptionalToast(): ToastContextValue | null {
  return useContext(ToastContext);
}

const styles = StyleSheet.create({
  toastWrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
  },
  toast: {
    width: '100%',
    maxWidth: 460,
    minHeight: hitTarget + 4,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  message: {
    flex: 1,
    ...typography.meta,
    fontWeight: '500',
  },
  actionBtn: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    flexShrink: 0,
  },
  actionLabel: {
    ...typography.meta,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
});
