import { Tabs } from 'expo-router';

import { Icon, type IconName } from '../../components/Icon';
import { t } from '../../i18n';
import { PotsProvider, usePots } from '../../lib/pots';
import { useTheme } from '../../theme';

export default function TabsLayout() {
  return (
    <PotsProvider>
      <TabBar />
    </PotsProvider>
  );
}

const icon = (name: IconName) =>
  function TabIcon({ color }: { color: unknown }) {
    return <Icon name={name} color={String(color)} />;
  };

function TabBar() {
  const { colors } = useTheme();
  const { pots } = usePots();
  const alerts = pots?.reduce((sum, pot) => sum + pot.openAlerts, 0);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.title,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: 'Inter', fontSize: 11 },
        tabBarBadgeStyle: { backgroundColor: colors.badge, color: colors.onBadge, fontSize: 11 },
        tabBarHideOnKeyboard: true,
      }}>
      <Tabs.Screen name="(pots)" options={{ title: t('tab.pots'), tabBarIcon: icon('pot') }} />
      <Tabs.Screen name="alerts" options={{ title: t('tab.alerts'), tabBarIcon: icon('bell'), tabBarBadge: alerts || undefined }} />
      <Tabs.Screen name="settings" options={{ title: t('tab.settings'), tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
