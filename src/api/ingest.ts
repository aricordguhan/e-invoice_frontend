import { API_V1, request } from './client';
import { qs } from '../lib/query';
import type { Batch, BatchCounts, IngestOptions, Page, PreviewResult, UploadResult } from './types';

// Multipart upload: one file in the "file" field. The options go in the query string;
// the optional source system goes in the "sourceSystem" form field.
function fileForm(file: File, sourceSystem?: string): FormData {
  const form = new FormData();
  const source = sourceSystem?.trim();
  if (source) form.append('sourceSystem', source);
  form.append('file', file, file.name);
  return form;
}

export const previewFile = (file: File, options: IngestOptions, companyId?: string) =>
  request<PreviewResult>(
    `/ingest/preview${qs({ format: options.format, duplicates: options.duplicates, skipInvalid: String(options.skipInvalid), submitValid: String(options.submitValid), companyId })}`,
    { method: 'POST', form: fileForm(file) },
  );

export const uploadFile = (file: File, options: IngestOptions, expectedSha256: string, companyId?: string) =>
  request<UploadResult>(
    `/ingest/upload${qs({ format: options.format, duplicates: options.duplicates, skipInvalid: String(options.skipInvalid), submitValid: String(options.submitValid), expectedSha256, companyId })}`,
    { method: 'POST', form: fileForm(file, options.sourceSystem) },
  );

export const listBatches = (page: number, companyId?: string) =>
  request<Page<Batch>>(`/batches${qs({ page, companyId })}`);

// The batch header (the documents come from the Cockpit list with batchId).
export const getBatch = (id: string, companyId?: string) =>
  request<{ batch: { id: string; fileName: string; format: string; counts: BatchCounts; status: string } }>(
    `/batches/${id}${qs({ companyId })}`,
  );

// Template downloads are plain links (the browser saves them).
export const templateUrl = (format: 'json' | 'xml' | 'csv' | 'xlsx') => `${API_V1}/ingest/templates/${format}`;
