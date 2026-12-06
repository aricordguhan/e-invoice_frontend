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
export const deleteCompany = (id: string) => request<{ id: string; deleted: boolean }>(`/companies/${id}`, { method: 'DELETE' });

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
export const createErp = (name: string, type: string, companyId?: string) =>
  request<{ erpSystem: ErpSystem; apiKey: string }>(`/erp-systems${qs({ companyId })}`, {
    method: 'POST',
    body: { name, type },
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
export const reprocessPush = (id: string) =>
  request<{ ok: boolean }>(`/drc/pushes/${id}/reprocess`, { method: 'POST' });

export const listIncoming = (companyId?: string) =>
  request<{ incoming: IncomingRow[] }>(`/incoming${qs({ companyId })}`);
export const getIncoming = (id: string, companyId?: string) =>
  request<IncomingRow>(`/incoming/${id}${qs({ companyId })}`);

// Delete a user (the server keeps the record as status "deleted"; the last admin cannot be deleted).
// Sets a temporary password; the user must change it at the next sign-in (admins and super admins only).
export const resetUserPassword = (id: string, tempPassword: string, companyId?: string) =>
  request<void>(`/users/${id}/reset-password${qs({ companyId })}`, {
    method: 'POST',
    body: JSON.stringify({ tempPassword }),
  });
export const deleteUser = (id: string, companyId?: string) =>
  request<void>(`/users/${id}${qs({ companyId })}`, { method: 'DELETE' });
// Auto-submit for one ERP system: its valid documents are queued for SAP DRC on intake.
export const setErpAutoSubmit = (id: string, autoSubmit: boolean, companyId?: string) =>
  request<ErpSystem>(`/erp-systems/${id}${qs({ companyId })}`, { method: 'PATCH', body: { autoSubmit } });
