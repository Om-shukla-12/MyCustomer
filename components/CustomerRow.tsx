import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { CallButton } from '@/components/CallButton';
import { IconButton } from '@/components/ui/IconButton';
import { ListRow } from '@/components/ui/ListRow';
import { getInitials } from '@/components/utils/initials';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatPhoneDisplay } from '@/lib/phone';
import type { CustomerListItem } from '@/lib/queries';

type Props = {
  customer: CustomerListItem;
  onPress: () => void;
  selectionMode?: boolean;
  selected?: boolean;
  addedToToday?: boolean;
  onToggleToday?: () => void;
};

export function CustomerRow({
  customer,
  onPress,
  selectionMode,
  selected,
  addedToToday,
  onToggleToday,
}: Props) {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();
  const subtitle = customer.customerSince
    ? `${t('customerSincePrefix')} ${customer.customerSince}`
    : formatPhoneDisplay(customer.primaryMobile);

  return (
    <ListRow
      title={customer.name}
      subtitle={subtitle}
      selected={Boolean(selectionMode && selected)}
      onPress={onPress}
      accessibilityLabel={`${customer.name}, ${subtitle}`}
      leading={
        selectionMode ? (
          <Ionicons
            name={selected ? 'checkmark-circle' : 'ellipse-outline'}
            size={24}
            color={selected ? c.accent : c.textMuted}
          />
        ) : (
          <View style={[styles.avatar, { backgroundColor: c.accentBg }]}>
            <Text style={[styles.avatarText, { color: c.accent }]}>{getInitials(customer.name)}</Text>
          </View>
        )
      }
      trailing={
        !selectionMode ? (
          <View style={styles.actions}>
            {onToggleToday ? (
              <IconButton
                icon={addedToToday ? 'calendar' : 'calendar-outline'}
                size={20}
                visualSize={36}
                tone={addedToToday ? 'accent' : 'muted'}
                tinted={Boolean(addedToToday)}
                onPress={onToggleToday}
                accessibilityLabel={t(addedToToday ? 'removeFromToday' : 'addToToday')}
              />
            ) : null}
            <CallButton
              phoneNumber={customer.primaryMobile}
              accessibilityLabel={`${t('call')} ${customer.name}`}
            />
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.meta,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
