import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { Chip } from '@/components/ui/Chip';
import { TextField } from '@/components/ui/TextField';
import { getUsedLabels } from '@/lib/businessQueries';

const SEED_LABELS = ['Sales', 'Support', 'Accounts', 'WhatsApp', 'Manager', 'Complaint', 'Emergency', 'Office'];

type Props = {
  value: string;
  onChange: (label: string) => void;
};

export function LabelInput({ value, onChange }: Props) {
  const { t } = useLanguage();
  const [suggestions, setSuggestions] = useState<string[]>(SEED_LABELS);

  useEffect(() => {
    let active = true;
    getUsedLabels()
      .then((used) => {
        if (!active) return;
        const merged = [...used];
        SEED_LABELS.forEach((label) => {
          if (!merged.some((m) => m.toLowerCase() === label.toLowerCase())) merged.push(label);
        });
        setSuggestions(merged);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <View style={styles.wrap}>
      <TextField
        value={value}
        onChangeText={onChange}
        placeholder={t('businessLabelPlaceholder')}
        clearable
      />
      <View style={styles.pillWrap}>
        {suggestions.slice(0, 8).map((label) => {
          const selected = label.toLowerCase() === value.trim().toLowerCase();
          return (
            <Chip
              key={label}
              label={label}
              selected={selected}
              onPress={() => onChange(label)}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm - 2,
  },
});
