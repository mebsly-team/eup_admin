import { useState, useEffect } from 'react';

import Button from '@mui/material/Button';
import Container from '@mui/material/Container';

import { paths } from 'src/routes/paths';
import { useSearchParams } from 'src/routes/hooks';
import { RouterLink } from 'src/routes/components';

import axiosInstance from 'src/utils/axios';

import EmptyContent from 'src/components/empty-content';
import { useSettingsContext } from 'src/components/settings';
import { LoadingScreen } from 'src/components/loading-screen';

import { IHomeMessage } from 'src/types/home-message';

import HomeMessageForm from '../home-message-form';

// ----------------------------------------------------------------------

// New (no id; ?from=<id> starts it as a copy of another one) and edit.
export default function HomeMessageFormView({ id }: { id?: string }) {
  const settings = useSettingsContext();
  const from = useSearchParams().get('from');
  const sourceId = id || from;
  const [source, setSource] = useState<IHomeMessage>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSource(undefined);
    setFailed(false);
    if (!sourceId) return;
    axiosInstance
      .get(`/home-messages/${sourceId}/`)
      .then(({ data }) => setSource(data))
      .catch((error) => {
        console.error(error);
        setFailed(true);
      });
  }, [sourceId]);

  const ready = !sourceId || String(source?.id) === sourceId;

  return (
    <Container maxWidth={settings.themeStretch ? false : 'xl'}>
      {failed && (
        <EmptyContent
          filled
          title="Pop-up niet gevonden"
          action={
            <Button component={RouterLink} href={paths.dashboard.homeMessage.root} sx={{ mt: 2 }}>
              Terug naar de lijst
            </Button>
          }
          sx={{ py: 10 }}
        />
      )}
      {!failed && !ready && <LoadingScreen />}
      {!failed && ready && (
        <HomeMessageForm
          key={`${id}-${from}`}
          current={id ? source : undefined}
          template={id ? undefined : source}
        />
      )}
    </Container>
  );
}
