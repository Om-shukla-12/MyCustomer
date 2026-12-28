import { StyleSheet, View } from 'react-native';

import { spacing } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { Chip } from '@/components/ui/Chip';
import { tagTranslationKey } from '@/lib/translations';

type Props = {
  tags: { id: number; name: string }[];
  value: string;
  onChange: (name: string) => void;
};

export function RelationshipTagPicker({ tags, value, onChange }: Props) {
  const { t } = useLanguage();

  return (
    <View style={styles.wrap}>
      {tags.map((tag) => {
        const selected = tag.name === value;
        const key = tagTranslationKey(tag.name);
        const label = key ? t(key) : tag.name;
        return (
          <Chip
            key={tag.id}
            label={label}
            selected={selected}
            onPress={() => onChange(tag.name)}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
