import { useState } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';

import { useLoad } from '../use-load';
import { fetchCustomer } from '../api';
import Facts from '../components/facts';
import { useKlantkaart } from '../context';
import { GAP, Panel, Columns } from './ui';
import { nlDate, CARD_STATUS } from '../constants';
import RedeemDialog from '../components/redeem-dialog';
import ContractsTable from '../components/contracts-table';
import OpenCardDialog from '../components/open-card-dialog';
import TurnoverRulesList from '../components/turnover-rules';
import { DataState, EmptyState } from '../components/states';
import CardStatusDialog from '../components/card-status-dialog';
import { CrmDetail, CardStatus, CustomerDetail } from '../types';
import CustomerTurnoverTab from '../components/customer-turnover';
import ProgramOverview, { ProgramPart, ProgramAction } from './program';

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
