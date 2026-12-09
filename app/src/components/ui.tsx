import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewProps,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../i18n';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

type Variant = 'title' | 'body' | 'subtitle' | 'label';

export function AppText({ variant = 'body', style, ...props }: TextProps & { variant?: Variant }) {
  const { colors } = useTheme();
  const color = { title: colors.title, body: colors.text, subtitle: colors.muted, label: colors.muted }[variant];
  return <Text {...props} style={[styles.font, styles[variant], { color }, style]} />;
}

type ScreenProps = {
  children: ReactNode;
  /** true or the name of the previous screen */
  back?: boolean | string;
  /** Returns true when it has handled the back button itself */
  onBack?: () => boolean;
  /** Shown on the right of the header */
  action?: ReactNode;
  refreshControl?: ScrollViewProps['refreshControl'];
  /** Stays at the bottom while the rest scrolls */
  footer?: ReactNode;
};

export function Screen({ children, back, onBack, action, refreshControl, footer }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        contentContainerStyle={[styles.screen, { paddingBottom: insets.bottom + 26 }]}>
        <View style={styles.header}>
          {back ? (
            <Pressable accessibilityRole="button" onPress={() => onBack?.() || router.back()} style={styles.headerItem}>
              <Icon name="back" color={colors.title} />
              <AppText style={styles.backText}>{typeof back === 'string' ? back : t('common.back')}</AppText>
            </Pressable>
          ) : (
            <View style={styles.headerItem}>
              <Icon name="leaf" size={24} color={colors.title} />
              <AppText variant="title" style={styles.brand}>
                PlantSignal
              </AppText>
            </View>
          )}
          {action}
        </View>
        {children}
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'text' | 'danger';
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
};

export function Button({ title, onPress, kind = 'primary', icon, busy = false, disabled = false }: ButtonProps) {
  const { colors } = useTheme();
  const off = disabled || busy;
  const look = {
    primary: { box: { backgroundColor: off ? colors.disabled : colors.primary }, text: off ? colors.onDisabled : colors.onPrimary },
    secondary: { box: { backgroundColor: colors.secondary, borderWidth: 1, borderColor: colors.border }, text: colors.onSecondary },
    text: { box: {}, text: colors.link },
    danger: { box: {}, text: colors.danger },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.button, look.box, pressed && { opacity: 0.75 }]}>
      {busy ? <ActivityIndicator color={look.text} /> : icon && <Icon name={icon} size={18} color={look.text} />}
      <Text style={[styles.font, styles.buttonText, { color: look.text }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, secureTextEntry, ...props }: TextInputProps & { label: string; hint?: string }) {
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <TextInput
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor={colors.muted}
          secureTextEntry={secureTextEntry && !visible}
          {...props}
          style={[styles.font, styles.input, { color: colors.text }]}
        />
        {secureTextEntry && (
          <Pressable accessibilityRole="button" onPress={() => setVisible(!visible)} style={styles.reveal}>
            <AppText variant="label" style={{ color: colors.link }}>
              {t(visible ? 'common.hide' : 'common.show')}
            </AppText>
          </Pressable>
        )}
      </View>
      {hint && <AppText variant="subtitle">{hint}</AppText>}
    </View>
  );
}

export function Notice({ text, kind = 'info' }: { text: string | null; kind?: 'info' | 'warn' | 'error' }) {
  const { colors } = useTheme();
  if (!text) return null;
  const info = kind === 'info';
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        { backgroundColor: info ? colors.tint : colors.warnBackground, borderColor: info ? colors.border : colors.warnBorder },
      ]}>
      <AppText style={{ color: { info: colors.text, warn: colors.warnText, error: colors.danger }[kind] }}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  font: { fontFamily: 'Inter' },
  title: { fontSize: 29, fontWeight: '700', letterSpacing: -1 },
  body: { fontSize: 14, lineHeight: 21 },
  subtitle: { fontSize: 13, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '600' },
  screen: { flexGrow: 1, paddingTop: 12, paddingHorizontal: 21, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 44 },
  headerItem: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingRight: 12 },
  backText: { fontSize: 15 },
  brand: { fontSize: 17, letterSpacing: -0.5 },
  button: {
    minHeight: 48,
    borderRadius: 15,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: { fontSize: 15, fontWeight: '600' },
  field: { gap: 7 },
  inputBox: { flexDirection: 'row', borderWidth: 1, borderRadius: 13 },
  input: { flex: 1, minHeight: 48, paddingHorizontal: 13, fontSize: 15 },
  reveal: { minWidth: 56, alignItems: 'center', justifyContent: 'center' },
  notice: { borderWidth: 1, borderRadius: 15, padding: 13 },
});
