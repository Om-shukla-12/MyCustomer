import { Ionicons } from '@expo/vector-icons';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { useLanguage } from '@/contexts/LanguageContext';
import { ListRow } from '@/components/ui/ListRow';
import { getAreaDisplayName } from '@/lib/areaDisplay';
import type { AreaWithCount } from '@/lib/queries';

type Props = {
  area: AreaWithCount;
  onPress: () => void;
};

export function AreaRow({ area, onPress }: Props) {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();
  const displayName = getAreaDisplayName(area, lang);
  const countUnit = area.count === 1 ? t('customerCountOne') : t('customerCountMany');

  return (
    <ListRow
      title={displayName}
      trailingValue={String(area.count)}
      trailingMeta={countUnit}
      trailingTone="muted"
      trailing={<Ionicons name="chevron-forward" size={18} color={c.textMuted} style={{ marginLeft: 8 }} />}
      onPress={onPress}
      accessibilityLabel={`${displayName}, ${area.count} ${countUnit}`}
    />
  );
}
