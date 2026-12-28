import { StyleSheet, View } from 'react-native';

import Colors from '@/constants/Colors';
import { spacing } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { ListRow } from '@/components/ui/ListRow';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatINR } from '@/components/utils/formatCurrency';
import type { ProductListItem } from '@/lib/salesQueries';

type Props = {
  item: ProductListItem;
  onPress: () => void;
};

export function ProductRow({ item, onPress }: Props) {
  const c = Colors[useColorScheme()];
  const remaining = Math.max(item.salePrice - item.paid, 0);
  const settled = remaining <= 0;

  const subtitle = [item.customerName, item.modelNumber, item.serialNumber]
    .filter(Boolean)
    .join(' · ');

  return (
    <ListRow
      title={item.productName}
      subtitle={subtitle}
      meta={`Paid ${formatINR(item.paid)} / ${formatINR(item.salePrice)}`}
      metaTone={settled ? 'success' : 'muted'}
      railColor={settled ? null : c.warning}
      trailingValue={settled ? 'Settled' : formatINR(remaining)}
      trailingMeta={settled ? undefined : 'Remaining'}
      trailingTone={settled ? 'success' : 'warning'}
      onPress={onPress}
      accessibilityLabel={`${item.productName}, ${item.customerName}, ${settled ? 'Settled' : `Remaining ${formatINR(remaining)}`}`}
      footer={
        item.nextFollowUpDate && !settled ? (
          <View style={styles.footer}>
            <StatusBadge label={`Follow-up ${item.nextFollowUpDate}`} tone="accent" numeric />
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
    marginTop: spacing.xs,
  },
});
