import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import Label from 'src/components/label';
import Scrollbar from 'src/components/scrollbar';
import { TableHeadCustom } from 'src/components/table';

import { EmptyState } from './states';
import { euro, nlDate, nlDateTime, PAYMENT_COLOR } from '../constants';
import { CustomerRef, ShippingRightUse, SubscriptionPeriod, SubscriptionPayment } from '../types';

// ----------------------------------------------------------------------

const amountSx = { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };

const captionSx = { typography: 'caption', color: 'text.secondary' };

const KG = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 3 });

const shipmentsLabel = (count: number) => `${count} ${count === 1 ? 'zending' : 'zendingen'}`;

/** Subscribers are consumers, so the name opens the regular customer form. */
function CustomerLink({ id, name }: CustomerRef) {
  return (
    <Link
      component={RouterLink}
      href={paths.dashboard.user.edit(String(id))}
      color="inherit"
      variant="subtitle2"
    >
      {name}
    </Link>
  );
}

type TableProps = {
  head: { id: string; label: string; align?: 'right' }[];
  minWidth: number;
  children: React.ReactNode;
};

function SimpleTable({ head, minWidth, children }: TableProps) {
  return (
    <TableContainer sx={{ overflow: 'unset' }}>
      <Scrollbar>
        <Table sx={{ minWidth }}>
          <TableHeadCustom headLabel={head} />
          <TableBody>{children}</TableBody>
        </Table>
      </Scrollbar>
    </TableContainer>
  );
}

// ----------------------------------------------------------------------

/** One pill per right, filled when taken. The text next to it says the same. */
function Pips({ total, taken }: { total: number; taken: number }) {
  return (
    <Stack direction="row" spacing={0.5} aria-hidden sx={{ mt: 0.5 }}>
      {Array.from({ length: total }, (_, index) => (
        <Box
          key={index}
          sx={{
            width: 20,
            height: 8,
            borderRadius: 4,
            bgcolor: index < taken ? 'primary.main' : 'action.disabledBackground',
          }}
        />
      ))}
    </Stack>
  );
}

function PeriodStatus({ period }: { period: SubscriptionPeriod }) {
  if (new Date(period.ends_at).getTime() <= Date.now()) return <Label>Afgelopen</Label>;
  if (period.remaining === 0) return <Label color="warning">Rechten op</Label>;
  return <Label color="success">Lopend</Label>;
}

const PERIOD_HEAD: TableProps['head'] = [
  { id: 'customer', label: 'Klant' },
  { id: 'plan', label: 'Abonnement' },
  { id: 'taken', label: 'Gebruikt' },
  { id: 'period', label: 'Loopt van / tot' },
  { id: 'paid', label: 'Betaald' },
  { id: 'status', label: 'Status' },
];

export function PeriodsTable({ periods }: { periods: SubscriptionPeriod[] }) {
  return (
    <SimpleTable head={PERIOD_HEAD} minWidth={900}>
      {periods.map((row) => (
        <TableRow key={row.id} hover>
          <TableCell>
            <CustomerLink id={row.customer.id} name={row.customer.name} />
            <Box sx={{ ...captionSx, overflowWrap: 'anywhere' }}>{row.customer.email}</Box>
          </TableCell>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>{shipmentsLabel(row.shipments)}</TableCell>
          <TableCell sx={amountSx}>
            {row.taken} van {row.shipments}
            <Pips total={row.shipments} taken={row.taken} />
          </TableCell>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>
            <div>{nlDate(row.starts_at)}</div>
            <div>{nlDate(row.ends_at)}</div>
          </TableCell>
          <TableCell sx={amountSx}>
            {euro(row.payment.amount_incl_cents)}
            <Box sx={captionSx}>{row.payment.mollie_payment_id}</Box>
          </TableCell>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>
            <PeriodStatus period={row} />
          </TableCell>
        </TableRow>
      ))}
    </SimpleTable>
  );
}

// ----------------------------------------------------------------------

const USE_HEAD: TableProps['head'] = [
  { id: 'date', label: 'Datum' },
  { id: 'customer', label: 'Klant' },
  { id: 'order', label: 'Bestelling' },
  { id: 'weight', label: 'Gewicht', align: 'right' },
  { id: 'saved', label: 'Bespaard', align: 'right' },
  { id: 'status', label: 'Status' },
];

export function RightUsesTable({ uses }: { uses: ShippingRightUse[] }) {
  if (!uses.length) {
    return (
      <EmptyState
        title="Nog geen verzendrechten gebruikt"
        text="Een bestelling met gratis verzending door een recht staat hier."
      />
    );
  }

  return (
    <SimpleTable head={USE_HEAD} minWidth={720}>
      {uses.map((row) => (
        <TableRow key={`${row.date}-${row.customer.id}`} hover>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>{nlDateTime(row.date)}</TableCell>
          <TableCell>
            <CustomerLink {...row.customer} />
          </TableCell>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>
            {row.order_id === null ? (
              <Box sx={{ color: 'text.secondary' }}>Betaling loopt nog</Box>
            ) : (
              <Link
                component={RouterLink}
                href={paths.dashboard.order.details(String(row.order_id))}
                color="inherit"
              >
                Bestelling {row.order_id}
              </Link>
            )}
          </TableCell>
          <TableCell align="right" sx={amountSx}>
            {KG.format(Number(row.weight_kg))} kg
          </TableCell>
          <TableCell align="right" sx={amountSx}>
            {euro(row.waived_fee_cents)}
          </TableCell>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>
            <Label color={row.status === 'used' ? 'success' : 'warning'}>{row.status_label}</Label>
          </TableCell>
        </TableRow>
      ))}
    </SimpleTable>
  );
}

// ----------------------------------------------------------------------

const PAYMENT_HEAD: TableProps['head'] = [
  { id: 'date', label: 'Datum' },
  { id: 'customer', label: 'Klant' },
  { id: 'plan', label: 'Abonnement' },
  { id: 'amount', label: 'Bedrag incl. btw', align: 'right' },
  { id: 'status', label: 'Status' },
  { id: 'mollie', label: 'Mollie-kenmerk' },
];

export function SubscriptionPaymentsTable({ payments }: { payments: SubscriptionPayment[] }) {
  if (!payments.length) {
    return (
      <EmptyState
        title="Nog geen betalingen"
        text="Elke gestarte betaling voor een abonnement staat hier."
      />
    );
  }

  return (
    <SimpleTable head={PAYMENT_HEAD} minWidth={800}>
      {payments.map((row) => (
        <TableRow key={row.id} hover>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>{nlDateTime(row.created_at)}</TableCell>
          <TableCell>
            <CustomerLink {...row.customer} />
          </TableCell>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>{shipmentsLabel(row.shipments)}</TableCell>
          <TableCell align="right" sx={amountSx}>
            {euro(row.amount_incl_cents)}
          </TableCell>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>
            <Label color={PAYMENT_COLOR[row.status]}>{row.status_label}</Label>
          </TableCell>
          <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.mollie_payment_id}</TableCell>
        </TableRow>
      ))}
    </SimpleTable>
  );
}
