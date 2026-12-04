import { API_V1, request } from './client';
import { qs } from '../lib/query';
import type { Batch, IngestOptions, Page, PreviewResult, UploadResult } from './types';

// Multipart upload: one file in the "file" field. The options go in the query string.
function fileForm(file: File): FormData {
  const form = new FormData();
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
    { method: 'POST', form: fileForm(file) },
  );

export const listBatches = (page: number, companyId?: string) =>
  request<Page<Batch>>(`/batches${qs({ page, companyId })}`);

// Template downloads are plain links (the browser saves them).
export const templateUrl = (format: 'json' | 'csv' | 'xlsx') => `${API_V1}/ingest/templates/${format}`;
