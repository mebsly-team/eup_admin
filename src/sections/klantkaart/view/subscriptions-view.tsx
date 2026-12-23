import { useSearchParams } from 'react-router-dom';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useLoad } from '../use-load';
import Pager from '../components/pager';
import { fetchSubscriptions } from '../api';
import { SubscriptionStatus } from '../types';
import { euro, PAGE_SIZE } from '../constants';
import PageHead from '../components/page-head';
import StatusTabs from '../components/status-tabs';
import { DataState, EmptyState } from '../components/states';
import {
  PeriodsTable,
  RightUsesTable,
  SubscriptionPaymentsTable,
} from '../components/subscription-tables';

// ----------------------------------------------------------------------

const TABS: { value: SubscriptionStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'Alle' },
  { value: 'running', label: 'Lopend' },
  { value: 'ended', label: 'Afgelopen' },
];

export default function SubscriptionsView() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const { data, error, loading, reload } = useLoad(`${status}|${page}`, () =>
    fetchSubscriptions({
      page,
      page_size: PAGE_SIZE,
      status: status === 'all' ? undefined : status,
    })
  );

  return (
    <>
      <PageHead
        title="Verzendabonnementen"
        lead="Particuliere klanten kopen één maand verzendrechten met een eenmalige betaling. Een recht maakt een bestelling vanaf € 40 exclusief btw, naar Nederland, in een pakket tot 20 kg gratis. Er wordt niets automatisch afgeschreven."
      />

      {data?.mode === 'no_sales' && (
        <Alert severity="warning">
          De verkoop staat uit: niemand kan nu een abonnement bestellen. Rechten die al betaald
          zijn, blijven werken tot het einde van hun maand.
        </Alert>
      )}

      {data?.mode === 'off' && (
        <Alert severity="error">
          Het verzendabonnement staat helemaal uit. Klanten zien de pagina niet en betaalde rechten
          worden bij het afrekenen niet toegepast.
        </Alert>
      )}

      {data && !data.terms && (
        <Alert
          severity="warning"
          action={
            <Button
              component={RouterLink}
              href={paths.dashboard.klantkaart.contracts}
              color="inherit"
              size="small"
            >
              Naar Overeenkomsten
            </Button>
          }
        >
          Er zijn nog geen voorwaarden voor het verzendabonnement. Zonder voorwaarden kan niemand
          een abonnement bestellen.
        </Alert>
      )}

      {!!data?.plans.length && (
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={3} sx={{ mt: -1 }}>
          {data.plans.map((plan) => (
            <Typography key={plan.code} variant="body2" sx={{ color: 'text.secondary' }}>
              <Box component="span" sx={{ color: 'text.primary', typography: 'subtitle2' }}>
                {plan.shipments} zendingen:
              </Box>{' '}
              {euro(plan.price_excl_cents)} excl. btw ({euro(plan.price_incl_cents)} incl.)
            </Typography>
          ))}
        </Stack>
      )}

      <Card>
        <CardHeader title="Periodes" sx={{ pb: 1 }} />
        <StatusTabs
          label="Status van het abonnement"
          value={status}
          onChange={(value) =>
            setParams(value === 'all' ? {} : { status: value }, { replace: true })
          }
          tabs={TABS.map((tab) => ({ ...tab, count: data?.counts[tab.value] }))}
        />

        <DataState data={data} error={error} loading={loading} onRetry={reload}>
          {(result) => (
            <>
              {result.results.length ? (
                <PeriodsTable periods={result.results} />
              ) : (
                <EmptyState
                  title={result.counts.all ? 'Geen abonnementen' : 'Nog geen abonnementen'}
                  text={
                    result.counts.all
                      ? 'Kies een andere status om abonnementen te zien.'
                      : 'Zodra een klant betaalt, staat de periode hier.'
                  }
                />
              )}
              <Pager
                count={result.count}
                page={page}
                pageSize={PAGE_SIZE}
                onChange={(value) => {
                  const next = new URLSearchParams(params);
                  next.set('page', String(value));
                  setParams(next, { replace: true });
                }}
              />
            </>
          )}
        </DataState>
      </Card>

      {data && !error && (
        <>
          <Card>
            <CardHeader title="Gebruikte verzendrechten" sx={{ pb: 2 }} />
            <RightUsesTable uses={data.uses} />
          </Card>

          <Card>
            <CardHeader title="Betalingen" sx={{ pb: 2 }} />
            <SubscriptionPaymentsTable payments={data.payments} />
          </Card>
        </>
      )}
    </>
  );
}
