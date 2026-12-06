import { API_V1, request, requestText } from './client';
import { qs } from '../lib/query';
import type { DocumentDetail, DocumentListItem, DocumentPush, HistoryEvent, Page } from './types';
import { latestMls } from '../features/documentDetail/documentView';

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

export const revalidateDocument = (id: string, companyId?: string) =>
  request<DocumentDetail>(`/documents/${id}/revalidate${qs({ companyId })}`, { method: 'POST' });
export const listDocumentPushes = (id: string, companyId?: string) =>
  request<{ pushes: DocumentPush[] }>(`/documents/${id}/pushes${qs({ companyId })}`);
// The message's business XML: opened in a new tab, or downloaded (download=1).
export const documentPushUrl = (id: string, pushId: string, companyId?: string, download = false) =>
  `${API_V1}/documents/${id}/pushes/${pushId}/content${qs({ companyId, download: download ? '1' : undefined })}`;
// The printable invoice page (HTML), opened in a new tab or downloaded.
export const printableInvoiceUrl = (id: string, companyId?: string, download = false) =>
  `${API_V1}/documents/${id}/printable${qs({ companyId, download: download ? '1' : undefined })}`;

export type BulkAction = 'submit' | 'revalidate' | 'discard' | 'cancel' | 'fixes' | 'check';
export interface BulkResult {
  id: string;
  ok: boolean;
  code?: string;
  message?: string;
}
export const bulkDocuments = (action: BulkAction, ids: string[], reason?: string, companyId?: string) =>
  request<{ results: BulkResult[] }>(`/documents/bulk${qs({ companyId })}`, {
    method: 'POST',
    body: { action, ids, ...(reason ? { reason } : {}) },
  });
export const checkDocumentStatus = (id: string, companyId?: string) =>
  request<{ id: string; status: string; ftaVerdict: string | null; note: string }>(
    `/documents/${id}/check-status${qs({ companyId })}`,
    { method: 'POST' },
  );
export const cancelDocument = (id: string, companyId?: string) =>
  request<void>(`/documents/${id}/cancel${qs({ companyId })}`, { method: 'POST' });
// The CSV export with the Cockpit filters (opened as a download).
export const exportDocumentsUrl = (f: DocumentFilters) =>
  `${API_V1}/documents/export.csv${qs({ ...f, page: undefined, pageSize: undefined })}`;
// The FTA's MLS message for this document, as raw XML (null when none has arrived).
export const documentMlsXml = async (id: string, companyId?: string): Promise<string | null> => {
  const { pushes } = await listDocumentPushes(id, companyId);
  const push = latestMls(pushes);
  return push ? requestText(`/documents/${id}/pushes/${push.id}/content${qs({ companyId })}`) : null;
};
