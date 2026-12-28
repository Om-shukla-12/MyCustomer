import { useEffect, useMemo, useState } from 'react';

import { useLanguage } from '@/contexts/LanguageContext';
import { AutoCompletePicker, type AutoCompleteOption } from '@/components/ui/AutoCompletePicker';
import { getBusinessCategories } from '@/lib/businessQueries';

type Props = {
  value: string;
  onChange: (name: string) => void;
  error?: string | null;
};

export function CategoryPicker({ value, onChange, error }: Props) {
  const { t } = useLanguage();
  const [allCategories, setAllCategories] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    getBusinessCategories()
      .then((rows) => {
        if (active) setAllCategories(rows.map((r) => r.name));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const options = useMemo<AutoCompleteOption[]>(
    () => allCategories.map((name) => ({ value: name, label: name })),
    [allCategories]
  );

  return (
    <AutoCompletePicker
      value={value}
      onChange={onChange}
      options={options}
      placeholder={t('selectOrTypeCategory')}
      createLabel={(name) => t('addAsNewCategory', { name })}
      maxVisible={8}
      error={error}
    />
  );
}
