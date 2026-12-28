import { StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import { spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { CallButton } from '@/components/CallButton';
import { ListRow } from '@/components/ui/ListRow';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatINR } from '@/components/utils/formatCurrency';
import { useLanguage } from '@/contexts/LanguageContext';
import { getAreaDisplayName } from '@/lib/areaDisplay';
import type { LicCustomerListItem } from '@/lib/licQueries';
import { licModeTranslationKey } from '@/lib/translations';

type Props = {
  item: LicCustomerListItem;
  onPress: () => void;
};

export function LicCustomerRow({ item, onPress }: Props) {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();

  const areaLabel = item.areaName
    ? getAreaDisplayName({ name: item.areaName, nameGu: item.areaNameGu }, lang)
    : null;
  const subtitleParts = [item.policyNo, areaLabel].filter(Boolean);

  const modeKey = item.mode ? licModeTranslationKey(item.mode) : null;
  const modeLabel = item.mode ? (modeKey ? t(modeKey) : item.mode) : null;
  const totalDue =
    item.installmentPremium != null && item.installmentsDue != null
      ? item.installmentPremium * item.installmentsDue
      : null;

  const isHighDue = totalDue != null && totalDue > 10000;
  const isMediumDue = totalDue != null && !isHighDue && totalDue > 5000;

  const railColor = isHighDue ? c.danger : isMediumDue ? c.warning : null;
  const dueTone = isHighDue ? 'danger' : isMediumDue ? 'warning' : 'accent';
  const dueColor = isHighDue ? c.danger : isMediumDue ? c.warning : c.accent;

  const dueCountLabel =
    item.installmentsDue != null
      ? t('installmentsDueShort', { count: String(item.installmentsDue) })
      : null;

  const hasFooter = Boolean(modeLabel || dueCountLabel || totalDue != null);

  return (
    <ListRow
      title={item.assuredName}
      subtitle={subtitleParts.join(' · ')}
      railColor={railColor}
      onPress={onPress}
      accessibilityLabel={`${item.assuredName}, ${subtitleParts.join(', ')}`}
      trailing={
        item.phoneNumber ? (
          <CallButton
            phoneNumber={item.phoneNumber}
            accessibilityLabel={`${t('call')} ${item.assuredName}`}
          />
        ) : undefined
      }
      footer={
        hasFooter ? (
          <View style={styles.footer}>
            <View style={styles.footerLeft}>
              {modeLabel ? <StatusBadge label={modeLabel} tone="neutral" /> : null}
              {dueCountLabel ? (
                <StatusBadge label={dueCountLabel} tone={dueTone} numeric />
              ) : null}
            </View>
            {totalDue != null ? (
              <Text style={[styles.dueValue, tabularNums, { color: dueColor }]} numberOfLines={1}>
                {formatINR(totalDue)}
              </Text>
            ) : null}
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    flexShrink: 1,
  },
  dueValue: {
    ...typography.body,
    fontWeight: '700',
    flexShrink: 0,
  },
});
