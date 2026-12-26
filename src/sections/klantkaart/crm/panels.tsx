import { useState } from 'react';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';
import ClockIcon from '@mui/icons-material/Schedule';
import MailIcon from '@mui/icons-material/MailOutline';
import PhoneIcon from '@mui/icons-material/PhoneOutlined';
import PlaceIcon from '@mui/icons-material/PlaceOutlined';
import PersonIcon from '@mui/icons-material/PersonOutline';
import BagIcon from '@mui/icons-material/LocalMallOutlined';
import ChartIcon from '@mui/icons-material/BarChartOutlined';
import ReceiptIcon from '@mui/icons-material/ReceiptOutlined';
import CalendarIcon from '@mui/icons-material/CalendarTodayOutlined';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useSnackbar } from 'src/components/snackbar';

import { tone } from './theme';
import { nlDate } from '../constants';
import { CrmDetail, CrmProfit } from '../types';
import { fetchProfit, errorMessage, finishFollowUp } from '../api';
import { Pill, Empty, Pairs, Panel, NoWrap, RowLink, DataTable, EditButton } from './ui';
import {
  money,
  plural,
  SEGMENT,
  ACTIVITY,
  daysText,
  numericDate,
  ORDER_STATUS,
  languageLabel,
} from './format';

// ----------------------------------------------------------------------

export type Open = (dialog: 'profile' | 'contact' | 'details' | 'note' | 'follow-up') => void;

type Props = { data: CrmDetail };

const joined = (...parts: (string | undefined | null)[]) => parts.filter(Boolean).join(' · ');

const change = (now: number, before: number) =>
  `${now >= before ? '+' : ''}${(((now - before) / before) * 100).toFixed(1).replace('.', ',')}%`;

// ----------------------------------------------------------------------

function Kpi({
  label,
  value,
  note,
  icon,
  color,
}: {
  label: string;
  value: string;
  note: React.ReactNode;
  icon: React.ReactNode;
  color: 'mint' | 'red' | 'yellow';
}) {
  return (
    <Panel sx={{ minWidth: 0 }}>
      <Stack direction="row" justifyContent="space-between" spacing={1}>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{label}</Typography>
        <Box
          aria-hidden
          sx={(theme) => ({
            width: 32,
            height: 32,
            flexShrink: 0,
            mt: -0.5,
            borderRadius: '10px',
            display: 'grid',
            placeItems: 'center',
            '& svg': { fontSize: 18 },
            bgcolor: tone(theme)[color],
            color: tone(theme)[`${color}Text`],
          })}
        >
          {icon}
        </Box>
      </Stack>
      <Typography
        sx={{ fontSize: { xs: 19, sm: 22 }, fontWeight: 700, lineHeight: 1.3, fontVariantNumeric: 'tabular-nums' }}
      >
        {value}
      </Typography>
      <Typography component="div" sx={{ mt: 0.75, fontSize: 13, color: 'text.secondary' }}>
        {note}
      </Typography>
    </Panel>
  );
}

function Colored({ color, children }: { color: 'mint' | 'red'; children: React.ReactNode }) {
  return (
    <Box
      component="span"
      sx={{ fontWeight: 700, color: (theme) => tone(theme)[`${color}Text`] }}
    >
      {children}
    </Box>
  );
}

export function Kpis({ data }: Props) {
  const { turnover, ordering, outstanding } = data;
  const before = turnover.previous_to_date_cents;
  const { last } = ordering;

  return (
    <Box
      sx={{
        gap: 1.5,
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          md: 'repeat(4, minmax(0, 1fr))',
        },
      }}
    >
      <Kpi
        label={`Omzet ${turnover.year}`}
        value={money(turnover.to_date_cents)}
        icon={<ChartIcon />}
        color="mint"
        note={
          before > 0 ? (
            <>
              <Colored color={turnover.to_date_cents >= before ? 'mint' : 'red'}>
                {change(turnover.to_date_cents, before)}
              </Colored>{' '}
              vs. {turnover.year - 1}
            </>
          ) : (
            `Geen omzet in ${turnover.year - 1} t/m vandaag`
          )
        }
      />
      <Kpi
        label="Laatste bestelling"
        value={last ? daysText(last.days) : 'Geen'}
        icon={<BagIcon />}
        color="mint"
        note={last ? `${nlDate(last.date)} · ${money(last.amount_cents)}` : 'Nog niet besteld'}
      />
      <Kpi
        label="Openstaand"
        value={money(outstanding.open_cents)}
        icon={<ReceiptIcon />}
        color="red"
        note={
          <>
            {outstanding.late_cents > 0 ? (
              <Colored color="red">{money(outstanding.late_cents)} over tijd</Colored>
            ) : (
              'Niets over tijd'
            )}
            {outstanding.credit_cents > 0 && ` · ${money(outstanding.credit_cents)} credit`}
          </>
        }
      />
      <Kpi
        label="Bestelfrequentie"
        value={ordering.frequency_days === null ? 'Onbekend' : daysText(ordering.frequency_days)}
        icon={<ClockIcon />}
        color="yellow"
        note={
          ordering.frequency_days === null
            ? 'Te weinig bestellingen'
            : `Gemiddeld · ${
                ordering.frequency_period === 'year' ? turnover.year : 'laatste 12 maanden'
              }`
        }
      />
    </Box>
  );
}

// ----------------------------------------------------------------------

const FIRST_ROWS = 25;

export function OrdersPanel({
  data,
  title,
  limit,
  action,
}: Props & { title: string; limit?: number; action?: React.ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = data.orders.slice(0, limit ?? (all ? undefined : FIRST_ROWS));

  return (
    <Panel title={title} action={action}>
      {shown.length ? (
        <DataTable
          label={title}
          columns={[
            { label: 'Bestelling' },
            { label: 'Datum' },
            { label: 'Status' },
            { label: 'Bedrag excl. btw', align: 'right' },
          ]}
          rows={shown.map((order) => ({
            key: order.id,
            cells: [
              <RowLink key="id" href={paths.dashboard.order.details(String(order.id))}>
                #{order.id}
              </RowLink>,
              <NoWrap key="date">{nlDate(order.date)}</NoWrap>,
              <Pill key="status" color={ORDER_STATUS[order.status]?.tone ?? 'grey'}>
                {ORDER_STATUS[order.status]?.label ?? order.status}
              </Pill>,
              money(order.amount_cents),
            ],
          }))}
        />
      ) : (
        <Empty>Deze klant heeft nog niet besteld.</Empty>
      )}
      {!limit && !all && data.orders.length > FIRST_ROWS && (
        <Button size="small" color="primary" onClick={() => setAll(true)} sx={{ mt: 1 }}>
          Alle {data.orders.length} bestellingen tonen
        </Button>
      )}
    </Panel>
  );
}

export function OrderBehaviour({ data }: Props) {
  const { ordering, turnover } = data;
  const { last, frequency_days: frequency } = ordering;

  let next = 'Nog niet te voorspellen';
  if (last && frequency !== null) {
    const late = last.days - frequency;
    if (late > 0) next = `${daysText(late)} later dan gemiddeld`;
    else next = late === 0 ? 'Vandaag verwacht' : `Verwacht over ${daysText(-late)}`;
  }

  return (
    <Panel title="Bestelgedrag">
      <Pairs
        rows={[
          [`Geplaatste orders in ${turnover.year}`, String(ordering.count_this_year)],
          [
            'Gemiddelde orderwaarde',
            ordering.average_cents === null ? 'Nog niet bekend' : money(ordering.average_cents),
          ],
          ['Volgende bestelling', next],
        ]}
      />
    </Panel>
  );
}

// ----------------------------------------------------------------------

export function InvoicesPanel({ data }: Props) {
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [all, setAll] = useState(false);
  const { outstanding } = data;
  const rows = data.invoices.filter((invoice) => !onlyOpen || invoice.status !== 'paid');
  const shown = all ? rows : rows.slice(0, FIRST_ROWS);

  return (
    <Panel
      title="Facturen"
      action={
        <Button
          size="small"
          variant={onlyOpen ? 'contained' : 'outlined'}
          color={onlyOpen ? 'primary' : 'inherit'}
          aria-pressed={onlyOpen}
          onClick={() => setOnlyOpen(!onlyOpen)}
        >
          Alleen openstaand
        </Button>
      }
    >
      {shown.length ? (
        <DataTable
          label="Facturen"
          columns={[
            { label: 'Factuur' },
            { label: 'Datum', hideOnPhone: true },
            { label: 'Vervaldatum' },
            { label: 'Status' },
            { label: 'Bedrag incl. btw', align: 'right' },
          ]}
          rows={shown.map((invoice) => ({
            key: invoice.key,
            cells: [
              <Box key="number">
                <RowLink href={paths.dashboard.order.details(String(invoice.order_id))}>
                  {invoice.number}
                </RowLink>
                {invoice.orders > 1 && (
                  <Box sx={{ fontSize: 12, color: 'text.secondary' }}>
                    Verzamelfactuur, {invoice.orders} bestellingen
                  </Box>
                )}
              </Box>,
              <NoWrap key="date">{numericDate(invoice.date)}</NoWrap>,
              <NoWrap key="due">{numericDate(invoice.due)}</NoWrap>,
              invoice.status === 'late' ? (
                <Pill color="red">{daysText(invoice.days_late)} te laat</Pill>
              ) : (
                <Pill color={invoice.status === 'open' ? 'yellow' : 'mint'}>
                  {{ open: 'Open', paid: 'Betaald', credit: 'Credit open' }[invoice.status]}
                </Pill>
              ),
              money(invoice.total_cents),
            ],
          }))}
        />
      ) : (
        <Empty>{onlyOpen ? 'Er staat niets open.' : 'Nog geen facturen.'}</Empty>
      )}
      {rows.length > shown.length && (
        <Button size="small" color="primary" onClick={() => setAll(true)} sx={{ mt: 1 }}>
          Alle {rows.length} facturen tonen
        </Button>
      )}

      <Typography sx={{ mt: 2, fontSize: 13, color: 'text.secondary' }}>
        Openstaand bedrag
      </Typography>
      <Typography sx={{ mt: 0.5, fontSize: 14 }}>
        <strong>{money(outstanding.open_cents)}</strong>
        {outstanding.late_cents > 0 && (
          <>
            {' · '}
            <Box component="span" sx={{ color: (theme) => tone(theme).redText }}>
              {money(outstanding.late_cents)} over tijd
            </Box>
          </>
        )}
        {outstanding.credit_cents > 0 && ` · ${money(outstanding.credit_cents)} credit open`}
      </Typography>
    </Panel>
  );
}

export function PaymentTerms({ data }: Props) {
  const { credit_limit_cents: limit, term_days: days } = data.customer;
  return (
    <Panel title="Betalingsafspraken">
      <Pairs
        rows={[
          ['Betaaltermijn', days ? daysText(days) : 'Direct'],
          ['Kredietlimiet', limit > 0 ? money(limit) : 'Geen limiet ingesteld'],
          [
            'Nog beschikbaar bij huidig saldo',
            limit > 0 ? money(limit - data.outstanding.open_cents) : 'Niet van toepassing',
          ],
        ]}
      />
    </Panel>
  );
}

// ----------------------------------------------------------------------

export function ProductsPanel({ data }: Props) {
  return (
    <Panel title="Meest bestelde producten">
      {data.products.length ? (
        <DataTable
          label="Meest bestelde producten"
          columns={[
            { label: 'Artikel' },
            { label: 'Orders' },
            { label: 'Laatste bestelling', align: 'right' },
          ]}
          rows={data.products.map((product) => ({
            key: product.id,
            cells: [product.title, product.orders, nlDate(product.last)],
          }))}
        />
      ) : (
        <Empty>Deze klant heeft nog niet besteld.</Empty>
      )}
    </Panel>
  );
}

/** Behind the same password as the finance details of an order. */
export function ProfitPanel({ data }: Props) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [profit, setProfit] = useState<CrmProfit | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setProfit(await fetchProfit(data.customer.id, password));
    } catch (reason) {
      setError(errorMessage(reason));
    }
    setPassword('');
    setBusy(false);
  };

  return (
    <Panel title="Winstgevendheid">
      {profit ? (
        <>
          <Pairs
            rows={[
              [`Brutowinst · ${profit.year}`, money(profit.profit_cents)],
              [
                'Brutomarge',
                profit.margin_percent === null
                  ? 'Nog geen omzet'
                  : `${String(profit.margin_percent).replace('.', ',')}%`,
              ],
            ]}
          />
          <Typography sx={{ mt: 1.5, fontSize: 13, color: 'text.secondary' }}>
            Omzet minus de huidige inkoopprijs, vóór bezorgkosten.
            {profit.items_without_cost > 0 &&
              ` Van ${plural(
                profit.items_without_cost,
                'bestelregel',
                'bestelregels'
              )} is de inkoopprijs onbekend; die tellen als € 0 inkoop.`}
          </Typography>
        </>
      ) : (
        <Stack component="form" spacing={1.5} alignItems="flex-start" onSubmit={handleSubmit}>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Vul het wachtwoord in dat ook bij de financiële details van een bestelling hoort.
          </Typography>
          <TextField
            fullWidth
            size="small"
            type="password"
            label="Wachtwoord"
            autoComplete="off"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={!!error}
            helperText={error}
          />
          <LoadingButton
            type="submit"
            size="small"
            variant="outlined"
            color="inherit"
            loading={busy}
            disabled={!password}
          >
            Winst tonen
          </LoadingButton>
        </Stack>
      )}
    </Panel>
  );
}

export function YearTotals({ data }: Props) {
  const { turnover: t, today } = data;
  const until = nlDate(today).replace(/ \d{4}$/, '');
  const difference = t.to_date_cents - t.previous_to_date_cents;
  const month = Number(today.slice(5, 7));
  const from = Math.max(0, month - 3);
  const sum = (months: number[]) => months.slice(from, month).reduce((a, b) => a + b, 0);

  return (
    <Panel title="Omzet per jaar">
      <Pairs
        rows={[
          [`${t.year} t/m ${until}`, money(t.to_date_cents)],
          [`${t.year - 1} t/m ${until}`, money(t.previous_to_date_cents)],
          ['Verschil', `${difference > 0 ? '+' : ''}${money(difference)}`],
          [
            month < 3 ? 'Sinds 1 januari, hele maanden' : 'Laatste 3 maanden',
            <Box key="months">
              {t.year} · {money(sum(t.months))}
              <br />
              {t.year - 1} · {money(sum(t.previous_months))}
            </Box>,
          ],
        ]}
      />
    </Panel>
  );
}

// ----------------------------------------------------------------------

export function FollowUpPanel({ data, open, onDone }: Props & { open: Open; onDone: VoidFunction }) {
  const { enqueueSnackbar } = useSnackbar();
  const [busy, setBusy] = useState(false);
  const action = data.follow_up;
  const late = !!action && action.due_on < data.today;

  const finish = async () => {
    setBusy(true);
    try {
      await finishFollowUp(data.customer.id);
      enqueueSnackbar('Actie afgehandeld');
      onDone();
    } catch (reason) {
      enqueueSnackbar(errorMessage(reason), { variant: 'error' });
    }
    setBusy(false);
  };

  return (
    <Panel
      title="Volgende actie"
      action={<CalendarIcon aria-hidden sx={{ fontSize: 18 }} />}
      sx={(theme) => ({ bgcolor: tone(theme).panel, borderColor: tone(theme).panelLine })}
    >
      {action ? (
        <>
          <Typography sx={{ fontSize: 14, fontWeight: 700, overflowWrap: 'anywhere' }}>
            {action.title}
          </Typography>
          <Typography sx={{ fontSize: 14 }}>
            {joined(numericDate(action.due_on), action.assignee_name)}
            {late && (
              <Box component="span" sx={{ color: (theme) => tone(theme).redText }}>
                {' '}
                · te laat
              </Box>
            )}
          </Typography>
        </>
      ) : (
        <Typography sx={{ fontSize: 14 }}>Er staat niets gepland voor deze klant.</Typography>
      )}
      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
        {action && (
          <LoadingButton variant="contained" color="primary" loading={busy} onClick={finish}>
            Afhandelen
          </LoadingButton>
        )}
        <Button
          variant={action ? 'outlined' : 'contained'}
          color={action ? 'inherit' : 'primary'}
          onClick={() => open('follow-up')}
          sx={action ? { bgcolor: 'background.paper' } : undefined}
        >
          {action ? 'Aanpassen' : 'Actie plannen'}
        </Button>
      </Stack>
    </Panel>
  );
}

export function ProfilePanel({
  data,
  open,
  onFilter,
}: Props & { open: Open; onFilter: (branch: string) => void }) {
  const { customer, activity, ordering } = data;
  const branches = customer.branch
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

  return (
    <Panel
      title="Klantprofiel"
      action={<EditButton label="Klantprofiel bewerken" onClick={() => open('profile')} />}
    >
      <Pairs
        rows={[
          [
            'Branche',
            branches.length ? (
              <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.5}>
                {branches.map((name) => (
                  <Pill key={name} color="mint">
                    {name}
                  </Pill>
                ))}
              </Stack>
            ) : null,
          ],
          ['Klantsegment', customer.crm_segment && SEGMENT[customer.crm_segment]],
          [
            'Relatiestatus · regio',
            joined(customer.is_active ? 'Actief' : 'Niet actief', customer.address?.city),
          ],
          [
            'Klantactiviteit',
            <Stack key="activity" direction="row" alignItems="center" spacing={1}>
              <Pill color={ACTIVITY[activity].tone}>{ACTIVITY[activity].label}</Pill>
              {ordering.last && <span>{daysText(ordering.last.days)} sinds de laatste order</span>}
            </Stack>,
          ],
          [
            'Accountmanager · taal',
            joined(customer.account_manager_name, languageLabel(customer.language)),
          ],
        ]}
      />
      <Button
        size="small"
        color="primary"
        onClick={() => onFilter(branches[0] ?? '')}
        sx={{ mt: 1.5, ml: -1 }}
      >
        Klanten filteren →
      </Button>
    </Panel>
  );
}

function ContactRow({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Stack
      direction="row"
      spacing={1.5}
      sx={{ '& svg': { mt: 0.25, fontSize: 18, color: 'text.secondary' } }}
    >
      {icon}
      <Box sx={{ minWidth: 0 }}>
        <Typography component="dt" sx={{ fontSize: 13, color: 'text.secondary' }}>
          {label}
        </Typography>
        <Typography component="dd" sx={{ m: 0, fontSize: 14, overflowWrap: 'anywhere' }}>
          {children || (
            <Box component="span" sx={{ color: 'text.secondary' }}>
              Niet ingevuld
            </Box>
          )}
        </Typography>
      </Box>
    </Stack>
  );
}

export function ContactPanel({ data, open }: Props & { open: Open }) {
  const { customer } = data;
  const { address } = customer;
  const phone = customer.mobile || customer.phone;
  const route =
    address &&
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      [address.street, address.zip_code, address.city, address.country].filter(Boolean).join(', ')
    )}`;

  return (
    <Panel
      title="Contact & levering"
      action={<EditButton label="Contact en levering bewerken" onClick={() => open('contact')} />}
    >
      <Stack component="dl" spacing={2} sx={{ m: 0 }}>
        <ContactRow icon={<PersonIcon aria-hidden />} label="Contactpersoon">
          {customer.contact}
        </ContactRow>
        <ContactRow icon={<PhoneIcon aria-hidden />} label={customer.mobile ? 'Mobiel' : 'Telefoon'}>
          {phone && (
            <Link href={`tel:${phone.replace(/[^\d+]/g, '')}`} color="inherit">
              {phone}
            </Link>
          )}
        </ContactRow>
        <ContactRow icon={<MailIcon aria-hidden />} label="E-mail">
          <Link href={`mailto:${customer.email}`} color="inherit">
            {customer.email}
          </Link>
        </ContactRow>
        <ContactRow icon={<PlaceIcon aria-hidden />} label="Afleveradres">
          {address && joined(address.street, joined(address.zip_code, address.city).replace(' · ', ' '))}
        </ContactRow>
        <ContactRow icon={<ClockIcon aria-hidden />} label="Bezorginstructie">
          {joined(
            customer.delivery_instruction,
            customer.days_no_delivery && `Geen levering: ${customer.days_no_delivery}`
          )}
        </ContactRow>
      </Stack>
      {route && (
        <Button
          size="small"
          color="primary"
          href={route}
          target="_blank"
          rel="noopener noreferrer"
          startIcon={<PlaceIcon />}
          sx={{ mt: 2, ml: -0.5 }}
        >
          Route bekijken
        </Button>
      )}
    </Panel>
  );
}

// ----------------------------------------------------------------------

export function DetailsPanel({ data, open }: Props & { open: Open }) {
  const { customer } = data;
  const column = (title: string, rows: [string, React.ReactNode][]) => (
    <Box sx={{ minWidth: 0 }}>
      <Typography component="h3" sx={{ mb: 1.5, fontSize: 14, fontWeight: 700 }}>
        {title}
      </Typography>
      <Pairs rows={rows} />
    </Box>
  );

  return (
    <Panel
      title="Klantgegevens"
      action={<EditButton label="Klantgegevens bewerken" onClick={() => open('details')} />}
    >
      <Box
        sx={{
          gap: 2,
          rowGap: 4,
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        {column('Account & bedrijf', [
          ['Website', customer.site_source],
          ['Bedrijfsnaam', customer.business_name],
          ['Branche', customer.branch],
          ['KvK', customer.kvk],
          ['Btw-nummer', customer.vat],
          ['Eigen website', customer.website],
          [
            'Klantpercentage',
            customer.customer_percentage && `${Number(customer.customer_percentage)}%`,
          ],
        ])}
        {column('Persoon & communicatie', [
          ['Contactpersoon', customer.contact],
          ['Mobiel', customer.mobile],
          ['Telefoon', customer.phone],
          ['E-mail', customer.email],
          ['Factuur e-mail', customer.invoice_email],
          ['Voorkeurstaal', customer.language && languageLabel(customer.language)],
          ['Contactvoorkeur', customer.contact_via],
        ])}
      </Box>
      <Button
        component={RouterLink}
        href={paths.dashboard.user.edit(String(customer.id))}
        size="small"
        color="primary"
        sx={{ mt: 2, ml: -1 }}
      >
        Volledig klantformulier openen →
      </Button>
    </Panel>
  );
}
