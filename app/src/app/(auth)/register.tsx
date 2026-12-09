import { useState } from 'react';

import { AppText, Button, Field, Notice, Screen } from '../../components/ui';
import { t } from '../../i18n';
import { useSession } from '../../lib/session';
import { useSubmit } from '../../lib/useSubmit';
import { checkEmail, checkNewPassword } from '../../lib/validate';

export default function Register() {
  const { register } = useSession();
  const { busy, error, submit } = useSubmit();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');

  const onSubmit = () => {
    const problem = (username.trim() ? null : t('error.usernameMissing')) ?? checkEmail(email) ?? checkNewPassword(password, repeated);
    return submit(problem, () => register(username.trim(), email.trim(), password));
  };

  return (
    <Screen back>
      <AppText variant="title">{t('register.title')}</AppText>
      <AppText variant="subtitle">{t('register.subtitle')}</AppText>
      <Field label={t('field.username')} value={username} onChangeText={setUsername} maxLength={50} autoComplete="username-new" />
      <Field label={t('field.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <Field
        label={t('field.password')}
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
      <Button title={t('register.submit')} onPress={onSubmit} busy={busy} />
    </Screen>
  );
}
