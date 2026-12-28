import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { CallButton } from '@/components/CallButton';
import { ListRow } from '@/components/ui/ListRow';
import { useLanguage } from '@/contexts/LanguageContext';
import type { BusinessContactListItem } from '@/lib/businessQueries';

type Props = {
  contact: BusinessContactListItem;
  onPress: () => void;
};

export function BusinessContactRow({ contact, onPress }: Props) {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();

  return (
    <ListRow
      title={contact.name}
      subtitle={contact.categoryName}
      onPress={onPress}
      accessibilityLabel={`${contact.name}, ${contact.categoryName}`}
      leading={
        <View style={[styles.icon, { backgroundColor: c.accentBg }]}>
          <Ionicons name="business-outline" size={18} color={c.accent} />
        </View>
      }
      trailing={
        <CallButton
          phoneNumber={contact.primaryNumber}
          accessibilityLabel={`${t('call')} ${contact.name}`}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
