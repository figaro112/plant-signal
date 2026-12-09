import { router, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '../../../../components/Icon';
import { Segments } from '../../../../components/inputs';
import { MoistureChart } from '../../../../components/MoistureChart';
import { Chip, MoistureWord, plantPicture } from '../../../../components/pot';
import { Statistics } from '../../../../components/Statistics';
import { AppText, Button, Notice, Screen } from '../../../../components/ui';
import { UnsavedBar, Watering } from '../../../../components/Watering';
import { t } from '../../../../i18n';
import { lastWateringText, nextWateringText, potStatus, type History, type Pot } from '../../../../lib/pot';
import { usePotData, usePots } from '../../../../lib/pots';
import { timeAgo } from '../../../../lib/time';
import { isDirty, useWaterNow, type Draft } from '../../../../lib/watering';
import { useTheme } from '../../../../theme';

const tabs = ['overview', 'watering', 'stats'] as const;

export default function PotPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { pots, error } = usePots();
  const [tab, setTab] = useState<(typeof tabs)[number]>('overview');
  const [draft, setDraft] = useState<Draft>({});
  const waterNow = useWaterNow(id);
  const navigation = useNavigation();
  const pot = pots?.find((p) => p.id === id);
  const dirty = pot !== undefined && isDirty(pot, draft);

  usePreventRemove(dirty, ({ data }) => {
    Alert.alert(t('unsaved.title'), t('unsaved.leave', { name: pot?.name ?? '' }), [
      { text: t('unsaved.stay'), style: 'cancel' },
      { text: t('unsaved.discard'), style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  if (!pot) {
    return (
      <Screen back={t('pots.title')}>
        {pots ? <Notice kind="warn" text={t('pot.removed')} /> : <ActivityIndicator color={colors.primary} />}
      </Screen>
    );
  }

  const status = potStatus(pot);
  const details = [pot.species, pot.location, pot.role === 'shared' && t('pot.shared')].filter(Boolean).join(' · ');
  return (
    <Screen
      back={t('pots.title')}
      footer={dirty && <UnsavedBar pot={pot} draft={draft} onDraft={setDraft} />}
      action={
        pot.role === 'owner' && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('potSettings.title')}
            onPress={() => router.push({ pathname: '/pot-settings/[id]', params: { id } })}
            style={styles.settings}>
            <Icon name="settings" color={colors.title} />
          </Pressable>
        )
      }>
      <View>
        <View style={styles.titleRow}>
          <AppText variant="title" style={styles.flex}>
            {pot.name}
          </AppText>
          <Chip round text={status.text} tone={status.tone} />
        </View>
        {details !== '' && <AppText variant="subtitle">{details}</AppText>}
      </View>
      {error && <Notice kind="error" text={`${error} ${t('pots.stale')}`} />}
      <View>
        <Image source={plantPicture(pot.species).full} style={styles.hero} />
        <View style={styles.heroBadge}>
          <Chip round icon={pot.config.mode} text={t(`modeBadge.${pot.config.mode}`)} />
        </View>
      </View>

      <Segments options={tabs.map((key) => ({ key, label: t(`pot.${key}`) }))} value={tab} onChange={setTab} />
      {tab === 'overview' && <Overview pot={pot} />}
      {tab === 'watering' && <Watering pot={pot} draft={draft} onDraft={setDraft} waterNow={waterNow} />}
      {tab === 'stats' && <Statistics pot={pot} />}
    </Screen>
  );
}

function Overview({ pot }: { pot: Pot }) {
  const { colors } = useTheme();
  const history = usePotData<{ history: History }>(`/pots/${pot.id}`)?.history;
  const { device, goodRange: range, config } = pot;
  const moisture = pot.reading?.moisture ?? null;
  const tankOk = pot.reading?.tankOk ?? null;
  const card = { backgroundColor: colors.card, borderColor: colors.border };
  const lastValue = device.online ? '' : ` · ${t('pot.lastValue')}`;

  return (
    <>
      <View style={styles.metrics}>
        <View style={[styles.card, styles.flex, card]}>
          <MetricLabel icon="drop" text={t('pot.moisture')} />
          {moisture === null ? (
            <AppText style={styles.metricText}>{t(pot.reading ? 'pot.noValue' : 'pot.waiting')}</AppText>
          ) : (
            <>
              <AppText variant="title" style={styles.metricValue}>
                {Math.round(moisture)}
                <AppText variant="subtitle" style={styles.metricUnit}>
                  {' / 100'}
                </AppText>
              </AppText>
              <MoistureWord value={moisture} range={range} />
            </>
          )}
          <AppText variant="subtitle">
            {t('pot.range', { min: String(range.min), max: String(range.max) })}
            {moisture !== null && lastValue}
          </AppText>
        </View>
        <View style={[styles.card, styles.flex, card]}>
          <MetricLabel icon="drop" text={t('pot.waterTank')} />
          <View style={styles.tankRow}>
            <AppText style={[styles.metricText, styles.flex, tankOk === false && { color: colors.warnText }]}>
              {t(!pot.reading ? 'pot.waiting' : tankOk === null ? 'pot.tankUnknown' : tankOk ? 'pot.tankOk' : 'pot.tankLow')}
            </AppText>
            {tankOk !== null && (
              <View style={[styles.tank, { borderColor: colors.muted }]}>
                <View style={{ height: tankOk ? '68%' : '12%', backgroundColor: tankOk ? colors.tank : colors.badge }} />
              </View>
            )}
          </View>
          {tankOk !== null && (
            <AppText variant="subtitle">
              {t(tankOk ? 'pot.tankOkNote' : 'pot.tankLowNote')}
              {lastValue}
            </AppText>
          )}
        </View>
      </View>

      <View style={[styles.card, card]}>
        <AppText variant="label">{t('next.label', { when: nextWateringText(pot.nextWatering) })}</AppText>
        <AppText variant="subtitle">{t('last.label', { when: lastWateringText(pot) })}</AppText>
      </View>

      <View style={[styles.card, card]}>
        {history ? (
          <MoistureChart
            title={t('pot.moisture')}
            note={t('chart.period')}
            history={history}
            range={range}
            waterBelow={config.mode === 'auto' ? config.auto.waterBelow : null}
            start={Date.now() - 2 * 86_400_000}
            end={Date.now()}
            binMs={30 * 60_000}
            axis={
              <View style={styles.axis}>
                {(['chart.start', 'chart.middle', 'chart.end'] as const).map((key) => (
                  <AppText key={key} variant="subtitle" style={styles.axisLabel}>
                    {t(key)}
                  </AppText>
                ))}
              </View>
            }
          />
        ) : (
          <ActivityIndicator color={colors.primary} style={styles.chartLoading} />
        )}
      </View>

      <View style={[styles.card, styles.device, card]}>
        <Icon name={device.online ? 'wifi' : 'offline'} size={18} color={colors.link} />
        <View style={styles.flex}>
          <AppText style={styles.deviceId}>{device.id}</AppText>
          <AppText variant="subtitle">{t(device.online ? 'pot.online' : 'pot.offline')}</AppText>
        </View>
        {device.lastSeen && <AppText variant="subtitle">{t('pot.lastSeen', { when: timeAgo(device.lastSeen) })}</AppText>}
      </View>
      <Button icon="care" title={t('pot.ask')} onPress={() => Alert.alert(t('pot.ask'), t('common.notImplemented'))} />
    </>
  );
}

function MetricLabel({ icon, text }: { icon: IconName; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.metricLabel}>
      <Icon name={icon} size={15} color={colors.muted} />
      <AppText variant="subtitle">{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  settings: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hero: { width: '100%', height: 138, borderRadius: 22 },
  heroBadge: { position: 'absolute', top: 12, left: 12 },
  metrics: { flexDirection: 'row', gap: 10 },
  card: { borderWidth: 1, borderRadius: 18, padding: 13, gap: 4 },
  metricLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metricValue: { lineHeight: 36 },
  metricUnit: { lineHeight: 36, letterSpacing: 0, fontWeight: '400' },
  metricText: { fontSize: 18, lineHeight: 24 },
  tankRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  tank: { width: 20, height: 30, borderWidth: 1.5, borderRadius: 6, overflow: 'hidden', justifyContent: 'flex-end' },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  axisLabel: { fontSize: 11, lineHeight: 16 },
  chartLoading: { height: 170 },
  device: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  deviceId: { fontWeight: '600' },
});
