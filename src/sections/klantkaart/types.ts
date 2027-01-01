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

export type TemplateKind = 'klantkaart' | 'verzendabonnement';

export type Contract = {
  id: number;
  kind: TemplateKind;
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
  kind: TemplateKind;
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
  /** The turnover of the year at which this stretch ends. */
  checkpoint_cents?: number;
  /** The bonus that awarding this stretch gives. */
  discount_cents: number;
  started_at: string | null;
  closed_at: string | null;
};

export type TurnoverRules = {
  /** True for consumers: the bonus is booked by itself once the orders are paid. */
  automatic?: boolean;
  /** Next to the business rules on the overall list: the consumers' own steps. */
  consumer?: TurnoverRules;
  /** A checkpoint lies at every step of turnover in the calendar year; there is no last one. */
  step_cents?: number;
  /** The first checkpoints with what each gives and what they add up to. */
  table?: { number: number; at_cents: number; bonus_cents: number; total_bonus_cents: number }[];
  /** What every checkpoint after the table gives. */
  repeat_bonus_cents?: number;
  /** The first checkpoints, as on the bar. */
  checkpoints_cents: number[];
  bonus_cents: number;
  /** Where the bar of a new year ends. */
  max_cents: number;
  base: string;
  base_label: string;
  /** A due date sooner than this many days after the invoice is stretched to it. */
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
  order: {
    id: number;
    invoice_number: string;
    status: string;
    is_paid: boolean;
    /** The last day a payment counts for the discount. */
    pay_by: string | null;
  } | null;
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
  /** The whole year; `balance_cents` is the stretch to the next checkpoint. */
  total_cents: number;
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

export type SubscriptionStatus = 'running' | 'ended';

export type SubscriptionPaymentStatus =
  | 'created'
  | 'open'
  | 'pending'
  | 'authorized'
  | 'paid'
  | 'failed'
  | 'canceled'
  | 'expired';

export type SubscriptionPeriod = {
  id: number;
  plan: string;
  shipments: number;
  taken: number;
  remaining: number;
  starts_at: string;
  ends_at: string;
  customer: CustomerRef & { email: string };
  payment: {
    id: number;
    mollie_payment_id: string;
    amount_incl_cents: number;
    amount_excl_cents: number;
    paid_at: string | null;
  };
};

export type SubscriptionPlan = {
  code: string;
  shipments: number;
  price_excl_cents: number;
  price_incl_cents: number;
};

export type ShippingRightUse = {
  date: string;
  status: 'reserved' | 'used';
  status_label: string;
  customer: CustomerRef;
  /** null while the payment of the order is still under way. */
  order_id: number | null;
  waived_fee_cents: number;
  /** Decimal as a string, e.g. "3.500". */
  weight_kg: string;
};

export type SubscriptionPayment = {
  id: number;
  created_at: string;
  customer: CustomerRef;
  shipments: number;
  amount_incl_cents: number;
  status: SubscriptionPaymentStatus;
  status_label: string;
  mollie_payment_id: string;
};

export type SubscriptionOverview = Page<SubscriptionPeriod> & {
  counts: Record<SubscriptionStatus | 'all', number>;
  plans: SubscriptionPlan[];
  /** Whether there are terms a customer can accept. */
  terms: boolean;
  /** on: for sale. no_sales: nobody can buy, paid rights keep working. off: closed. */
  mode?: 'on' | 'no_sales' | 'off';
  uses: ShippingRightUse[];
  payments: SubscriptionPayment[];
};

// ----------------------------------------------------------------------
// The customer screens

export type CrmSegment = 'reseller' | 'end_user' | 'consumer' | '';
export type CrmActivity = 'active' | 'attention' | 'risk' | 'inactive' | 'lost' | 'none';

export type CrmRow = CustomerRef & {
  relation_code: number | null;
  branch: string;
  segment: CrmSegment;
  /** Checkpoints reached this year. */
  checkpoints: number;
  activity: CrmActivity;
  days_since_order: number | null;
};

export type CrmPage = Page<CrmRow> & {
  branches: string[];
  year: number;
  /** How many checkpoints the bar shows; a year has no last one. */
  checkpoints: number;
};

export type BonusLine = {
  id: number;
  date: string;
  kind: 'award' | 'spend' | 'correction';
  kind_label: string;
  status: 'booked' | 'reserved' | 'released';
  status_label: string;
  /** Positive adds to the balance, negative takes off. Including VAT. */
  amount_cents: number;
  order_id: number | null;
  note: string;
  actor: string;
};

/** What a customer earned at the checkpoints and can use on an order. */
export type Bonus = {
  /** False while nobody can use their balance. */
  spending: boolean;
  balance_cents: number;
  entries: BonusLine[];
};

/** The bonus balance seen from one order. */
export type OrderBonus = {
  spending: boolean;
  balance_cents: number;
  used_cents: number;
  total_cents: number;
  payable_cents: number;
  can_use: boolean;
  can_release: boolean;
};

/** The year of one customer on the way to the maximum. */
export type Program = {
  year: number;
  /** False without a running card: nothing counts and nothing is earned. */
  counts: boolean;
  total_cents: number;
  /** Where the bar starts and ends: it shows a stretch of checkpoints and moves along. */
  min_cents?: number;
  max_cents: number;
  /** A checkpoint lies at every step of turnover; there is no last one. */
  step_cents?: number;
  /** Checkpoints passed this year, and what they give together. */
  passed?: number;
  earned_cents?: number;
  /** True for consumers: the bonus is booked by itself once the orders are paid. */
  automatic?: boolean;
  /** Passed and not awarded yet, of the whole year. */
  waiting?: number;
  waiting_cents?: number;
  checkpoints: {
    number?: number;
    at_cents: number;
    bonus_cents: number;
    state: 'open' | 'reached' | 'awarded';
  }[];
};

export type CrmCustomer = Customer & {
  business_name: string;
  classification: string;
  color: string;
  branch: string;
  crm_segment: CrmSegment;
  contact_person_name: string;
  mobile: string;
  invoice_email: string;
  website: string;
  language: string;
  contact_via: string;
  address: { street: string; zip_code: string; city: string; country: string } | null;
  delivery_instruction: string;
  days_no_delivery: string;
  account_manager: number | null;
  account_manager_name: string;
  customer_percentage: string | null;
  payment_termin: string;
  term_days: number;
  direct_debit: boolean;
  credit_limit_cents: number;
  registered_at: string | null;
  registered_at_estimated: boolean;
  last_login: string | null;
  notes: string;
};

export type CrmOrder = { id: number; date: string; status: string; amount_cents: number };

export type CrmInvoice = {
  key: string;
  number: string;
  order_id: number;
  /** More than one on a collective invoice. */
  orders: number;
  date: string;
  due: string;
  status: 'paid' | 'open' | 'late' | 'credit';
  days_late: number;
  total_cents: number;
  open_cents: number;
};

export type CrmFollowUp = {
  id: number;
  title: string;
  due_on: string;
  assignee: number | null;
  assignee_name: string;
};

export type CrmContact = {
  id: number;
  kind: string;
  kind_label: string;
  date: string;
  author: string;
  text: string;
};

export type CrmProduct = {
  id: number;
  title: string;
  orders: number;
  /** Day of the latest order it was in; the price and the package are from then. */
  last: string;
  price_cents: number;
  unit: string;
  pieces: number;
  ean: string;
  image: string;
  /** Still for sale. */
  available: boolean;
};

export type CrmDetail = {
  today: string;
  customer: CrmCustomer;
  card_status: CardStatus | null;
  program_rules: TurnoverRules;
  program: Program;
  bonus: Bonus;
  activity: CrmActivity;
  turnover: {
    year: number;
    months: number[];
    previous_months: number[];
    to_date_cents: number;
    previous_to_date_cents: number;
  };
  ordering: {
    last: { id: number; date: string; amount_cents: number; days: number } | null;
    count_this_year: number;
    average_cents: number | null;
    frequency_days: number | null;
    frequency_period: 'year' | '12_months' | null;
  };
  outstanding: { open_cents: number; late_cents: number; credit_cents: number };
  orders: CrmOrder[];
  invoices: CrmInvoice[];
  products: CrmProduct[];
  contacts: CrmContact[];
  follow_up: CrmFollowUp | null;
  history: { id: string; date: string; actor: string; lines: string[] }[];
  staff: { id: number; name: string }[];
  branches: string[];
};

export type CrmProfit = {
  year: number;
  revenue_cents: number;
  profit_cents: number;
  margin_percent: number | null;
  items_without_cost: number;
};

/** What the customer sees of the own klantkaart. */
export type CrmPreview = {
  eligible: boolean;
  customer: { name: string; relation_code: number | null };
  card: { number: string; status: CardStatus; active_since: string | null } | null;
  can_request: boolean;
  contracts: { id: number; title: string; version: number; status: ContractStatus }[];
  program: Program;
};

export type ApiError = { error: string; field: string | null };
