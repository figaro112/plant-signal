import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { Icon } from '../../../components/Icon';
import { Chip, MoistureBar, MoistureWord, plantPicture } from '../../../components/pot';
import { AppText, Button, Notice, Screen } from '../../../components/ui';
import { t } from '../../../i18n';
import { nextWateringText, potStatus, type Pot } from '../../../lib/pot';
import { usePots } from '../../../lib/pots';
import { timeAgo } from '../../../lib/time';
import { useTheme } from '../../../theme';

const addPot = () => router.push('/add');

function headline(pots: Pot[], attention: number) {
  if (pots.length === 0) return t('pots.headlineEmpty');
  if (attention === 0) return t('pots.headlineGood');
  return attention === 1 ? t('pots.headlineOne') : t('pots.headlineMany', { n: String(attention) });
}

export default function Pots() {
  const { colors } = useTheme();
  const { pots, error, updatedAt, refresh } = usePots();
  const [pulling, setPulling] = useState(false);

  const onPull = async () => {
    setPulling(true);
    await refresh();
    setPulling(false);
  };

  if (!pots) {
    return (
      <Screen>
        {error ? (
          <>
            <Notice kind="error" text={error} />
            <Button title={t('common.retry')} onPress={refresh} />
          </>
        ) : (
          <ActivityIndicator color={colors.primary} style={styles.loading} />
        )}
      </Screen>
    );
  }

  const attention = pots.filter((pot) => potStatus(pot).needsAttention).length;
  const water = pots.reduce((sum, pot) => sum + pot.waterWeekMl, 0);

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={onPull} colors={[colors.primary]} />}
      action={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('pots.add')}
          onPress={addPot}
          style={[styles.add, { backgroundColor: colors.chip }]}>
          <Icon name="plus" color={colors.title} />
        </Pressable>
      }>
      <View>
        <AppText variant="subtitle">{t('pots.greeting')}</AppText>
        <AppText variant="title">{headline(pots, attention)}</AppText>
      </View>
      {error && <Notice kind="error" text={`${error} ${t('pots.stale')}`} />}

      <View style={styles.summary}>
        <Tile value={String(pots.length)} label={t('pots.total')} />
        <Tile value={String(attention)} label={t('pots.attention')} warn={attention > 0} onPress={() => router.navigate('/alerts')} />
        <Tile value={t('unit.ml', { n: String(water) })} label={t('pots.water')} />
      </View>

      <View style={styles.heading}>
        <AppText variant="title" style={styles.headingText}>
          {t('pots.title')}
        </AppText>
        <AppText variant="subtitle">{t('pots.updated', { when: timeAgo(updatedAt) })}</AppText>
      </View>
      {pots.map((pot) => (
        <PotCard key={pot.id} pot={pot} />
      ))}
      <Pressable accessibilityRole="button" onPress={addPot} style={[styles.addCard, { borderColor: colors.band }]}>
        <Icon name="plus" size={18} color={colors.link} />
        <AppText style={[styles.addText, { color: colors.link }]}>{t('pots.add')}</AppText>
      </Pressable>
    </Screen>
  );
}

function Tile({ value, label, warn, onPress }: { value: string; label: string; warn?: boolean; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}: ${value}`}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.tile, { backgroundColor: warn ? colors.warnBackground : colors.chip }]}>
      <AppText variant="title" style={[styles.tileValue, warn && { color: colors.warnText }]}>
        {value}
      </AppText>
      <View style={styles.tileLabel}>
        <AppText variant="subtitle" style={styles.small}>
          {label}
        </AppText>
        {onPress && <Icon name="arrow" size={12} color={colors.muted} />}
      </View>
    </Pressable>
  );
}

function PotCard({ pot }: { pot: Pot }) {
  const { colors } = useTheme();
  const status = potStatus(pot);
  const moisture = pot.reading?.moisture ?? null;
  const tankOk = pot.reading?.tankOk;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/pot/[id]', params: { id: pot.id } })}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.card, borderColor: colors.border }, pressed && { opacity: 0.75 }]}>
      <Image source={plantPicture(pot.species).thumb} style={styles.thumb} />
      <View style={styles.cardBody}>
        <View style={styles.cardHead}>
          <AppText variant="title" numberOfLines={1} style={styles.name}>
            {pot.name}
          </AppText>
          <Chip round text={status.text} tone={status.tone} />
        </View>
        <View style={styles.moisture}>
          <AppText style={[styles.value, { color: colors.title }]}>{moisture === null ? '–' : Math.round(moisture)}</AppText>
          <MoistureBar value={moisture} range={pot.goodRange} />
          {moisture !== null && <MoistureWord value={moisture} range={pot.goodRange} />}
        </View>
        <View style={styles.chips}>
          <Chip icon={pot.config.mode} text={t(`mode.${pot.config.mode}`)} />
          {typeof tankOk === 'boolean' && <Chip text={t(tankOk ? 'tank.ok' : 'tank.low')} tone={tankOk ? 'good' : 'warn'} />}
          {!pot.device.online && pot.device.lastSeen && <Chip icon="offline" tone="off" text={timeAgo(pot.device.lastSeen)} />}
        </View>
        <View style={styles.next}>
          <Icon name="clock" size={14} color={colors.muted} />
          <AppText variant="label" style={styles.nextText}>
            {t('next.label', { when: nextWateringText(pot.nextWatering) })}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 80 },
  add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, borderRadius: 15, paddingHorizontal: 11, paddingVertical: 10 },
  tileValue: { fontSize: 19, letterSpacing: -0.6 },
  tileLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  small: { fontSize: 11, lineHeight: 15, flexShrink: 1 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  headingText: { fontSize: 16, letterSpacing: -0.3 },
  card: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 21, padding: 9, paddingRight: 12 },
  thumb: { width: 82, height: '100%', minHeight: 105, borderRadius: 15 },
  cardBody: { flex: 1, gap: 8, justifyContent: 'center' },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  name: { flex: 1, fontSize: 15, letterSpacing: -0.4 },
  moisture: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  value: { fontWeight: '700', minWidth: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  nextText: { flex: 1 },
  addCard: {
    height: 62,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 21,
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontWeight: '600' },
});
