import { useParams } from 'react-router-dom';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import LinearProgress from '@mui/material/LinearProgress';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { CrmPreview } from '../types';
import { useLoad } from '../use-load';
import { fetchPreview } from '../api';
import { Crumbs } from '../crm/header';
import { CrmTheme } from '../crm/theme';
import { DataState } from '../components/states';
import { Empty, Pairs, Panel, Columns } from '../crm/ui';
import { euro, nlDate, percent, CARD_STATUS, CONTRACT_STATUS } from '../constants';

// ----------------------------------------------------------------------

function CardPanel({ data }: { data: CrmPreview }) {
  const { card, customer } = data;
  if (!card) {
    return (
      <Panel title="Mijn klantkaart">
        <Empty>
          {data.can_request
            ? 'De klant heeft nog geen klantkaart en kan er zelf een aanvragen.'
            : 'De klant heeft geen klantkaart en kan er nu geen aanvragen.'}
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
  const { turnover: t } = data;
  if (!t) return null;
  return (
    <Panel title={`Omzet ${t.year}, ronde ${t.cycle_number}`}>
      <Typography sx={{ fontSize: 22, fontWeight: 700 }}>{euro(t.balance_cents)}</Typography>
      <LinearProgress
        variant="determinate"
        aria-label="Voortgang naar de drempel"
        value={Math.max(0, Math.min(100, (t.balance_cents / t.threshold_cents) * 100))}
        sx={{ my: 1.5, height: 8, borderRadius: 99 }}
      />
      <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
        {t.remaining_cents > 0
          ? `Nog ${euro(t.remaining_cents)} tot ${percent(t.round_rate)} korting (${euro(
              t.round_discount_cents
            )}).`
          : `Drempel bereikt: ${percent(t.round_rate)} korting (${euro(t.round_discount_cents)}).`}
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
            <Panel title="Overeenkomsten">
              {data.contracts.length ? (
                <Pairs
                  rows={data.contracts.map((contract) => [
                    `${contract.title}, versie ${contract.version}`,
                    CONTRACT_STATUS[contract.status].label,
                  ])}
                />
              ) : (
                <Empty>Geen overeenkomsten.</Empty>
              )}
            </Panel>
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
