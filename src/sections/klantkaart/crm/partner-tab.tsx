import { useState } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';

import { useSnackbar } from 'src/components/snackbar';

import { useLoad } from '../use-load';
import Facts from '../components/facts';
import { useKlantkaart } from '../context';
import FormDialog from '../components/form-dialog';
import { correctBonus, fetchCustomer } from '../api';
import RedeemDialog from '../components/redeem-dialog';
import { euro, nlDate, CARD_STATUS } from '../constants';
import ContractsTable from '../components/contracts-table';
import OpenCardDialog from '../components/open-card-dialog';
import TurnoverRulesList from '../components/turnover-rules';
import { DataState, EmptyState } from '../components/states';
import CardStatusDialog from '../components/card-status-dialog';
import { CrmDetail, CardStatus, CustomerDetail } from '../types';
import CustomerTurnoverTab from '../components/customer-turnover';
import ProgramOverview, { ProgramPart, ProgramAction } from './program';
import { GAP, Pill, Empty, Panel, Columns, RowLink, DataTable } from './ui';

// ----------------------------------------------------------------------

function CardOverview({ detail }: { detail: CustomerDetail }) {
  const { card } = detail;

  if (!card) {
    return (
      <EmptyState
        title="Geen klantkaart"
        text="Dit account is ouder dan de automatische kaarten. Open de kaart met de knop."
      />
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
          ['Actief sinds', nlDate(card.active_since) || 'Nog niet actief'],
        ]}
      />
    </Stack>
  );
}

// ----------------------------------------------------------------------

function BonusPanel({ crm, onChanged }: { crm: CrmDetail; onChanged: VoidFunction }) {
  const { enqueueSnackbar } = useSnackbar();
  const [correcting, setCorrecting] = useState(false);
  const [direction, setDirection] = useState<'add' | 'take'>('take');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const { bonus } = crm;
  // Dutch notation: a dot groups thousands, a comma starts the cents.
  const value = Math.round(Number(amount.replace(/[€\s.]/g, '').replace(',', '.')) * 100);

  return (
    <Panel
      title="Bonustegoed"
      action={
        <Button size="small" variant="outlined" color="inherit" onClick={() => setCorrecting(true)}>
          Corrigeren
        </Button>
      }
    >
      <Typography sx={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
        {euro(bonus.balance_cents)}
      </Typography>
      <Typography sx={{ mb: 1.5, fontSize: 13, color: 'text.secondary' }}>
        Inclusief btw. Een toegekende bonus komt hier vanzelf bij; de klant kiest per bestelling of
        hij het tegoed gebruikt. U kunt dat ook doen op de pagina van een bestelling.
        {!bonus.spending && ' Gebruiken staat op dit moment uit.'}
      </Typography>
      {bonus.entries.length ? (
        <DataTable
          label="Mutaties van het bonustegoed"
          columns={[
            { label: 'Datum' },
            { label: 'Soort' },
            { label: 'Toelichting', hideOnPhone: true },
            { label: 'Bedrag', align: 'right' },
          ]}
          rows={bonus.entries.map((line) => ({
            key: line.id,
            cells: [
              nlDate(line.date),
              <Stack key="kind" direction="row" flexWrap="wrap" useFlexGap spacing={0.75} alignItems="center">
                {line.order_id ? (
                  <RowLink href={paths.dashboard.order.details(String(line.order_id))}>
                    Bestelling #{line.order_id}
                  </RowLink>
                ) : (
                  line.kind_label
                )}
                {line.status !== 'booked' && (
                  <Pill color={line.status === 'reserved' ? 'yellow' : 'grey'}>
                    {line.status_label}
                  </Pill>
                )}
              </Stack>,
              line.note || line.actor || '–',
              <Box
                key="amount"
                component="span"
                sx={line.status === 'released' ? { textDecoration: 'line-through', color: 'text.secondary' } : undefined}
              >
                {line.amount_cents > 0 ? '+ ' : '- '}
                {euro(Math.abs(line.amount_cents))}
              </Box>,
            ],
          }))}
        />
      ) : (
        <Empty>Nog geen bonus toegekend.</Empty>
      )}

      {correcting && (
        <FormDialog
          title="Bonustegoed corrigeren"
          confirmLabel="Opslaan"
          confirmDisabled={!(value > 0) || !reason.trim()}
          onClose={() => setCorrecting(false)}
          onSubmit={async () => {
            await correctBonus(crm.customer.id, {
              amount_cents: direction === 'take' ? -value : value,
              reason,
            });
            enqueueSnackbar('Bonustegoed bijgewerkt');
            setAmount('');
            setReason('');
            onChanged();
          }}
        >
          {(invalid) => (
            <>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Bijvoorbeeld wanneer u een bonus buiten de webshop met een factuur heeft verrekend.
                Tegoed nu: {euro(bonus.balance_cents)}.
              </Typography>
              <TextField
                select
                label="Wat wilt u doen?"
                value={direction}
                onChange={(event) => setDirection(event.target.value as 'add' | 'take')}
              >
                <MenuItem value="take">Tegoed verlagen</MenuItem>
                <MenuItem value="add">Tegoed verhogen</MenuItem>
              </TextField>
              <TextField
                name="amount_cents"
                label="Bedrag in euro, inclusief btw"
                placeholder="907,50"
                value={amount}
                error={invalid === 'amount_cents'}
                onChange={(event) => setAmount(event.target.value)}
                inputProps={{ inputMode: 'decimal' }}
              />
              <TextField
                multiline
                minRows={2}
                name="reason"
                label="Reden"
                value={reason}
                error={invalid === 'reason'}
                onChange={(event) => setReason(event.target.value)}
                helperText="Minstens 10 tekens. Staat in de historie."
              />
            </>
          )}
        </FormDialog>
      )}
    </Panel>
  );
}

// ----------------------------------------------------------------------

type Props = { data: CrmDetail; reload: VoidFunction };

function PartnerContent({
  crm,
  detail,
  onChanged,
}: {
  crm: CrmDetail;
  detail: CustomerDetail;
  onChanged: VoidFunction;
}) {
  const { summary } = useKlantkaart();
  const [next, setNext] = useState<CardStatus | null>(null);
  const [opening, setOpening] = useState(false);
  const [redeeming, setRedeeming] = useState<number | null>(null);
  const { customer, card, contracts, turnover } = detail;
  const allowed = card?.allowed ?? [];

  // Oldest first: a checkpoint reached in an earlier year is awarded before this year's.
  const reachedCycle =
    card?.status === 'active'
      ? turnover?.cycles
          .filter((cycle) => cycle.reached)
          .sort((a, b) => a.year - b.year || a.number - b.number)[0]
      : undefined;
  // After a rejection the backend accepts a new application.
  const canOpen = !card || card.status === 'rejected';

  let action: ProgramAction | null = null;
  if (reachedCycle) {
    action = { label: 'Bonus toekennen', onClick: () => setRedeeming(reachedCycle.id) };
  } else if (canOpen) {
    action = { label: 'Kaart openen', onClick: () => setOpening(true) };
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

  const show = (part: ProgramPart) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById(`partner-${part}`)
      ?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  };
  // Clear of the fixed header of the dashboard.
  const anchorSx = { scrollMarginTop: { xs: 80, lg: 150 } };

  return (
    <Box sx={{ display: 'grid', gap: GAP, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <ProgramOverview crm={crm} detail={detail} action={action} show={show} />

      <Box id="partner-kaart" sx={anchorSx}>
        <Panel
          title="Kaart"
          action={
            <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
              {canOpen && (
                <Button variant="contained" color="primary" onClick={() => setOpening(true)}>
                  Kaart openen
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
          {contracts.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <ContractsTable
                contracts={contracts}
                customer={customer}
                latestVersion={summary.template?.version ?? null}
                emptyText="Deze klant heeft nog geen overeenkomst."
                onChanged={onChanged}
              />
            </Box>
          )}
        </Panel>
      </Box>

      <BonusPanel crm={crm} onChanged={onChanged} />

      <Columns
        main={
          <Panel title="Meetellende omzet">
            {turnover ? (
              <CustomerTurnoverTab turnover={turnover} />
            ) : (
              <EmptyState
                title="Geen kaart, dus geen meetellende omzet"
                text="De omzet telt mee vanaf de dag dat de klantkaart actief is."
              />
            )}
          </Panel>
        }
        aside={
          <Box id="partner-spaarregels" sx={anchorSx}>
            <Panel title="Spaarregels">
              <TurnoverRulesList rules={crm.program_rules} />
            </Panel>
          </Box>
        }
      />

      {next && card && (
        <CardStatusDialog
          customer={customer}
          card={card}
          next={next}
          agreementSigned={contracts.some(
            (contract) => contract.kind === 'klantkaart' && contract.status === 'signed'
          )}
          onClose={() => setNext(null)}
          onDone={onChanged}
        />
      )}

      {redeeming !== null && turnover && (
        <RedeemDialog
          customer={customer}
          turnover={turnover}
          cycleId={redeeming}
          onClose={() => setRedeeming(null)}
          onDone={onChanged}
        />
      )}

      {opening && (
        <OpenCardDialog customer={customer} onClose={() => setOpening(false)} onDone={onChanged} />
      )}
    </Box>
  );
}

/** The loyalty card of a business customer: bonus, card, agreement and ledger. */
export default function PartnerTab({ data, reload: reloadCrm }: Props) {
  const { reloadSummary } = useKlantkaart();
  const { id } = data.customer;
  const { data: detail, error, loading, reload } = useLoad(`partner-${id}`, () => fetchCustomer(id));

  if (!detail || error) {
    return (
      <Panel>
        <DataState data={detail} error={error} loading={loading} onRetry={reload}>
          {() => null}
        </DataState>
      </Panel>
    );
  }

  return (
    <PartnerContent
      crm={data}
      detail={detail}
      onChanged={() => {
        reload();
        reloadCrm();
        reloadSummary();
      }}
    />
  );
}
