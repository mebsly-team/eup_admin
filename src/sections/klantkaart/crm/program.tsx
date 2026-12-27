import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/Check';
import { alpha, useTheme } from '@mui/material/styles';
import ImageIcon from '@mui/icons-material/ImageOutlined';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { IMAGE_FOLDER_PATH } from 'src/config-global';

import { tone } from './theme';
import { Pill, Empty, Panel, Columns } from './ui';
import { euro, nlDate, percent } from '../constants';
import { CrmDetail, CrmProduct, TurnoverRules, CustomerDetail } from '../types';

// ----------------------------------------------------------------------

const LEVELS = [
  { name: 'Brons', color: '#C98F62' },
  { name: 'Zilver', color: '#A9B3BF' },
  { name: 'Goud', color: '#DDB13B' },
];

/** Every full threshold is a step; after the last level each step gives its rate again. */
function ladder(rules: TurnoverRules) {
  const { threshold_cents: threshold, round_rates: rates } = rules;
  const step = (number: number) => rates[Math.min(number, rates.length) - 1];

  return {
    levels: rates.map((rate, index) => ({
      ...rate,
      ...(LEVELS[index] ?? { name: `Niveau ${index + 1}`, color: LEVELS[2].color }),
      from: threshold * (index + 1),
    })),
    at: (cents: number) => {
      const reached = Math.max(0, Math.floor(cents / threshold));
      let bonus = 0;
      for (let number = 1; number <= reached; number += 1) bonus += step(number).discount_cents;
      const goal = threshold * (reached + 1);
      return {
        reached,
        bonus,
        goal,
        nextBonus: step(reached + 1).discount_cents,
        progress: Math.max(0, Math.min(100, (cents / goal) * 100)),
      };
    },
  };
}

// ----------------------------------------------------------------------

export type ProgramAction = { label: string; onClick: VoidFunction };

/** Parts further down the tab that a button can bring into view. */
export type ProgramPart = 'kaart' | 'spaarregels';

type Props = {
  crm: CrmDetail;
  detail: CustomerDetail;
  /** The next step for this card, if there is one. */
  action: ProgramAction | null;
  show: (part: ProgramPart) => void;
};

function Bar({ percentage, label, track }: { percentage: number; label: string; track: string }) {
  return (
    <Box
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percentage)}
      sx={{ height: 12, borderRadius: 99, bgcolor: track, position: 'relative' }}
    >
      <Box
        sx={{
          height: 1,
          minWidth: 12,
          borderRadius: 99,
          position: 'relative',
          width: `${percentage}%`,
          transition: 'width 400ms cubic-bezier(0.22, 1, 0.36, 1)',
          background: 'linear-gradient(90deg, #3FA282, #8EE5BC)',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
          '&::after': {
            top: 1,
            right: 1,
            width: 10,
            height: 10,
            content: '""',
            borderRadius: '50%',
            position: 'absolute',
            bgcolor: '#FFFFFF',
          },
        }}
      />
    </Box>
  );
}

/** The small bar on the first tab. */
export function ProgramSummary({ crm, onOpen }: { crm: CrmDetail; onOpen: VoidFunction }) {
  const { counts, total_cents: total } = crm.program;
  const { levels, at } = ladder(crm.program_rules);
  const state = at(total);
  const level = levels[Math.min(state.reached, levels.length) - 1];
  const next = levels[state.reached]?.name ?? 'de volgende bonus';

  return (
    <Panel
      title="Partnerprogramma"
      action={
        <Button size="small" color="primary" onClick={onOpen} sx={{ mr: -1 }}>
          Bonus bekijken →
        </Button>
      }
    >
      <PlainBar percentage={state.progress} label={`Voortgang naar ${next}`} />
      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        columnGap={2}
        rowGap={0.5}
        justifyContent="space-between"
        sx={{ mt: 1.25, fontSize: 13, color: 'text.secondary' }}
      >
        <span>
          <Box component="strong" sx={{ color: 'text.primary' }}>
            {level ? `${level.name} · ${percent(level.rate)}` : 'Nog geen niveau'}
          </Box>{' '}
          · nog {euro(state.goal - total)} tot {next}
        </span>
        <span>
          {counts ? 'Meetellende omzet' : 'Kaart niet actief, telt nog niet mee:'} {euro(total)}
        </span>
      </Stack>
    </Panel>
  );
}

function PlainBar(props: { percentage: number; label: string }) {
  const theme = useTheme();
  return <Bar {...props} track={tone(theme).barPrevious} />;
}

function Progress({ crm, action, show }: Omit<Props, 'detail'>) {
  const { counts, total_cents: total } = crm.program;
  const { year } = crm.turnover;
  const { levels, at } = ladder(crm.program_rules);
  const state = at(total);
  const level = levels[Math.min(state.reached, levels.length) - 1];
  const next = levels[state.reached];

  const label = counts
    ? 'Meetellende omzet excl. btw'
    : `Omzet ${year} excl. btw, telt pas mee zodra de kaart actief is`;
  let bonus = { label: 'Bereikte bonus', cents: state.bonus };
  if (state.reached === 0) bonus = { label: `Bonus bij ${next.name}`, cents: state.nextBonus };
  // Turnover from before the card was active never gives a bonus.
  else if (!counts) bonus = { label: 'Bonus zonder actieve kaart', cents: 0 };

  return (
    <Box
      component="section"
      aria-label="Voortgang naar de bonus"
      sx={{
        p: { xs: 2, sm: 3 },
        color: '#FFFFFF',
        bgcolor: '#1B3436',
        borderRadius: '14px',
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
        <Box
          component="span"
          sx={{
            px: 1.25,
            py: 0.5,
            fontSize: 12,
            fontWeight: 700,
            borderRadius: 99,
            color: '#A9EBCF',
            bgcolor: '#2C5350',
          }}
        >
          {level ? `${level.name} · ${percent(level.rate)}` : 'Nog geen niveau'}
        </Box>
        <Typography sx={{ fontSize: 13, color: '#C9D6D5' }}>1 jan – 31 dec {year}</Typography>
      </Stack>

      <Typography sx={{ mt: 1.25, fontSize: 13, color: '#C9D6D5' }}>{label}</Typography>

      <Typography
        component="p"
        sx={{
          mt: 0.5,
          mb: 1.5,
          fontWeight: 700,
          lineHeight: 1.3,
          fontSize: { xs: 24, sm: 30 },
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {euro(total)}
      </Typography>

      <Bar
        percentage={state.progress}
        label={`Voortgang naar ${next ? next.name : 'de volgende bonus'}`}
        track="#36575A"
      />

      <Stack
        direction="row"
        justifyContent="space-between"
        spacing={2}
        sx={{ mt: 1.25, fontSize: 13 }}
      >
        <Box component="span" sx={{ color: '#C9D6D5' }}>
          Nog {euro(state.goal - total)} tot {next ? next.name : 'de volgende bonus'}
        </Box>
        <strong>{Math.floor(state.progress)}%</strong>
      </Stack>

      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        spacing={1.5}
        alignItems="center"
        justifyContent="space-between"
        sx={{ mt: 2 }}
      >
        <Typography sx={{ fontSize: 13, color: '#C9D6D5' }}>
          {bonus.label}{' '}
          <Box component="strong" sx={{ ml: 0.5, fontSize: 17, color: '#FFFFFF' }}>
            {euro(bonus.cents, true)}
          </Box>
        </Typography>
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.5}>
          {action && (
            <Button
              onClick={action.onClick}
              sx={{
                px: 2,
                minHeight: 40,
                color: '#17282E',
                bgcolor: '#7FE3B4',
                '&:hover': { bgcolor: '#A4EECB' },
              }}
            >
              {action.label}
            </Button>
          )}
          <Button onClick={() => show('spaarregels')} sx={{ minHeight: 40, color: '#FFFFFF' }}>
            Spaarregels
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}

// ----------------------------------------------------------------------

function BonusLevels({ rules, total }: { rules: TurnoverRules; total: number }) {
  const { levels, at } = ladder(rules);
  const reached = Math.min(at(total).reached, levels.length);
  const last = levels[levels.length - 1];

  return (
    <Panel title="Bonus per niveau">
      <Box
        component="ul"
        sx={{
          m: 0,
          p: 0,
          listStyle: 'none',
          gap: { xs: 0.75, sm: 1 },
          display: 'grid',
          gridTemplateColumns: `repeat(${levels.length}, minmax(0, 1fr))`,
        }}
      >
        {levels.map((level, index) => {
          const current = index === reached - 1;
          return (
            <Box
              component="li"
              key={level.name}
              aria-current={current ? 'step' : undefined}
              sx={(theme) => ({
                py: 1.5,
                px: 0.5,
                borderRadius: '8px',
                textAlign: 'center',
                bgcolor: current ? tone(theme).panel : 'transparent',
                border: `1px solid ${current ? tone(theme).panelLine : tone(theme).line}`,
              })}
            >
              <Box
                aria-hidden
                sx={{
                  mx: 'auto',
                  width: 26,
                  height: 26,
                  display: 'grid',
                  borderRadius: '50%',
                  placeItems: 'center',
                  bgcolor: level.color,
                  border: `3px solid ${alpha('#FFFFFF', 0.45)}`,
                  boxShadow: '0 1px 3px rgba(23, 40, 46, 0.25)',
                  '& svg': { fontSize: 15, color: '#FFFFFF' },
                }}
              >
                {index < reached && <CheckIcon />}
              </Box>
              <Typography sx={{ mt: 0.75, fontSize: 13, fontWeight: 600 }}>{level.name}</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                {euro(level.from, true)}
              </Typography>
              <Typography
                sx={{
                  fontWeight: 700,
                  fontSize: { xs: 12, sm: 14 },
                  color: (theme) => tone(theme).mintText,
                }}
              >
                {percent(level.rate)} · {euro(level.discount_cents, true)}
              </Typography>
            </Box>
          );
        })}
      </Box>
      <Typography sx={{ mt: 1.5, fontSize: 13, color: 'text.secondary' }}>
        De bonussen tellen bij elkaar op; na{' '}
        {last.name} geeft elke volgende {euro(rules.threshold_cents, true)} opnieuw{' '}
        {percent(last.rate)}. Voorwaarde: elke factuur van de ronde is uiterlijk op de vervaldatum
        betaald. Alle bedragen excl. btw.
      </Typography>
    </Panel>
  );
}

// ----------------------------------------------------------------------

const UNIT: Record<string, string> = {
  piece: 'Stuk',
  package: 'Pak',
  box: 'Doos',
  pallet_layer: 'Palletlaag',
  pallet_full: 'Pallet',
  zak: 'Zak',
  rol: 'Rol',
  set: 'Set',
};

const imageUrl = (image: string) =>
  /^https?:/.test(image) ? image : `${IMAGE_FOLDER_PATH}${image}`;

// On a phone the button goes under the price.
const actionSx = {
  justifySelf: 'end',
  gridRow: { xs: 2, sm: 'auto' },
  gridColumn: { xs: '3', sm: 'auto' },
};

function ProductRow({ product, customerId }: { product: CrmProduct; customerId: number }) {
  const again = `${paths.dashboard.order.new}?customer=${customerId}&product=${
    product.id
  }&ean=${encodeURIComponent(product.ean)}`;
  const pack = [
    UNIT[product.unit] ?? product.unit,
    product.pieces > 1 && `${product.pieces} stuks`,
  ].filter(Boolean);

  return (
    <Box
      component="li"
      sx={(theme) => ({
        py: 1.5,
        gap: { xs: 1, sm: 2 },
        display: 'grid',
        alignItems: 'center',
        borderTop: `1px solid ${tone(theme).line}`,
        gridTemplateColumns: {
          xs: '44px minmax(0, 1fr) auto',
          sm: '44px minmax(0, 1fr) 100px 84px auto',
        },
      })}
    >
      <Avatar
        variant="rounded"
        alt=""
        src={product.image ? imageUrl(product.image) : undefined}
        imgProps={{ loading: 'lazy' }}
        sx={(theme) => ({
          width: 44,
          height: 44,
          bgcolor: tone(theme).head,
          color: 'text.disabled',
          '& img': { objectFit: 'contain' },
        })}
      >
        <ImageIcon />
      </Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}>
          {product.title}
        </Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{pack.join(' · ')}</Typography>
      </Box>
      <Box sx={{ gridColumn: { xs: '2', sm: 'auto' }, gridRow: { xs: 2, sm: 'auto' } }}>
        <Typography sx={{ fontSize: 14 }}>{product.orders}× besteld</Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{nlDate(product.last)}</Typography>
      </Box>
      <Typography
        sx={{
          fontSize: 14,
          fontWeight: 700,
          textAlign: 'right',
          whiteSpace: 'nowrap',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {euro(product.price_cents)}
      </Typography>
      {product.available && product.ean ? (
        <Button
          component={RouterLink}
          href={again}
          size="small"
          variant="outlined"
          color="inherit"
          aria-label={`Bestel ${product.title} opnieuw`}
          sx={{ ...actionSx, whiteSpace: 'nowrap' }}
        >
          Bestel opnieuw
        </Button>
      ) : (
        <Typography sx={{ ...actionSx, fontSize: 13, color: 'text.secondary' }}>
          Niet meer te koop
        </Typography>
      )}
    </Box>
  );
}

export function OftenOrdered({ crm }: { crm: CrmDetail }) {
  const { products } = crm;
  return (
    <Panel title="Vaak besteld">
      {products.length ? (
        <>
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {products.map((product) => (
              <ProductRow key={product.id} product={product} customerId={crm.customer.id} />
            ))}
          </Box>
          <Typography sx={{ mt: 1, fontSize: 13, color: 'text.secondary' }}>
            Prijs per verpakking bij de laatste bestelling, excl. btw.
          </Typography>
        </>
      ) : (
        <Empty>Deze klant heeft nog niet besteld.</Empty>
      )}
    </Panel>
  );
}

// ----------------------------------------------------------------------

function Lines({ rows }: { rows: [string, string][] }) {
  return (
    <Box component="dl" sx={{ m: 0 }}>
      {rows.map(([label, value]) => (
        <Stack
          key={label}
          direction="row"
          justifyContent="space-between"
          spacing={2}
          sx={{ py: 1.25, fontSize: 14 }}
        >
          <Box component="dt" sx={{ color: 'text.secondary' }}>
            {label}
          </Box>
          <Box component="dd" sx={{ m: 0, fontWeight: 700, textAlign: 'right' }}>
            {value}
          </Box>
        </Stack>
      ))}
    </Box>
  );
}

const CARD_PILL = {
  pending: { text: 'In afwachting', color: 'yellow' },
  active: { text: 'Actief', color: 'mint' },
  blocked: { text: 'Geblokkeerd', color: 'red' },
  cancelled: { text: 'Ingetrokken', color: 'red' },
  rejected: { text: 'Afgewezen', color: 'red' },
} as const;

function ProgramPanel({ crm, detail, show }: Omit<Props, 'action'>) {
  const { card } = detail;
  const pill = card
    ? CARD_PILL[card.status]
    : ({ text: 'Nog niet actief', color: 'yellow' } as const);
  const contracts = detail.contracts.filter((contract) => contract.kind === 'klantkaart');
  const signed = contracts.some((contract) => contract.status === 'signed');

  return (
    <Panel
      title="Partnerprogramma"
      action={<Pill color={pill.color}>{pill.text}</Pill>}
      sx={(theme) => ({ bgcolor: tone(theme).panel, borderColor: tone(theme).panelLine })}
    >
      <Typography sx={{ mb: 1, fontSize: 14 }}>
        Geen minimale jaarafname. Bij elke volle{' '}
        {euro(crm.program_rules.threshold_cents, true)} kent u de bonus van dat niveau toe.
      </Typography>
      <Lines
        rows={[
          ['Overeenkomst', signed ? 'Akkoord gegeven' : 'Nog te tekenen'],
          ['Incassomachtiging', crm.customer.direct_debit ? 'Geregeld' : 'Nog te regelen'],
          ['Jaarafsluiting', '31 december'],
        ]}
      />
      <Button
        variant="contained"
        color="primary"
        onClick={() => show('kaart')}
        sx={{ mt: 1.5, minHeight: 40 }}
      >
        {card?.status === 'active' && signed ? 'Kaart beheren' : 'Aanmelden & tekenen'}
      </Button>
    </Panel>
  );
}

export default function ProgramOverview({ crm, detail, action, show }: Props) {
  return (
    <Columns
      main={
        <>
          <Progress crm={crm} action={action} show={show} />
          <BonusLevels rules={crm.program_rules} total={crm.program.total_cents} />
        </>
      }
      aside={
        <>
          <ProgramPanel crm={crm} detail={detail} show={show} />
          {/* The rule of the checkout: orders/pricing.py in the backend. */}
          <Panel title="Zakelijke levering">
            <Typography sx={{ fontSize: 14 }}>
              Gratis bezorging bij een order boven € 40 excl. btw, tot 15 kg en 60 liter.
            </Typography>
          </Panel>
        </>
      }
    />
  );
}
