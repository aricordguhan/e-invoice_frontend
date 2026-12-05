import { request } from './client';
import { qs } from '../lib/query';
import type { AuditRow, DashboardStats, Page } from './types';

export const dashboardStats = (period: 'day' | 'week' | 'month', companyId?: string) =>
  request<DashboardStats>(`/dashboard/stats${qs({ period, companyId })}`);

export const listAudit = (f: {
  action?: string;
  from?: string;
  to?: string;
  documentId?: string;
  actorType?: string;
  actorId?: string;
  page?: number;
  companyId?: string;
}) => request<Page<AuditRow>>(`/audit${qs({ ...f })}`);
