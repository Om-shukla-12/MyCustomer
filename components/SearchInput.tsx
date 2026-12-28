import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { radius, spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { IconButton } from '@/components/ui/IconButton';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  onClear?: () => void;
  clearAccessibilityLabel?: string;
};

export function SearchInput({
  value,
  onChangeText,
  placeholder,
  onClear,
  clearAccessibilityLabel = 'Clear search',
}: Props) {
  const c = Colors[useColorScheme()];
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: c.surface,
          borderColor: focused ? c.accent : c.border,
          borderWidth: focused ? 1.5 : 1,
        },
      ]}
    >
      <Ionicons name="search" size={18} color={focused ? c.accent : c.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={c.textMuted}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        style={[styles.input, { color: c.text }]}
      />
      {value.length > 0 ? (
        <IconButton
          icon="close-circle"
          size={18}
          visualSize={28}
          tone="muted"
          accessibilityLabel={clearAccessibilityLabel}
          onPress={() => {
            if (onClear) onClear();
            else onChangeText('');
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    borderRadius: radius.sm,
  },
  input: {
    flex: 1,
    ...typography.body,
    paddingVertical: spacing.sm,
    minWidth: 0,
  },
});
