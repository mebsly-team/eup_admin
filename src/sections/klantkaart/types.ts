export type CardStatus = 'pending' | 'active' | 'blocked' | 'cancelled' | 'rejected';
export type ContractStatus = 'awaiting' | 'signed' | 'replaced' | 'withdrawn';
export type ContractState = 'signed' | 'awaiting' | 'none';
export type ActorRole = 'admin' | 'customer' | 'system';

export type CustomerRef = { id: number; name: string };

export type Customer = CustomerRef & {
  contact: string;
  email: string;
  phone: string;
  type: string;
  segment: 'b2b' | 'b2c' | null;
  relation_code: number | null;
  site_source: string | null;
  kvk: string;
  vat: string;
  is_active: boolean;
};

export type Card = {
  number: string;
  status: CardStatus;
  requested_at: string | null;
  active_since: string | null;
  status_changed_at: string | null;
  status_reason: string;
  allowed: CardStatus[];
};

export type Contract = {
  id: number;
  kind: string;
  title: string;
  version: number;
  status: ContractStatus;
  method: 'digital' | 'physical' | '';
  signer_name: string;
  signed_at: string | null;
  sent_at: string | null;
  replaces: number | null;
  replacement_pending: boolean;
  document_hash: string;
  evidence: Record<string, string>;
  body?: string;
  customer?: CustomerRef;
};

export type Template = {
  id: number;
  kind: string;
  version: number;
  title: string;
  body: string;
  created_at: string | null;
  created_by: string;
  contracts: number;
};

export type Note = { id: number; author: string; text: string; created_at: string };

export type AuditEntry = {
  id: number;
  created_at: string;
  role: ActorRole;
  role_label: string;
  actor: string;
  action: string;
  action_label: string;
  detail: string;
  reason: string;
  customer?: CustomerRef | null;
};

export type CycleRef = { id: number; year: number; number: number };

export type Cycle = CycleRef & {
  status: 'open' | 'closed';
  balance_cents: number;
  threshold_cents: number;
  reached: boolean;
  carry_cents: number;
  /** What awarding this cycle gives. */
  rate: string;
  discount_cents: number;
  started_at: string | null;
  closed_at: string | null;
};

export type TurnoverRules = {
  threshold_cents: number;
  base: string;
  base_label: string;
  round_rates: { round: number; rate: string; discount_cents: number }[];
  payment_days: number;
  counts_when: string;
};

export type TurnoverEvent = {
  id: number;
  date: string;
  kind: 'order' | 'correction' | 'carry_out' | 'carry_in';
  kind_label: string;
  source_id: string;
  amount_cents: number;
  late: boolean;
  cycle: CycleRef;
  order: { id: number; invoice_number: string; status: string; is_paid: boolean } | null;
};

export type Redemption = {
  id: number;
  created_at: string;
  year: number;
  cycle_number: number;
  rate: string;
  closed_cents: number;
  carry_cents: number;
  /** null for awards made before the amount was recorded. */
  discount_cents: number | null;
  reason: string;
  actor: string;
  customer?: CustomerRef;
};

export type CustomerTurnover = {
  synced_at: string | null;
  rules: TurnoverRules;
  cycles: Cycle[];
  events: TurnoverEvent[];
  redemptions: Redemption[];
};

export type TurnoverRow = {
  customer: Customer;
  card: { number: string; status: CardStatus };
  cycle: Cycle | null;
  balance_cents: number;
  threshold_cents: number;
  reached: boolean;
  can_award: boolean;
  synced_at: string | null;
};

/** A reached round of an earlier year that still has a right to the discount. */
export type EarlierRound = {
  customer: Customer;
  cycle: Cycle;
  balance_cents: number;
  threshold_cents: number;
  can_award: boolean;
};

export type TurnoverOverview = {
  year: number;
  rules: TurnoverRules;
  results: TurnoverRow[];
  earlier_years: EarlierRound[];
  redemptions: Redemption[];
};

export type QueueItem =
  | {
      kind: 'threshold';
      customer: CustomerRef;
      since: string;
      balance_cents: number;
      carry_cents: number;
      cycle: CycleRef;
    }
  | { kind: 'card'; customer: CustomerRef; since: string; contract_signed: boolean }
  | { kind: 'contract'; customer: CustomerRef; since: string; title: string; version: number };

export type Summary = {
  mode: 'off' | 'admin' | 'on';
  sites: string[];
  counts: Record<CardStatus, number>;
  contracts_awaiting: number;
  thresholds_reached: number;
  template: { version: number; title: string } | null;
  queue: QueueItem[];
  recent: AuditEntry[];
};

export type Page<T> = { count: number; page: number; page_size: number; results: T[] };

export type CardRow = { customer: Customer; card: Card; contract: ContractState };
export type CardPage = Page<CardRow> & { counts: Record<CardStatus | 'all', number> };
export type ContractPage = Page<Contract> & {
  counts: Record<ContractStatus | 'all', number>;
  latest_version: number | null;
};

export type CustomerDetail = {
  customer: Customer;
  card: Card | null;
  contracts: Contract[];
  notes: Note[];
  audit: AuditEntry[];
  turnover: CustomerTurnover | null;
};

export type CustomerMatch = Customer & { has_card: boolean };

export type ApiError = { error: string; field: string | null };
