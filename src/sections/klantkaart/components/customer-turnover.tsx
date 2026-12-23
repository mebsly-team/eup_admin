import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';
import LinearProgress from '@mui/material/LinearProgress';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import Label from 'src/components/label';
import Scrollbar from 'src/components/scrollbar';
import { TableHeadCustom } from 'src/components/table';

import PaidLabel from './paid-label';
import { EmptyState } from './states';
import RedemptionsTable from './redemptions-table';
import { Cycle, TurnoverEvent, CustomerTurnover } from '../types';
import { euro, nlDate, percent, nlDateTime, orderLabel } from '../constants';

// ----------------------------------------------------------------------

const HEAD = [
  { id: 'date', label: 'Datum' },
  { id: 'kind', label: 'Soort' },
  { id: 'source', label: 'Factuur of bestelling' },
  { id: 'paid', label: 'Betaald' },
  { id: 'cycle', label: 'Ronde' },
  { id: 'amount', label: 'Bedrag', align: 'right' },
];

function CycleSummary({ cycle }: { cycle: Cycle }) {
  return (
    <Box sx={{ maxWidth: 480 }}>
      <Typography variant="h3" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {euro(cycle.balance_cents)}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
        omzet in ronde {cycle.number} van {cycle.year}
      </Typography>
      <LinearProgress
        variant="determinate"
        aria-label="Voortgang naar de drempel"
        color={cycle.reached ? 'success' : 'primary'}
        value={Math.max(0, Math.min(100, (cycle.balance_cents / cycle.threshold_cents) * 100))}
      />
      <Typography variant="body2" sx={{ mt: 1 }}>
        {cycle.reached
          ? `Drempel van ${euro(cycle.threshold_cents, true)} bereikt. Bij toekennen gaat ${euro(
              cycle.carry_cents
            )} mee naar ronde ${cycle.number + 1}.`
          : `Nog ${euro(cycle.threshold_cents - cycle.balance_cents)} tot de drempel`}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Bij toekennen: {percent(cycle.rate)} korting, creditfactuur van {euro(cycle.discount_cents)}
        .
      </Typography>
    </Box>
  );
}

function EventRow({ event }: { event: TurnoverEvent }) {
  return (
    <TableRow hover>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{nlDate(event.date)}</TableCell>
      <TableCell>
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} alignItems="center">
          {event.kind_label}
          {event.late && <Label color="warning">Late correctie</Label>}
        </Stack>
      </TableCell>
      <TableCell>
        {event.order && (
          <Link
            component={RouterLink}
            href={paths.dashboard.order.details(String(event.order.id))}
            color="inherit"
            underline="always"
          >
            {orderLabel(event.order)}
          </Link>
        )}
      </TableCell>
      <TableCell>{event.order && <PaidLabel paid={event.order.is_paid} />}</TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>
        {event.cycle.year} / {event.cycle.number}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
        {euro(event.amount_cents)}
      </TableCell>
    </TableRow>
  );
}

// ----------------------------------------------------------------------

export default function CustomerTurnoverTab({ turnover }: { turnover: CustomerTurnover }) {
  const year = new Date().getFullYear();
  const cycle = turnover.cycles.find((item) => item.status === 'open' && item.year === year);

  return (
    <>
      <Stack spacing={2} sx={{ p: 3 }}>
        {cycle ? (
          <CycleSummary cycle={cycle} />
        ) : (
          <Typography variant="body2">Nog geen omzet in {year}.</Typography>
        )}
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {turnover.synced_at && `Bijgewerkt ${nlDateTime(turnover.synced_at)}. `}
          {turnover.rules.base_label}
        </Typography>
      </Stack>

      <Typography variant="h6" component="h2" sx={{ px: 3, pb: 2 }}>
        Omzetmutaties
      </Typography>
      {turnover.events.length ? (
        <TableContainer sx={{ overflow: 'unset' }}>
          <Scrollbar>
            <Table sx={{ minWidth: 760 }}>
              <TableHeadCustom headLabel={HEAD} />
              <TableBody>
                {turnover.events.map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </TableBody>
            </Table>
          </Scrollbar>
        </TableContainer>
      ) : (
        <EmptyState title="Nog geen omzet" text="Gefactureerde bestellingen verschijnen hier." />
      )}

      <Typography variant="h6" component="h2" sx={{ px: 3, pt: 3, pb: 2 }}>
        Toegekende kortingen
      </Typography>
      <RedemptionsTable redemptions={turnover.redemptions} />
    </>
  );
}
