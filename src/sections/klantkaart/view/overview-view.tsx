import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useKlantkaart } from '../context';
import PageHead from '../components/page-head';
import { QueueItem, AuditEntry } from '../types';
import { EmptyState } from '../components/states';
import { euro, nlDate, nlDateTime } from '../constants';

// ----------------------------------------------------------------------

const MODE_LABEL: Record<string, string> = {
  admin: 'Alleen zichtbaar voor beheer',
  on: 'Zichtbaar voor klanten',
};

const rowSx = {
  px: 3,
  py: 2,
  borderTop: 1,
  borderColor: 'divider',
};

function CustomerLink({ id, name }: { id: number; name: string }) {
  return (
    <Link
      component={RouterLink}
      href={paths.dashboard.klantkaart.customerProgram(id)}
      color="inherit"
      variant="subtitle2"
    >
      {name}
    </Link>
  );
}

function queueContent(item: QueueItem) {
  const href = paths.dashboard.klantkaart.customerProgram(item.customer.id);

  if (item.kind === 'threshold') {
    const year = item.cycle.year === new Date().getFullYear() ? '' : ` in ${item.cycle.year}`;
    return {
      href: `${href}?tab=omzet`,
      button: 'Korting toekennen',
      text: `Drempel bereikt${year}. Saldo ${euro(item.balance_cents)}, ${euro(
        item.carry_cents
      )} gaat mee naar de volgende ronde.`,
    };
  }
  if (item.kind === 'card') {
    return {
      href,
      button: 'Beoordelen',
      text: `Aangevraagd op ${nlDate(item.since)}. ${
        item.contract_signed ? 'Akkoord gegeven.' : 'Nog geen akkoord.'
      }`,
    };
  }
  return {
    href,
    button: 'Bekijken',
    text: `${item.title}, versie ${item.version}. Verstuurd op ${nlDate(item.since)}.`,
  };
}

function QueueRow({ item }: { item: QueueItem }) {
  const { href, button, text } = queueContent(item);

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1.5}
      alignItems={{ sm: 'center' }}
      sx={rowSx}
    >
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <CustomerLink {...item.customer} />
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {text}
        </Typography>
      </Box>
      <Button
        component={RouterLink}
        href={href}
        size="small"
        variant="outlined"
        color="inherit"
        sx={{ flexShrink: 0, alignSelf: { xs: 'flex-start', sm: 'center' } }}
      >
        {button}
      </Button>
    </Stack>
  );
}

function RecentRow({ event }: { event: AuditEntry }) {
  return (
    <Box sx={rowSx}>
      <Typography variant="body2">
        <strong>{event.action_label}</strong>
        {event.customer && (
          <>
            {' bij '}
            <CustomerLink {...event.customer} />
          </>
        )}
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
        {event.role_label}, {nlDateTime(event.created_at)}
      </Typography>
      {event.reason && (
        <Typography variant="caption" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
          Reden: {event.reason}
        </Typography>
      )}
    </Box>
  );
}

// ----------------------------------------------------------------------

export default function OverviewView() {
  const { summary } = useKlantkaart();
  const { klantkaart } = paths.dashboard;

  const figures = [
    {
      label: 'Actieve kaarten',
      value: summary.counts.active,
      href: `${klantkaart.cards}?status=active`,
    },
    {
      label: 'Wacht op goedkeuring',
      value: summary.counts.pending,
      href: `${klantkaart.cards}?status=pending`,
    },
    {
      label: 'Drempel bereikt',
      value: summary.thresholds_reached,
      href: klantkaart.turnover,
    },
    {
      label: 'Overeenkomsten wacht op akkoord',
      value: summary.contracts_awaiting,
      href: `${klantkaart.contracts}?status=awaiting`,
    },
  ];

  return (
    <>
      <PageHead
        title="Partnerprogramma"
        lead="Kaarten voor zakelijke klanten, gekoppeld aan het bestaande klantnummer."
      />

      <Stack direction="row" flexWrap="wrap" useFlexGap spacing={3} sx={{ mt: -1 }}>
        {[
          { label: 'Alle klanten', href: paths.dashboard.user.list },
          { label: 'Nieuwe klant', href: paths.dashboard.user.new },
          { label: 'Kaart openen voor klant', href: `${klantkaart.cards}?nieuw=1` },
          { label: 'Verzendabonnementen', href: klantkaart.subscriptions },
        ].map((link) => (
          <Link
            key={link.label}
            component={RouterLink}
            href={link.href}
            variant="body2"
            color="text.secondary"
            underline="always"
          >
            {link.label}
          </Link>
        ))}
      </Stack>

      <Typography variant="caption" sx={{ color: 'text.secondary', mt: -2 }}>
        {MODE_LABEL[summary.mode] ?? summary.mode}. Sites: {summary.sites.join(', ')}
      </Typography>

      {!summary.template && (
        <Alert
          severity="warning"
          action={
            <Button component={RouterLink} href={klantkaart.contracts} color="inherit" size="small">
              Naar Overeenkomsten
            </Button>
          }
        >
          Er is nog geen tekst van de overeenkomst. Zonder tekst krijgt een aanvrager niets om
          akkoord op te geven.
        </Alert>
      )}

      <Card
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' },
          // The 1px gap over the divider colour draws the separators in every column count.
          gap: '1px',
          bgcolor: 'divider',
        }}
      >
        {figures.map((figure) => (
          <Box
            key={figure.label}
            component={RouterLink}
            href={figure.href}
            sx={{
              p: 3,
              color: 'text.primary',
              textDecoration: 'none',
              bgcolor: 'background.paper',
              '&:hover': { bgcolor: 'background.neutral' },
            }}
          >
            <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>
              {figure.label}
            </Typography>
            <Typography variant="h3">{figure.value}</Typography>
          </Box>
        ))}
      </Card>

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          alignItems: 'start',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.6fr) minmax(0, 1fr)' },
        }}
      >
        <Card>
          <CardHeader
            title="Vraagt een besluit"
            subheader="Alles waar een klant op wacht."
            sx={{ pb: 2 }}
          />
          {summary.queue.length ? (
            summary.queue.map((item) => (
              <QueueRow key={`${item.kind}-${item.customer.id}-${item.since}`} item={item} />
            ))
          ) : (
            <EmptyState title="Niets te doen" text="Alle aanvragen zijn afgehandeld." />
          )}
        </Card>

        <Card>
          <CardHeader
            title="Laatste wijzigingen"
            action={
              <Button component={RouterLink} href={klantkaart.audit} size="small" color="inherit">
                Hele historie
              </Button>
            }
            sx={{ pb: 2 }}
          />
          {summary.recent.length ? (
            summary.recent.map((event) => <RecentRow key={event.id} event={event} />)
          ) : (
            <EmptyState title="Nog geen wijzigingen" />
          )}
        </Card>
      </Box>
    </>
  );
}
