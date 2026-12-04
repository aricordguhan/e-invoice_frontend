import { request, requestText } from './client';
import { qs } from '../lib/query';
import type { DocumentDetail, DocumentListItem, HistoryEvent, Page } from './types';

export interface DocumentFilters {
  status?: string;
  docType?: string;
  source?: string;
  q?: string;
  from?: string;
  to?: string;
  batchId?: string;
  page?: number;
  pageSize?: number;
  companyId?: string;
}

export const listDocuments = (f: DocumentFilters) =>
  request<Page<DocumentListItem>>(`/documents${qs({ ...f })}`);
export const getDocument = (id: string, companyId?: string) =>
  request<DocumentDetail>(`/documents/${id}${qs({ companyId })}`);
export const editDocument = (id: string, patch: Record<string, unknown>, companyId?: string) =>
  request<DocumentDetail>(`/documents/${id}${qs({ companyId })}`, { method: 'PATCH', body: patch });
export const applyFix = (id: string, fixId: string, companyId?: string) =>
  request<DocumentDetail>(`/documents/${id}/fixes/${fixId}${qs({ companyId })}`, { method: 'POST' });
export const submitDocument = (id: string, companyId?: string) =>
  request<{ id: string; status: string }>(`/documents/${id}/submit${qs({ companyId })}`, { method: 'POST' });
export const resubmitDocument = (id: string, companyId?: string) =>
  request<{ id: string; status: string }>(`/documents/${id}/resubmit${qs({ companyId })}`, {
    method: 'POST',
  });
export const discardDocument = (id: string, reason: string, companyId?: string) =>
  request<DocumentDetail>(`/documents/${id}/discard${qs({ companyId })}`, {
    method: 'POST',
    body: { reason },
  });
export const documentHistory = (id: string, companyId?: string) =>
  request<{ events: HistoryEvent[] }>(`/documents/${id}/history${qs({ companyId })}`);
export const documentXml = (id: string, companyId?: string) =>
  requestText(`/documents/${id}/xml${qs({ companyId })}`);
