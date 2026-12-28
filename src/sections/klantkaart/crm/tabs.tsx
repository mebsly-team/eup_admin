import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import AddIcon from '@mui/icons-material/Add';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { MAP_USER_COLORS } from 'src/constants/colors';

import { tone } from './theme';
import { ACTIVITY } from './format';
import { CrmDetail } from '../types';
import TurnoverChart from './turnover-chart';
import { GAP, Empty, Pairs, Panel, Columns } from './ui';
import { nlDate, nlDateTime, CARD_STATUS } from '../constants';
import { standing, OftenOrdered, ProgramSummary } from './program';
import {
  Kpis,
  Open,
  YearTotals,
  OrdersPanel,
  ProfitPanel,
  ContactPanel,
  DetailsPanel,
  PaymentTerms,
  ProfilePanel,
  FollowUpPanel,
  InvoicesPanel,
  OrderBehaviour,
} from './panels';

// ----------------------------------------------------------------------

export const TABS = [
  ['overzicht', 'Overzicht'],
  ['bestellingen', 'Bestellingen'],
  ['facturen', 'Facturen'],
  ['verkoop', 'Verkoop'],
  ['partner', 'Partnerprogramma'],
  ['bezoeken', 'Bezoeken & notities'],
  ['gegevens', 'Klantgegevens'],
  ['geschiedenis', 'Geschiedenis'],
  ['klanten', 'Klantenfilter'],
] as const;

export type TabKey = (typeof TABS)[number][0];

// Every tab gets the same props and takes what it needs.
/* eslint-disable react/no-unused-prop-types */
type Props = {
  data: CrmDetail;
  open: Open;
  reload: VoidFunction;
  goTo: (tab: TabKey, extra?: Record<string, string>) => void;
};
/* eslint-enable react/no-unused-prop-types */

/** Lines of text under a small heading, with a rule between them. */
function Entry({ head, children }: { head: string; children: React.ReactNode }) {
  return (
    <Box
      sx={(theme) => ({
        py: 1.75,
        borderBottom: `1px solid ${tone(theme).line}`,
        '&:first-of-type': { pt: 0 },
        '&:last-of-type': { pb: 0, borderBottom: 0 },
      })}
    >
      <Typography sx={{ mb: 0.5, fontSize: 13, color: 'text.secondary' }}>{head}</Typography>
      {children}
    </Box>
  );
}

const textSx = { fontSize: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } as const;

export function OverviewTab({ data, open, reload, goTo }: Props) {
  return (
    <Box sx={{ display: 'grid', gap: GAP, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <Kpis data={data} />
      {data.customer.segment === 'b2b' && (
        <ProgramSummary crm={data} onOpen={() => goTo('partner')} />
      )}
      <Columns
        main={
          <>
            <TurnoverChart data={data} />
            <OrdersPanel
              data={data}
              limit={3}
              title="Recente bestellingen"
              action={
                <Button
                  size="small"
                  color="primary"
                  onClick={() => goTo('bestellingen')}
                  sx={{ mr: -1 }}
                >
                  Alles bekijken →
                </Button>
              }
            />
          </>
        }
        aside={
          <>
            <FollowUpPanel data={data} open={open} onDone={reload} />
            <ProfilePanel
              data={data}
              open={open}
              onFilter={(branche) => goTo('klanten', { branche })}
            />
            <ContactPanel data={data} open={open} />
          </>
        }
      />
    </Box>
  );
}

export function OrdersTab({ data }: Props) {
  return (
    <Columns
      main={
        <OrdersPanel
          data={data}
          title="Bestellingen"
          action={
            <Button
              component={RouterLink}
              href={`${paths.dashboard.order.new}?customer=${data.customer.id}`}
              variant="contained"
              color="primary"
              startIcon={<AddIcon />}
            >
              Nieuwe order
            </Button>
          }
        />
      }
      aside={<OrderBehaviour data={data} />}
    />
  );
}

export function InvoicesTab({ data }: Props) {
  return <Columns main={<InvoicesPanel data={data} />} aside={<PaymentTerms data={data} />} />;
}

export function SalesTab({ data }: Props) {
  return (
    <Columns
      main={
        <>
          <TurnoverChart data={data} />
          <OftenOrdered crm={data} />
        </>
      }
      aside={
        <>
          <ProfitPanel data={data} />
          <YearTotals data={data} />
        </>
      }
    />
  );
}

export function ContactsTab({ data, open, reload }: Props) {
  const { notes } = data.customer;
  return (
    <Columns
      main={
        <Panel
          title="Bezoeken & notities"
          action={
            <Button
              size="small"
              color="primary"
              startIcon={<AddIcon />}
              onClick={() => open('note')}
              sx={{ mr: -1 }}
            >
              Toevoegen
            </Button>
          }
        >
          {data.contacts.map((contact) => (
            <Entry
              key={contact.id}
              head={[nlDate(contact.date), contact.kind_label, contact.author]
                .filter(Boolean)
                .join(' · ')}
            >
              <Typography sx={textSx}>{contact.text}</Typography>
            </Entry>
          ))}
          {notes && (
            <Entry head="Vaste notitie uit het klantformulier">
              <Typography sx={textSx}>{notes}</Typography>
            </Entry>
          )}
          {!data.contacts.length && !notes && <Empty>Nog geen bezoeken of notities.</Empty>}
        </Panel>
      }
      aside={<FollowUpPanel data={data} open={open} onDone={reload} />}
    />
  );
}

export function DetailsTab({ data, open, goTo }: Props) {
  return (
    <Columns
      main={
        <>
          <ProfilePanel
            data={data}
            open={open}
            onFilter={(branche) => goTo('klanten', { branche })}
          />
          <DetailsPanel data={data} open={open} />
        </>
      }
      aside={<ContactPanel data={data} open={open} />}
    />
  );
}

export function HistoryTab({ data }: Props) {
  const { customer } = data;
  const color = MAP_USER_COLORS.find(
    (item) => item.color.toLowerCase() === customer.color.toLowerCase()
  );
  const registered = nlDate(customer.registered_at);

  return (
    <Columns
      main={
        <Panel title="Wijzigingsgeschiedenis">
          {data.history.length ? (
            data.history.map((item) => (
              <Entry
                key={item.id}
                head={[item.actor || 'Systeem', nlDateTime(item.date)].filter(Boolean).join(' · ')}
              >
                {item.lines.map((line, index) => (
                  <Typography key={index} sx={textSx}>
                    {line}
                  </Typography>
                ))}
              </Entry>
            ))
          ) : (
            <Empty>Nog geen wijzigingen.</Empty>
          )}
        </Panel>
      }
      aside={
        <Panel title="Klantstatus">
          <Pairs
            rows={[
              ['Account', customer.is_active ? 'Actief' : 'Niet actief'],
              [
                'Klantkleur',
                customer.color && (
                  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                    <Box
                      aria-hidden
                      component="span"
                      sx={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        border: '1px solid rgba(0, 0, 0, 0.2)',
                        bgcolor: customer.color,
                      }}
                    />
                    {color?.labelNL ?? customer.color}
                  </Box>
                ),
              ],
              [
                `Checkpoints ${data.program.year}`,
                `${standing(data.program).passed} van ${data.program.checkpoints.length}`,
              ],
              ['Klantactiviteit', ACTIVITY[data.activity].label],
              [
                'Klantkaart',
                data.card_status ? CARD_STATUS[data.card_status].label : 'Geen kaart',
              ],
              [
                'Klant sinds',
                registered && `${customer.registered_at_estimated ? 'ca. ' : ''}${registered}`,
              ],
              ['Laatste login', nlDate(customer.last_login) || 'Nog niet ingelogd'],
            ]}
          />
        </Panel>
      }
    />
  );
}
