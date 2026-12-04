import { request } from './client';
import { qs } from '../lib/query';
import type { Company, DrcPush, DrcSettings, ErpSystem, IncomingRow, Page, UserRow } from './types';

export const listCompanies = (q: { q?: string; status?: string; page?: number }) =>
  request<Page<Company>>(`/companies${qs({ ...q })}`);
export const createCompany = (body: unknown) => request<Company>('/companies', { method: 'POST', body });
export const suspendCompany = (id: string, reason: string) =>
  request<Company>(`/companies/${id}/suspend`, { method: 'POST', body: { reason } });
export const reactivateCompany = (id: string) =>
  request<Company>(`/companies/${id}/reactivate`, { method: 'POST' });

export const listUsers = (companyId?: string, page = 1) =>
  request<Page<UserRow>>(`/users${qs({ companyId, page })}`);
export const createUser = (body: unknown, companyId?: string) =>
  request<UserRow>(`/users${qs({ companyId })}`, { method: 'POST', body });
export const deactivateUser = (id: string, companyId?: string) =>
  request<UserRow>(`/users/${id}/deactivate${qs({ companyId })}`, { method: 'POST' });
export const activateUser = (id: string, companyId?: string) =>
  request<UserRow>(`/users/${id}/activate${qs({ companyId })}`, { method: 'POST' });

export const listErp = (companyId?: string) =>
  request<{ items: ErpSystem[] }>(`/erp-systems${qs({ companyId })}`);
export const createErp = (name: string, companyId?: string) =>
  request<{ erpSystem: ErpSystem; apiKey: string }>(`/erp-systems${qs({ companyId })}`, {
    method: 'POST',
    body: { name },
  });
export const rotateErpKey = (id: string, companyId?: string) =>
  request<{ erpSystem: ErpSystem; apiKey: string }>(`/erp-systems/${id}/rotate-key${qs({ companyId })}`, {
    method: 'POST',
  });
export const revokeErp = (id: string, companyId?: string) =>
  request<ErpSystem>(`/erp-systems/${id}/revoke${qs({ companyId })}`, { method: 'POST' });

export const getDrcSettings = (companyId?: string) =>
  request<DrcSettings>(`/settings/drc${qs({ companyId })}`);
export const saveDrcSettings = (body: Record<string, unknown>, companyId?: string) =>
  request<DrcSettings>(`/settings/drc${qs({ companyId })}`, { method: 'PUT', body });
export const testDrc = (companyId?: string) =>
  request<{ ok: boolean; expiresInSeconds: number }>(`/settings/drc/test${qs({ companyId })}`, {
    method: 'POST',
  });

export const listPushes = (companyId?: string, status?: string) =>
  request<{ pushes: DrcPush[] }>(`/drc/pushes${qs({ companyId, status })}`);
export const getPush = (id: string, companyId?: string) =>
  request<DrcPush>(`/drc/pushes/${id}${qs({ companyId })}`);

export const listIncoming = (companyId?: string) =>
  request<{ incoming: IncomingRow[] }>(`/incoming${qs({ companyId })}`);
export const getIncoming = (id: string, companyId?: string) =>
  request<IncomingRow>(`/incoming/${id}${qs({ companyId })}`);
