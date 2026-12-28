import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import Label from 'src/components/label';
import Scrollbar from 'src/components/scrollbar';
import { TableHeadCustom } from 'src/components/table';

import PaidLabel from './paid-label';
import { EmptyState } from './states';
import RedemptionsTable from './redemptions-table';
import { TurnoverEvent, CustomerTurnover } from '../types';
import { euro, nlDate, nlDateTime, orderLabel } from '../constants';

// ----------------------------------------------------------------------

const HEAD = [
  { id: 'date', label: 'Datum' },
  { id: 'kind', label: 'Soort' },
  { id: 'source', label: 'Factuur of bestelling' },
  { id: 'paid', label: 'Betaald' },
  { id: 'cycle', label: 'Naar checkpoint' },
  { id: 'amount', label: 'Bedrag', align: 'right' },
];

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
  return (
    <>
      <Typography variant="caption" sx={{ display: 'block', mb: 2, color: 'text.secondary' }}>
        {turnover.synced_at && `Bijgewerkt ${nlDateTime(turnover.synced_at)}. `}
        {turnover.rules.base_label}. Na een toegekende bonus telt de rest door naar het volgende
        checkpoint.
      </Typography>

      <Typography variant="h6" component="h2" sx={{ pb: 2 }}>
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

      <Typography variant="h6" component="h2" sx={{ pt: 3, pb: 2 }}>
        Toegekende bonussen
      </Typography>
      <RedemptionsTable redemptions={turnover.redemptions} />
    </>
  );
}
