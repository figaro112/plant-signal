import { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import type { Range } from '../lib/pot';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { AppText } from './ui';

/** One setting: name and note on the left, its control on the right. */
export function SettingRow({ title, note, first, children }: { title: string; note?: string; first?: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, !first && { borderTopWidth: 1, borderTopColor: colors.divider }]}>
      <View style={styles.rowText}>
        <AppText style={{ color: colors.title }}>{title}</AppText>
        {note && (
          <AppText variant="subtitle" style={styles.note}>
            {note}
          </AppText>
        )}
      </View>
      {children}
    </View>
  );
}

type SegmentsProps<T extends string> = { options: readonly { key: T; label: string }[]; value: T; onChange: (key: T) => void };

export function Segments<T extends string>({ options, value, onChange }: SegmentsProps<T>) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.segments, { backgroundColor: colors.chip }]}>
      {options.map(({ key, label }) => (
        <Pressable
          key={key}
          accessibilityRole="tab"
          accessibilityState={{ selected: key === value }}
          onPress={() => onChange(key)}
          style={[styles.segment, key === value && { backgroundColor: colors.card }]}>
          <AppText variant="label" style={key === value && { color: colors.title }}>
            {label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

type StepperProps = {
  label: string;
  value: number;
  text: string;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onChange: (value: number) => void;
};

export function Stepper({ label, value, text, min, max, step, disabled, onChange }: StepperProps) {
  const { colors } = useTheme();
  const button = (icon: 'minus' | 'plus', change: number) => {
    const off = disabled || (change < 0 ? value <= min : value >= max);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} ${icon === 'plus' ? '+' : '−'}${step}`}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => onChange(Math.min(max, Math.max(min, value + change)))}
        style={({ pressed }) => [
          styles.stepButton,
          { backgroundColor: colors.secondary, borderColor: colors.border },
          (off || pressed) && { opacity: 0.45 },
        ]}>
        <Icon name={icon} size={16} color={colors.title} />
      </Pressable>
    );
  };
  return (
    <View style={styles.stepper}>
      {button('minus', -step)}
      <AppText style={[styles.stepValue, { color: colors.title }]}>{text}</AppText>
      {button('plus', step)}
    </View>
  );
}

const THUMB = 24;

type SliderProps = { label: string; value: number; min: number; max: number; band: Range; onChange: (value: number) => void };

/** A moisture value on a track with the plant's good range shaded. */
export function MoistureSlider({ label, value, min, max, band, onChange }: SliderProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const start = useRef(value);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const left = (v: number) => ((clamp(v) - min) / (max - min)) * (width - THUMB) + THUMB / 2;
  const onTouch = ({ nativeEvent }: GestureResponderEvent) => {
    const next = clamp(Math.round(min + ((nativeEvent.locationX - THUMB / 2) / (width - THUMB)) * (max - min)));
    if (next !== value) onChange(next);
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => onChange(clamp(value + (nativeEvent.actionName === 'increment' ? 1 : -1)))}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      // The page can still take the touch over for scrolling. Then the value goes back.
      onResponderGrant={() => {
        start.current = value;
      }}
      onResponderMove={onTouch}
      onResponderRelease={onTouch}
      onResponderTerminate={() => onChange(start.current)}
      style={styles.slider}>
      {width > 0 && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.track, { backgroundColor: colors.track }]} />
          <View style={[styles.track, { backgroundColor: colors.band, left: left(band.min), right: width - left(band.max) }]} />
          <View style={[styles.thumb, { left: left(value) - THUMB / 2, backgroundColor: colors.primary, borderColor: colors.card }]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 8 },
  rowText: { flex: 1 },
  note: { fontSize: 12, lineHeight: 17 },
  segments: { flexDirection: 'row', borderRadius: 14, padding: 3 },
  segment: { flexGrow: 1, minHeight: 44, paddingHorizontal: 14, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepButton: { width: 44, height: 44, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 54, textAlign: 'center', fontWeight: '700' },
  slider: { height: 44 },
  track: { position: 'absolute', top: 18, left: 0, right: 0, height: 8, borderRadius: 4 },
  thumb: { position: 'absolute', top: 22 - THUMB / 2, width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 3 },
});
