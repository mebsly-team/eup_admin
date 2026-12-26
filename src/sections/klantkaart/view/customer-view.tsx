import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';
import Breadcrumbs from '@mui/material/Breadcrumbs';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import Label from 'src/components/label';
import { useSnackbar } from 'src/components/snackbar';

import { useLoad } from '../use-load';
import Facts from '../components/facts';
import { useKlantkaart } from '../context';
import PageHead from '../components/page-head';
import AuditTable from '../components/audit-table';
import StatusTabs from '../components/status-tabs';
import { CardStatus, CustomerDetail } from '../types';
import RedeemDialog from '../components/redeem-dialog';
import ContractsTable from '../components/contracts-table';
import OpenCardDialog from '../components/open-card-dialog';
import { DataState, EmptyState } from '../components/states';
import { addNote, errorMessage, fetchCustomer } from '../api';
import CardStatusDialog from '../components/card-status-dialog';
import CustomerTurnoverTab from '../components/customer-turnover';
import { nlDate, nlDateTime, CARD_STATUS, CUSTOMER_TYPE } from '../constants';

// ----------------------------------------------------------------------

function Notes({ detail, onSaved }: { detail: CustomerDetail; onSaved: VoidFunction }) {
  const { enqueueSnackbar } = useSnackbar();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await addNote(detail.customer.id, text);
      setText('');
      enqueueSnackbar('Notitie opgeslagen');
      onSaved();
    } catch (reason) {
      setError(errorMessage(reason));
    }
    setBusy(false);
  };

  return (
    <Stack spacing={2} sx={{ p: 3 }}>
      <Alert severity="info">
        Interne notities zijn alleen zichtbaar voor beheer. Ze gaan nooit naar de klant.
      </Alert>

      <Stack component="form" spacing={1} alignItems="flex-start" onSubmit={handleSubmit}>
        <TextField
          fullWidth
          multiline
          minRows={3}
          label="Nieuwe notitie"
          value={text}
          onChange={(event) => setText(event.target.value)}
          error={!!error}
          helperText={error}
          inputProps={{ maxLength: 4000 }}
        />
        <LoadingButton type="submit" variant="contained" loading={busy}>
          Notitie opslaan
        </LoadingButton>
      </Stack>

      {detail.notes.length ? (
        detail.notes.map((note) => (
          <Box key={note.id} sx={{ p: 2, borderRadius: 1, bgcolor: 'background.neutral' }}>
            <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
              {note.author}, {nlDateTime(note.created_at)}
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {note.text}
            </Typography>
          </Box>
        ))
      ) : (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Nog geen notities bij deze klant.
        </Typography>
      )}
    </Stack>
  );
}

// ----------------------------------------------------------------------

function CardOverview({ detail }: { detail: CustomerDetail }) {
  const { card } = detail;

  if (!card) {
    return (
      <EmptyState title="Geen klantkaart" text="Deze klant heeft nog geen kaart aangevraagd." />
    );
  }

  return (
    <Stack spacing={2} sx={{ p: 3 }}>
      {card.status !== 'active' && card.status_reason && (
        <Alert severity={card.status === 'blocked' ? 'error' : 'warning'}>
          <strong>
            {CARD_STATUS[card.status].label} sinds {nlDate(card.status_changed_at)}.
          </strong>{' '}
          {card.status_reason}
        </Alert>
      )}
      <Facts
        rows={[
          ['Kaartnummer', card.number],
          ['Status', CARD_STATUS[card.status].label],
          ['Aangevraagd', nlDate(card.requested_at)],
          ['Actief sinds', nlDate(card.active_since) || 'Nog niet actief'],
        ]}
      />
    </Stack>
  );
}

// ----------------------------------------------------------------------

function CustomerContent({ id }: { id: string }) {
  const { summary, reloadSummary } = useKlantkaart();
  const [params, setParams] = useSearchParams();
  const [next, setNext] = useState<CardStatus | null>(null);
  const [opening, setOpening] = useState(false);
  const [redeeming, setRedeeming] = useState<number | null>(null);
  const { data, error, loading, reload } = useLoad(`customer-${id}`, () => fetchCustomer(id));

  const requestedTab = params.get('tab') || 'overzicht';

  const refresh = () => {
    reload();
    reloadSummary();
  };

  const crumbs = (name?: string) => (
    <Breadcrumbs sx={{ mb: 1, typography: 'body2' }}>
      <Link component={RouterLink} href={paths.dashboard.klantkaart.root} color="inherit">
        Klantkaart
      </Link>
      {name && (
        <Link component={RouterLink} href={paths.dashboard.klantkaart.customer(id)} color="inherit">
          {name}
        </Link>
      )}
      <span>Partnerprogramma</span>
    </Breadcrumbs>
  );

  if (!data || error) {
    return (
      <>
        <PageHead title="Klant" crumbs={crumbs()} />
        <Card>
          <DataState data={data} error={error} loading={loading} onRetry={reload}>
            {() => null}
          </DataState>
        </Card>
      </>
    );
  }

  const { customer, card, contracts, turnover } = data;
  const allowed = card?.allowed ?? [];
  const tab = requestedTab === 'omzet' && !turnover ? 'overzicht' : requestedTab;
  // Oldest first: a reached round of an earlier year is awarded before this year's.
  const reachedCycle =
    card?.status === 'active'
      ? turnover?.cycles
          .filter((cycle) => cycle.reached)
          .sort((a, b) => a.year - b.year || a.number - b.number)[0]
      : undefined;

  const actionButton = (
    status: CardStatus,
    label: string,
    variant: 'contained' | 'outlined' = 'outlined',
    color: 'primary' | 'inherit' | 'error' = 'inherit'
  ) => (
    <Button key={status} variant={variant} color={color} onClick={() => setNext(status)}>
      {label}
    </Button>
  );

  const actions = (
    <>
      {reachedCycle && (
        <Button variant="contained" onClick={() => setRedeeming(reachedCycle.id)}>
          Korting toekennen
        </Button>
      )}
      {card?.status === 'pending' && (
        <>
          {allowed.includes('active') &&
            actionButton('active', 'Kaart goedkeuren', 'contained', 'primary')}
          {allowed.includes('rejected') && actionButton('rejected', 'Afwijzen')}
        </>
      )}
      {card?.status === 'blocked' &&
        allowed.includes('active') &&
        actionButton('active', 'Blokkade opheffen')}
      {allowed.includes('blocked') && actionButton('blocked', 'Blokkeren')}
      {allowed.includes('cancelled') && actionButton('cancelled', 'Intrekken', 'outlined', 'error')}
      {/* After a rejection the backend accepts a new application. */}
      {(!card || card.status === 'rejected') && customer.segment === 'b2b' && (
        <Button variant="contained" onClick={() => setOpening(true)}>
          Kaart openen
        </Button>
      )}
    </>
  );

  return (
    <>
      <PageHead title={customer.name} crumbs={crumbs(customer.name)} action={actions} />

      <Card>
        <Stack spacing={1.5} sx={{ p: 3 }}>
          <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
            <Label color="primary">{CUSTOMER_TYPE[customer.type] ?? customer.type}</Label>
            {customer.site_source && <Label>{customer.site_source}</Label>}
            {card ? (
              <Label color={CARD_STATUS[card.status].color}>{CARD_STATUS[card.status].label}</Label>
            ) : (
              <Label>Geen kaart</Label>
            )}
            {!customer.is_active && <Label color="error">Account niet actief</Label>}
          </Stack>
          <Facts
            rows={[
              ['Contactpersoon', customer.contact],
              ['E-mail', customer.email],
              ['Telefoon', customer.phone],
              ['Relatiecode', customer.relation_code],
              ['KvK', customer.kvk],
              ['Btw-nummer', customer.vat],
            ]}
          />
          <Stack direction="row" flexWrap="wrap" useFlexGap spacing={3}>
            <Link
              component={RouterLink}
              href={paths.dashboard.user.edit(String(customer.id))}
              variant="body2"
              color="text.secondary"
              underline="always"
            >
              Klantgegevens bewerken
            </Link>
            {/* The order list passes the search on unencoded, so skip characters that break it. */}
            {customer.email && !/[&#+%]/.test(customer.email) && (
              <Link
                component={RouterLink}
                href={`${paths.dashboard.order.root}?page=1&name=${encodeURIComponent(
                  customer.email
                )}`}
                variant="body2"
                color="text.secondary"
                underline="always"
              >
                Bestellingen van deze klant
              </Link>
            )}
          </Stack>
        </Stack>

        <StatusTabs
          label="Onderdelen van deze klant"
          value={tab}
          onChange={(value) => {
            const search = new URLSearchParams(params);
            if (value === 'overzicht') search.delete('tab');
            else search.set('tab', value);
            setParams(search, { replace: true });
          }}
          tabs={[
            { value: 'overzicht', label: 'Overzicht' },
            ...(turnover ? [{ value: 'omzet', label: 'Omzet en korting' }] : []),
            { value: 'overeenkomsten', label: 'Overeenkomsten', count: contracts.length },
            { value: 'notities', label: 'Interne notities', count: data.notes.length },
            { value: 'historie', label: 'Historie', count: data.audit.length },
          ]}
        />

        <Box sx={{ height: 4 }} />

        {tab === 'omzet' && turnover && <CustomerTurnoverTab turnover={turnover} />}
        {tab === 'overeenkomsten' && (
          <ContractsTable
            contracts={contracts}
            customer={customer}
            latestVersion={summary.template?.version ?? null}
            emptyText="Deze klant heeft nog geen overeenkomst."
            onChanged={refresh}
          />
        )}
        {tab === 'notities' && <Notes detail={data} onSaved={reload} />}
        {tab === 'historie' &&
          (data.audit.length ? (
            <AuditTable events={data.audit} />
          ) : (
            <EmptyState
              title="Nog geen historie"
              text="Wijzigingen bij deze klant verschijnen hier."
            />
          ))}
        {!['omzet', 'overeenkomsten', 'notities', 'historie'].includes(tab) && (
          <CardOverview detail={data} />
        )}
      </Card>

      {next && card && (
        <CardStatusDialog
          customer={customer}
          card={card}
          next={next}
          agreementSigned={contracts.some(
            (contract) => contract.kind === 'klantkaart' && contract.status === 'signed'
          )}
          onClose={() => setNext(null)}
          onDone={refresh}
        />
      )}

      {redeeming !== null && turnover && (
        <RedeemDialog
          customer={customer}
          turnover={turnover}
          cycleId={redeeming}
          onClose={() => setRedeeming(null)}
          onDone={refresh}
        />
      )}

      {opening && (
        <OpenCardDialog customer={customer} onClose={() => setOpening(false)} onDone={refresh} />
      )}
    </>
  );
}

export default function CustomerView() {
  const { id = '' } = useParams();

  // A new key drops the previous customer's data when the id changes.
  return <CustomerContent key={id} id={id} />;
}
