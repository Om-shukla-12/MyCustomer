import { forwardRef, useState, type ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import Colors from '@/constants/Colors';
import { radius, spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { IconButton } from '@/components/ui/IconButton';

export interface TextFieldProps extends TextInputProps {
  label?: string;
  helperText?: string;
  error?: string | null;
  prefix?: ReactNode;
  suffix?: ReactNode;
  clearable?: boolean;
  onClear?: () => void;
  clearAccessibilityLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputWrapStyle?: StyleProp<ViewStyle>;
}

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  {
    label,
    helperText,
    error,
    prefix,
    suffix,
    clearable = false,
    onClear,
    clearAccessibilityLabel = 'Clear',
    containerStyle,
    inputWrapStyle,
    style,
    value,
    onChangeText,
    onFocus,
    onBlur,
    multiline,
    editable = true,
    ...rest
  },
  ref
) {
  const c = Colors[useColorScheme()];
  const [focused, setFocused] = useState(false);

  const hasError = Boolean(error);
  const borderColor = hasError ? c.danger : focused ? c.accent : c.border;
  const showClear = clearable && Boolean(value && value.length > 0) && editable;

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <Text style={[styles.label, { color: hasError ? c.danger : c.textSecondary }]}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.inputWrap,
          multiline && styles.inputWrapMultiline,
          {
            backgroundColor: editable ? c.surface : c.surfaceAlt,
            borderColor,
            borderWidth: focused || hasError ? 1.5 : 1,
          },
          inputWrapStyle,
        ]}
      >
        {prefix ? <View style={styles.affix}>{prefix}</View> : null}
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          multiline={multiline}
          placeholderTextColor={c.textMuted}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            multiline && styles.inputMultiline,
            { color: c.text },
            style,
          ]}
          {...rest}
        />
        {showClear ? (
          <IconButton
            icon="close-circle"
            size={18}
            visualSize={28}
            tone="muted"
            accessibilityLabel={clearAccessibilityLabel}
            onPress={() => {
              if (onClear) onClear();
              else onChangeText?.('');
            }}
          />
        ) : null}
        {suffix ? <View style={styles.affix}>{suffix}</View> : null}
      </View>
      {error ? (
        <Text style={[styles.message, { color: c.danger }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[styles.message, { color: c.textMuted }]}>{helperText}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    ...typography.meta,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  inputWrapMultiline: {
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    minHeight: 92,
  },
  input: {
    flex: 1,
    ...typography.body,
    paddingVertical: spacing.sm,
    minWidth: 0,
  },
  inputMultiline: {
    textAlignVertical: 'top',
    paddingVertical: 0,
    minHeight: 74,
  },
  affix: {
    flexShrink: 0,
    justifyContent: 'center',
  },
  message: {
    ...typography.caption,
  },
});
