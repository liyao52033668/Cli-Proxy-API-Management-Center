/**
 * Qoder campaign/check-in APIs (management endpoints).
 *
 * The backend exposes manual daily-reward check-in only:
 * - GET  /v0/management/qoder-campaigns?auth_index=...
 * - POST /v0/management/qoder-checkin?auth_index=...
 */

import { apiClient } from './client';

export interface QoderCampaign {
  campaign_id: string;
  campaign_key?: string;
  action_type?: string;
  claim_status?: string;
  unavailable_reason?: string;
  title?: string;
  description?: string;
  benefit_kind?: string;
  benefit_amount?: number;
}

export interface QoderCampaignsResponse {
  auth_index?: string;
  auth_name?: string;
  campaigns?: QoderCampaign[];
}

export interface QoderCheckinResultEntry {
  campaign_id: string;
  ok: boolean;
  http_status?: number;
  status?: string;
  replayed?: boolean;
  failure_code?: string;
  error?: string;
}

export interface QoderCheckinResponse extends QoderCampaignsResponse {
  results?: QoderCheckinResultEntry[];
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const normalizeCampaign = (value: unknown): QoderCampaign | null => {
  const entry = asRecord(value);
  const campaignId = typeof entry.campaign_id === 'string' ? entry.campaign_id.trim() : '';
  if (!campaignId) return null;
  const benefitAmount = Number(entry.benefit_amount);
  return {
    campaign_id: campaignId,
    campaign_key:
      typeof entry.campaign_key === 'string' ? entry.campaign_key.trim() : undefined,
    action_type: typeof entry.action_type === 'string' ? entry.action_type.trim() : undefined,
    claim_status: typeof entry.claim_status === 'string' ? entry.claim_status.trim() : undefined,
    unavailable_reason:
      typeof entry.unavailable_reason === 'string'
        ? entry.unavailable_reason.trim()
        : undefined,
    title: typeof entry.title === 'string' ? entry.title.trim() : undefined,
    description: typeof entry.description === 'string' ? entry.description.trim() : undefined,
    benefit_kind:
      typeof entry.benefit_kind === 'string' ? entry.benefit_kind.trim() : undefined,
    benefit_amount: Number.isFinite(benefitAmount) ? benefitAmount : undefined,
  };
};

const normalizeCampaigns = (value: unknown): QoderCampaign[] => {
  if (!Array.isArray(value)) return [];
  return value.reduce<QoderCampaign[]>((result, item) => {
    const campaign = normalizeCampaign(item);
    if (campaign) result.push(campaign);
    return result;
  }, []);
};

const normalizeCheckinResults = (value: unknown): QoderCheckinResultEntry[] => {
  if (!Array.isArray(value)) return [];
  return value.reduce<QoderCheckinResultEntry[]>((result, item) => {
    const entry = asRecord(item);
    const campaignId = typeof entry.campaign_id === 'string' ? entry.campaign_id.trim() : '';
    if (!campaignId) return result;
    const httpStatus = Number(entry.http_status);
    result.push({
      campaign_id: campaignId,
      ok: entry.ok === true,
      http_status: Number.isFinite(httpStatus) ? httpStatus : undefined,
      status: typeof entry.status === 'string' ? entry.status.trim() : undefined,
      replayed: entry.replayed === true,
      failure_code:
        typeof entry.failure_code === 'string' ? entry.failure_code.trim() : undefined,
      error: typeof entry.error === 'string' ? entry.error.trim() : undefined,
    });
    return result;
  }, []);
};

export const qoderCampaignsApi = {
  list: async (authIndex: string): Promise<QoderCampaignsResponse> => {
    const response = await apiClient.get<QoderCampaignsResponse>('/qoder-campaigns', {
      params: { auth_index: authIndex },
    });
    return { ...response, campaigns: normalizeCampaigns(response?.campaigns) };
  },

  checkin: async (authIndex: string): Promise<QoderCheckinResponse> => {
    const response = await apiClient.post<QoderCheckinResponse>(
      '/qoder-checkin',
      {},
      { params: { auth_index: authIndex } }
    );
    return {
      ...response,
      campaigns: normalizeCampaigns(response?.campaigns),
      results: normalizeCheckinResults(response?.results),
    };
  },

  getAutoCheckin: async (): Promise<boolean> => {
    const response = await apiClient.get<Record<string, unknown>>('/qoder-auto-checkin');
    return response?.['qoder-auto-checkin'] === true || response?.qoderAutoCheckin === true;
  },

  setAutoCheckin: async (enabled: boolean): Promise<boolean> => {
    const response = await apiClient.put<Record<string, unknown>>('/qoder-auto-checkin', {
      value: enabled,
    });
    const saved = response?.['qoder-auto-checkin'] ?? response?.qoderAutoCheckin;
    return typeof saved === 'boolean' ? saved : enabled;
  },
};