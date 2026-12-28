import { StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import { typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useBusinessName } from '@/contexts/BusinessNameContext';

export function AppHeaderTitle({ children }: { children?: string }) {
  const c = Colors[useColorScheme()];
  const { businessName } = useBusinessName();

  return (
    <View style={styles.wrap}>
      {businessName ? (
        <Text style={[styles.business, { color: c.textMuted }]} numberOfLines={1}>
          {businessName}
        </Text>
      ) : null}
      <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexShrink: 1,
  },
  business: {
    ...typography.caption,
    fontWeight: '500',
    lineHeight: 14,
  },
  title: {
    ...typography.sectionTitle,
  },
});
