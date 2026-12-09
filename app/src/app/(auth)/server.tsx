import { router } from 'expo-router';
import { useState } from 'react';

import { AppText, Button, Field, Notice, Screen } from '../../components/ui';
import { t } from '../../i18n';
import { getServer, saveServer } from '../../lib/api';
import { useSubmit } from '../../lib/useSubmit';

// Only reachable when signed out, so a token is never sent to a different server.
export default function Server() {
  const { busy, error, submit } = useSubmit();
  const [address, setAddress] = useState(getServer() ?? '');

  const onSubmit = () =>
    submit(null, async () => {
      await saveServer(address);
      router.back();
    });

  return (
    <Screen back>
      <AppText variant="title">{t('server.title')}</AppText>
      <AppText variant="subtitle">{t('server.subtitle')}</AppText>
      <Field
        label={t('server.label')}
        placeholder={t('server.placeholder')}
        value={address}
        onChangeText={setAddress}
        keyboardType="url"
        onSubmitEditing={onSubmit}
      />
      <Notice kind="error" text={error} />
      <Button title={t('server.submit')} onPress={onSubmit} busy={busy} />
    </Screen>
  );
}
