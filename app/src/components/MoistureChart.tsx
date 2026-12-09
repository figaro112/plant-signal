import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { t } from '../i18n';
import type { History, Range } from '../lib/pot';
import { dayName, timeOf } from '../lib/time';
import { useTheme } from '../theme';
import { AppText } from './ui';

const HEIGHT = 110;
const MIN_GAP = 2 * 3_600_000;

type Props = {
  title: string;
  note: string;
  history: History;
  range: Range;
  waterBelow: number | null;
  start: number;
  end: number;
  /** The server averages this long and sends the start of it. */
  binMs: number;
  /** Labels under the chart */
  axis: ReactNode;
};

/** Soil moisture with waterings. Touch it to read a value. */
export function MoistureChart({ title, note, history, range, waterBelow, start, end, binMs, axis }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [touchX, setTouchX] = useState<number | null>(null);

  const now = Date.now();
  const period = end - start;
  const maxGap = Math.max(MIN_GAP, 2.5 * binMs); // a longer pause is a gap in the line, not a straight line
  const points = history.moisture.map((p) => ({ time: Math.min(new Date(p.ts).getTime() + binMs / 2, now), value: p.moisture }));
  const values = points.map((p) => p.value);
  const low = Math.max(0, Math.floor((Math.min(...values, range.min) - 8) / 10) * 10);
  const high = Math.min(100, Math.ceil((Math.max(...values, range.max) + 8) / 10) * 10);
  const x = (time: number) => Math.max(0, (time - start) / period) * width;
  const y = (value: number) => HEIGHT - ((value - low) / (high - low)) * HEIGHT;

  const nearest = (time: number) =>
    points.reduce<(typeof points)[number] | null>(
      (best, p) => (!best || Math.abs(p.time - time) < Math.abs(best.time - time) ? p : best),
      null,
    );
  // The line's value between two points, so that watering dots sit on the line.
  const lineAt = (time: number) => {
    const i = points.findIndex((p) => p.time >= time);
    if (i <= 0) return nearest(time)?.value ?? low;
    const [a, b] = [points[i - 1], points[i]];
    return a.value + ((b.value - a.value) * (time - a.time)) / (b.time - a.time);
  };
  const touched = touchX === null ? null : nearest(start + (touchX / width) * period);
  const onTouch = (event: GestureResponderEvent) => setTouchX(event.nativeEvent.locationX);

  const line = points
    .map((p, i) => `${i === 0 || p.time - points[i - 1].time > maxGap ? 'M' : 'L'}${x(p.time)} ${y(p.value)}`)
    .join(' ');
  // A point without neighbours would be invisible as a line.
  const single = points.filter(
    (p, i) => !(p.time - points[i - 1]?.time <= maxGap) && !(points[i + 1]?.time - p.time <= maxGap),
  );

  return (
    <>
      <View style={styles.row}>
        <AppText style={[styles.title, { color: colors.title }]}>{title}</AppText>
        <AppText variant="subtitle">
          {touched
            ? `${dayName(new Date(touched.time))}, ${timeOf(new Date(touched.time))} · ${Math.round(touched.value)}`
            : note}
        </AppText>
      </View>
      {points.length === 0 ? (
        <AppText variant="subtitle" style={styles.empty}>
          {t('chart.empty')}
        </AppText>
      ) : (
        <>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('chart.description', {
              min: String(Math.round(Math.min(...values))),
              max: String(Math.round(Math.max(...values))),
              n: String(history.waterings.length),
            })}
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onResponderGrant={onTouch}
            onResponderMove={onTouch}
            onResponderRelease={() => setTouchX(null)}
            onResponderTerminate={() => setTouchX(null)}>
            {/* No touches on the drawing itself, so locationX always counts from the left edge. */}
            <View pointerEvents="none">
              <Svg width={width} height={HEIGHT}>
                <Rect x={0} y={y(range.max)} width={width} height={y(range.min) - y(range.max)} fill={colors.chartBand} />
                {[0.25, 0.5, 0.75].map((part) => (
                  <Line key={part} x1={0} x2={width} y1={part * HEIGHT} y2={part * HEIGHT} stroke={colors.divider} />
                ))}
                {waterBelow !== null && (
                  <Line x1={0} x2={width} y1={y(waterBelow)} y2={y(waterBelow)} stroke={colors.muted} strokeDasharray="4 3" />
                )}
                <Path d={line} stroke={colors.chartLine} strokeWidth={2} strokeLinejoin="round" fill="none" />
                {single.map((p) => (
                  <Circle key={p.time} cx={x(p.time)} cy={y(p.value)} r={2.5} fill={colors.chartLine} />
                ))}
                {history.waterings.map((w) => {
                  const time = new Date(w.ts).getTime();
                  const cy = y(lineAt(time));
                  const cx = Math.min(width - 6, Math.max(6, x(time)));
                  return [
                    <Line key={`l${w.ts}`} x1={cx} x2={cx} y1={cy} y2={HEIGHT} stroke={colors.chartWater} strokeDasharray="2 2" />,
                    <Circle key={`c${w.ts}`} cx={cx} cy={cy} r={4.5} fill={colors.chartWater} stroke={colors.card} strokeWidth={2} />,
                  ];
                })}
                {touched && (
                  <>
                    <Line x1={x(touched.time)} x2={x(touched.time)} y1={0} y2={HEIGHT} stroke={colors.title} />
                    <Circle cx={x(touched.time)} cy={y(touched.value)} r={5} fill={colors.chartLine} stroke={colors.card} strokeWidth={2} />
                  </>
                )}
              </Svg>
              <AppText variant="subtitle" style={[styles.scale, styles.top]}>
                {high}
              </AppText>
              <AppText variant="subtitle" style={[styles.scale, styles.bottom]}>
                {low}
              </AppText>
            </View>
          </View>
          {axis}
          <View style={styles.legend}>
            <Legend color={colors.chartLine} text={t('pot.moisture')} />
            <Legend color={colors.chartWater} text={t('chart.watering')} />
            <Legend color={colors.band} text={t('chart.goodRange')} />
            {waterBelow !== null && <Legend dashed color={colors.muted} text={t('chart.waterBelow', { n: String(waterBelow) })} />}
          </View>
        </>
      )}
    </>
  );
}

function Legend({ color, text, dashed }: { color: string; text: string; dashed?: boolean }) {
  return (
    <View style={styles.legendItem}>
      {dashed ? (
        <Svg width={14} height={2}>
          <Line x1={0} x2={14} y1={1} y2={1} stroke={color} strokeWidth={2} strokeDasharray="4 3" />
        </Svg>
      ) : (
        <View style={[styles.dot, { backgroundColor: color }]} />
      )}
      <AppText variant="subtitle" style={styles.small}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontWeight: '700' },
  small: { fontSize: 11, lineHeight: 16 },
  empty: { paddingVertical: 24, textAlign: 'center' },
  scale: { position: 'absolute', left: 2, fontSize: 11, lineHeight: 14 },
  top: { top: 0 },
  bottom: { bottom: 0 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
