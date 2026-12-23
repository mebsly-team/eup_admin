import { useSearchParams } from 'react-router-dom';

import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';

import { fetchAudit } from '../api';
import { ActorRole } from '../types';
import { useLoad } from '../use-load';
import Pager from '../components/pager';
import { ROLE, PAGE_SIZE } from '../constants';
import PageHead from '../components/page-head';
import AuditTable from '../components/audit-table';
import SearchField from '../components/search-field';
import { DataState, EmptyState } from '../components/states';

// ----------------------------------------------------------------------

export default function AuditView() {
  const [params, setParams] = useSearchParams();
  const role = params.get('door') || '';
  const search = params.get('search') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const { data, error, loading, reload } = useLoad(`${role}|${search}|${page}`, () =>
    fetchAudit({
      page,
      page_size: PAGE_SIZE,
      role: role || undefined,
      search: search || undefined,
    })
  );

  const update = (values: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    Object.entries(values).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHead
        title="Historie"
        lead="Alles wat aan een kaart of overeenkomst verandert, met wie het deed en waarom. Regels kunnen niet worden aangepast of verwijderd."
      />

      <Card>
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1.5} sx={{ p: 2 }}>
          <SearchField
            value={search}
            onSearch={(value) => update({ search: value })}
            placeholder="Zoek op klant, detail of reden"
            sx={{ flex: '1 1 260px', maxWidth: 460 }}
          />
          <Select
            size="small"
            displayEmpty
            value={role in ROLE ? role : ''}
            onChange={(event) => update({ door: event.target.value })}
            inputProps={{ 'aria-label': 'Door wie' }}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="">Iedereen</MenuItem>
            {(Object.keys(ROLE) as ActorRole[]).map((value) => (
              <MenuItem key={value} value={value}>
                {ROLE[value].label}
              </MenuItem>
            ))}
          </Select>
        </Stack>

        <DataState data={data} error={error} loading={loading} onRetry={reload}>
          {(result) => (
            <>
              {result.results.length ? (
                <AuditTable events={result.results} withCustomer />
              ) : (
                <EmptyState
                  title="Niets gevonden"
                  text={
                    role || search
                      ? 'Pas de zoekterm of het filter aan.'
                      : 'Wijzigingen aan kaarten en overeenkomsten verschijnen hier.'
                  }
                  action={
                    (role || search || page > 1) && (
                      <Button variant="outlined" onClick={() => update({ door: '', search: '' })}>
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
    </>
  );
}
