import { StyleSheet, View } from 'react-native';

import type { Level, Range, Status } from '../lib/pot';
import { moistureLevel, moistureWord } from '../lib/pot';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { AppText } from './ui';

const monstera = { full: require('../../assets/plants/monstera.jpg'), thumb: require('../../assets/plants/monstera-thumb.jpg') };
const pictures: Record<string, typeof monstera> = {
  'Ocimum basilicum': { full: require('../../assets/plants/basil.jpg'), thumb: require('../../assets/plants/basil-thumb.jpg') },
  'Epipremnum aureum': { full: require('../../assets/plants/pothos.jpg'), thumb: require('../../assets/plants/pothos-thumb.jpg') },
};

/** An illustration, not a photo. Species without their own picture get the Monstera. */
export const plantPicture = (species: string) => pictures[species] ?? monstera;

type Tone = Status['tone'];

function useTone(tone: Tone) {
  const { colors } = useTheme();
  return {
    good: { background: colors.chip, text: colors.onChip },
    warn: { background: colors.warnBackground, text: colors.warnText },
    off: { background: colors.offBackground, text: colors.offText },
  }[tone];
}

export function Chip({ text, tone = 'good', icon, round }: { text: string; tone?: Tone; icon?: IconName; round?: boolean }) {
  const look = useTone(tone);
  return (
    <View style={[styles.chip, { backgroundColor: look.background }, round && styles.round]}>
      {icon && <Icon name={icon} size={12} color={look.text} />}
      <AppText style={[styles.chipText, { color: look.text }]}>{text}</AppText>
    </View>
  );
}

export function MoistureWord({ value, range }: { value: number; range: Range }) {
  const { colors } = useTheme();
  return <AppText style={[styles.word, { color: colors[moistureLevel(value, range)] }]}>{moistureWord(value, range)}</AppText>;
}

/** 0–100 with the good range shaded and a marker at the value. */
export function MoistureBar({ value, range }: { value: number | null; range: Range }) {
  const { colors } = useTheme();
  const level: Level = value === null ? 'good' : moistureLevel(value, range);
  return (
    <View style={[styles.bar, { backgroundColor: colors.track }]}>
      <View style={[styles.band, { backgroundColor: colors.band, left: `${range.min}%`, width: `${range.max - range.min}%` }]} />
      {value !== null && (
        <View style={[styles.marker, { left: `${value}%`, backgroundColor: colors[level], borderColor: colors.card }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  round: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 11, lineHeight: 16, fontWeight: '600' },
  word: { fontSize: 13, fontWeight: '700' },
  bar: { flex: 1, height: 8, borderRadius: 5 },
  band: { position: 'absolute', top: 0, bottom: 0, borderRadius: 5 },
  marker: { position: 'absolute', top: -3, width: 14, height: 14, marginLeft: -7, borderRadius: 7, borderWidth: 2 },
});
