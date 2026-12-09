import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, View } from 'react-native';

import { Group, Row } from '../../components/Group';
import type { IconName } from '../../components/Icon';
import { AppText, Button, Notice, Screen } from '../../components/ui';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { describeEvent, type PotEvent } from '../../lib/events';
import { potStatus } from '../../lib/pot';
import { usePotData, usePots } from '../../lib/pots';
import { dayName, timeAgo, timeOf } from '../../lib/time';
import { useSubmit } from '../../lib/useSubmit';
import { useTheme } from '../../theme';

type AlertBase = { id: string; potId: string; potName: string; createdAt: string };
type ShareAlert = AlertBase & { type: 'share_request'; data: { requestId: string; username: string; email: string; message: string } };
type PotAlert = AlertBase &
  (
    | { type: 'tank_low' | 'fault'; data: object }
    | { type: 'offline'; data: { lastSeen: string | null } }
    | { type: 'dry'; data: { moisture: number | null } }
  );
type Activity = Pick<PotEvent, 'id' | 'ts' | 'type' | 'cause' | 'ml' | 'reason'> & { potId: string; potName: string };

const FEW = 8;

// withAnchor: "Back" leads to My pots.
const openPot = (id: string) => router.navigate({ pathname: '/pot/[id]', params: { id } }, { withAnchor: true });
const when = (ts: string) => `${dayName(new Date(ts))}, ${timeOf(new Date(ts))}`;

function describeAlert(alert: PotAlert): { icon: IconName; title: string; note: string } {
  const name = { name: alert.potName };
  const since = when(alert.createdAt);
  switch (alert.type) {
    case 'tank_low':
      return { icon: 'alert', title: t('alert.tank', name), note: t('alert.tankNote', { when: since }) };
    case 'offline': {
      const { lastSeen } = alert.data;
      const note = lastSeen ? t('alert.offlineNote', { when: timeAgo(lastSeen) }) : t('alert.offlineCheck');
      return { icon: 'offline', title: t('alert.offline', name), note };
    }
    case 'dry': {
      const { moisture } = alert.data;
      const note = moisture === null ? since : t('alert.dryNote', { n: String(Math.round(moisture)), when: since });
      return { icon: 'drop', title: t('alert.dry', name), note };
    }
    default:
      return { icon: 'alert', title: t('alert.fault', name), note: t('alert.faultNote', { when: since }) };
  }
}

export default function Alerts() {
  const { colors } = useTheme();
  const { pots, error, refresh } = usePots();
  const data = usePotData<{ alerts: (ShareAlert | PotAlert)[]; activity: Activity[] }>('/alerts');
  const [pulling, setPulling] = useState(false);
  const [all, setAll] = useState(false);

  const onPull = async () => {
    setPulling(true);
    await refresh();
    setPulling(false);
  };

  // "Need attention" on My pots also counts problems without an alert, e.g. the first 30 minutes offline.
  const others = (pots ?? []).filter(
    (pot) => potStatus(pot).needsAttention && !data?.alerts.some((alert) => alert.potId === pot.id && alert.type !== 'share_request'),
  );

  return (
    <Screen refreshControl={<RefreshControl refreshing={pulling} onRefresh={onPull} colors={[colors.primary]} />}>
      <AppText variant="title">{t(data && data.alerts.length + others.length === 0 ? 'alerts.none' : 'alerts.title')}</AppText>
      {error && <Notice kind="error" text={data ? `${error} ${t('pots.stale')}` : error} />}
      {!data && !error && <ActivityIndicator color={colors.primary} />}
      {data && (
        <>
          {data.alerts.map((alert) => {
            if (alert.type === 'share_request') return <RequestCard key={alert.id} alert={alert} />;
            return (
              <Group key={alert.id}>
                <Row warn {...describeAlert(alert)} onPress={() => openPot(alert.potId)} />
              </Group>
            );
          })}
          {others.map((pot) => (
            <Group key={pot.id}>
              <Row
                warn
                icon={pot.device.online ? 'alert' : 'offline'}
                title={`${pot.name}: ${potStatus(pot).text}`}
                note={!pot.device.online && pot.device.lastSeen ? t('pot.lastSeen', { when: timeAgo(pot.device.lastSeen) }) : undefined}
                onPress={() => openPot(pot.id)}
              />
            </Group>
          ))}

          {data.activity.length === 0 ? (
            <AppText variant="subtitle">{t('alerts.noActivity')}</AppText>
          ) : (
            <Group title={t('alerts.activity')}>
              {data.activity.slice(0, all ? undefined : FEW).map((event) => {
                const { icon, warn, title, detail } = describeEvent(event);
                return (
                  <Row
                    key={event.id}
                    icon={icon}
                    warn={warn}
                    title={`${event.potName}: ${title}`}
                    note={[when(event.ts), detail].filter(Boolean).join(' · ')}
                    onPress={() => openPot(event.potId)}
                  />
                );
              })}
            </Group>
          )}
          {!all && data.activity.length > FEW && <Button kind="text" title={t('stats.more')} onPress={() => setAll(true)} />}
        </>
      )}
    </Screen>
  );
}

function RequestCard({ alert }: { alert: ShareAlert }) {
  const { refresh } = usePots();
  const { busy, error, submit } = useSubmit();
  const { requestId, username, email, message } = alert.data;

  const answer = (action: 'approve' | 'decline') =>
    submit(null, async () => {
      try {
        await api('POST', `/share-requests/${requestId}/${action}`);
      } finally {
        refresh(); // also after an error: it may be cancelled, or answered on another phone
      }
    });

  return (
    <Group>
      <View style={styles.request}>
        <Row
          icon="user"
          title={t('alert.share', { user: username, name: alert.potName })}
          note={`${email} · ${when(alert.createdAt)}. ${t('alert.shareNote')}`}
        />
        {message !== '' && <AppText style={styles.message}>{`“${message}”`}</AppText>}
        <Notice kind="error" text={error} />
        <View style={styles.answers}>
          <View style={styles.answer}>
            <Button kind="secondary" title={t('alert.decline')} disabled={busy} onPress={() => answer('decline')} />
          </View>
          <View style={styles.answer}>
            <Button title={t('alert.approve')} disabled={busy} onPress={() => answer('approve')} />
          </View>
        </View>
      </View>
    </Group>
  );
}

const styles = StyleSheet.create({
  request: { gap: 8, paddingBottom: 13 },
  message: { fontStyle: 'italic' },
  answers: { flexDirection: 'row', gap: 8 },
  answer: { flex: 1 },
});
