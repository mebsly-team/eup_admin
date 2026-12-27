import { useState } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import { alpha } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/Check';
import ButtonBase from '@mui/material/ButtonBase';
import EditIcon from '@mui/icons-material/EditOutlined';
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

const COUNTRY: Record<string, string> = {
  nl: 'Nederland',
  netherlands: 'Nederland',
  be: 'België',
  belgium: 'België',
  de: 'Duitsland',
  germany: 'Duitsland',
  fr: 'Frankrijk',
  france: 'Frankrijk',
};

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

type Props = {
  crm: CrmDetail;
  detail: CustomerDetail;
  /** The next step for this card, if there is one. */
  action: ProgramAction | null;
  goTo: (tab: string) => void;
};

/** Turnover that counts: this year's rounds, or what it would be without a card. */
export function programTotal(crm: CrmDetail, detail: CustomerDetail) {
  const counts = detail.card?.status === 'active' || detail.card?.status === 'blocked';
  const { year } = crm.turnover;
  const total = counts
    ? (detail.turnover?.cycles ?? [])
        .filter((cycle) => cycle.year === year)
        .reduce((sum, cycle) => sum + cycle.balance_cents, 0)
    : crm.turnover.to_date_cents;
  return { counts, total, year };
}

function Progress({
  crm,
  detail,
  action,
  goTo,
  test,
  onTest,
}: Props & { test: number | null; onTest: (cents: number | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState('');
  const { counts, total, year } = programTotal(crm, detail);
  const { levels, at } = ladder(crm.program_rules);
  const amount = test ?? total;
  const state = at(amount);
  const level = levels[Math.min(state.reached, levels.length) - 1];
  const next = levels[state.reached];

  let label = 'Meetellende omzet excl. btw';
  if (test !== null) label = 'Testbedrag excl. btw, er wordt niets opgeslagen';
  else if (!counts) label = `Omzet ${year} excl. btw, telt pas mee zodra de kaart actief is`;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    // Dutch notation: a dot groups thousands, a comma starts the cents.
    const value = Number(input.replace(/[€\s.]/g, '').replace(',', '.'));
    if (!input.trim() || !Number.isFinite(value) || value < 0) return;
    onTest(Math.round(value * 100));
    setEditing(false);
  };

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

      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        spacing={1}
        alignItems="center"
        justifyContent="space-between"
        sx={{ my: 1, minHeight: 48 }}
      >
        {editing ? (
          <Stack component="form" direction="row" spacing={1} onSubmit={submit}>
            <TextField
              autoFocus
              size="small"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="30.000"
              inputProps={{ inputMode: 'decimal', 'aria-label': 'Testbedrag in euro' }}
              sx={{
                width: 150,
                borderRadius: 1,
                bgcolor: '#FFFFFF',
                '& input': { color: '#17282E' },
              }}
            />
            <Button type="submit" sx={{ color: '#17282E', bgcolor: '#7FE3B4' }}>
              Testen
            </Button>
          </Stack>
        ) : (
          <Typography
            component="p"
            sx={{
              fontWeight: 700,
              lineHeight: 1.3,
              fontSize: { xs: 24, sm: 30 },
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {euro(amount)}
          </Typography>
        )}
        <Button
          size="small"
          startIcon={test === null ? <EditIcon /> : undefined}
          onClick={() => {
            if (test === null) setEditing(!editing);
            else {
              onTest(null);
              setEditing(false);
            }
          }}
          sx={{ color: '#A9EBCF' }}
        >
          {test !== null && 'Terug naar echte omzet'}
          {test === null && (editing ? 'Annuleren' : 'Bedrag testen')}
        </Button>
      </Stack>

      <Box
        role="progressbar"
        aria-label={`Voortgang naar ${next ? next.name : 'de volgende bonus'}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(state.progress)}
        sx={{ height: 12, borderRadius: 99, bgcolor: '#36575A', position: 'relative' }}
      >
        <Box
          sx={{
            height: 1,
            minWidth: 12,
            borderRadius: 99,
            position: 'relative',
            width: `${state.progress}%`,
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

      <Stack
        direction="row"
        justifyContent="space-between"
        spacing={2}
        sx={{ mt: 1.25, fontSize: 13 }}
      >
        <Box component="span" sx={{ color: '#C9D6D5' }}>
          Nog {euro(state.goal - amount)} tot {next ? next.name : 'de volgende bonus'}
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
          {state.reached > 0
            ? `${counts && test === null ? 'Bereikte bonus' : 'Voorbeeldbonus'} `
            : `Bonus bij ${next.name} `}
          <Box component="strong" sx={{ ml: 0.5, fontSize: 17, color: '#FFFFFF' }}>
            {euro(state.reached > 0 ? state.bonus : state.nextBonus, true)}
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
          <Button onClick={() => goTo('omzet')} sx={{ minHeight: 40, color: '#FFFFFF' }}>
            Spaarregels
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}

// ----------------------------------------------------------------------

function BonusLevels({
  rules,
  amount,
  onTest,
}: {
  rules: TurnoverRules;
  amount: number;
  onTest: (cents: number) => void;
}) {
  const { levels, at } = ladder(rules);
  const reached = Math.min(at(amount).reached, levels.length);
  const last = levels[levels.length - 1];

  return (
    <Panel title="Bonus per niveau">
      <Box
        sx={{
          gap: { xs: 0.75, sm: 1 },
          display: 'grid',
          gridTemplateColumns: `repeat(${levels.length}, minmax(0, 1fr))`,
        }}
      >
        {levels.map((level, index) => {
          const current = index === reached - 1;
          return (
            <ButtonBase
              key={level.name}
              aria-pressed={current}
              onClick={() => onTest(level.from)}
              sx={(theme) => ({
                py: 1.5,
                px: 0.5,
                display: 'block',
                borderRadius: '8px',
                textAlign: 'center',
                fontFamily: 'inherit',
                bgcolor: current ? tone(theme).panel : 'transparent',
                border: `1px solid ${current ? tone(theme).panelLine : tone(theme).line}`,
                '&:hover, &:focus-visible': { borderColor: 'primary.main' },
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
            </ButtonBase>
          );
        })}
      </Box>
      <Typography sx={{ mt: 1.5, fontSize: 13, color: 'text.secondary' }}>
        Klik op een niveau om het drempelbedrag te testen. De bonussen tellen bij elkaar op; na{' '}
        {last.name} geeft elke volgende {euro(rules.threshold_cents, true)} opnieuw{' '}
        {percent(last.rate)}. Voorwaarde: elke factuur van de ronde is binnen {rules.payment_days} dagen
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

export function OftenOrdered({
  crm,
  limit,
  onAll,
}: {
  crm: CrmDetail;
  limit?: number;
  onAll?: VoidFunction;
}) {
  const products = crm.products.slice(0, limit);
  return (
    <Panel
      title="Vaak besteld"
      action={
        onAll &&
        crm.products.length > products.length && (
          <Button size="small" color="primary" onClick={onAll} sx={{ mr: -1 }}>
            Alle producten →
          </Button>
        )
      }
    >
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

function Lines({ rows, ruled }: { rows: [string, string][]; ruled?: boolean }) {
  return (
    <Box component="dl" sx={{ m: 0 }}>
      {rows.map(([label, value]) => (
        <Stack
          key={label}
          direction="row"
          justifyContent="space-between"
          spacing={2}
          sx={(theme) => ({
            py: 1.25,
            fontSize: 14,
            ...(ruled && {
              borderBottom: `1px solid ${tone(theme).line}`,
              '&:first-of-type': { pt: 0 },
              '&:last-of-type': { pb: 0, borderBottom: 0 },
            }),
          })}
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

function ProgramPanel({ crm, detail, goTo }: Omit<Props, 'action'>) {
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
        onClick={() => goTo('aanmelden')}
        sx={{ mt: 1.5, minHeight: 40 }}
      >
        {card?.status === 'active' && signed ? 'Kaart beheren' : 'Aanmelden & tekenen'}
      </Button>
    </Panel>
  );
}

export default function ProgramOverview(props: Props) {
  const { crm, detail, goTo } = props;
  const [test, setTest] = useState<number | null>(null);
  const { total } = programTotal(crm, detail);
  const country = crm.customer.address?.country ?? '';

  return (
    <Columns
      main={
        <>
          <Progress {...props} test={test} onTest={setTest} />
          <BonusLevels rules={crm.program_rules} amount={test ?? total} onTest={setTest} />
          <OftenOrdered crm={crm} limit={3} onAll={() => goTo('producten')} />
        </>
      }
      aside={
        <>
          <ProgramPanel crm={crm} detail={detail} goTo={goTo} />
          {/* The rule of the checkout: orders/pricing.py in the backend. */}
          <Panel title="Zakelijke levering">
            <Typography sx={{ fontSize: 14 }}>
              Gratis bezorging bij een order boven € 40 excl. btw, tot 15 kg en 60 liter.
            </Typography>
          </Panel>
          <Panel title="Klantgegevens">
            <Lines
              ruled
              rows={[
                ['Klantgroep', detail.customer.segment === 'b2c' ? 'Particulier' : 'Zakelijk'],
                ['Land', COUNTRY[country.toLowerCase()] ?? (country || 'Niet ingevuld')],
                ['Automatische incasso', crm.customer.direct_debit ? 'Ja' : 'Nee'],
              ]}
            />
          </Panel>
        </>
      }
    />
  );
}
