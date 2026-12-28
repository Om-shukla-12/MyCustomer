import { useEffect, useMemo, useState } from 'react';

import { useLanguage } from '@/contexts/LanguageContext';
import { AutoCompletePicker, type AutoCompleteOption } from '@/components/ui/AutoCompletePicker';
import { getAreaDisplayName } from '@/lib/areaDisplay';
import { getAreaNames } from '@/lib/queries';

type Props = {
  value: string;
  onChange: (name: string) => void;
  error?: string | null;
};

type AreaOption = { name: string; nameGu: string | null };

export function AreaPicker({ value, onChange, error }: Props) {
  const { t, lang } = useLanguage();
  const [allAreas, setAllAreas] = useState<AreaOption[]>([]);

  useEffect(() => {
    let active = true;
    getAreaNames()
      .then((rows) => {
        if (active) setAllAreas(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const options = useMemo<AutoCompleteOption[]>(
    () =>
      allAreas.map((area) => ({
        value: area.name,
        label: getAreaDisplayName(area, lang),
        searchText: `${area.name} ${area.nameGu ?? ''}`,
      })),
    [allAreas, lang]
  );

  return (
    <AutoCompletePicker
      value={value}
      onChange={onChange}
      options={options}
      placeholder={t('selectOrTypeArea')}
      createLabel={(name) => t('addAsNewArea', { name })}
      error={error}
    />
  );
}
