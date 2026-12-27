import { useSearchParams } from 'react-router-dom';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';

import { tone } from './theme';
import { CrmPage } from '../types';
import { useLoad } from '../use-load';
import { fetchCrmList } from '../api';
import Pager from '../components/pager';
import { PAGE_SIZE } from '../constants';
import { DataState } from '../components/states';
import SearchField from '../components/search-field';
import { Pill, Empty, Panel, RowLink, DataTable } from './ui';
import { LEVEL, money, plural, daysAgo, SEGMENT, ACTIVITY } from './format';

// ----------------------------------------------------------------------

const KEYS = ['zoek', 'branche', 'niveau', 'activiteit'] as const;

function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ width: { xs: 1, sm: 'auto' } }}>
      <Typography
        component="span"
        sx={{ fontSize: 14, fontWeight: 600, width: { xs: 76, sm: 'auto' } }}
      >
        {label}
      </Typography>
      <TextField
        select
        size="small"
        value={value || 'all'}
        onChange={(event) => onChange(event.target.value === 'all' ? '' : event.target.value)}
        SelectProps={{ SelectDisplayProps: { 'aria-label': label } }}
        sx={{ minWidth: 130, flexGrow: { xs: 1, sm: 0 }, '& .MuiSelect-select': { py: 0.9, fontSize: 14 } }}
      >
        <MenuItem value="all">Alle</MenuItem>
        {options.map(([key, text]) => (
          <MenuItem key={key} value={key}>
            {text}
          </MenuItem>
        ))}
      </TextField>
    </Stack>
  );
}

function levelNote({ level_limits: limits, year }: CrmPage) {
  return `Niveau op gefactureerde omzet excl. btw in ${year}, met de drempels van het partnerprogramma: Brons ${money(
    limits.bronze
  )}, Zilver ${money(limits.silver)}, Goud ${money(limits.gold)}.`;
}

/** Find customers by branch, level and activity. The filters live in the address. */
export default function CustomerFilter() {
  const [params, setParams] = useSearchParams();
  const [search, branch, level, activity] = KEYS.map((key) => params.get(key) || '');
  const page = Math.max(1, Number(params.get('page')) || 1);

  const { data, error, loading, reload } = useLoad(
    [search, branch, level, activity, page].join('|'),
    () => fetchCrmList({ search, branch, level, activity, page, page_size: PAGE_SIZE })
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

  const branches = data?.branches ?? [];
  // A branch from a link stays selectable before the list has loaded.
  const branchOptions = branch && !branches.includes(branch) ? [branch, ...branches] : branches;

  return (
    <Panel
      title="Klantenfilter"
      action={
        <Button
          size="small"
          color="primary"
          disabled={!search && !branch && !level && !activity}
          onClick={() => update({ zoek: '', branche: '', niveau: '', activiteit: '' })}
          sx={{ mr: -1 }}
        >
          Filters wissen
        </Button>
      }
    >
      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        spacing={2}
        alignItems="center"
        sx={{ pt: 2, mb: 2, borderTop: (theme) => `1px solid ${tone(theme).line}` }}
      >
        <SearchField
          value={search}
          onSearch={(value) => update({ zoek: value })}
          placeholder="Naam, e-mail of klantnummer"
          sx={{ width: { xs: 1, sm: 270 }, '& input': { py: 1, fontSize: 14 } }}
        />
        <Filter
          label="Branche"
          value={branch}
          options={branchOptions.map((name) => [name, name])}
          onChange={(value) => update({ branche: value })}
        />
        <Filter
          label="Niveau"
          value={level}
          options={Object.entries(LEVEL)}
          onChange={(value) => update({ niveau: value })}
        />
        <Filter
          label="Activiteit"
          value={activity}
          options={Object.entries(ACTIVITY).map(([key, { label }]) => [key, label])}
          onChange={(value) => update({ activiteit: value })}
        />
      </Stack>

      <DataState data={data} error={error} loading={loading} onRetry={reload}>
        {(result) => (
          <>
            <Typography sx={{ mb: 1.5, fontSize: 13, color: 'text.secondary' }}>
              {plural(result.count, 'klant', 'klanten')}. {levelNote(result)}
            </Typography>
            {result.results.length ? (
              <DataTable
                label="Klanten"
                columns={[
                  { label: 'Klant' },
                  { label: 'Branche', hideOnPhone: true },
                  { label: 'Segment', hideOnPhone: true },
                  { label: 'Niveau', hideOnPhone: true },
                  { label: 'Activiteit' },
                  { label: 'Laatste order', align: 'right' },
                ]}
                rows={result.results.map((row) => ({
                  key: row.id,
                  cells: [
                    <Box key="name" sx={{ overflowWrap: 'anywhere' }}>
                      <RowLink href={paths.dashboard.klantkaart.customer(row.id)}>
                        {row.name}
                      </RowLink>
                    </Box>,
                    row.branch || '–',
                    row.segment ? SEGMENT[row.segment] : '–',
                    LEVEL[row.level],
                    <Pill key="activity" color={ACTIVITY[row.activity].tone}>
                      {ACTIVITY[row.activity].label}
                    </Pill>,
                    daysAgo(row.days_since_order),
                  ],
                }))}
              />
            ) : (
              <Empty>Geen klanten met deze filters.</Empty>
            )}
            {result.count > PAGE_SIZE && (
              <Pager
                count={result.count}
                page={page}
                pageSize={PAGE_SIZE}
                onChange={(value) => {
                  const next = new URLSearchParams(params);
                  next.set('page', String(value));
                  setParams(next);
                }}
              />
            )}
          </>
        )}
      </DataState>
    </Panel>
  );
}
