import { request } from './client';
import type { RulesCatalogue } from './types';

export const getRulesCatalogue = () => request<RulesCatalogue>('/countries');
