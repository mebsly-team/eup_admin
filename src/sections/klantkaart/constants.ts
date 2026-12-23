// eslint-disable-next-line import/no-duplicates
import { nl } from 'date-fns/locale';
// eslint-disable-next-line import/no-duplicates
import { format, parseISO } from 'date-fns';

import { LabelColor } from 'src/components/label';

import { ActorRole, CardStatus, ContractState, ContractStatus } from './types';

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
  awaiting: { label: 'Wacht op handtekening', color: 'warning' },
  signed: { label: 'Getekend', color: 'success' },
  replaced: { label: 'Vervangen', color: 'default' },
  withdrawn: { label: 'Vervallen', color: 'default' },
};

export const CONTRACT_STATE: Record<ContractState, string> = {
  signed: 'Getekend',
  awaiting: 'Wacht op handtekening',
  none: 'Geen',
};

export const METHOD_LABEL = { digital: 'Digitaal', physical: 'Op papier' } as const;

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
