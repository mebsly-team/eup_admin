import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import Scrollbar from 'src/components/scrollbar';
import { TableHeadCustom } from 'src/components/table';

import { EmptyState } from './states';
import { Redemption } from '../types';
import { euro, nlDate, percent } from '../constants';

// ----------------------------------------------------------------------

const amountSx = { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };

type Props = {
  redemptions: Redemption[];
  withCustomer?: boolean;
};

export default function RedemptionsTable({ redemptions, withCustomer }: Props) {
  if (!redemptions.length) {
    return (
      <EmptyState
        title="Nog geen korting toegekend"
        text="Een toekenning sluit de ronde en staat daarna hier."
      />
    );
  }

  const head = [
    { id: 'date', label: 'Datum' },
    ...(withCustomer ? [{ id: 'customer', label: 'Klant' }] : []),
    { id: 'cycle', label: 'Ronde' },
    { id: 'closed', label: 'Gesloten op', align: 'right' },
    { id: 'carry', label: 'Meegenomen', align: 'right' },
    { id: 'rate', label: 'Tarief' },
    { id: 'discount', label: 'Korting', align: 'right' },
    { id: 'actor', label: 'Door' },
    { id: 'reason', label: 'Reden' },
  ];

  return (
    <TableContainer sx={{ overflow: 'unset' }}>
      <Scrollbar>
        <Table sx={{ minWidth: 960 }}>
          <TableHeadCustom headLabel={head} />
          <TableBody>
            {redemptions.map((row) => (
              <TableRow key={row.id} hover>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{nlDate(row.created_at)}</TableCell>
                {withCustomer && (
                  <TableCell>
                    {row.customer && (
                      <Link
                        component={RouterLink}
                        href={`${paths.dashboard.klantkaart.customerProgram(row.customer.id)}?tab=omzet`}
                        color="inherit"
                        variant="subtitle2"
                      >
                        {row.customer.name}
                      </Link>
                    )}
                  </TableCell>
                )}
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  {row.year} / {row.cycle_number}
                </TableCell>
                <TableCell align="right" sx={amountSx}>
                  {euro(row.closed_cents)}
                </TableCell>
                <TableCell align="right" sx={amountSx}>
                  {euro(row.carry_cents)}
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{percent(row.rate)}</TableCell>
                <TableCell align="right" sx={amountSx}>
                  {row.discount_cents === null ? (
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      Niet vastgelegd
                    </Typography>
                  ) : (
                    euro(row.discount_cents)
                  )}
                </TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.actor}</TableCell>
                <TableCell sx={{ maxWidth: 280, overflowWrap: 'anywhere' }}>{row.reason}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Scrollbar>
    </TableContainer>
  );
}
