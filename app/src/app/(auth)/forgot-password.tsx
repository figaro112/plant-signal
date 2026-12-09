import { router } from 'expo-router';
import { useState } from 'react';

import { AppText, Button, Field, Notice, Screen } from '../../components/ui';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { useSubmit } from '../../lib/useSubmit';
import { checkEmail, checkNewPassword } from '../../lib/validate';

// TESTING ONLY, NOT SECURE. To be replaced by a reset link sent by e-mail (docs/APP_PLAN.en.md).
export default function ForgotPassword() {
  const { busy, error, submit } = useSubmit();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');

  const onSubmit = () =>
    submit(checkEmail(email) ?? checkNewPassword(password, repeated), async () => {
      await api('POST', '/auth/reset-password', { email: email.trim(), newPassword: password });
      router.dismissTo({ pathname: '/sign-in', params: { reset: '1' } });
    });

  return (
    <Screen back>
      <AppText variant="title">{t('forgot.title')}</AppText>
      <Notice kind="warn" text={t('forgot.warning')} />
      <Field label={t('field.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <Field
        label={t('field.newPassword')}
        hint={t('field.passwordHint')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
      />
      <Field
        label={t('field.repeatPassword')}
        value={repeated}
        onChangeText={setRepeated}
        secureTextEntry
        autoComplete="new-password"
        onSubmitEditing={onSubmit}
      />
      <Notice kind="error" text={error} />
      <Button title={t('forgot.submit')} onPress={onSubmit} busy={busy} />
    </Screen>
  );
}
