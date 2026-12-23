// eslint-disable-next-line import/no-duplicates
import { nl } from 'date-fns/locale';
// eslint-disable-next-line import/no-duplicates
import { format, parseISO } from 'date-fns';

import { LabelColor } from 'src/components/label';

import {
  ActorRole,
  CardStatus,
  TemplateKind,
  ContractState,
  ContractStatus,
  SubscriptionPaymentStatus,
} from './types';

// ----------------------------------------------------------------------

export const PAGE_SIZE = 25;

export const MIN_REASON_LENGTH = 10;

export const CARD_STATUS: Record<CardStatus, { label: string; color: LabelColor }> = {
  pending: { label: 'In afwachting', color: 'warning' },
  active: { label: 'Actief', color: 'success' },
  blocked: { label: 'Geblokkeerd', color: 'error' },
  cancelled: { label: 'Ingetrokken', color: 'default' },
  rejected: { label: 'Afgewezen', color: 'default' },
};

export const CONTRACT_STATUS: Record<ContractStatus, { label: string; color: LabelColor }> = {
  awaiting: { label: 'Wacht op akkoord', color: 'warning' },
  signed: { label: 'Akkoord gegeven', color: 'success' },
  replaced: { label: 'Vervangen', color: 'default' },
  withdrawn: { label: 'Vervallen', color: 'default' },
};

export const CONTRACT_STATE: Record<ContractState, string> = {
  signed: 'Akkoord gegeven',
  awaiting: 'Wacht op akkoord',
  none: 'Geen',
};

export const TEMPLATE_KIND: Record<TemplateKind, string> = {
  klantkaart: 'Klantkaart-overeenkomst',
  verzendabonnement: 'Voorwaarden verzendabonnement',
};

export const PAYMENT_COLOR: Record<SubscriptionPaymentStatus, LabelColor> = {
  created: 'warning',
  open: 'warning',
  pending: 'warning',
  authorized: 'warning',
  paid: 'success',
  failed: 'default',
  canceled: 'default',
  expired: 'default',
};

export const METHOD_LABEL = { digital: 'Online', physical: 'Op papier' } as const;

export const ROLE: Record<ActorRole, { label: string; color: LabelColor }> = {
  admin: { label: 'Beheerder', color: 'primary' },
  customer: { label: 'Klant', color: 'info' },
  system: { label: 'Systeem', color: 'default' },
};

export const CUSTOMER_TYPE: Record<string, string> = {
  particular: 'Particulier',
  standard_business: 'Standaard zakelijk',
  wholesaler: 'Groothandelaar',
  supermarket: 'Supermarkt',
  special: 'Speciaal',
};

// ----------------------------------------------------------------------

const dutch = (value: string, pattern: string) =>
  // date-fns writes "dec.", the design uses "dec".
  format(parseISO(value), pattern, { locale: nl }).replace('.', '');

/** 23 dec 2026 */
export const nlDate = (value?: string | null) => (value ? dutch(value, 'd MMM yyyy') : '');

/** 23 dec 2026, 14:05 */
export const nlDateTime = (value?: string | null) =>
  value ? dutch(value, 'd MMM yyyy, HH:mm') : '';

// ----------------------------------------------------------------------

const EURO = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' });
const EURO_WHOLE = new Intl.NumberFormat('nl-NL', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

/** Cents to "€ 27.000,00"; `short` leaves out ",00" for round amounts like the threshold. */
export const euro = (cents: number, short = false) =>
  (short && cents % 100 === 0 ? EURO_WHOLE : EURO).format(cents / 100);

/** "7.5" -> "7,5%" */
export const percent = (rate: string) => `${rate.replace('.', ',')}%`;

/** "3%, € 750,00" */
export const rateDiscount = (cycle: { rate: string; discount_cents: number }) =>
  `${percent(cycle.rate)}, ${euro(cycle.discount_cents)}`;

export const orderLabel = (order: { id: number; invoice_number: string }) =>
  order.invoice_number || `Bestelling ${order.id}`;
