import { StyleSheet, View } from 'react-native';

import { spacing } from '@/constants/theme';
import { ListRow } from '@/components/ui/ListRow';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatINR } from '@/components/utils/formatCurrency';
import type { StockListItem } from '@/lib/salesQueries';

type Props = {
  item: StockListItem;
  onPress: () => void;
};

export function StockRow({ item, onPress }: Props) {
  const sold = item.status === 'Sold';
  const subtitle = [item.modelNumber, item.serialNumber].filter(Boolean).join(' · ');

  return (
    <ListRow
      title={item.itemName}
      subtitle={subtitle}
      meta={`Billed ${item.billingDate}`}
      metaTone="muted"
      trailingValue={formatINR(item.dealerPrice)}
      trailingTone="default"
      onPress={onPress}
      accessibilityLabel={`${item.itemName}, ${item.status}, Dealer ${formatINR(item.dealerPrice)}`}
      footer={
        <View style={styles.footer}>
          <StatusBadge label={item.status} tone={sold ? 'danger' : 'success'} />
        </View>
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
