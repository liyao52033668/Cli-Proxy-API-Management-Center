/**
 * LobsterAI daily check-in APIs (management endpoints).
 *
 * - GET  /v0/management/lobsterai-checkin?auth_index=...
 * - POST /v0/management/lobsterai-checkin?auth_index=...
 */

import { apiClient } from './client';

export interface LobsterAICheckinActivity {
  slot_state?: string;
  activity_code?: string;
  config_revision?: number;
  claimed_today?: boolean;
  actions?: string[];
  available?: boolean;
  client_version?: string;
}

export interface LobsterAICheckinActivityResponse {
  auth_index?: string;
  auth_name?: string;
  activity?: LobsterAICheckinActivity;
}

export interface LobsterAICheckinResult {
  slot_state?: string;
  activity_code?: string;
  config_revision?: number;
  claimed?: boolean;
  already_claimed?: boolean;
  claimed_today?: boolean;
  verified?: boolean;
  reward_credits?: number;
  client_version?: string;
  no_activity_found?: boolean;
}

export interface LobsterAICheckinResponse {
  auth_index?: string;
  auth_name?: string;
  result?: LobsterAICheckinResult;
}

export const lobsterAICheckinApi = {
  status: async (authIndex: string): Promise<LobsterAICheckinActivityResponse> => {
    return apiClient.get<LobsterAICheckinActivityResponse>('/lobsterai-checkin', {
      params: { auth_index: authIndex },
    });
  },

  checkin: async (authIndex: string): Promise<LobsterAICheckinResponse> => {
    return apiClient.post<LobsterAICheckinResponse>(
      '/lobsterai-checkin',
      {},
      { params: { auth_index: authIndex } }
    );
  },

  getAutoCheckin: async (): Promise<boolean> => {
    const response = await apiClient.get<Record<string, unknown>>('/lobsterai-auto-checkin');
    return response?.['lobsterai-auto-checkin'] === true || response?.lobsteraiAutoCheckin === true;
  },

  setAutoCheckin: async (enabled: boolean): Promise<boolean> => {
    const response = await apiClient.put<Record<string, unknown>>('/lobsterai-auto-checkin', {
      value: enabled,
    });
    const saved = response?.['lobsterai-auto-checkin'] ?? response?.lobsteraiAutoCheckin;
    return typeof saved === 'boolean' ? saved : enabled;
  },
};
