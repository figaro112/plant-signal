import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { describeEvent, type PotEvent } from '../lib/events';
import { moistureWord, type History, type Pot, type Watering } from '../lib/pot';
import { usePotData } from '../lib/pots';
import { dayName, timeOf } from '../lib/time';
import { useTheme } from '../theme';
import { BarChart } from './BarChart';
import { Icon } from './Icon';
import { Segments } from './inputs';
import { MoistureChart } from './MoistureChart';
import { AppText, Button, Notice } from './ui';

type Stats = {
  waterMl: number;
  waterings: number;
  blocked: number;
  avgHoursBetween: number | null;
  avgMoisture: number | null;
  perDay: { date: string; ml: number }[];
  moisture: History['moisture'];
  doses: Watering[];
};

type Period = 'week' | 'month';

const HOUR = 3_600_000;
const FEW_EVENTS = 5;

export function Statistics({ pot }: { pot: Pot }) {
  const { colors } = useTheme();
  const [period, setPeriod] = useState<Period>('week');
  const [all, setAll] = useState(false);
  const stats = usePotData<Stats>(`/pots/${pot.id}/stats?period=${period}`);
  const events = usePotData<PotEvent[]>(`/pots/${pot.id}/events`)?.filter((event) => event.type !== 'boot');
  return (
    <>
      <View style={styles.head}>
        <AppText style={[styles.heading, { color: colors.title }]}>{t(`stats.${period}Title`)}</AppText>
        <View style={styles.periods}>
          <Segments
            options={[
              { key: 'week', label: t('stats.week') },
              { key: 'month', label: t('stats.month') },
            ]}
            value={period}
            onChange={setPeriod}
          />
        </View>
      </View>
      {!stats ? (
        <ActivityIndicator color={colors.primary} style={styles.loading} />
      ) : stats.moisture.length === 0 && stats.waterings === 0 ? (
        <Notice text={t('stats.empty')} />
      ) : (
        <Period key={period} pot={pot} stats={stats} period={period} />
      )}

      <AppText style={[styles.heading, { color: colors.title }]}>{t('stats.events')}</AppText>
      {events?.length === 0 && <AppText variant="subtitle">{t('stats.noEvents')}</AppText>}
      {events?.slice(0, all ? undefined : FEW_EVENTS).map((event) => (
        <EventRow key={event.id} event={event} />
      ))}
      {!all && events && events.length > FEW_EVENTS && <Button kind="text" title={t('stats.more')} onPress={() => setAll(true)} />}
    </>
  );
}

function Period({ pot, stats, period }: { pot: Pot; stats: Stats; period: Period }) {
  const { colors } = useTheme();
  const range = pot.goodRange;
  const card = [styles.card, { backgroundColor: colors.card, borderColor: colors.border }];
  const hours = stats.avgHoursBetween;
  const between = hours === null ? ['–', ''] : hours < 24 ? [String(Math.round(hours)), t('unit.h')] : [(hours / 24).toFixed(1), t('unit.days')];

  // Both charts share an axis of whole days, so today's column can still be partly empty.
  const days = stats.perDay.map(({ date }) => new Date(`${date}T00:00`));
  const last = days[days.length - 1];
  const end = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  const short = (day: Date) => `${day.getDate()}.${day.getMonth() + 1}.`;
  const labels =
    period === 'week' ? days.map((day) => t('time.weekdays').split(' ')[day.getDay()]) : days.filter((_, i) => i % 6 === 0).map(short);
  const axis = <Axis labels={labels} centered={period === 'week'} />;

  return (
    <>
      <View style={styles.tiles}>
        <Tile label={t('stats.water')} value={String(stats.waterMl)} unit={t('unit.mlOnly')} note={t('watering.estimated')} />
        <Tile
          label={t('stats.waterings')}
          value={String(stats.waterings)}
          note={stats.blocked > 0 ? t('stats.blocked', { n: String(stats.blocked) }) : t('stats.noneBlocked')}
        />
        <Tile label={t('stats.between')} value={between[0]} unit={between[1]} note={t('stats.betweenNote')} />
        <Tile
          label={t('stats.moisture')}
          value={stats.avgMoisture === null ? '–' : String(Math.round(stats.avgMoisture))}
          unit="/ 100"
          note={[
            stats.avgMoisture !== null && moistureWord(stats.avgMoisture, range),
            t('pot.range', { min: String(range.min), max: String(range.max) }),
          ]
            .filter(Boolean)
            .join(' · ')}
        />
      </View>
      <View style={card}>
        <BarChart
          title={t('stats.water')}
          note={t('stats.perDay')}
          bars={stats.perDay.map(({ date, ml }, i) => ({
            key: date,
            value: ml,
            description: `${dayName(days[i])} · ${t('unit.ml', { n: String(ml) })}`,
          }))}
        />
        {axis}
      </View>
      <View style={card}>
        <MoistureChart
          title={t('stats.chart')}
          note={t(`stats.${period}Bins`)}
          history={{ moisture: stats.moisture, waterings: stats.doses }}
          range={range}
          waterBelow={pot.config.mode === 'auto' ? pot.config.auto.waterBelow : null}
          start={days[0].getTime()}
          end={end.getTime()}
          binMs={(period === 'week' ? 3 : 12) * HOUR}
          axis={axis}
        />
      </View>
    </>
  );
}

function Axis({ labels, centered }: { labels: string[]; centered: boolean }) {
  return (
    <View style={styles.axis}>
      {labels.map((label) => (
        <AppText key={label} variant="subtitle" style={[styles.axisLabel, centered && styles.centered]}>
          {label}
        </AppText>
      ))}
    </View>
  );
}

function Tile({ label, value, unit, note }: { label: string; value: string; unit?: string; note: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, styles.tile, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <AppText variant="subtitle">{label}</AppText>
      <AppText variant="title" style={styles.value}>
        {value}
        {unit ? (
          <AppText variant="subtitle" style={styles.unit}>
            {` ${unit}`}
          </AppText>
        ) : null}
      </AppText>
      <AppText variant="subtitle" style={styles.note}>
        {note}
      </AppText>
    </View>
  );
}

function EventRow({ event }: { event: PotEvent }) {
  const { colors } = useTheme();
  const { icon, warn, title, detail } = describeEvent(event);
  const at = new Date(event.ts);
  return (
    <View style={styles.event}>
      <View style={[styles.eventIcon, { backgroundColor: warn ? colors.warnBackground : colors.chip }]}>
        <Icon name={icon} size={18} color={warn ? colors.warnText : colors.onChip} />
      </View>
      <View style={styles.eventText}>
        <AppText style={{ color: colors.title }}>{title}</AppText>
        <AppText variant="subtitle">{[`${dayName(at)}, ${timeOf(at)}`, detail].filter(Boolean).join(' · ')}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontSize: 16, fontWeight: '700' },
  periods: { width: 172 },
  loading: { height: 200 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { borderWidth: 1, borderRadius: 18, padding: 13, gap: 4 },
  tile: { flexBasis: '45%', flexGrow: 1 },
  value: { fontSize: 24, lineHeight: 32 },
  unit: { lineHeight: 32, letterSpacing: 0, fontWeight: '400' },
  note: { fontSize: 12, lineHeight: 17 },
  axis: { flexDirection: 'row' },
  axisLabel: { flex: 1, fontSize: 11, lineHeight: 16 },
  centered: { textAlign: 'center' },
  event: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eventIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  eventText: { flex: 1 },
});
