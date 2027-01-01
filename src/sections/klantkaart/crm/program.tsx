import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/Check';
import ImageIcon from '@mui/icons-material/ImageOutlined';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { IMAGE_FOLDER_PATH } from 'src/config-global';

import { tone } from './theme';
import { euro, nlDate } from '../constants';
import { Pill, Empty, Panel, Columns } from './ui';
import { Program, CrmDetail, CrmProduct, CustomerDetail } from '../types';

// ----------------------------------------------------------------------

/** Where the customer stands: the checkpoints passed and the one that comes next. */
export function standing(program: Program) {
  const { checkpoints, total_cents: total, max_cents: max } = program;
  const min = program.min_cents ?? 0;
  const passed = checkpoints.filter((mark) => mark.state !== 'open');
  return {
    // The bar shows only a stretch of the checkpoints: the count of the whole
    // year comes with the answer.
    passed: program.passed ?? passed.length,
    awarded: checkpoints.filter((mark) => mark.state === 'awarded').length,
    /** Bonus of every checkpoint passed, awarded or not yet. */
    bonus: program.earned_cents ?? passed.reduce((sum, mark) => sum + mark.bonus_cents, 0),
    /** The part of it that still has to be awarded. */
    waiting:
      program.waiting_cents ??
      passed
        .filter((mark) => mark.state === 'reached')
        .reduce((sum, mark) => sum + mark.bonus_cents, 0),
    next: checkpoints.find((mark) => mark.state === 'open') ?? null,
    progress: max > min ? Math.max(0, Math.min(100, ((total - min) / (max - min)) * 100)) : 0,
    /** How far the stretch to the next checkpoint is done. */
    toNext: program.step_cents
      ? Math.max(0, Math.min(100, ((total % program.step_cents) / program.step_cents) * 100))
      : null,
  };
}

/** "€ 15k": the amounts under the bar have little room. */
const short = (cents: number, step = 0) =>
  // Small steps (a consumer's 250, 500, 750, 1.000) are all written out the same way.
  cents % 100000 === 0 && !(step > 0 && step < 100000)
    ? `${cents / 100000}k`
    : euro(cents, true).replace('€', '').trim();

const STATE = {
  awarded: 'bonus toegekend',
  reached: 'bereikt, bonus volgt',
  open: 'nog niet bereikt',
} as const;

/** The year on one bar: the checkpoints around where the customer stands. */
export function CheckpointBar({ program, dark }: { program: Program; dark?: boolean }) {
  const { checkpoints, max_cents: max } = program;
  const min = program.min_cents ?? 0;
  const { progress, next } = standing(program);
  const at = (cents: number) =>
    `${max > min ? Math.max(0, Math.min(100, ((cents - min) / (max - min)) * 100)) : 0}%`;

  return (
    <Box sx={{ pb: 3.25 }}>
      <Box
        role="progressbar"
        aria-label={
          next
            ? `Omzet op weg naar het checkpoint van ${euro(next.at_cents, true)}`
            : 'Omzet van dit jaar, alle checkpoints bereikt'
        }
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        sx={(theme) => ({
          height: 12,
          borderRadius: 99,
          position: 'relative',
          bgcolor: dark ? '#36575A' : tone(theme).barPrevious,
        })}
      >
        <Box
          sx={{
            height: 1,
            borderRadius: 99,
            width: `${progress}%`,
            minWidth: progress > 0 ? 12 : 0,
            transition: 'width 400ms cubic-bezier(0.22, 1, 0.36, 1)',
            background: 'linear-gradient(90deg, #3FA282, #8EE5BC)',
            '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
          }}
        />
      </Box>

      <Box
        component="ol"
        aria-label="Checkpoints"
        sx={{ m: 0, p: 0, height: 0, listStyle: 'none', position: 'relative' }}
      >
        {checkpoints.map((mark) => {
          const passed = mark.state !== 'open';
          return (
            <Box
              component="li"
              key={mark.at_cents}
              aria-label={`${euro(mark.at_cents, true)}: ${euro(mark.bonus_cents, true)} bonus, ${
                STATE[mark.state]
              }`}
              sx={{
                top: -15,
                width: 0,
                display: 'flex',
                position: 'absolute',
                alignItems: 'center',
                flexDirection: 'column',
                left: at(mark.at_cents),
              }}
            >
              <Box
                aria-hidden
                sx={(theme) => {
                  const ground = dark ? '#1B3436' : theme.palette.background.paper;
                  const ink = dark ? '#8EE5BC' : tone(theme).bar;
                  const rest = dark ? '#6F8E8E' : theme.palette.grey[500];
                  return {
                    width: 18,
                    height: 18,
                    flexShrink: 0,
                    display: 'grid',
                    borderRadius: '50%',
                    placeItems: 'center',
                    border: `2px solid ${passed ? ink : rest}`,
                    bgcolor: mark.state === 'awarded' ? ink : ground,
                    '& svg': { fontSize: 13, color: ground },
                    // Reached and waiting for its bonus: a dot instead of the tick.
                    ...(mark.state === 'reached' && {
                      boxShadow: `inset 0 0 0 3px ${ground}, inset 0 0 0 9px ${ink}`,
                    }),
                  };
                }}
              >
                {mark.state === 'awarded' && <CheckIcon />}
              </Box>
              <Box
                aria-hidden
                component="span"
                sx={{
                  mt: 0.5,
                  fontSize: 12,
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                  fontVariantNumeric: 'tabular-nums',
                  fontWeight: passed ? 700 : 400,
                  color: dark ? '#C9D6D5' : 'text.secondary',
                }}
              >
                {short(mark.at_cents, program.step_cents)}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

/** "3 checkpoints": how many were passed this year; there is no last one to count towards. */
export const checkpointCount = (passed: number) =>
  `${passed} ${passed === 1 ? 'checkpoint' : 'checkpoints'} bereikt`;

const nextText = (program: Program) => {
  const { next } = standing(program);
  if (next) {
    return `Nog ${euro(
      Math.max(0, next.at_cents - program.total_cents)
    )} tot het checkpoint van ${euro(next.at_cents, true)}`;
  }
  return 'Alle checkpoints van dit jaar bereikt';
};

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

/** The small bar on the first tab. */
export function ProgramSummary({ crm, onOpen }: { crm: CrmDetail; onOpen: VoidFunction }) {
  const { program } = crm;
  const { passed } = standing(program);

  return (
    <Panel
      title="Partnerprogramma"
      action={
        <Button size="small" color="primary" onClick={onOpen} sx={{ mr: -1 }}>
          Bonus bekijken →
        </Button>
      }
    >
      <Box sx={{ px: 1 }}>
        <CheckpointBar program={program} />
      </Box>
      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        columnGap={2}
        rowGap={0.5}
        justifyContent="space-between"
        sx={{ mt: 1, fontSize: 13, color: 'text.secondary' }}
      >
        <span>
          <Box component="strong" sx={{ color: 'text.primary' }}>
            {checkpointCount(passed)}
          </Box>{' '}
          · {nextText(program).replace(/^Nog/, 'nog').replace(/^Alle/, 'alle')}
        </span>
        <span>
          {program.counts
            ? `Meetellende omzet ${euro(program.total_cents)}`
            : 'Kaart niet actief: er telt geen omzet mee'}
        </span>
      </Stack>
    </Panel>
  );
}

function Progress({ crm, action, show }: Omit<Props, 'detail'>) {
  const { program } = crm;
  const { passed, bonus, waiting, progress, toNext } = standing(program);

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
          {checkpointCount(passed)}
        </Box>
        <Typography sx={{ fontSize: 13, color: '#C9D6D5' }}>
          1 jan – 31 dec {program.year}
        </Typography>
      </Stack>

      <Typography sx={{ mt: 1.25, fontSize: 13, color: '#C9D6D5' }}>
        {program.counts
          ? 'Meetellende omzet excl. btw'
          : 'De kaart is niet actief: er telt geen omzet mee'}
      </Typography>

      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="baseline"
        columnGap={1}
        sx={{ mt: 0.5, mb: 2.5 }}
      >
        <Typography
          component="p"
          sx={{
            fontWeight: 700,
            lineHeight: 1.3,
            fontSize: { xs: 24, sm: 30 },
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {euro(program.total_cents)}
        </Typography>
        {standing(program).next && (
          <Typography component="span" sx={{ fontSize: 13, color: '#C9D6D5' }}>
            volgend checkpoint {euro(standing(program).next?.at_cents ?? 0, true)}
          </Typography>
        )}
      </Stack>

      <Box sx={{ px: 1 }}>
        <CheckpointBar program={program} dark />
      </Box>

      <Stack
        direction="row"
        justifyContent="space-between"
        spacing={2}
        sx={{ mt: 1, fontSize: 13 }}
      >
        <Box component="span" sx={{ color: '#C9D6D5' }}>
          {nextText(program)}
        </Box>
        <strong>{Math.floor(toNext ?? progress)}%</strong>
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
          Bonus dit jaar{' '}
          <Box component="strong" sx={{ mx: 0.5, fontSize: 17, color: '#FFFFFF' }}>
            {euro(bonus, true)}
          </Box>
          {waiting > 0 && `waarvan ${euro(waiting, true)} nog toe te kennen`}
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

const MARK_PILL = {
  awarded: { text: 'Toegekend', color: 'mint' },
  reached: { text: 'Bereikt', color: 'yellow' },
  open: { text: 'Open', color: 'grey' },
} as const;

function Checkpoints({ program }: { program: Program }) {
  return (
    <Panel title="Bonus per checkpoint">
      <Box
        component="ul"
        sx={{
          m: 0,
          p: 0,
          gap: 1,
          display: 'grid',
          listStyle: 'none',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(3, minmax(0, 1fr))',
            lg: `repeat(${Math.min(program.checkpoints.length, 6)}, minmax(0, 1fr))`,
          },
        }}
      >
        {program.checkpoints.map((mark) => (
          <Box
            component="li"
            key={mark.at_cents}
            sx={(theme) => ({
              py: 1.5,
              px: 0.5,
              borderRadius: '8px',
              textAlign: 'center',
              bgcolor: mark.state === 'open' ? 'transparent' : tone(theme).panel,
              border: `1px solid ${
                mark.state === 'open' ? tone(theme).line : tone(theme).panelLine
              }`,
            })}
          >
            <Typography sx={{ fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {euro(mark.at_cents, true)}
            </Typography>
            <Typography sx={{ mb: 0.75, fontSize: 13, color: 'text.secondary' }}>
              {euro(mark.bonus_cents, true)} bonus
            </Typography>
            <Pill color={MARK_PILL[mark.state].color}>{MARK_PILL[mark.state].text}</Pill>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: 1.5, fontSize: 13, color: 'text.secondary' }}>
        De omzet loopt per kalenderjaar en heeft geen maximum
        {program.step_cents
          ? `: na elke ${euro(program.step_cents, true)} volgt een checkpoint`
          : ''}
        .{' '}
        {program.automatic
          ? 'De bonus wordt vanzelf bijgeschreven zodra de bestellingen zijn betaald.'
          : 'Voorwaarde voor elke bonus: de facturen zijn uiterlijk op de vervaldatum betaald.'}{' '}
        Een bestelling waarbij bonustegoed is gebruikt, telt niet mee. Alle bedragen excl. btw.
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
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          {nlDate(product.last)}
        </Typography>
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
  const pill = card ? CARD_PILL[card.status] : ({ text: 'Geen kaart', color: 'yellow' } as const);
  const rules = crm.program_rules;
  const table = rules.table ?? [];

  return (
    <Panel
      title="Partnerprogramma"
      action={<Pill color={pill.color}>{pill.text}</Pill>}
      sx={(theme) => ({ bgcolor: tone(theme).panel, borderColor: tone(theme).panelLine })}
    >
      <Typography sx={{ mb: 1, fontSize: 14 }}>
        Elke klant heeft vanzelf een klantkaart, zonder aanvraag.{' '}
        {rules.automatic
          ? 'Deze klant is particulier: de bonus komt vanzelf op het tegoed zodra de bestellingen zijn betaald.'
          : 'Bij elk checkpoint kent u de bonus toe als creditfactuur.'}
      </Typography>
      <Lines
        rows={[
          ['Kaart actief sinds', nlDate(card?.active_since) || 'Niet actief'],
          ...table
            .filter((row, index) => index === 0 || row.bonus_cents !== table[index - 1].bonus_cents)
            .map((row, index, shown): [string, string] => [
              // The last amount goes on for every checkpoint after it.
              // eslint-disable-next-line no-nested-ternary
              index < shown.length - 1
                ? `Bij ${euro(row.at_cents, true)}`
                : shown.length > 1
                  ? `Vanaf ${euro(row.at_cents, true)}, elke ${euro(rules.step_cents ?? 0, true)}`
                  : `Bij elke ${euro(rules.step_cents ?? 0, true)} omzet`,
              `${euro(row.bonus_cents, true)} bonus`,
            ]),
          ['Maximum per jaar', 'Geen'],
          ['Jaarafsluiting', '31 december'],
        ]}
      />
      <Button
        variant="contained"
        color="primary"
        onClick={() => show('kaart')}
        sx={{ mt: 1.5, minHeight: 40 }}
      >
        Kaart beheren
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
          <Checkpoints program={crm.program} />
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
