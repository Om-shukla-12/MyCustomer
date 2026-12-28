import { Ionicons } from '@expo/vector-icons';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  showBottomBorder?: boolean;
};

export function OptionRow({ label, selected, onPress, showBottomBorder = true }: Props) {
  const c = Colors[useColorScheme()];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      android_ripple={Platform.OS === 'android' ? { color: c.surfaceAlt } : undefined}
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: c.border,
          borderBottomWidth: showBottomBorder ? StyleSheet.hairlineWidth : 0,
          backgroundColor: selected ? c.accentBg : pressed && Platform.OS !== 'android' ? c.surfaceAlt : 'transparent',
        },
      ]}
    >
      <Text style={[styles.label, { color: selected ? c.accent : c.text, fontWeight: selected ? '600' : '400' }]}>
        {label}
      </Text>
      {selected ? <Ionicons name="checkmark" size={20} color={c.accent} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 48,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  label: {
    ...typography.body,
    flex: 1,
  },
});
