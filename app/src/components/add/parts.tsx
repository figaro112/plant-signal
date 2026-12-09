import { Pressable, StyleSheet, View } from 'react-native';

import type { Unit } from '../../lib/sticker';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../Icon';
import { AppText } from '../ui';

export function UnitCard({ icon, unit, text }: { icon: IconName; unit: Unit; text: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={[styles.unit, { backgroundColor: colors.tint }]}>
      <View style={[styles.icon, { backgroundColor: colors.primary }]}>
        <Icon name={icon} color={colors.onPrimary} />
      </View>
      <View style={styles.flex}>
        <AppText style={[styles.bold, { color: colors.title }]}>{unit.deviceId}</AppText>
        <AppText variant="subtitle">{text}</AppText>
      </View>
    </View>
  );
}

type Option<T extends string> = { key: T; title: string; note?: string; icon?: IconName };

/** A list with one choice. */
export function Choices<T extends string>({ options, value, onChange }: { options: Option<T>[]; value: T | null; onChange: (key: T) => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={[styles.list, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {options.map(({ key, title, note, icon }, i) => (
        <Pressable
          key={key}
          accessibilityRole="radio"
          accessibilityState={{ checked: key === value }}
          onPress={() => onChange(key)}
          style={[styles.option, i > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }]}>
          {icon && <Icon name={icon} color={colors.title} />}
          <View style={styles.flex}>
            <AppText style={{ color: colors.title }}>{title}</AppText>
            {note && (
              <AppText variant="subtitle" style={styles.note}>
                {note}
              </AppText>
            )}
          </View>
          <View style={[styles.radio, { borderColor: key === value ? colors.primary : colors.muted }]}>
            {key === value && <View style={[styles.radioDot, { backgroundColor: colors.primary }]} />}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  unit: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 13 },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  list: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14 },
  option: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 },
  note: { fontSize: 12, lineHeight: 17 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
});
