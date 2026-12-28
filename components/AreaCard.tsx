import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import Colors from '@/constants/Colors';
import { radius, spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useLanguage } from '@/contexts/LanguageContext';
import { getAreaDisplayName } from '@/lib/areaDisplay';
import type { AreaWithCount } from '@/lib/queries';

type Props = {
  area: AreaWithCount;
  onPress: () => void;
};

export function AreaCard({ area, onPress }: Props) {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();
  const displayName = getAreaDisplayName(area, lang);
  const countLabel = `${area.count} ${area.count === 1 ? t('customerCountOne') : t('customerCountMany')}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${displayName}, ${countLabel}`}
      android_ripple={Platform.OS === 'android' ? { color: c.surfaceAlt } : undefined}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: c.surface,
          borderColor: c.border,
          opacity: pressed && Platform.OS !== 'android' ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <Text style={[styles.name, { color: c.text }]} numberOfLines={2}>
        {displayName}
      </Text>
      <Text style={[styles.count, tabularNums, { color: c.textMuted }]} numberOfLines={1}>
        {countLabel}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md + 2,
    minHeight: 88,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  name: {
    ...typography.rowTitle,
  },
  count: {
    ...typography.caption,
    fontWeight: '500',
    marginTop: spacing.xs + 2,
  },
});
