import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { AppText } from './ui';

/** A card of rows with lines between them. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      {title && <AppText variant="label">{title}</AppText>}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {Children.toArray(children).map((child, i) => (
          <View key={i} style={i > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }}>
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

type RowProps = { title: string; note?: string; icon?: IconName; warn?: boolean; onPress?: () => void; children?: ReactNode };

/** With onPress the whole row is a link. */
export function Row({ title, note, icon, warn, onPress, children }: RowProps) {
  const { colors } = useTheme();
  const content = (
    <>
      {icon && (
        <View style={[styles.icon, { backgroundColor: warn ? colors.warnBackground : colors.chip }]}>
          <Icon name={icon} size={18} color={warn ? colors.warnText : colors.onChip} />
        </View>
      )}
      <View style={styles.text}>
        <AppText style={{ color: colors.title }}>{title}</AppText>
        {note && (
          <AppText variant="subtitle" style={styles.note}>
            {note}
          </AppText>
        )}
      </View>
      {children}
      {onPress && <Icon name="arrow" size={16} color={colors.muted} />}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      {content}
    </Pressable>
  );
}

export function TrashButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.trash, { backgroundColor: colors.warnBackground }, pressed && { opacity: 0.5 }]}>
      <Icon name="trash" size={18} color={colors.danger} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  card: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 60, paddingVertical: 9 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  note: { fontSize: 12, lineHeight: 17 },
  trash: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
