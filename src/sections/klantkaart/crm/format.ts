import { CrmLevel, CrmSegment, CrmActivity } from '../types';

// ----------------------------------------------------------------------

export type Tone = 'mint' | 'yellow' | 'red' | 'grey';

export const ACTIVITY: Record<CrmActivity, { label: string; tone: Tone }> = {
  active: { label: 'Actief', tone: 'mint' },
  attention: { label: 'Aandacht nodig', tone: 'yellow' },
  risk: { label: 'Risico', tone: 'red' },
  inactive: { label: 'Inactief', tone: 'red' },
  lost: { label: 'Verloren', tone: 'red' },
  none: { label: 'Geen bestelling', tone: 'grey' },
};

export const LEVEL: Record<CrmLevel, string> = {
  gold: 'Goud',
  silver: 'Zilver',
  bronze: 'Brons',
  standard: 'Standaard',
};

export const SEGMENT: Record<Exclude<CrmSegment, ''>, string> = {
  reseller: 'Wederverkoper',
  end_user: 'Zakelijke eindgebruiker',
  consumer: 'Particulier',
};

// The labels of the order list.
export const ORDER_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending_order: { label: 'Order', tone: 'yellow' },
  user_pending: { label: 'Op klant', tone: 'yellow' },
  werkbon: { label: 'Orderpicker', tone: 'yellow' },
  packing: { label: 'Pakbon', tone: 'yellow' },
  shipped: { label: 'Verzonden', tone: 'mint' },
  delivered: { label: 'Geleverd', tone: 'mint' },
  confirmed: { label: 'Bevestigd', tone: 'mint' },
  cancelled: { label: 'Geannuleerd', tone: 'red' },
  refunded: { label: 'Terugbetaald', tone: 'red' },
  pending_offer: { label: 'Offerte', tone: 'grey' },
  other: { label: 'Anders', tone: 'grey' },
};

export const LANGUAGES: Record<string, string> = {
  NL: 'Nederlands',
  TR: 'Turks',
  PL: 'Pools',
  EN: 'Engels',
  DE: 'Duits',
  FR: 'Frans',
  AR: 'Arabisch',
};

export const languageLabel = (code: string) => LANGUAGES[code.toUpperCase()] ?? code;

export const CONTACT_VIA = ['Telefoon', 'WhatsApp', 'E-mail', 'Bezoek'];

export const NOTE_KIND: Record<string, string> = {
  note: 'Notitie',
  phone: 'Telefoon',
  visit: 'Bezoek',
  whatsapp: 'WhatsApp',
  email: 'E-mail',
};

// ----------------------------------------------------------------------

const WHOLE = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 });

/** Cents to "€ 44.600": the screens show whole euros. */
export const money = (cents: number) => {
  const euros = Math.round(cents / 100);
  return `€\u00a0${euros < 0 ? '-' : ''}${WHOLE.format(Math.abs(euros))}`;
};

/** "2026-12-03" -> "03-12-2026" */
export const numericDate = (day: string) => day.slice(0, 10).split('-').reverse().join('-');

export const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

export const daysText = (days: number) => plural(days, 'dag', 'dagen');

export const daysAgo = (days: number | null) => {
  if (days === null) return '–';
  return days === 0 ? 'vandaag' : `${daysText(days)} geleden`;
};
