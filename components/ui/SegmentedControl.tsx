import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import Colors from '@/constants/Colors';
import { radius, spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
  count?: number;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  style,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const c = Colors[useColorScheme()];

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.track,
        { backgroundColor: c.surfaceAlt, borderColor: c.border },
        style,
      ]}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.count != null ? `${option.label} ${option.count}` : option.label}
            android_ripple={Platform.OS === 'android' ? { color: c.accentBg, borderless: false } : undefined}
            style={({ pressed }) => [
              styles.segment,
              active && { backgroundColor: c.surface, borderColor: c.border, borderWidth: StyleSheet.hairlineWidth },
              !active && pressed && { opacity: 0.72 },
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: active ? c.accent : c.textSecondary, fontWeight: active ? '600' : '500' },
              ]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
            {option.count != null ? (
              <Text
                style={[
                  styles.count,
                  tabularNums,
                  { color: active ? c.accent : c.textMuted },
                ]}
                numberOfLines={1}
              >
                {option.count}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm + 1,
    overflow: 'hidden',
  },
  label: {
    ...typography.meta,
  },
  count: {
    ...typography.caption,
    fontWeight: '600',
  },
});
