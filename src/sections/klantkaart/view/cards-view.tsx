import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';
import { RouterLink } from 'src/routes/components';

import Label from 'src/components/label';
import Scrollbar from 'src/components/scrollbar';
import { TableHeadCustom } from 'src/components/table';

import { fetchCards } from '../api';
import { useLoad } from '../use-load';
import Pager from '../components/pager';
import { useKlantkaart } from '../context';
import { CardRow, CardStatus } from '../types';
import PageHead from '../components/page-head';
import StatusTabs from '../components/status-tabs';
import SearchField from '../components/search-field';
import OpenCardDialog from '../components/open-card-dialog';
import { DataState, EmptyState } from '../components/states';
import { nlDate, PAGE_SIZE, CARD_STATUS, CONTRACT_STATE } from '../constants';
import CardStatusDialog, { StatusChange } from '../components/card-status-dialog';

// ----------------------------------------------------------------------

const TABS = [
  { value: 'all', label: 'Alle' },
  ...(Object.keys(CARD_STATUS) as CardStatus[]).map((value) => ({
    value,
    label: CARD_STATUS[value].label,
  })),
];

const HEAD = [
  { id: 'number', label: 'Kaart' },
  { id: 'customer', label: 'Klant' },
  { id: 'site', label: 'Site' },
  { id: 'status', label: 'Status' },
  { id: 'contract', label: 'Overeenkomst' },
  { id: 'since', label: 'Aangevraagd / Actief sinds' },
  { id: 'actions', label: 'Acties' },
];

export default function CardsView() {
  const router = useRouter();
  const { reloadSummary } = useKlantkaart();
  const [params, setParams] = useSearchParams();
  const [change, setChange] = useState<StatusChange | null>(null);
  const [opening, setOpening] = useState(false);
  const opened = useRef(false);
  // `?nieuw=1` opens the dialog from a link elsewhere.
  const linked = params.get('nieuw') === '1';

  const status = params.get('status') || 'all';
  const search = params.get('search') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const { data, error, loading, reload } = useLoad(`${status}|${search}|${page}`, () =>
    fetchCards({
      page,
      page_size: PAGE_SIZE,
      search: search || undefined,
      status: status === 'all' ? undefined : status,
    })
  );

  // Changing a filter goes back to the first page.
  const update = (values: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    Object.entries(values).forEach(([key, value]) => {
      if (value && value !== 'all') next.set(key, value);
      else next.delete(key);
    });
    setParams(next, { replace: true });
  };

  const refresh = () => {
    reload();
    reloadSummary();
  };

  const closeOpenDialog = () => {
    setOpening(false);
    // After a successful opening we are already leaving this page.
    if (linked && !opened.current) update({ nieuw: '' });
  };

  const action = (
    row: CardRow,
    next: CardStatus,
    label: string,
    variant: 'contained' | 'outlined' = 'outlined'
  ) => (
    <Button
      size="small"
      variant={variant}
      color={variant === 'contained' ? 'primary' : 'inherit'}
      onClick={() =>
        setChange({
          customer: row.customer,
          card: row.card,
          next,
          agreementSigned: row.contract === 'signed',
        })
      }
      sx={{ whiteSpace: 'nowrap' }}
    >
      {label}
    </Button>
  );

  return (
    <>
      <PageHead
        title="Klantkaarten"
        lead="Aanvragen beoordelen en kaarten blokkeren. Elke wijziging vraagt een reden en staat in de historie. Intrekken doet u op de pagina van de klant."
        action={
          <Button variant="contained" onClick={() => setOpening(true)}>
            Kaart openen voor klant
          </Button>
        }
      />

      <Card>
        <StatusTabs
          label="Kaartstatus"
          value={status}
          onChange={(value) => update({ status: value })}
          tabs={TABS.map((tab) => ({
            ...tab,
            count: data?.counts[tab.value as CardStatus | 'all'],
          }))}
        />

        <Box sx={{ p: 2 }}>
          <SearchField
            value={search}
            onSearch={(value) => update({ search: value })}
            placeholder="Zoek op naam, e-mail, relatiecode of kaartnummer"
            sx={{ width: 1, maxWidth: 460 }}
          />
        </Box>

        <DataState data={data} error={error} loading={loading} onRetry={reload}>
          {(result) => (
            <>
              {result.results.length ? (
                <TableContainer sx={{ overflow: 'unset' }}>
                  <Scrollbar>
                    <Table sx={{ minWidth: 960 }}>
                      <TableHeadCustom headLabel={HEAD} />
                      <TableBody>
                        {result.results.map((row) => (
                          <TableRow key={row.card.number} hover>
                            <TableCell sx={{ whiteSpace: 'nowrap', typography: 'subtitle2' }}>
                              {row.card.number}
                            </TableCell>
                            <TableCell>
                              <Link
                                component={RouterLink}
                                href={paths.dashboard.klantkaart.customerProgram(row.customer.id)}
                                color="inherit"
                                variant="subtitle2"
                              >
                                {row.customer.name}
                              </Link>
                              <Box sx={{ typography: 'caption', color: 'text.secondary' }}>
                                {[row.customer.contact, row.customer.email]
                                  .filter(Boolean)
                                  .join(', ')}
                              </Box>
                            </TableCell>
                            <TableCell>{row.customer.site_source}</TableCell>
                            <TableCell sx={{ maxWidth: 220 }}>
                              <Label color={CARD_STATUS[row.card.status].color}>
                                {CARD_STATUS[row.card.status].label}
                              </Label>
                              {row.card.status !== 'active' && row.card.status_reason && (
                                <Box
                                  sx={{
                                    mt: 0.5,
                                    typography: 'caption',
                                    color: 'text.secondary',
                                    overflowWrap: 'anywhere',
                                  }}
                                >
                                  {row.card.status_reason}
                                </Box>
                              )}
                            </TableCell>
                            <TableCell>{CONTRACT_STATE[row.contract]}</TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              {row.card.active_since ? (
                                nlDate(row.card.active_since)
                              ) : (
                                <Box sx={{ color: 'text.secondary' }}>
                                  Aangevraagd {nlDate(row.card.requested_at)}
                                </Box>
                              )}
                            </TableCell>
                            <TableCell>
                              <Stack direction="row" spacing={1}>
                                {row.card.status === 'pending' && (
                                  <>
                                    {action(row, 'active', 'Goedkeuren', 'contained')}
                                    {action(row, 'rejected', 'Afwijzen')}
                                  </>
                                )}
                                {row.card.status === 'active' &&
                                  action(row, 'blocked', 'Blokkeren')}
                                {row.card.status === 'blocked' &&
                                  action(row, 'active', 'Blokkade opheffen')}
                                {!['pending', 'active', 'blocked'].includes(row.card.status) && (
                                  <Box sx={{ typography: 'caption', color: 'text.secondary' }}>
                                    Geen acties
                                  </Box>
                                )}
                              </Stack>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Scrollbar>
                </TableContainer>
              ) : (
                <EmptyState
                  title="Geen kaarten gevonden"
                  text={
                    status === 'all' && !search
                      ? 'Kaartaanvragen van zakelijke klanten verschijnen hier.'
                      : 'Pas de zoekterm of de status aan.'
                  }
                  action={
                    (status !== 'all' || search || page > 1) && (
                      <Button variant="outlined" onClick={() => update({ status: '', search: '' })}>
                        Filters wissen
                      </Button>
                    )
                  }
                />
              )}
              <Pager
                count={result.count}
                page={page}
                pageSize={PAGE_SIZE}
                onChange={(value) => update({ page: String(value) })}
              />
            </>
          )}
        </DataState>
      </Card>

      {change && <CardStatusDialog {...change} onClose={() => setChange(null)} onDone={refresh} />}

      {(opening || linked) && (
        <OpenCardDialog
          onClose={closeOpenDialog}
          onDone={(id) => {
            opened.current = true;
            const href = paths.dashboard.klantkaart.customerProgram(id);
            // Replacing drops `?nieuw=1`, so going back does not reopen the dialog.
            if (linked) router.replace(href);
            else router.push(href);
          }}
        />
      )}
    </>
  );
}
