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
import { TurnoverRow } from '../types';
import { useKlantkaart } from '../context';
import PageHead from '../components/page-head';
import { euro, CARD_STATUS } from '../constants';
import TurnoverRulesList from '../components/turnover-rules';
import { DataState, EmptyState } from '../components/states';
import RedemptionsTable from '../components/redemptions-table';
import { RedeemDialogLoader } from '../components/redeem-dialog';
import { errorMessage, syncTurnover, fetchTurnover } from '../api';

// ----------------------------------------------------------------------

const HEAD = [
  { id: 'customer', label: 'Klant' },
  { id: 'card', label: 'Kaart' },
  { id: 'cycle', label: 'Cyclus' },
  { id: 'balance', label: 'Saldo', align: 'right' },
  { id: 'status', label: 'Status' },
  { id: 'carry', label: 'Gaat mee', align: 'right' },
  { id: 'action', label: 'Actie' },
];

const amountSx = { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };

const muted = { color: 'text.secondary' };

function CycleRow({ row, onAward }: { row: TurnoverRow; onAward: VoidFunction }) {
  return (
    <TableRow hover>
      <TableCell>
        <Link
          component={RouterLink}
          href={`${paths.dashboard.klantkaart.customer(row.customer.id)}?tab=omzet`}
          color="inherit"
          variant="subtitle2"
        >
          {row.customer.name}
        </Link>
      </TableCell>
      <TableCell>
        {row.card.status !== 'active' && (
          <Label color={CARD_STATUS[row.card.status].color}>
            {CARD_STATUS[row.card.status].label}
          </Label>
        )}
      </TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>
        {row.cycle ? row.cycle.number : <Box sx={muted}>Nog geen omzet</Box>}
      </TableCell>
      <TableCell align="right" sx={{ ...amountSx, minWidth: 220 }}>
        {euro(row.balance_cents)}{' '}
        <Box component="span" sx={muted}>
          van {euro(row.threshold_cents, true)}
        </Box>
        <LinearProgress
          variant="determinate"
          aria-label={`Voortgang van ${row.customer.name} naar de drempel`}
          color={row.reached ? 'success' : 'primary'}
          value={Math.max(0, Math.min(100, (row.balance_cents / row.threshold_cents) * 100))}
          sx={{ mt: 0.5 }}
        />
      </TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>
        <Label color={row.reached ? 'success' : 'default'}>
          {row.reached ? 'Drempel bereikt' : 'Loopt'}
        </Label>
      </TableCell>
      <TableCell align="right" sx={amountSx}>
        {row.reached ? (
          euro(row.balance_cents - row.threshold_cents)
        ) : (
          <Box sx={muted}>Nog niet</Box>
        )}
      </TableCell>
      <TableCell>
        {row.can_award && (
          <Button size="small" variant="contained" onClick={onAward} sx={{ whiteSpace: 'nowrap' }}>
            Korting toekennen
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}

// ----------------------------------------------------------------------

export default function TurnoverView() {
  const { reloadSummary } = useKlantkaart();
  const { enqueueSnackbar } = useSnackbar();
  const [syncing, setSyncing] = useState(false);
  const [award, setAward] = useState<TurnoverRow | null>(null);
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
        title="Omzet en korting"
        lead="Omzet telt per kalenderjaar op naar de drempel van € 25.000. Een bestelling telt mee zodra ze is gefactureerd. Korting wordt alleen handmatig toegekend."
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
          <Card>
            <CardHeader title={`Lopende cycli ${data.year}`} sx={{ pb: 2 }} />
            <Box sx={{ height: 4 }}>{loading && <LinearProgress />}</Box>
            {data.results.length ? (
              <TableContainer sx={{ overflow: 'unset' }}>
                <Scrollbar>
                  <Table sx={{ minWidth: 960 }}>
                    <TableHeadCustom headLabel={HEAD} />
                    <TableBody>
                      {data.results.map((row) => (
                        <CycleRow key={row.card.number} row={row} onAward={() => setAward(row)} />
                      ))}
                    </TableBody>
                  </Table>
                </Scrollbar>
              </TableContainer>
            ) : (
              <EmptyState
                title="Nog geen kaarten die meedoen"
                text="Een cyclus start bij een goedgekeurde kaart."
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

      {award?.cycle && (
        <RedeemDialogLoader
          customer={award.customer}
          cycleId={award.cycle.id}
          onClose={() => setAward(null)}
          onDone={refresh}
        />
      )}
    </>
  );
}
