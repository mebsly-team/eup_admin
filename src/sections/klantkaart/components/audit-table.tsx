import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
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

import { AuditEntry } from '../types';
import { ROLE, nlDateTime } from '../constants';

// ----------------------------------------------------------------------

type Props = {
  events: AuditEntry[];
  withCustomer?: boolean;
};

export default function AuditTable({ events, withCustomer }: Props) {
  const head = [
    { id: 'when', label: 'Wanneer', width: 170 },
    { id: 'by', label: 'Door' },
    ...(withCustomer ? [{ id: 'customer', label: 'Klant' }] : []),
    { id: 'what', label: 'Wat' },
    { id: 'reason', label: 'Reden' },
  ];

  return (
    <TableContainer sx={{ overflow: 'unset' }}>
      <Scrollbar>
        <Table sx={{ minWidth: 760 }}>
          <TableHeadCustom headLabel={head} />
          <TableBody>
            {events.map((event) => (
              <TableRow key={event.id} hover>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{nlDateTime(event.created_at)}</TableCell>
                <TableCell>
                  <Label color={ROLE[event.role]?.color}>{event.role_label}</Label>
                  <Box sx={{ typography: 'caption', color: 'text.secondary', mt: 0.5 }}>
                    {event.actor}
                  </Box>
                </TableCell>
                {withCustomer && (
                  <TableCell>
                    {event.customer && (
                      <Link
                        component={RouterLink}
                        href={paths.dashboard.klantkaart.customerProgram(event.customer.id)}
                        color="inherit"
                        variant="subtitle2"
                      >
                        {event.customer.name}
                      </Link>
                    )}
                  </TableCell>
                )}
                <TableCell>
                  <Box sx={{ typography: 'subtitle2' }}>{event.action_label}</Box>
                  <Box sx={{ typography: 'caption', color: 'text.secondary' }}>{event.detail}</Box>
                </TableCell>
                <TableCell sx={{ maxWidth: 320, overflowWrap: 'anywhere' }}>
                  {event.reason || <Box sx={{ color: 'text.secondary' }}>Niet van toepassing</Box>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Scrollbar>
    </TableContainer>
  );
}
