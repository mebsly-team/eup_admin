import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useSnackbar } from 'src/components/snackbar';

import TabBar from '../crm/tab-bar';
import { useLoad } from '../use-load';
import Facts from '../components/facts';
import { useKlantkaart } from '../context';
import { tone, CrmTheme } from '../crm/theme';
import { GAP, Panel, Columns } from '../crm/ui';
import { Crumbs, initials } from '../crm/header';
import AuditTable from '../components/audit-table';
import { CardStatus, CustomerDetail } from '../types';
import RedeemDialog from '../components/redeem-dialog';
import ContractsTable from '../components/contracts-table';
import OpenCardDialog from '../components/open-card-dialog';
import TurnoverRulesList from '../components/turnover-rules';
import { DataState, EmptyState } from '../components/states';
import { nlDate, nlDateTime, CARD_STATUS } from '../constants';
import CardStatusDialog from '../components/card-status-dialog';
import CustomerTurnoverTab from '../components/customer-turnover';
import ProgramOverview, { OftenOrdered, ProgramAction } from '../crm/program';
import { addNote, errorMessage, fetchCustomer, fetchCrmCustomer } from '../api';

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
    <Stack spacing={2}>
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
    <Stack spacing={2}>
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

const TABS = [
  ['overzicht', 'Overzicht'],
  ['aanmelden', 'Aanmelden & tekenen'],
  ['omzet', 'Omzetbonus'],
  ['overeenkomsten', 'Documenten'],
  ['producten', 'Vaak besteld'],
  ['notities', 'Interne notities'],
  ['historie', 'Historie'],
] as const;

type TabKey = (typeof TABS)[number][0];

async function loadBoth(id: string) {
  // The detail brings the turnover of the card up to date, so it goes first.
  const detail = await fetchCustomer(id);
  return { detail, crm: await fetchCrmCustomer(id) };
}

/** Which kind of customer this is. It follows the customer type, so it cannot be clicked. */
function SegmentMark({ consumer }: { consumer: boolean }) {
  return (
    <Stack
      direction="row"
      sx={{ p: 0.5, fontSize: 13, borderRadius: '10px', bgcolor: (theme) => tone(theme).line }}
    >
      {[
        ['Zakelijk', !consumer],
        ['Particulier', consumer],
      ].map(([label, active]) => (
        <Box
          key={String(label)}
          component="span"
          aria-hidden={!active}
          sx={{
            px: 1.25,
            py: 0.75,
            borderRadius: '7px',
            color: active ? 'primary.main' : 'text.secondary',
            ...(active && { fontWeight: 700, bgcolor: 'background.paper' }),
          }}
        >
          {label}
        </Box>
      ))}
    </Stack>
  );
}

function CustomerContent({ id }: { id: string }) {
  const { summary, reloadSummary } = useKlantkaart();
  const [params, setParams] = useSearchParams();
  const [next, setNext] = useState<CardStatus | null>(null);
  const [opening, setOpening] = useState(false);
  const [redeeming, setRedeeming] = useState<number | null>(null);
  const { data, error, loading, reload } = useLoad(`customer-${id}`, () => loadBoth(id));
  const { klantkaart } = paths.dashboard;

  const refresh = () => {
    reload();
    reloadSummary();
  };

  if (!data || error) {
    return (
      <>
        <Crumbs last={<span>Partnerprogramma</span>} />
        <Panel>
          <DataState data={data} error={error} loading={loading} onRetry={reload}>
            {() => null}
          </DataState>
        </Panel>
      </>
    );
  }

  const { detail, crm } = data;
  const { customer, card, contracts, turnover } = detail;
  const allowed = card?.allowed ?? [];
  const consumer = customer.segment !== 'b2b';
  const requested = params.get('tab');
  const tab: TabKey = TABS.find(([key]) => key === requested)?.[0] ?? 'overzicht';
  const goTo = (value: string) => setParams(value === 'overzicht' ? {} : { tab: value });

  // Oldest first: a reached round of an earlier year is awarded before this year's.
  const reachedCycle =
    card?.status === 'active'
      ? turnover?.cycles
          .filter((cycle) => cycle.reached)
          .sort((a, b) => a.year - b.year || a.number - b.number)[0]
      : undefined;
  // After a rejection the backend accepts a new application.
  const canOpen = (!card || card.status === 'rejected') && !consumer;

  let action: ProgramAction | null = null;
  if (reachedCycle) {
    action = { label: 'Korting toekennen', onClick: () => setRedeeming(reachedCycle.id) };
  } else if (canOpen) {
    action = { label: 'Aanmelden', onClick: () => setOpening(true) };
  } else if (card?.status === 'pending' && allowed.includes('active')) {
    action = { label: 'Kaart goedkeuren', onClick: () => setNext('active') };
  }

  const statusButton = (
    status: CardStatus,
    label: string,
    variant: 'contained' | 'outlined' = 'outlined',
    color: 'primary' | 'inherit' | 'error' = 'inherit'
  ) =>
    allowed.includes(status) && (
      <Button key={status} variant={variant} color={color} onClick={() => setNext(status)}>
        {label}
      </Button>
    );

  const contractsTable = (
    <ContractsTable
      contracts={contracts}
      customer={customer}
      latestVersion={summary.template?.version ?? null}
      emptyText="Deze klant heeft nog geen overeenkomst."
      onChanged={refresh}
    />
  );

  return (
    <>
      <Crumbs
        last={[
          <Link
            key="customer"
            component={RouterLink}
            href={klantkaart.customer(id)}
            color="inherit"
          >
            {customer.relation_code ?? customer.name}
          </Link>,
          <span key="here">Partnerprogramma</span>,
        ]}
      />

      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        spacing={2}
        alignItems="center"
        justifyContent="space-between"
      >
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            aria-hidden
            sx={(theme) => ({
              width: 44,
              height: 44,
              flexShrink: 0,
              fontWeight: 700,
              display: 'grid',
              borderRadius: '12px',
              placeItems: 'center',
              bgcolor: tone(theme).mint,
              color: tone(theme).mintText,
            })}
          >
            {initials(customer.name)}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              component="h1"
              sx={{ fontSize: 20, fontWeight: 700, lineHeight: 1.3, overflowWrap: 'anywhere' }}
            >
              {customer.name}
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              Partnerbeheer · {crm.turnover.year}
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} alignItems="center">
          <SegmentMark consumer={consumer} />
          <Button
            component={RouterLink}
            href={klantkaart.customer(id)}
            variant="outlined"
            color="inherit"
            sx={{ minHeight: 40, bgcolor: 'background.paper' }}
          >
            Klantkaart
          </Button>
          <Button
            component={RouterLink}
            href={klantkaart.customerPreview(id)}
            sx={(theme) => ({
              px: 1.5,
              minHeight: 40,
              bgcolor: tone(theme).mint,
              color: tone(theme).mintText,
              '&:hover': { bgcolor: tone(theme).panelLine },
            })}
          >
            Klantweergave
          </Button>
        </Stack>
      </Stack>

      <TabBar value={tab} onChange={goTo} tabs={TABS} />

      {tab === 'overzicht' && !consumer && (
        <ProgramOverview crm={crm} detail={detail} action={action} goTo={goTo} />
      )}
      {tab === 'overzicht' && consumer && (
        <Box sx={{ display: 'grid', gap: GAP, gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <Panel title="Partnerprogramma">
            <Typography sx={{ fontSize: 14 }}>
              De klantkaart met omzetbonus is er voor zakelijke klanten. Particuliere klanten kunnen
              een{' '}
              <Link component={RouterLink} href={klantkaart.subscriptions} underline="always">
                verzendabonnement
              </Link>{' '}
              nemen.
            </Typography>
          </Panel>
          <OftenOrdered crm={crm} />
        </Box>
      )}

      {tab === 'aanmelden' && (
        <Box sx={{ display: 'grid', gap: GAP, gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <Panel
            title="Klantkaart"
            action={
              <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
                {canOpen && (
                  <Button variant="contained" color="primary" onClick={() => setOpening(true)}>
                    Aanmelden
                  </Button>
                )}
                {statusButton(
                  'active',
                  card?.status === 'blocked' ? 'Blokkade opheffen' : 'Kaart goedkeuren',
                  'contained',
                  'primary'
                )}
                {statusButton('rejected', 'Afwijzen')}
                {statusButton('blocked', 'Blokkeren')}
                {statusButton('cancelled', 'Intrekken', 'outlined', 'error')}
              </Stack>
            }
          >
            <CardOverview detail={detail} />
          </Panel>
          <Panel title="Overeenkomst">{contractsTable}</Panel>
        </Box>
      )}

      {tab === 'omzet' && (
        <Columns
          main={
            <Panel title="Omzetbonus">
              {turnover ? (
                <CustomerTurnoverTab turnover={turnover} />
              ) : (
                <EmptyState
                  title="Nog geen meetellende omzet"
                  text="De omzet telt mee vanaf de dag dat de klantkaart actief is."
                />
              )}
            </Panel>
          }
          aside={
            <Panel title="Spaarregels">
              <TurnoverRulesList rules={crm.program_rules} />
            </Panel>
          }
        />
      )}

      {tab === 'overeenkomsten' && <Panel title="Documenten">{contractsTable}</Panel>}
      {tab === 'producten' && <OftenOrdered crm={crm} />}
      {tab === 'notities' && (
        <Panel title="Interne notities">
          <Notes detail={detail} onSaved={reload} />
        </Panel>
      )}
      {tab === 'historie' && (
        <Panel title="Historie">
          {detail.audit.length ? (
            <AuditTable events={detail.audit} />
          ) : (
            <EmptyState
              title="Nog geen historie"
              text="Wijzigingen bij deze klant verschijnen hier."
            />
          )}
        </Panel>
      )}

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

  return (
    <CrmTheme>
      {/* A new key drops the previous customer's data when the id changes. */}
      <CustomerContent key={id} id={id} />
    </CrmTheme>
  );
}
