import { Stack } from 'expo-router';

import { useTheme } from '../../../theme';

export const unstable_settings = { anchor: 'index' };

export default function SettingsLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
