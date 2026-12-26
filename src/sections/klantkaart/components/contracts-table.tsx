import { useState } from 'react';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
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
import { Contract, CustomerRef } from '../types';
import { nlDate, nlDateTime, METHOD_LABEL, TEMPLATE_KIND, CONTRACT_STATUS } from '../constants';
import {
  EvidenceDialog,
  NewVersionDialog,
  SignPhysicalDialog,
  ContractTextDialog,
} from './contract-dialogs';

// ----------------------------------------------------------------------

type DialogKind = 'evidence' | 'sign' | 'version' | 'text';

type Props = {
  contracts: Contract[];
  /** Set on a customer page: the rows then have no customer column. */
  customer?: CustomerRef;
  latestVersion: number | null;
  emptyText: string;
  onChanged: VoidFunction;
};

const muted = { color: 'text.secondary' };

export default function ContractsTable({
  contracts,
  customer,
  latestVersion,
  emptyText,
  onChanged,
}: Props) {
  const [open, setOpen] = useState<{ kind: DialogKind; contract: Contract } | null>(null);

  if (!contracts.length) return <EmptyState title="Geen overeenkomsten" text={emptyText} />;

  const head = [
    { id: 'title', label: 'Overeenkomst' },
    ...(customer ? [] : [{ id: 'customer', label: 'Klant' }]),
    { id: 'version', label: 'Versie' },
    { id: 'status', label: 'Status' },
    { id: 'signer', label: 'Akkoord door' },
    { id: 'method', label: 'Wijze' },
    { id: 'actions', label: 'Acties' },
  ];

  const who = (contract: Contract) => customer ?? (contract.customer as CustomerRef);

  const action = (kind: DialogKind, contract: Contract, label: string) => (
    <Button
      size="small"
      variant="outlined"
      color="inherit"
      onClick={() => setOpen({ kind, contract })}
      sx={{ whiteSpace: 'nowrap' }}
    >
      {label}
    </Button>
  );

  const dialog = open && {
    contract: open.contract,
    customer: who(open.contract),
    onClose: () => setOpen(null),
  };

  return (
    <>
      <TableContainer sx={{ overflow: 'unset' }}>
        <Scrollbar>
          <Table sx={{ minWidth: 860 }}>
            <TableHeadCustom headLabel={head} />
            <TableBody>
              {contracts.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>
                    <Box sx={{ typography: 'subtitle2' }}>{row.title}</Box>
                    <Box sx={{ typography: 'caption', ...muted }}>
                      Nr. {row.id}, {TEMPLATE_KIND[row.kind]}
                    </Box>
                  </TableCell>
                  {!customer && (
                    <TableCell>
                      <Link
                        component={RouterLink}
                        href={paths.dashboard.klantkaart.customerProgram(who(row).id)}
                        color="inherit"
                        variant="subtitle2"
                      >
                        {who(row).name}
                      </Link>
                    </TableCell>
                  )}
                  <TableCell>{row.version}</TableCell>
                  <TableCell>
                    <Label color={CONTRACT_STATUS[row.status].color}>
                      {CONTRACT_STATUS[row.status].label}
                    </Label>
                  </TableCell>
                  <TableCell>
                    {row.signer_name ? (
                      <>
                        <div>{row.signer_name}</div>
                        <Box sx={{ typography: 'caption', ...muted }}>
                          {/* On paper signed_at is the moment of recording; show the date on the paper. */}
                          {row.evidence.signed_on
                            ? nlDate(row.evidence.signed_on)
                            : nlDateTime(row.signed_at)}
                        </Box>
                      </>
                    ) : (
                      <Box sx={muted}>Verstuurd {nlDate(row.sent_at)}</Box>
                    )}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    {row.method ? METHOD_LABEL[row.method] : <Box sx={muted}>Nog niet</Box>}
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
                      {(row.status === 'signed' || row.status === 'replaced') &&
                        action('evidence', row, 'Bewijs')}
                      {row.status === 'awaiting' &&
                        action('sign', row, 'Akkoord op papier vastleggen')}
                      {/* The backend refuses a new version of subscription terms. */}
                      {row.kind !== 'verzendabonnement' &&
                        row.status === 'signed' &&
                        (latestVersion ?? 0) > row.version &&
                        !row.replacement_pending &&
                        action('version', row, 'Nieuwe versie')}
                      {action('text', row, 'Tekst')}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Scrollbar>
      </TableContainer>

      {dialog && open.kind === 'evidence' && <EvidenceDialog {...dialog} />}
      {dialog && open.kind === 'text' && <ContractTextDialog {...dialog} />}
      {dialog && open.kind === 'sign' && <SignPhysicalDialog {...dialog} onDone={onChanged} />}
      {dialog && open.kind === 'version' && <NewVersionDialog {...dialog} onDone={onChanged} />}
    </>
  );
}
