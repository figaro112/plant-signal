import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';

import { t } from '../i18n';
import { api } from '../lib/api';
import { lastWateringParts, modes, moistureWord, nextWateringText, type Pot, type Settings } from '../lib/pot';
import { usePots } from '../lib/pots';
import { dayName, timeOf } from '../lib/time';
import { useSubmit } from '../lib/useSubmit';
import { isDirty, previewNext, useWaterNow, type Draft } from '../lib/watering';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { MoistureSlider, SettingRow, Stepper } from './inputs';
import { Chip } from './pot';
import { AppText, Button, Notice } from './ui';

const dose = { min: 10, max: 100, step: 5 };

type Props = { pot: Pot; draft: Draft; onDraft: (draft: Draft) => void; waterNow: ReturnType<typeof useWaterNow> };

export function Watering({ pot, draft, onDraft, waterNow }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const settings: Settings = { ...pot.config, ...draft };
  const dirty = isDirty(pot, draft);
  const last = lastWateringParts(pot);

  return (
    <>
      <View style={[styles.next, { backgroundColor: colors.tint }]}>
        <View style={styles.flex}>
          <View style={styles.inline}>
            <Icon name="clock" size={14} color={colors.muted} />
            <AppText variant="label">{t('watering.next')}</AppText>
            {dirty && <Chip tone="warn" text={t('watering.ifApplied')} />}
          </View>
          <AppText variant="title" style={styles.nextValue}>
            {capital(nextWateringText(dirty ? previewNext(pot, settings) : pot.nextWatering))}
          </AppText>
          <AppText variant="subtitle">{nextDetail(pot, settings)}</AppText>
        </View>
        <View style={[styles.last, { borderLeftColor: colors.border }]}>
          <AppText variant="label">{t('watering.last')}</AppText>
          <AppText style={[styles.bold, { color: colors.title }]}>{capital(last.when)}</AppText>
          <AppText variant="subtitle">{last.amount}</AppText>
        </View>
      </View>

      <AppText variant="label">{t('watering.mode')}</AppText>
      <View style={styles.modes}>
        {modes.map((mode) => {
          const on = settings.mode === mode;
          return (
            <Pressable
              key={mode}
              accessibilityRole="button"
              accessibilityState={{ selected: on, expanded: on && open }}
              onPress={() => {
                setOpen(!on || !open);
                if (!on) onDraft({ ...draft, mode });
              }}
              style={[
                styles.mode,
                { backgroundColor: on ? colors.secondary : colors.card, borderColor: on ? colors.link : colors.border },
              ]}>
              <View style={[styles.modeIcon, { backgroundColor: on ? colors.primary : colors.chip }]}>
                <Icon name={mode} color={on ? colors.onPrimary : colors.title} />
              </View>
              <AppText style={[styles.bold, styles.modeName, { color: colors.title }]}>{t(`mode.${mode}`)}</AppText>
              {on ? (
                <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
                  <Icon name="arrow" size={14} color={colors.muted} />
                </View>
              ) : (
                pot.config.mode === mode && <Chip text={t('watering.current')} />
              )}
            </Pressable>
          );
        })}
      </View>
      {open && <ModeSettings pot={pot} settings={settings} onChange={(changes) => onDraft({ ...draft, ...changes })} />}

      <WaterNow pot={pot} waterNow={waterNow} />
      <Sync pot={pot} />
    </>
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const ml = (n: number) => t('unit.ml', { n: String(n) });

function nextDetail({ reading, device }: Pot, { mode, auto, schedule, manual }: Settings): string {
  if (mode === 'manual') {
    return manual.remindBelow < 0 ? t('watering.noReminder') : t('watering.reminder', { n: String(manual.remindBelow) });
  }
  if (reading?.tankOk === false) return t('watering.refill');
  if (!device.online) return t('watering.offline');
  if (mode === 'schedule') {
    return schedule.skipIfAbove < 0
      ? ml(schedule.doseMl)
      : t('watering.scheduleDetail', { ml: String(schedule.doseMl), n: String(schedule.skipIfAbove) });
  }
  const now = typeof reading?.moisture === 'number' ? String(Math.round(reading.moisture)) : '–';
  return t('watering.autoDetail', { ml: String(auto.doseMl), n: String(auto.waterBelow), now });
}

function ModeSettings({ pot, settings, onChange }: { pot: Pot; settings: Settings; onChange: (changes: Draft) => void }) {
  const { colors } = useTheme();
  const { mode, auto, schedule, manual } = settings;
  const range = pot.goodRange;
  const rangeText = t('watering.goodRange', { min: String(range.min), max: String(range.max) });
  const toggle = { trackColor: { true: colors.link, false: colors.disabled }, thumbColor: colors.card };
  const setSchedule = (changes: Partial<Settings['schedule']>) => onChange({ schedule: { ...schedule, ...changes } });

  const pickTime = () => {
    const [hours, minutes] = schedule.time.split(':').map(Number);
    DateTimePickerAndroid.open({
      mode: 'time',
      is24Hour: true,
      value: new Date(2026, 0, 1, hours, minutes),
      onValueChange: (_, date) => setSchedule({ time: timeOf(date) }),
    });
  };

  const toggleDay = (day: number) => {
    const days = schedule.days.includes(day) ? schedule.days.filter((d) => d !== day) : [...schedule.days, day].sort();
    if (days.length > 0) setSchedule({ days });
  };

  return (
    <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.link }]}>
      <AppText variant="subtitle">{t(`modeInfo.${mode}`)}</AppText>

      {mode === 'auto' && (
        <>
          <View style={styles.sliderHead}>
            <AppText style={[styles.flex, { color: colors.title }]}>{t('watering.waterBelow')}</AppText>
            <AppText style={[styles.bold, { color: colors.title }]}>
              {moistureWord(auto.waterBelow, range)} · {auto.waterBelow}
            </AppText>
          </View>
          <MoistureSlider
            label={t('watering.waterBelow')}
            value={auto.waterBelow}
            min={5}
            max={80}
            band={range}
            onChange={(waterBelow) => onChange({ auto: { ...auto, waterBelow } })}
          />
          <View style={styles.scale}>
            <AppText variant="subtitle" style={styles.small}>
              {t('watering.drier')}
            </AppText>
            <AppText variant="subtitle" style={styles.small}>
              {rangeText}
            </AppText>
            <AppText variant="subtitle" style={styles.small}>
              {t('watering.wetter')}
            </AppText>
          </View>
          <SettingRow title={t('watering.dose')} note={t('watering.estimated')}>
            <Stepper
              {...dose}
              label={t('watering.dose')}
              value={auto.doseMl}
              text={ml(auto.doseMl)}
              onChange={(doseMl) => onChange({ auto: { ...auto, doseMl } })}
            />
          </SettingRow>
        </>
      )}

      {mode === 'schedule' && (
        <>
          <View style={styles.days}>
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const on = schedule.days.includes(day);
              const name = t('time.weekdays').split(' ')[day % 7];
              return (
                <Pressable
                  key={day}
                  accessibilityRole="checkbox"
                  accessibilityLabel={name}
                  accessibilityState={{ checked: on }}
                  onPress={() => toggleDay(day)}
                  style={[
                    styles.day,
                    { backgroundColor: on ? colors.primary : colors.secondary, borderColor: on ? colors.primary : colors.border },
                  ]}>
                  <AppText style={[styles.bold, { color: on ? colors.onPrimary : colors.muted }]}>{name.charAt(0)}</AppText>
                </Pressable>
              );
            })}
          </View>
          <SettingRow first title={t('watering.time')} note={t('watering.timeNote')}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('watering.time')}: ${schedule.time}`}
              onPress={pickTime}
              style={[styles.time, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <AppText style={[styles.bold, { color: colors.title }]}>{schedule.time}</AppText>
              <Icon name="clock" size={16} color={colors.title} />
            </Pressable>
          </SettingRow>
          <SettingRow title={t('watering.dose')} note={t('watering.estimated')}>
            <Stepper
              {...dose}
              label={t('watering.dose')}
              value={schedule.doseMl}
              text={ml(schedule.doseMl)}
              onChange={(doseMl) => setSchedule({ doseMl })}
            />
          </SettingRow>
          <SettingRow title={t('watering.skipIfWet')} note={t('watering.skipNote')}>
            <Switch
              {...toggle}
              accessibilityLabel={t('watering.skipIfWet')}
              value={schedule.skipIfAbove >= 0}
              onValueChange={(on) => setSchedule({ skipIfAbove: on ? range.max : -1 })}
            />
          </SettingRow>
          {schedule.skipIfAbove >= 0 && (
            <SettingRow title={t('watering.skipAbove')} note={`${moistureWord(schedule.skipIfAbove, range)} · ${rangeText}`}>
              <Stepper
                label={t('watering.skipAbove')}
                value={schedule.skipIfAbove}
                text={String(schedule.skipIfAbove)}
                min={10}
                max={95}
                step={5}
                onChange={(skipIfAbove) => setSchedule({ skipIfAbove })}
              />
            </SettingRow>
          )}
        </>
      )}

      {mode === 'manual' && (
        <SettingRow first title={t('watering.remind')} note={t('watering.remindNote', { n: String(manual.remindBelow < 0 ? range.min : manual.remindBelow) })}>
          <Switch
            {...toggle}
            accessibilityLabel={t('watering.remind')}
            value={manual.remindBelow >= 0}
            onValueChange={(on) => onChange({ manual: { remindBelow: on ? range.min : -1 } })}
          />
        </SettingRow>
      )}

      {/* Stored with the automatic settings, but the base unit uses it in every mode. */}
      <SettingRow title={t('watering.maxPerDay')} note={t('watering.maxNote')}>
        <Stepper
          label={t('watering.maxPerDay')}
          value={auto.maxPerDay}
          text={`${auto.maxPerDay}×`}
          min={1}
          max={6}
          step={1}
          onChange={(maxPerDay) => onChange({ auto: { ...auto, maxPerDay } })}
        />
      </SettingRow>
    </View>
  );
}

function WaterNow({ pot, waterNow: { busy, result, water } }: Pick<Props, 'pot' | 'waterNow'>) {
  const { colors } = useTheme();
  const { mode, auto, schedule } = pot.config;
  const [chosen, setChosen] = useState<number | null>(null);
  const amount = chosen ?? (mode === 'schedule' ? schedule.doseMl : auto.doseMl);
  const problem =
    pot.reading?.tankOk === false
      ? t('watering.refill')
      : !pot.device.online
        ? t('watering.offline')
        : pot.reading?.moisture === null
          ? t('waterNow.noMoisture')
          : null;
  return (
    <View style={[styles.waterNow, { backgroundColor: colors.tint }]}>
      <View style={styles.waterHead}>
        <View style={styles.flex}>
          <AppText style={[styles.bold, { color: colors.title }]}>{t('waterNow.title')}</AppText>
          <AppText variant="subtitle" style={styles.small}>
            {problem ?? t(pot.reading ? 'waterNow.note' : 'waterNow.firstReading')}
          </AppText>
        </View>
        <Stepper {...dose} label={t('waterNow.title')} value={amount} text={ml(amount)} disabled={busy} onChange={setChosen} />
      </View>
      <Button
        icon="drop"
        title={busy ? t('waterNow.busy') : t('waterNow.title')}
        busy={busy}
        disabled={problem !== null}
        onPress={() => water(amount)}
      />
      {result && <Notice kind={result.ok ? 'info' : 'warn'} text={result.text} />}
    </View>
  );
}

/** Whether the base unit has confirmed the saved settings. */
function Sync({ pot: { config, device } }: { pot: Pot }) {
  const { colors } = useTheme();
  const id = { device: device.id };
  if (config.status === 'rejected') {
    return <Notice kind="error" text={t('sync.rejected', { ...id, error: config.error ?? '' })} />;
  }
  const confirmed = config.status === 'confirmed';
  const at = config.confirmedAt && new Date(config.confirmedAt);
  return (
    <View accessibilityLiveRegion="polite" style={styles.inline}>
      <View style={[styles.dot, { backgroundColor: confirmed ? colors.chartLine : colors.badge }]} />
      <AppText variant="subtitle" style={styles.flex}>
        {confirmed && at
          ? t('sync.confirmed', { ...id, when: `${dayName(at)}, ${timeOf(at)}` })
          : t(device.online ? 'sync.sending' : 'sync.offline', id)}
      </AppText>
    </View>
  );
}

/** Fixed at the bottom of the pot page while there are unsaved settings. */
export function UnsavedBar({ pot, draft, onDraft }: Pick<Props, 'pot' | 'draft' | 'onDraft'>) {
  const { colors } = useTheme();
  const { refresh } = usePots();
  const { busy, error, submit } = useSubmit();

  const send = () =>
    submit(null, async () => {
      await api('PUT', `/pots/${pot.id}/config`, { mode: pot.config.mode, ...draft });
      await refresh();
      onDraft({});
    });

  const apply = () => {
    if (draft.mode !== 'manual' || pot.config.mode === 'manual') return send();
    Alert.alert(t('manualConfirm.title', { name: pot.name }), t('manualConfirm.text', { name: pot.name }), [
      { text: t('manualConfirm.cancel'), style: 'cancel' },
      { text: t('manualConfirm.ok'), onPress: send },
    ]);
  };

  return (
    <View style={[styles.bar, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
      <Notice kind="error" text={error} />
      <View style={styles.inline}>
        <AppText style={[styles.bold, styles.flex, { color: colors.title }]}>{t('unsaved.title')}</AppText>
        {!busy && <Button kind="text" title={t('unsaved.discard')} onPress={() => onDraft({})} />}
        <Button title={t('unsaved.apply')} busy={busy} onPress={apply} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  small: { fontSize: 12, lineHeight: 17 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  next: { flexDirection: 'row', gap: 12, borderRadius: 18, padding: 14 },
  nextValue: { fontSize: 20, lineHeight: 28, letterSpacing: -0.5 },
  last: { borderLeftWidth: 1, paddingLeft: 12, maxWidth: '42%' },
  modes: { flexDirection: 'row', gap: 8 },
  mode: { flex: 1, minHeight: 108, borderWidth: 1, borderRadius: 18, paddingVertical: 12, alignItems: 'center', gap: 6 },
  modeIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modeName: { fontSize: 13 },
  panel: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12 },
  sliderHead: { flexDirection: 'row', gap: 10, marginTop: 10 },
  scale: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  days: { flexDirection: 'row', gap: 5, marginTop: 10 },
  day: { flex: 1, height: 44, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  time: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 14, borderWidth: 1, borderRadius: 13 },
  waterNow: { borderRadius: 18, padding: 14, gap: 12 },
  waterHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bar: { borderTopWidth: 1, paddingHorizontal: 21, paddingVertical: 10, gap: 8 },
});
