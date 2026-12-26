import { useId, useState } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';

import { Panel } from './ui';
import { tone } from './theme';
import { money } from './format';
import { CrmDetail } from '../types';
import { nlDate } from '../constants';

// ----------------------------------------------------------------------

const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const HEIGHT = 170;
const STEPS = 4;

/** The top of the axis: a round number at or above the highest month. */
function axisTop(cents: number) {
  const euros = Math.max(cents / 100, 100);
  const unit = 10 ** Math.floor(Math.log10(euros));
  const factor = [1, 2, 3, 4, 5, 6, 8, 10].find((value) => value * unit >= euros) ?? 10;
  return factor * unit * 100;
}

function Dot({ previous }: { previous?: boolean }) {
  return (
    <Box
      component="span"
      sx={(theme) => ({
        width: 8,
        height: 8,
        mr: 0.75,
        borderRadius: '50%',
        display: 'inline-block',
        bgcolor: previous ? tone(theme).barPrevious : tone(theme).bar,
      })}
    />
  );
}

export default function TurnoverChart({ data }: { data: CrmDetail }) {
  const { year, months, previous_months } = data.turnover;
  const [range, setRange] = useState(12);
  const labelId = useId();

  // The latest months of the calendar year; all twelve show the whole year.
  const month = Number(data.today.slice(5, 7));
  const last = range === 12 ? 12 : Math.max(month, range);
  const shown = MONTHS.map((label, index) => ({
    label,
    current: months[index],
    previous: previous_months[index],
  })).slice(last - range, last);
  const top = axisTop(Math.max(...shown.flatMap((item) => [item.current, item.previous])));

  const bar = (cents: number, previous: boolean) => (
    <Box
      sx={(theme) => ({
        width: 1,
        maxWidth: range === 12 ? 18 : 36,
        height: `${Math.max(0, (cents / top) * 100)}%`,
        // A month with little turnover still shows as something.
        minHeight: cents > 0 ? 2 : 0,
        borderRadius: '4px 4px 0 0',
        bgcolor: previous ? tone(theme).barPrevious : tone(theme).bar,
      })}
    />
  );

  return (
    <Panel
      title="Omzetvergelijking"
      action={
        <TextField
          select
          size="small"
          value={range}
          onChange={(event) => setRange(Number(event.target.value))}
          SelectProps={{ SelectDisplayProps: { 'aria-label': 'Periode' } }}
          sx={{ minWidth: 136, '& .MuiSelect-select': { py: 0.9, fontSize: 14 } }}
        >
          {[12, 6, 3].map((value) => (
            <MenuItem key={value} value={value}>
              {value} maanden
            </MenuItem>
          ))}
        </TextField>
      }
    >
      <Stack
        id={labelId}
        direction="row"
        flexWrap="wrap"
        useFlexGap
        spacing={2}
        sx={{ mb: 1.5, fontSize: 13, color: 'text.secondary' }}
      >
        <span>
          <Dot />
          {year}
        </span>
        <span>
          <Dot previous />
          {year - 1}
        </span>
        <span>Excl. btw · t/m {nlDate(data.today).replace(/ \d{4}$/, '')}</span>
      </Stack>

      <Box
        role="group"
        aria-labelledby={labelId}
        sx={{ display: 'grid', columnGap: 1, gridTemplateColumns: 'auto minmax(0, 1fr)' }}
      >
        <Box aria-hidden sx={{ height: HEIGHT, position: 'relative', minWidth: 52 }}>
          {Array.from({ length: STEPS + 1 }, (_, step) => (
            <Box
              key={step}
              sx={{
                right: 0,
                fontSize: 12,
                lineHeight: 1,
                position: 'absolute',
                whiteSpace: 'nowrap',
                color: 'text.secondary',
                top: `${(step / STEPS) * 100}%`,
                transform: 'translateY(-50%)',
              }}
            >
              {money(top - (top / STEPS) * step)}
            </Box>
          ))}
        </Box>

        <Box sx={{ height: HEIGHT, position: 'relative' }}>
          {Array.from({ length: STEPS + 1 }, (_, step) => (
            <Box
              key={step}
              sx={(theme) => ({
                left: 0,
                right: 0,
                position: 'absolute',
                top: `${(step / STEPS) * 100}%`,
                borderTop: `1px ${step === STEPS ? 'solid' : 'dashed'} ${tone(theme).line}`,
              })}
            />
          ))}
          <Box sx={{ inset: 0, display: 'flex', position: 'absolute' }}>
            {shown.map((item) => {
              const text = `${item.label}: ${money(item.current)} in ${year}, ${money(
                item.previous
              )} in ${year - 1}`;
              return (
                <Tooltip key={item.label} title={text} placement="top" enterTouchDelay={0}>
                  <Stack
                    role="img"
                    tabIndex={0}
                    aria-label={text}
                    direction="row"
                    alignItems="flex-end"
                    justifyContent="center"
                    sx={{
                      flex: '1 1 0',
                      gap: '3px',
                      px: { xs: '2px', sm: 0.75 },
                      '&:hover, &:focus-visible': { bgcolor: 'action.hover' },
                    }}
                  >
                    {bar(item.previous, true)}
                    {bar(item.current, false)}
                  </Stack>
                </Tooltip>
              );
            })}
          </Box>
        </Box>

        <span />
        <Box
          aria-hidden
          sx={{ pt: 1, display: 'flex', fontSize: { xs: 10, sm: 12 }, color: 'text.secondary', textAlign: 'center' }}
        >
          {shown.map((item) => (
            <Box key={item.label} sx={{ flex: '1 1 0' }}>
              {item.label}
            </Box>
          ))}
        </Box>
      </Box>
    </Panel>
  );
}
