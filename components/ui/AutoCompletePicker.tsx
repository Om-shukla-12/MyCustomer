import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { elevation, radius, spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export interface AutoCompleteOption {
  value: string;
  label: string;
  searchText?: string;
}

export interface AutoCompletePickerProps {
  value: string;
  onChange: (value: string) => void;
  options: AutoCompleteOption[];
  placeholder: string;
  createLabel?: (trimmedValue: string) => string;
  maxVisible?: number;
  maxHeight?: number;
  accessibilityLabel?: string;
  error?: string | null;
}

function normalize(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function AutoCompletePicker({
  value,
  onChange,
  options,
  placeholder,
  createLabel,
  maxVisible,
  maxHeight = 220,
  accessibilityLabel,
  error,
}: AutoCompletePickerProps) {
  const scheme = useColorScheme();
  const c = Colors[scheme];
  const [focused, setFocused] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  const query = normalize(value);

  const matches = useMemo(() => {
    const filtered = query
      ? options.filter((opt) => {
          const haystack = normalize(opt.searchText ?? `${opt.value} ${opt.label}`);
          return haystack.includes(query);
        })
      : options;
    return maxVisible != null ? filtered.slice(0, maxVisible) : filtered;
  }, [options, query, maxVisible]);

  const exactMatch = useMemo(
    () => query.length > 0 && options.some((opt) => normalize(opt.value) === query),
    [options, query]
  );

  const showCreateOption = Boolean(createLabel && query.length > 0 && !exactMatch);
  const showDropdown = focused && (matches.length > 0 || showCreateOption);

  const hasError = Boolean(error);
  const borderColor = hasError ? c.danger : focused ? c.accent : c.border;

  return (
    <View style={styles.wrap}>
      <TextInput
        value={value}
        onChangeText={onChange}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        onFocus={() => {
          if (blurTimerRef.current) {
            clearTimeout(blurTimerRef.current);
            blurTimerRef.current = null;
          }
          setFocused(true);
        }}
        onBlur={() => {
          blurTimerRef.current = setTimeout(() => setFocused(false), 160);
        }}
        placeholder={placeholder}
        placeholderTextColor={c.textMuted}
        style={[
          styles.input,
          {
            color: c.text,
            borderColor,
            borderWidth: focused || hasError ? 1.5 : 1,
            backgroundColor: c.surface,
          },
        ]}
      />
      {showDropdown ? (
        <View
          style={[
            styles.dropdown,
            { backgroundColor: c.surface, borderColor: c.border },
            elevation(scheme, 'popover'),
          ]}
        >
          <ScrollView style={{ maxHeight }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {matches.map((option, idx) => {
              const isLast = idx === matches.length - 1 && !showCreateOption;
              const isSelected = normalize(option.value) === query && query.length > 0;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    onChange(option.value);
                    setFocused(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  android_ripple={Platform.OS === 'android' ? { color: c.surfaceAlt } : undefined}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      borderBottomColor: c.border,
                      borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
                      backgroundColor: isSelected ? c.accentBg : pressed && Platform.OS !== 'android' ? c.surfaceAlt : 'transparent',
                    },
                  ]}
                >
                  <Text style={[styles.optionText, { color: isSelected ? c.accent : c.text, fontWeight: isSelected ? '600' : '400' }]}>
                    {option.label}
                  </Text>
                  {isSelected ? <Ionicons name="checkmark" size={18} color={c.accent} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
          {showCreateOption && createLabel ? (
            <Pressable
              onPress={() => setFocused(false)}
              accessibilityRole="button"
              android_ripple={Platform.OS === 'android' ? { color: c.accentBg } : undefined}
              style={({ pressed }) => [
                styles.option,
                styles.createOption,
                {
                  borderTopColor: c.border,
                  borderTopWidth: matches.length > 0 ? StyleSheet.hairlineWidth : 0,
                  borderBottomWidth: 0,
                  backgroundColor: pressed && Platform.OS !== 'android' ? c.accentBg : 'transparent',
                },
              ]}
            >
              <Ionicons name="add-circle-outline" size={18} color={c.accent} />
              <Text style={[styles.optionText, { color: c.accent, fontWeight: '600' }]}>
                {createLabel(value.trim())}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {error ? (
        <Text style={[styles.error, { color: c.danger }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 4,
  },
  input: {
    minHeight: 46,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    ...typography.body,
  },
  dropdown: {
    borderWidth: 1,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
  },
  createOption: {
    justifyContent: 'flex-start',
  },
  optionText: {
    ...typography.body,
    flexShrink: 1,
  },
  error: {
    ...typography.caption,
    marginTop: 2,
  },
});
