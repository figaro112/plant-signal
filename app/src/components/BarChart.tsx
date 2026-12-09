import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { AppText } from './ui';

const HEIGHT = 84;

type Bar = { key: string; value: number; description: string };

/** One bar per day. With many bars the numbers are hidden: tap a bar to read it. */
export function BarChart({ title, note, bars }: { title: string; note: string; bars: Bar[] }) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const highest = Math.max(...bars.map((bar) => bar.value), 1);
  const few = bars.length <= 7;
  return (
    <>
      <View style={styles.head}>
        <AppText style={[styles.title, { color: colors.title }]}>{title}</AppText>
        <AppText variant="subtitle">{bars.find((bar) => bar.key === selected)?.description ?? note}</AppText>
      </View>
      <View style={[styles.bars, { borderBottomColor: colors.border }]}>
        {bars.map(({ key, value, description }) => (
          <Pressable
            key={key}
            accessibilityLabel={description}
            onPress={() => setSelected(key === selected ? null : key)}
            style={styles.column}>
            {few && value > 0 && (
              <AppText variant="subtitle" style={styles.value}>
                {value}
              </AppText>
            )}
            <View
              style={[
                styles.bar,
                few && styles.wide,
                { height: (value / highest) * HEIGHT, backgroundColor: colors.chartWater },
                selected !== null && selected !== key && { opacity: 0.45 },
              ]}
            />
          </Pressable>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontWeight: '700' },
  bars: { flexDirection: 'row', height: HEIGHT + 20, borderBottomWidth: 1 },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 1 },
  value: { fontSize: 11, lineHeight: 16 },
  bar: { width: '100%', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  wide: { width: 24 },
});
