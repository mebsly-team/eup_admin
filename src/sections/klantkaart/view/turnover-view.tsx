import { useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import CardHeader from '@mui/material/CardHeader';
import LoadingButton from '@mui/lab/LoadingButton';
import TableContainer from '@mui/material/TableContainer';
import LinearProgress from '@mui/material/LinearProgress';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import Label from 'src/components/label';
import Scrollbar from 'src/components/scrollbar';
import { useSnackbar } from 'src/components/snackbar';
import { TableHeadCustom } from 'src/components/table';

import { useLoad } from '../use-load';
import { useKlantkaart } from '../context';
import PageHead from '../components/page-head';
import { euro, CARD_STATUS } from '../constants';
import TurnoverRulesList from '../components/turnover-rules';
import { DataState, EmptyState } from '../components/states';
import RedemptionsTable from '../components/redemptions-table';
import { RedeemDialogLoader } from '../components/redeem-dialog';
import { TurnoverRow, CustomerRef, EarlierRound } from '../types';
import { errorMessage, syncTurnover, fetchTurnover } from '../api';

// ----------------------------------------------------------------------

const HEAD = [
  { id: 'customer', label: 'Klant' },
  { id: 'card', label: 'Kaart' },
  { id: 'total', label: 'Omzet dit jaar', align: 'right' },
  { id: 'next', label: 'Naar het volgende checkpoint' },
  { id: 'status', label: 'Status' },
  { id: 'action', label: 'Actie' },
];

const EARLIER_HEAD = [
  { id: 'customer', label: 'Klant' },
  { id: 'year', label: 'Jaar' },
  { id: 'cycle', label: 'Checkpoint' },
  { id: 'discount', label: 'Bonus', align: 'right' },
  { id: 'action', label: 'Actie' },
];

const amountSx = { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };

const muted = { color: 'text.secondary' };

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

function AwardButton({ onClick }: { onClick: VoidFunction }) {
  return (
    <Button size="small" variant="contained" onClick={onClick} sx={{ whiteSpace: 'nowrap' }}>
      Bonus toekennen
    </Button>
  );
}

function EarlierRow({ row, onAward }: { row: EarlierRound; onAward: VoidFunction }) {
  return (
    <TableRow hover>
      <TableCell>
        <CustomerLink id={row.customer.id} name={row.customer.name} />
      </TableCell>
      <TableCell>{row.cycle.year}</TableCell>
      <TableCell>{row.cycle.number}</TableCell>
      <TableCell align="right" sx={amountSx}>
        {euro(row.cycle.discount_cents, true)}
      </TableCell>
      <TableCell>{row.can_award && <AwardButton onClick={onAward} />}</TableCell>
    </TableRow>
  );
}

function CycleRow({ row, onAward }: { row: TurnoverRow; onAward: VoidFunction }) {
  // A stretch without a bonus: only on a setup that has none for it.
  const last = !!row.cycle && row.cycle.discount_cents === 0;

  return (
    <TableRow hover>
      <TableCell>
        <CustomerLink id={row.customer.id} name={row.customer.name} />
      </TableCell>
      <TableCell>
        {row.card.status !== 'active' && (
          <Label color={CARD_STATUS[row.card.status].color}>
            {CARD_STATUS[row.card.status].label}
          </Label>
        )}
      </TableCell>
      <TableCell align="right" sx={amountSx}>
        {euro(row.total_cents)}
      </TableCell>
      <TableCell sx={{ ...amountSx, minWidth: 240 }}>
        {last ? (
          <Box sx={muted}>Geen bonus voor dit checkpoint</Box>
        ) : (
          <>
            {euro(row.balance_cents)}{' '}
            <Box component="span" sx={muted}>
              van {euro(row.threshold_cents, true)}
            </Box>
            <LinearProgress
              variant="determinate"
              aria-label={`Voortgang van ${row.customer.name} naar het volgende checkpoint`}
              color={row.reached ? 'success' : 'primary'}
              value={Math.max(0, Math.min(100, (row.balance_cents / row.threshold_cents) * 100))}
              sx={{ mt: 0.5 }}
            />
          </>
        )}
      </TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>
        <Label color={row.reached ? 'success' : 'default'}>
          {row.reached ? 'Checkpoint bereikt' : 'Loopt'}
        </Label>
      </TableCell>
      <TableCell>{row.can_award && <AwardButton onClick={onAward} />}</TableCell>
    </TableRow>
  );
}

// ----------------------------------------------------------------------

export default function TurnoverView() {
  const { reloadSummary } = useKlantkaart();
  const { enqueueSnackbar } = useSnackbar();
  const [syncing, setSyncing] = useState(false);
  const [award, setAward] = useState<{ customer: CustomerRef; cycleId: number } | null>(null);
  const { data, error, loading, reload } = useLoad('turnover', fetchTurnover);

  const refresh = () => {
    reload();
    reloadSummary();
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const { booked } = await syncTurnover();
      const lines = booked === 1 ? '1 mutatie geboekt' : `${booked} mutaties geboekt`;
      enqueueSnackbar(booked ? lines : 'Alles was al bijgewerkt');
      refresh();
    } catch (reason) {
      enqueueSnackbar(errorMessage(reason), { variant: 'error' });
    }
    setSyncing(false);
  };

  return (
    <>
      <PageHead
        title="Omzet en bonus"
        lead="Elke klant heeft een kaart. De omzet telt per kalenderjaar op; bij elk checkpoint kent u de bonus toe, na controle van de betalingen. Een bestelling telt mee zodra ze is gefactureerd."
        action={
          <LoadingButton variant="outlined" color="inherit" loading={syncing} onClick={handleSync}>
            Nu bijwerken
          </LoadingButton>
        }
      />

      {!data || error ? (
        <Card>
          <DataState data={data} error={error} loading={loading} onRetry={reload}>
            {() => null}
          </DataState>
        </Card>
      ) : (
        <>
          {data.earlier_years.length > 0 && (
            <Card>
              <CardHeader
                title="Nog toe te kennen uit eerdere jaren"
                subheader="Het checkpoint is vóór 31 december bereikt; het recht op de bonus blijft staan."
                sx={{ pb: 2 }}
              />
              <TableContainer sx={{ overflow: 'unset' }}>
                <Scrollbar>
                  <Table sx={{ minWidth: 720 }}>
                    <TableHeadCustom headLabel={EARLIER_HEAD} />
                    <TableBody>
                      {data.earlier_years.map((row) => (
                        <EarlierRow
                          key={row.cycle.id}
                          row={row}
                          onAward={() =>
                            setAward({ customer: row.customer, cycleId: row.cycle.id })
                          }
                        />
                      ))}
                    </TableBody>
                  </Table>
                </Scrollbar>
              </TableContainer>
            </Card>
          )}

          <Card>
            <CardHeader title={`Klanten met omzet in ${data.year}`} sx={{ pb: 2 }} />
            <Box sx={{ height: 4 }}>{loading && <LinearProgress />}</Box>
            {data.results.length ? (
              <TableContainer sx={{ overflow: 'unset' }}>
                <Scrollbar>
                  <Table sx={{ minWidth: 860 }}>
                    <TableHeadCustom headLabel={HEAD} />
                    <TableBody>
                      {data.results.map((row) => (
                        <CycleRow
                          key={row.card.number}
                          row={row}
                          onAward={() =>
                            row.cycle && setAward({ customer: row.customer, cycleId: row.cycle.id })
                          }
                        />
                      ))}
                    </TableBody>
                  </Table>
                </Scrollbar>
              </TableContainer>
            ) : (
              <EmptyState
                title="Nog geen omzet dit jaar"
                text="Een klant verschijnt hier bij de eerste factuur die meetelt."
              />
            )}
          </Card>

          <Card>
            <CardHeader title="Regels" sx={{ pb: 2 }} />
            <TurnoverRulesList rules={data.rules} />
          </Card>

          <Card>
            <CardHeader title="Toegekende kortingen" sx={{ pb: 2 }} />
            <RedemptionsTable redemptions={data.redemptions} withCustomer />
          </Card>
        </>
      )}

      {award && (
        <RedeemDialogLoader
          customer={award.customer}
          cycleId={award.cycleId}
          onClose={() => setAward(null)}
          onDone={refresh}
        />
      )}
    </>
  );
}
