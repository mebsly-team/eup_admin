import { useParams } from 'react-router-dom';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { CrmPreview } from '../types';
import { useLoad } from '../use-load';
import { fetchPreview } from '../api';
import { Crumbs } from '../crm/header';
import { CrmTheme } from '../crm/theme';
import { DataState } from '../components/states';
import { Empty, Pairs, Panel, Columns } from '../crm/ui';
import { standing, CheckpointBar } from '../crm/program';
import { euro, nlDate, CARD_STATUS, CONTRACT_STATUS } from '../constants';

// ----------------------------------------------------------------------

function CardPanel({ data }: { data: CrmPreview }) {
  const { card, customer } = data;
  if (!card) {
    return (
      <Panel title="Mijn klantkaart">
        <Empty>
          Dit account heeft geen klantkaart.
        </Empty>
      </Panel>
    );
  }
  return (
    <Panel title="Mijn klantkaart">
      <Pairs
        rows={[
          ['Naam', customer.name],
          ['Kaartnummer', card.number],
          ['Status', CARD_STATUS[card.status].label],
          ['Actief sinds', nlDate(card.active_since) || 'Nog niet actief'],
        ]}
      />
    </Panel>
  );
}

function ProgressPanel({ data }: { data: CrmPreview }) {
  const { program } = data;
  if (!data.card) return null;
  const { passed, next } = standing(program);

  return (
    <Panel title={`Omzet ${program.year}`}>
      <Typography sx={{ mb: 2, fontSize: 22, fontWeight: 700 }}>
        {euro(program.total_cents)}
      </Typography>
      <Box sx={{ px: 1 }}>
        <CheckpointBar program={program} />
      </Box>
      <Typography sx={{ mt: 1, fontSize: 14, color: 'text.secondary' }}>
        {passed} {passed === 1 ? 'checkpoint' : 'checkpoints'} bereikt.{' '}
        {next
          ? `Nog ${euro(Math.max(0, next.at_cents - program.total_cents))} tot ${euro(
              next.bonus_cents,
              true
            )} bonus.`
          : 'Alle checkpoints van dit jaar zijn bereikt.'}
      </Typography>
    </Panel>
  );
}

export default function CustomerPreviewView() {
  const { id = '' } = useParams();
  const { data, error, loading, reload } = useLoad(`preview-${id}`, () => fetchPreview(id));
  const back = paths.dashboard.klantkaart.customer(id);

  return (
    <CrmTheme>
      <Crumbs
        last={[
          <Link key="customer" component={RouterLink} href={back} color="inherit">
            {data?.customer.relation_code ?? data?.customer.name ?? 'Klant'}
          </Link>,
          <span key="here">Klantweergave</span>,
        ]}
      />
      <Typography component="h1" sx={{ fontSize: { xs: 22, sm: 26 }, fontWeight: 700 }}>
        {data?.customer.name ?? 'Klantweergave'}
      </Typography>
      <Alert
        severity="info"
        sx={{ my: 2 }}
        action={
          <Button component={RouterLink} href={back} size="small" color="inherit">
            Terug naar beheer
          </Button>
        }
      >
        Dit zijn de klantkaartgegevens die de klant in het eigen account ziet. Notities, marges en
        interne redenen staan er niet bij.
      </Alert>

      {data && !error ? (
        <Columns
          main={
            <>
              <CardPanel data={data} />
              <ProgressPanel data={data} />
            </>
          }
          aside={
            data.contracts.length > 0 && (
              <Panel title="Eerder gegeven akkoord">
                <Pairs
                  rows={data.contracts.map((contract) => [
                    `${contract.title}, versie ${contract.version}`,
                    CONTRACT_STATUS[contract.status].label,
                  ])}
                />
              </Panel>
            )
          }
        />
      ) : (
        <Panel>
          <Box>
            <DataState data={data} error={error} loading={loading} onRetry={reload}>
              {() => null}
            </DataState>
          </Box>
        </Panel>
      )}
    </CrmTheme>
  );
}
