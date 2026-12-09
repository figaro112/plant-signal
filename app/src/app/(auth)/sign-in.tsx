import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { AppText, Button, Field, Notice, Screen } from '../../components/ui';
import { t } from '../../i18n';
import { getServer } from '../../lib/api';
import { useSession } from '../../lib/session';
import { useSubmit } from '../../lib/useSubmit';
import { checkEmail } from '../../lib/validate';

export default function SignIn() {
  const { reset } = useLocalSearchParams<{ reset?: string }>();
  const { signIn } = useSession();
  const { busy, error, submit, clearError } = useSubmit();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [server, setServer] = useState(getServer);

  // Back from another screen: the address may have changed, and an old error no longer applies.
  useFocusEffect(
    useCallback(() => {
      setServer(getServer());
      clearError();
    }, [clearError]),
  );

  const onSubmit = () =>
    submit(checkEmail(email) ?? (password ? null : t('error.passwordMissing')), () => signIn(email.trim(), password));

  return (
    <Screen>
      <AppText variant="title">{t('signIn.title')}</AppText>
      <AppText variant="subtitle">{t('signIn.subtitle')}</AppText>
      {reset && !error && <Notice text={t('signIn.resetDone')} />}
      <Field label={t('field.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <Field
        label={t('field.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        onSubmitEditing={onSubmit}
      />
      <Notice kind="error" text={error} />
      <Button title={t('signIn.submit')} onPress={onSubmit} busy={busy} />
      <Button kind="secondary" title={t('signIn.register')} onPress={() => router.push('/register')} />
      <Button kind="text" title={t('signIn.forgot')} onPress={() => router.push('/forgot-password')} />
      <Button
        kind="text"
        title={server ? t('signIn.server', { address: server }) : t('signIn.noServer')}
        onPress={() => router.push('/server')}
      />
    </Screen>
  );
}
