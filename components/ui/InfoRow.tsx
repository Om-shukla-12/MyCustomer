import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import Colors from '@/constants/Colors';
import { spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';

export type InfoRowTone = 'default' | 'muted' | 'accent' | 'success' | 'warning' | 'danger';

export interface InfoRowProps {
  label: string;
  value: string | number | null | undefined;
  tabular?: boolean;
  tone?: InfoRowTone;
  /** Optional subtitle below the value. */
  subvalue?: string | null;
  trailing?: ReactNode;
  showDivider?: boolean;
  stacked?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function InfoRow({
  label,
  value,
  tabular = false,
  tone = 'default',
  subvalue,
  trailing,
  showDivider = true,
  stacked = false,
  style,
}: InfoRowProps) {
  const c = Colors[useColorScheme()];

  const toneColor: Record<InfoRowTone, string> = {
    default: c.text,
    muted: c.textMuted,
    accent: c.accent,
    success: c.whatsapp,
    warning: c.warning,
    danger: c.danger,
  };

  const displayValue = value === null || value === undefined || value === '' ? '—' : String(value);

  return (
    <View
      style={[
        styles.row,
        stacked && styles.rowStacked,
        {
          borderBottomColor: c.border,
          borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
        },
        style,
      ]}
    >
      <View style={[styles.textGroup, stacked && styles.textGroupStacked]}>
        <Text style={[styles.label, { color: c.textSecondary }]} numberOfLines={stacked ? 1 : 2}>
          {label}
        </Text>
        <View style={[styles.valueWrap, stacked && styles.valueWrapStacked]}>
          <Text
            style={[
              styles.value,
              stacked && styles.valueStacked,
              tabular && tabularNums,
              { color: displayValue === '—' ? c.textMuted : toneColor[tone] },
            ]}
          >
            {displayValue}
          </Text>
          {subvalue ? (
            <Text style={[styles.subvalue, tabular && tabularNums, { color: c.textMuted }]}>
              {subvalue}
            </Text>
          ) : null}
        </View>
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 46,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowStacked: {
    alignItems: 'flex-start',
  },
  textGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  textGroupStacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 3,
  },
  label: {
    ...typography.meta,
    flexShrink: 0,
    maxWidth: '48%',
  },
  valueWrap: {
    flex: 1,
    alignItems: 'flex-end',
  },
  valueWrapStacked: {
    alignItems: 'flex-start',
    width: '100%',
  },
  value: {
    ...typography.body,
    fontWeight: '500',
    textAlign: 'right',
  },
  valueStacked: {
    textAlign: 'left',
  },
  subvalue: {
    ...typography.caption,
    marginTop: 2,
  },
  trailing: {
    flexShrink: 0,
  },
});
