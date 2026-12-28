import axiosInstance from 'src/utils/axios';

import {
  Page,
  Bonus,
  Summary,
  CrmPage,
  Contract,
  CardPage,
  Template,
  CrmDetail,
  CrmProfit,
  AuditEntry,
  CardStatus,
  CrmPreview,
  OrderBonus,
  ContractPage,
  TemplateKind,
  CustomerMatch,
  CustomerDetail,
  TurnoverOverview,
  SubscriptionOverview,
} from './types';

// ----------------------------------------------------------------------

// The base URL of axiosInstance already ends in /api.
const ROOT = '/klantkaart/admin';

type Query = Record<string, string | number | undefined>;

const get = async <T>(url: string, params?: Query): Promise<T> =>
  (await axiosInstance.get(`${ROOT}${url}`, { params })).data;

const post = async <T>(url: string, body: object): Promise<T> =>
  (await axiosInstance.post(`${ROOT}${url}`, body)).data;

/** Returns null when the feature is switched off (404). */
export async function fetchSummary(): Promise<Summary | null> {
  const response = await axiosInstance.get(`${ROOT}/summary/`, {
    validateStatus: (status) => status === 200 || status === 404,
  });
  return response.status === 404 ? null : response.data;
}

export const fetchCards = (params: Query) => get<CardPage>('/cards/', params);

export const searchCustomers = async (search: string) =>
  (await get<{ results: CustomerMatch[] }>('/customers/', { search })).results;

export const fetchCustomer = (id: string | number) => get<CustomerDetail>(`/customers/${id}/`);

export const setCardStatus = (userId: number, status: CardStatus, reason?: string) =>
  post<CustomerDetail>(`/customers/${userId}/card-status/`, { status, reason });

export const addNote = (
  userId: number,
  text: string,
  extra?: { kind: string; happened_on: string }
) => post<CustomerDetail>(`/customers/${userId}/notes/`, { text, ...extra });

export const fetchCrmList = (params: Query) => get<CrmPage>('/crm/', params);

export const fetchCrmCustomer = (id: string | number) => get<CrmDetail>(`/crm/${id}/`);

export const updateCrmCustomer = async (id: number, body: object): Promise<CrmDetail> =>
  (await axiosInstance.patch(`${ROOT}/crm/${id}/`, body)).data;

export const saveFollowUp = (
  id: number,
  body: { title: string; due_on: string; assignee: number | null }
) => post<CrmDetail>(`/crm/${id}/follow-up/`, body);

export const finishFollowUp = async (id: number): Promise<CrmDetail> =>
  (await axiosInstance.delete(`${ROOT}/crm/${id}/follow-up/`)).data;

export const fetchProfit = (id: number, password: string) =>
  post<CrmProfit>(`/crm/${id}/profit/`, { password });

export const fetchBonus = (userId: string | number) => get<Bonus>(`/customers/${userId}/bonus/`);

export const correctBonus = (userId: number, body: { amount_cents: number; reason: string }) =>
  post<CrmDetail>(`/customers/${userId}/bonus/`, body);

/** Returns null when the klantkaart is switched off (404). */
export async function fetchOrderBonus(orderId: string | number): Promise<OrderBonus | null> {
  const response = await axiosInstance.get(`${ROOT}/orders/${orderId}/bonus/`, {
    validateStatus: (status) => status === 200 || status === 404,
  });
  return response.status === 404 ? null : response.data;
}

export const setOrderBonus = (orderId: string | number, use: boolean) =>
  post<OrderBonus>(`/orders/${orderId}/bonus/`, { use });

export const fetchPreview = (id: string | number) => get<CrmPreview>(`/crm/${id}/preview/`);

export const fetchTurnover = () => get<TurnoverOverview>('/turnover/');

export const syncTurnover = () => post<{ booked: number }>('/turnover/sync/', {});

export const redeemDiscount = (
  userId: number,
  body: { cycle: number; reason: string; payments_checked: boolean }
) => post<CustomerDetail>(`/customers/${userId}/redeem/`, body);

export const fetchContracts = (params: Query) => get<ContractPage>('/contracts/', params);

export const fetchContract = (id: number) => get<Contract>(`/contracts/${id}/`);

export const signPhysical = (
  id: number,
  body: { signer_name: string; signed_on: string; filed_at: string }
) => post<Contract>(`/contracts/${id}/sign-physical/`, body);

export const sendNewVersion = (id: number, reason: string) =>
  post<Contract>(`/contracts/${id}/new-version/`, { reason });

export const fetchTemplates = async () =>
  (await get<{ results: Template[] }>('/templates/')).results;

export const createTemplate = (body: { kind: TemplateKind; title: string; body: string }) =>
  post<Template>('/templates/', body);

export const fetchSubscriptions = (params: Query) =>
  get<SubscriptionOverview>('/subscriptions/', params);

export const fetchAudit = (params: Query) => get<Page<AuditEntry>>('/audit/', params);

// ----------------------------------------------------------------------

export function errorMessage(error: unknown): string {
  const message = (error as { error?: unknown } | null)?.error;
  return typeof message === 'string' ? message : 'Er ging iets mis. Probeer het opnieuw.';
}

export function errorField(error: unknown): string | null {
  return (error as { field?: string | null } | null)?.field ?? null;
}
