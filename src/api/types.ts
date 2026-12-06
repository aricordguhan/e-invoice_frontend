// What the screens read from the API. The server is the source of truth; these only describe the shapes used.
export type Role = 'superadmin' | 'admin' | 'controller' | 'user';

export interface PublicUser {
  id: string;
  role: Role;
  companyId: string | null;
  status: string;
  email: string;
  fullName: string;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Company {
  id: string;
  name: string;
  trn: string;
  country: string;
  status: string;
  peppolParticipantId: string;
  suspendedAt: string | null;
  createdAt: string | null;
}

// Lists carry the masked e-mail only; the full address is shown on the person's own page.
export interface UserRow {
  id: string;
  role: Role;
  status: string;
  companyId: string | null;
  fullName: string;
  emailMasked: string;
  lastLoginAt: string | null;
}

export interface ErpSystem {
  id: string;
  name: string;
  type: 'SAP' | 'Oracle' | 'Microsoft' | 'Other';
  keyPrefix: string;
  status: string;
  autoSubmit: boolean;
  lastUsedAt: string | null;
  keyChangedAt: string | null;
  createdAt: string | null;
}

export type DocumentStatus =
  'VALIDATION_FAILED' | 'READY' | 'QUEUED' | 'SUBMITTED' | 'ACCEPTED' | 'REJECTED' | 'ERROR' | 'DISCARDED';

export interface DocumentListItem {
  id: string;
  docNumber: string;
  docType: string;
  status: DocumentStatus;
  issueDate: string;
  currency: string;
  sellerName: string | null;
  buyerName: string | null;
  buyerTrn: string | null;
  country: string;
  net: string | null;
  tax: string | null;
  payable: string | null;
  authorityRef: string | null;
  updatedAt: string | null;
  ownerType: string;
  sourceSystem: string;
  createdAt: string | null;
  ftaVerdict: string | null;
  issueCount: number;
}

export interface ValidationIssue {
  ruleId: string;
  severity: 'error' | 'warning';
  path?: string;
  message: string;
  fix?: { id: string; label: string; patch?: unknown };
}

export interface DocumentDetail {
  id: string;
  edocId: string | null;
  docType: string;
  docNumber: string;
  uuid: string;
  status: DocumentStatus;
  issueDate: string | null;
  dueDate: string | null;
  currency: string;
  customizationId: string | null;
  profileId: string | null;
  taxCurrency: string | null;
  batchId: string | null;
  declaredTotals: {
    net: string | null;
    tax: string | null;
    gross: string | null;
    payable: string | null;
  } | null;
  totalsComparison: {
    key: 'net' | 'tax' | 'gross' | 'payable';
    declared: string | null;
    calculated: string | null;
    match: boolean | null;
  }[];
  submission: { attempts: number; submittedAt: string | null; lastError: string | null };
  delivery: { status: string; at: string | null };
  tdd: { status: string; at: string | null };
  authorityResponse: {
    responseCode: string | null;
    issues: { code: string | null; text: string | null; path: string | null }[];
    at: string | null;
  } | null;
  seller: { name: string; trn?: string; endpointId?: string };
  buyer: { name: string; trn?: string; endpointId?: string };
  lines: {
    lineNo?: number;
    description: string;
    quantity: number;
    unitCode?: string;
    unitPrice: unknown;
    discount?: unknown;
    vatCategory: string;
    vatRate: number;
    itemCode?: string;
    commodityCode?: string;
    lineNet?: unknown;
    lineTaxAmount?: unknown;
  }[];
  totals?: {
    lineExtension?: unknown;
    taxExclusive?: unknown;
    vatTotal?: unknown;
    taxInclusive?: unknown;
    payable?: unknown;
  } | null;
  validation: ValidationIssue[];
  ftaVerdict: string | null;
  lockedAt: string | null;
  sourceSystem: string;
  ownerType: string;
  createdAt: string | null;
}

export interface HistoryEvent {
  at: string;
  kind: 'audit' | 'drc';
  actor: string;
  action: string;
  summary: string;
  fromStatus: string | null;
  toStatus: string | null;
  reason: string | null;
}

// One SAP DRC message of a document (the Attachments tab).
export interface DocumentPush {
  id: string;
  kind: string;
  sender: string | null;
  action: string | null;
  documentType: string | null;
  bytes: number | null;
  status: string;
  receivedAt: string;
}

export interface AuditRow {
  id: string;
  at: string;
  companyId: string | null;
  action: string;
  actor: { type: string; id: string; role: string | null };
  target: { type: string | null; id: string | null; label: string | null };
  details: Record<string, unknown>;
  actorLabel: string;
  fromStatus: string | null;
  toStatus: string | null;
}

export interface IngestOptions {
  format: 'json' | 'csv' | 'xml' | 'xlsx';
  duplicates: 'replace' | 'skip';
  skipInvalid: boolean;
  submitValid: boolean;
  // Optional: the system the file came from (letters, digits, dot, dash, underscore; max 60).
  sourceSystem?: string;
}

export interface FileError {
  sheet?: string | null;
  row?: number | null;
  column?: string | null;
  value?: string | null;
  message: string;
  fix?: string;
}

export interface PreviewInvoice {
  index: number;
  row?: number;
  docNumber: string;
  docType: string;
  buyerName: string;
  issueDate: string;
  total: string;
  vatTotal: string;
  outcome: string;
  issues: { ruleId: string; severity: string; path: string; message: string }[];
}

export interface PreviewResult {
  fileSha256: string;
  format: string;
  fileErrors: FileError[];
  // One line per file, for example the columns that were ignored. Never blocks the file.
  fileWarnings?: string[];
  invoices: PreviewInvoice[];
  summary: {
    total: number;
    ready: number;
    failed: number;
    rejected: number;
    replace: number;
    blocked: number;
  };
}

export interface BatchCounts {
  total: number;
  ready: number;
  failed: number;
  replaced: number;
  duplicates: number;
}

export interface UploadResult {
  batch: { id: string; fileName: string; format: string; counts: BatchCounts; status: string };
  documents: { id: string; docNumber: string; status: string; uuid: string }[];
}

export interface Batch {
  id: string;
  fileName: string;
  format: string;
  sourceSystem: string | null;
  counts: BatchCounts;
  status: string;
  createdAt: string;
  createdBy: string | null;
}

export interface DashboardStats {
  byStatus: { status: string; count: number }[];
  bySource: { source: string; count: number }[];
  byCountry: { country: string; count: number; taxTotal: number }[];
  byPeriod: { period: string; created: number; accepted: number; rejected: number }[];
  byCompany: { companyId: string; name: string | null; count: number }[] | null;
  totals: { documents: number; vatTotal: number; acceptedRate: number | null };
  needsAttention: { validationFailed: number; error: number; rejected: number };
}

export interface DrcSettings {
  baseUrl: string | null;
  tokenUrl: string | null;
  clientIdMasked: string | null;
  hasSecret: boolean;
  autoSubmit: boolean;
  peppolParticipantId: string;
  sellerTrn: string;
}

export interface DrcPush {
  id: string;
  companyId: string | null;
  kind: string;
  sender: string | null;
  action: string | null;
  documentType: string | null;
  participantId: string | null;
  receivedAt: string;
  processing: { status: string; error?: string | null };
  documentId: string | null;
  incomingDocumentId?: string | null;
  content?: string | null;
}

export interface IncomingRow {
  id: string;
  docNumber: string;
  issueDate: string;
  currency: string;
  seller: { name: string; trn?: string };
  buyer: { name: string; trn?: string };
  totals?: { payable?: unknown } | null;
  status: string;
  receivedAt: string;
}

// Country Rules page: rules from the old app, each with its old (AE_*) and new (AE-*) rule IDs.
export interface CatalogueRule {
  text: string;
  oldIds: string[];
  newIds: string[];
}
export interface CountryPack {
  code: string;
  name: string;
  scheme: string;
  authority: string;
  payloadFormat: string;
  currency: string;
  taxRates: number[];
  cancellation: string;
  rules: CatalogueRule[];
  newOnly: { id: string; text: string }[];
}
export interface RulesCatalogue {
  common: CatalogueRule[];
  packs: CountryPack[];
}
