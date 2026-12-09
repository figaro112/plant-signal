import { useState } from 'react';

import { AppText, Button, Field, Notice, Screen } from '../../../components/ui';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { useSession, type User } from '../../../lib/session';
import { useSubmit } from '../../../lib/useSubmit';
import { checkEmail, checkNewPassword } from '../../../lib/validate';

export default function UserPage() {
  const { user, signOut } = useSession();
  return (
    <Screen back={t('tab.settings')}>
      <AppText variant="title">{user?.username}</AppText>
      {user && <Profile user={user} />}
      <Password />
      <Button kind="secondary" title={t('settings.signOut')} onPress={signOut} />
    </Screen>
  );
}

function Profile({ user }: { user: User }) {
  const { updateUser } = useSession();
  const { busy, error, submit } = useSubmit();
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [saved, setSaved] = useState(false);

  const save = () => {
    setSaved(false);
    return submit((username.trim() ? null : t('error.usernameMissing')) ?? checkEmail(email), async () => {
      updateUser(await api<User>('PUT', '/me', { username: username.trim(), email: email.trim() }));
      setSaved(true);
    });
  };

  return (
    <>
      <Field label={t('field.username')} value={username} onChangeText={setUsername} maxLength={50} autoComplete="username" />
      <Field label={t('field.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <Notice kind="error" text={error} />
      {saved && <Notice text={t('user.saved')} />}
      <Button title={t('user.save')} busy={busy} onPress={save} />
    </>
  );
}

function Password() {
  const { busy, error, submit } = useSubmit();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [changed, setChanged] = useState(false);

  const change = () => {
    setChanged(false);
    return submit((current ? null : t('error.passwordMissing')) ?? checkNewPassword(password, repeated), async () => {
      await api('POST', '/me/password', { currentPassword: current, newPassword: password });
      setCurrent('');
      setPassword('');
      setRepeated('');
      setChanged(true);
    });
  };

  return (
    <>
      <AppText variant="title" style={{ fontSize: 18, letterSpacing: -0.4, marginTop: 12 }}>
        {t('user.password')}
      </AppText>
      <Field label={t('user.current')} value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
      <Field label={t('user.new')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <Field
        label={t('user.repeat')}
        hint={t('user.passwordNote')}
        value={repeated}
        onChangeText={setRepeated}
        secureTextEntry
        autoComplete="new-password"
      />
      <Notice kind="error" text={error} />
      {changed && <Notice text={t('user.passwordChanged')} />}
      <Button icon="lock" title={t('user.password')} busy={busy} onPress={change} />
    </>
  );
}
