import { StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { CallButton } from '@/components/CallButton';
import { IconButton } from '@/components/ui/IconButton';
import { ListRow } from '@/components/ui/ListRow';
import { useLanguage } from '@/contexts/LanguageContext';
import { getAreaDisplayName } from '@/lib/areaDisplay';
import type { TodayVisitItem } from '@/lib/todayVisits';

type Props = {
  item: TodayVisitItem;
  onPress: () => void;
  onToggleStatus: () => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
};

export function TodayVisitRow({
  item,
  onPress,
  onToggleStatus,
  onRemove,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}: Props) {
  const c = Colors[useColorScheme()];
  const { t, lang } = useLanguage();
  const done = item.status === 'done';
  const areaDisplay = getAreaDisplayName({ name: item.areaName, nameGu: item.areaNameGu }, lang);

  return (
    <ListRow
      title={item.name}
      strikethrough={done}
      onPress={onPress}
      accessibilityLabel={`${item.name}, ${areaDisplay}`}
      leading={
        <IconButton
          icon={done ? 'checkmark-circle' : 'ellipse-outline'}
          size={24}
          visualSize={36}
          tone={done ? 'accent' : 'muted'}
          onPress={onToggleStatus}
          accessibilityLabel={t(done ? 'markPending' : 'markVisited')}
        />
      }
      trailing={
        <CallButton
          phoneNumber={item.primaryMobile}
          accessibilityLabel={`${t('call')} ${item.name}`}
        />
      }
      footer={
        <View style={styles.footer}>
          <Text style={[styles.area, { color: c.textMuted }]} numberOfLines={1}>
            {areaDisplay}
          </Text>
          <View style={styles.utilActions}>
            <IconButton
              icon="chevron-up"
              size={18}
              visualSize={36}
              color={canMoveUp ? c.textSecondary : c.border}
              disabled={!canMoveUp}
              onPress={onMoveUp}
              accessibilityLabel={t('reorderUpA11y')}
            />
            <IconButton
              icon="chevron-down"
              size={18}
              visualSize={36}
              color={canMoveDown ? c.textSecondary : c.border}
              disabled={!canMoveDown}
              onPress={onMoveDown}
              accessibilityLabel={t('reorderDownA11y')}
            />
            <IconButton
              icon="close-circle-outline"
              size={19}
              visualSize={36}
              tone="danger"
              onPress={onRemove}
              accessibilityLabel={t('removeFromToday')}
            />
          </View>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingLeft: 48,
    minHeight: 36,
  },
  area: {
    ...typography.meta,
    flexShrink: 1,
  },
  utilActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
