/**
 * Quota configuration definitions.
 */

import styles from '@/pages/QuotaPage.module.scss';
import {
  antigravitySubscriptionApi,
  apiCallApi,
  apiClient,
  authFilesApi,
  getApiCallErrorMessage,
} from '@/services/api';
import type { AntigravitySubscriptionSummary } from '@/services/api/antigravitySubscription';
import { readDevinQuotaResponse } from '@/services/api/devinQuota';
import { useQuotaStore } from '@/stores';
import type {
  AntigravityModelsPayload,
  AntigravityQuotaGroup,
  AntigravityQuotaState,
  AntigravityQuotaSubscription,
  AntigravityQuotaSummaryPayload,
  AuthFileItem,
  ClaudeExtraUsage,
  ClaudeProfileResponse,
  ClaudeQuotaState,
  CodebuddyAiQuotaData,
  CodebuddyAiQuotaRow,
  CodebuddyAiQuotaState,
  CodebuddyQuotaData,
  CodebuddyQuotaRow,
  CodebuddyQuotaState,
  CodebuddyResourceAccount,
  CodebuddyResourceResponse,
  CommandCodeQuotaData,
  CommandCodeQuotaState,
  ClaudeQuotaWindow,
  ClaudeUsagePayload,
  CodexQuotaState,
  CodexQuotaWindow,
  CodexRateLimitInfo,
  CodexRateLimitResetCredit,
  CodexUsagePayload,
  CodexUsageWindow,
  CopilotQuotaData,
  CopilotQuotaRow,
  CopilotQuotaState,
  CursorQuotaData,
  CursorQuotaRow,
  CursorQuotaState,
  DevinQuotaData,
  DevinQuotaState,
  GeminiCliCodeAssistPayload,
  GeminiCliCredits,
  GeminiCliParsedBucket,
  GeminiCliQuotaBucketState,
  GeminiCliQuotaState,
  GeminiCliUserTier,
  KimiQuotaRow,
  KimiQuotaState,
  KiroQuotaData,
  KiroQuotaRow,
  KiroQuotaState,
  LobsterAICreditItem,
  LobsterAIQuotaState,
  QwenworkQuotaState,
  QoderQuotaRow,
  QoderQuotaState,
  XaiBillingSummary,
  XaiQuotaState
} from '@/types';
import {
  ANTIGRAVITY_QUOTA_URLS,
  ANTIGRAVITY_REQUEST_HEADERS,
  COMMAND_CODE_REQUEST_HEADERS,
  COMMAND_CODE_CREDITS_URL,
  CURSOR_REQUEST_HEADERS,
  CURSOR_USAGE_SUMMARY_URL,
  buildAntigravityQuotaGroups,
  buildCommandCodeQuotaData,
  buildGeminiCliQuotaBuckets,
  buildKimiQuotaRows,
  buildQoderQuotaRows,
  buildXaiBillingSummary,
  buildXaiPaidHealthSummary,
  mergeXaiBillingSummaries,
  CLAUDE_PROFILE_URL,
  CLAUDE_REQUEST_HEADERS,
  CLAUDE_USAGE_URL,
  CLAUDE_USAGE_WINDOW_KEYS,
  CODEX_RATE_LIMIT_RESET_CREDITS_CONSUME_URL,
  CODEX_RATE_LIMIT_RESET_CREDITS_URL,
  CODEX_REQUEST_HEADERS,
  CODEX_USAGE_URL,
  createStatusError,
  formatCodexResetLabel,
  formatKimiResetHint,
  formatQoderPlanLabel,
  formatQuotaExpiryDate,
  formatQuotaResetDate,
  formatQuotaResetTime,
  resolveQoderExpiresAt,
  GEMINI_CLI_CODE_ASSIST_URL,
  GEMINI_CLI_QUOTA_URL,
  GEMINI_CLI_REQUEST_HEADERS,
  getStatusFromError,
  isAntigravityFile,
  isClaudeFile,
  isCodebuddyAiFile,
  isCodebuddyFile,
  isCommandCodeFile,
  isCodexFile,
  isCopilotFile,
  isCursorFile,
  isDevinFile,
  isDisabledAuthFile,
  isPaidXaiAuthFile,
  isGeminiCliFile,
  isKimiFile,
  isKiroFile,
  isLobsterAIFile,
  isQwenworkFile,
  isQoderFile,
  isXaiFile,
  isRuntimeOnlyAuthFile,
  KIMI_REQUEST_HEADERS,
  KIMI_USAGE_URL,
  QODER_REQUEST_HEADERS,
  QODER_USAGE_URL,
  XAI_BILLING_MONTHLY_URL,
  XAI_BILLING_WEEKLY_URL,
  XAI_REQUEST_HEADERS,
  XAI_API_REQUEST_HEADERS,
  XAI_API_ME_URL,
  XAI_API_CHAT_URL,
  XAI_PAID_HEALTH_MODEL,
  normalizeCodexResetCreditsPayload,
  normalizeGeminiCliModelId,
  normalizeNumberValue,
  normalizePlanType,
  normalizeQuotaFraction,
  normalizeStringValue,
  parseAntigravityPayload,
  parseClaudeUsagePayload,
  parseCodexUsagePayload,
  parseCommandCodeCreditsPayload,
  parseGeminiCliCodeAssistPayload,
  parseGeminiCliQuotaPayload,
  parseKimiUsagePayload,
  parseQoderUsagePayload,
  parseXaiBillingPayload,
  resolveCodexChatgptAccountId,
  resolveCodexPlanType,
  resolveGeminiCliProjectId
} from '@/utils/quota';
import { normalizeAuthIndex } from '@/utils/usage';
import {
  resolveAntigravityBucketLabelKey,
  resolveAntigravityDescriptionKey,
  resolveAntigravityGroupLabelKey,
  resolveAntigravityGroupModels,
} from '@/utils/quota/antigravityLabels';
import {
  formatAntigravityResetLabel,
  getNextAntigravityCountdownUpdateDelay,
  resolveResponseServerTimeOffsetMs,
} from '@/utils/quota/antigravityCountdown';
import type { TFunction } from 'i18next';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import React from 'react';
import type { QuotaRenderHelpers } from './QuotaCard';
import { QoderAutoCheckinToggle } from './QoderAutoCheckinToggle';
import { LobsterAIAutoCheckinToggle } from './LobsterAIAutoCheckinToggle';

type QuotaUpdater<T> = T | ((prev: T) => T);

type QuotaType = 'antigravity' | 'claude' | 'codebuddy' | 'codebuddy-ai' | 'commandcode' | 'codex' | 'copilot' | 'cursor' | 'devin' | 'gemini-cli' | 'kimi' | 'kiro' | 'lobsterai' | 'qwenwork' | 'qoder' | 'xai';

const QUOTA_PROGRESS_HIGH_THRESHOLD = 70;
const QUOTA_PROGRESS_MEDIUM_THRESHOLD = 30;
const geminiCliSupplementaryRequestIds = new Map<string, number>();
const geminiCliSupplementaryCache = new Map<
  string,
  { requestId: number; tierLabel: string | null; tierId: string | null; creditBalance: number | null }
>();

export interface QuotaStore {
  antigravityQuota: Record<string, AntigravityQuotaState>;
  claudeQuota: Record<string, ClaudeQuotaState>;
  codebuddyQuota: Record<string, CodebuddyQuotaState>;
  codebuddyAiQuota: Record<string, CodebuddyAiQuotaState>;
  commandCodeQuota: Record<string, CommandCodeQuotaState>;
  codexQuota: Record<string, CodexQuotaState>;
  copilotQuota: Record<string, CopilotQuotaState>;
  cursorQuota: Record<string, CursorQuotaState>;
  devinQuota: Record<string, DevinQuotaState>;
  geminiCliQuota: Record<string, GeminiCliQuotaState>;
  kimiQuota: Record<string, KimiQuotaState>;
  kiroQuota: Record<string, KiroQuotaState>;
  lobsteraiQuota: Record<string, LobsterAIQuotaState>;
  qwenworkQuota: Record<string, QwenworkQuotaState>;
  qoderQuota: Record<string, QoderQuotaState>;
  xaiQuota: Record<string, XaiQuotaState>;
  setAntigravityQuota: (updater: QuotaUpdater<Record<string, AntigravityQuotaState>>) => void;
  setClaudeQuota: (updater: QuotaUpdater<Record<string, ClaudeQuotaState>>) => void;
  setCodebuddyQuota: (updater: QuotaUpdater<Record<string, CodebuddyQuotaState>>) => void;
  setCodebuddyAiQuota: (updater: QuotaUpdater<Record<string, CodebuddyAiQuotaState>>) => void;
  setCommandCodeQuota: (updater: QuotaUpdater<Record<string, CommandCodeQuotaState>>) => void;
  setCodexQuota: (updater: QuotaUpdater<Record<string, CodexQuotaState>>) => void;
  setCopilotQuota: (updater: QuotaUpdater<Record<string, CopilotQuotaState>>) => void;
  setCursorQuota: (updater: QuotaUpdater<Record<string, CursorQuotaState>>) => void;
  setDevinQuota: (updater: QuotaUpdater<Record<string, DevinQuotaState>>) => void;
  setGeminiCliQuota: (updater: QuotaUpdater<Record<string, GeminiCliQuotaState>>) => void;
  setKimiQuota: (updater: QuotaUpdater<Record<string, KimiQuotaState>>) => void;
  setKiroQuota: (updater: QuotaUpdater<Record<string, KiroQuotaState>>) => void;
  setLobsterAIQuota: (updater: QuotaUpdater<Record<string, LobsterAIQuotaState>>) => void;
  setQwenworkQuota: (updater: QuotaUpdater<Record<string, QwenworkQuotaState>>) => void;
  setQoderQuota: (updater: QuotaUpdater<Record<string, QoderQuotaState>>) => void;
  setXaiQuota: (updater: QuotaUpdater<Record<string, XaiQuotaState>>) => void;
  clearQuotaCache: () => void;
}

export interface QuotaConfig<TState, TData> {
  type: QuotaType;
  i18nPrefix: string;
  cardIdleMessageKey?: string;
  filterFn: (file: AuthFileItem) => boolean;
  fetchQuota: (file: AuthFileItem, t: TFunction) => Promise<TData>;
  resetQuota?: (file: AuthFileItem, t: TFunction) => Promise<TData>;
  canResetQuota?: (quota: TState) => boolean;
  /** Optional provider-specific control rendered in the section header. */
  renderHeaderActions?: (t: TFunction) => ReactNode;
  storeSelector: (state: QuotaStore) => Record<string, TState>;
  storeSetter: keyof QuotaStore;
  buildLoadingState: () => TState;
  buildSuccessState: (data: TData) => TState;
  buildErrorState: (message: string, status?: number) => TState;
  cardClassName: string;
  controlsClassName: string;
  controlClassName: string;
  gridClassName: string;
  renderQuotaItems: (quota: TState, t: TFunction, helpers: QuotaRenderHelpers) => ReactNode;
}

const resolveAntigravityProjectId = async (file: AuthFileItem): Promise<string> => {
  const directProjectId = normalizeStringValue(file.project_id ?? file.projectId);
  if (directProjectId) return directProjectId;

  const metadata =
    file.metadata && typeof file.metadata === 'object' && file.metadata !== null
      ? (file.metadata as Record<string, unknown>)
      : null;
  const metadataProjectId = metadata
    ? normalizeStringValue(metadata.project_id ?? metadata.projectId)
    : null;
  if (metadataProjectId) return metadataProjectId;

  const attributes =
    file.attributes && typeof file.attributes === 'object' && file.attributes !== null
      ? (file.attributes as Record<string, unknown>)
      : null;
  const attributesProjectId = attributes
    ? normalizeStringValue(
        attributes.project_id ?? attributes.projectId ?? attributes.gemini_virtual_project
      )
    : null;
  if (attributesProjectId) return attributesProjectId;

  try {
    const text = await authFilesApi.downloadText(file.name);
    const trimmed = text.trim();
    if (!trimmed) return '';

    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const topLevel = normalizeStringValue(parsed.project_id ?? parsed.projectId);
    if (topLevel) return topLevel;

    const installed =
      parsed.installed && typeof parsed.installed === 'object' && parsed.installed !== null
        ? (parsed.installed as Record<string, unknown>)
        : null;
    const installedProjectId = installed
      ? normalizeStringValue(installed.project_id ?? installed.projectId)
      : null;
    if (installedProjectId) return installedProjectId;

    const web =
      parsed.web && typeof parsed.web === 'object' && parsed.web !== null
        ? (parsed.web as Record<string, unknown>)
        : null;
    const webProjectId = web ? normalizeStringValue(web.project_id ?? web.projectId) : null;
    if (webProjectId) return webProjectId;
  } catch {
    return '';
  }

  return '';
};

type AntigravityQuotaData = {
  groups: AntigravityQuotaGroup[];
  subscription: AntigravityQuotaSubscription | null;
  serverTimeOffsetMs: number | null;
};

const toAntigravityQuotaSubscription = (
  summary: AntigravitySubscriptionSummary | null
): AntigravityQuotaSubscription | null => {
  if (!summary) return null;
  return { plan: summary.plan, tierName: summary.tierName, tierId: summary.tierId };
};

const fetchAntigravityQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<AntigravityQuotaData> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('antigravity_quota.missing_auth_index'));
  }

  const projectId = await resolveAntigravityProjectId(file);
  if (!projectId) {
    throw new Error(t('antigravity_quota.missing_project_id'));
  }
  const requestBody = JSON.stringify({ project: projectId });
  // 套餐信息来自独立的 loadCodeAssist 接口，与额度查询并发执行
  const subscriptionPromise = antigravitySubscriptionApi
    .get(authIndex)
    .then(toAntigravityQuotaSubscription)
    .catch(() => null);

  let lastError = '';
  let lastStatus: number | undefined;
  let priorityStatus: number | undefined;
  let hadSuccess = false;

  for (const url of ANTIGRAVITY_QUOTA_URLS) {
    try {
      const result = await apiCallApi.request({
        authIndex,
        method: 'POST',
        url,
        header: { ...ANTIGRAVITY_REQUEST_HEADERS },
        data: requestBody,
      });

      if (result.statusCode < 200 || result.statusCode >= 300) {
        lastError = getApiCallErrorMessage(result);
        lastStatus = result.statusCode;
        if (result.statusCode === 403 || result.statusCode === 404) {
          priorityStatus ??= result.statusCode;
        }
        continue;
      }

      hadSuccess = true;
      const payload = parseAntigravityPayload(result.body ?? result.bodyText);
      if (!payload) {
        lastError = t('antigravity_quota.empty_models');
        continue;
      }

      const groups = buildAntigravityQuotaGroups(
        payload as AntigravityQuotaSummaryPayload | AntigravityModelsPayload
      );
      if (groups.length === 0) {
        lastError = t('antigravity_quota.empty_models');
        continue;
      }

      return {
        groups,
        subscription: await subscriptionPromise,
        serverTimeOffsetMs: resolveResponseServerTimeOffsetMs(result.header),
      };
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : t('common.unknown_error');
      const status = getStatusFromError(err);
      if (status) {
        lastStatus = status;
        if (status === 403 || status === 404) {
          priorityStatus ??= status;
        }
      }
    }
  }

  if (hadSuccess) {
    return { groups: [], subscription: await subscriptionPromise, serverTimeOffsetMs: null };
  }

  throw createStatusError(lastError || t('common.unknown_error'), priorityStatus ?? lastStatus);
};

const buildCodexQuotaWindows = (payload: CodexUsagePayload, t: TFunction): CodexQuotaWindow[] => {
  const FIVE_HOUR_SECONDS = 18000;
  const WEEK_SECONDS = 604800;
  const WINDOW_META = {
    codeFiveHour: { id: 'five-hour', labelKey: 'codex_quota.primary_window' },
    codeWeekly: { id: 'weekly', labelKey: 'codex_quota.secondary_window' },
    codeReviewFiveHour: { id: 'code-review-five-hour', labelKey: 'codex_quota.code_review_primary_window' },
    codeReviewWeekly: { id: 'code-review-weekly', labelKey: 'codex_quota.code_review_secondary_window' },
  } as const;

  const rateLimit = payload.rate_limit ?? payload.rateLimit ?? undefined;
  const codeReviewLimit = payload.code_review_rate_limit ?? payload.codeReviewRateLimit ?? undefined;
  const additionalRateLimits = payload.additional_rate_limits ?? payload.additionalRateLimits ?? [];
  const windows: CodexQuotaWindow[] = [];

  const addWindow = (
    id: string,
    label: string,
    labelKey: string | undefined,
    labelParams: Record<string, string | number> | undefined,
    window?: CodexUsageWindow | null,
    limitReached?: boolean,
    allowed?: boolean
  ) => {
    if (!window) return;
    const resetLabel = formatCodexResetLabel(window);
    const usedPercentRaw = normalizeNumberValue(window.used_percent ?? window.usedPercent);
    const isLimitReached = Boolean(limitReached) || allowed === false;
    const usedPercent = usedPercentRaw ?? (isLimitReached && resetLabel !== '-' ? 100 : null);
    windows.push({
      id,
      label,
      labelKey,
      labelParams,
      usedPercent,
      resetLabel,
    });
  };

  const getWindowSeconds = (window?: CodexUsageWindow | null): number | null => {
    if (!window) return null;
    return normalizeNumberValue(window.limit_window_seconds ?? window.limitWindowSeconds);
  };

  const rawLimitReached = rateLimit?.limit_reached ?? rateLimit?.limitReached;
  const rawAllowed = rateLimit?.allowed;

  const pickClassifiedWindows = (
    limitInfo?: CodexRateLimitInfo | null,
    options?: { allowOrderFallback?: boolean }
  ): { fiveHourWindow: CodexUsageWindow | null; weeklyWindow: CodexUsageWindow | null } => {
    const allowOrderFallback = options?.allowOrderFallback ?? true;
    const primaryWindow = limitInfo?.primary_window ?? limitInfo?.primaryWindow ?? null;
    const secondaryWindow = limitInfo?.secondary_window ?? limitInfo?.secondaryWindow ?? null;
    const rawWindows = [primaryWindow, secondaryWindow];

    let fiveHourWindow: CodexUsageWindow | null = null;
    let weeklyWindow: CodexUsageWindow | null = null;

    for (const window of rawWindows) {
      if (!window) continue;
      const seconds = getWindowSeconds(window);
      if (seconds === FIVE_HOUR_SECONDS && !fiveHourWindow) {
        fiveHourWindow = window;
      } else if (seconds === WEEK_SECONDS && !weeklyWindow) {
        weeklyWindow = window;
      }
    }

    // For legacy payloads without window duration, fallback to primary/secondary ordering.
    if (allowOrderFallback) {
      if (!fiveHourWindow) {
        fiveHourWindow = primaryWindow && primaryWindow !== weeklyWindow ? primaryWindow : null;
      }
      if (!weeklyWindow) {
        weeklyWindow = secondaryWindow && secondaryWindow !== fiveHourWindow ? secondaryWindow : null;
      }
    }

    return { fiveHourWindow, weeklyWindow };
  };

  const rateWindows = pickClassifiedWindows(rateLimit);
  addWindow(
    WINDOW_META.codeFiveHour.id,
    t(WINDOW_META.codeFiveHour.labelKey),
    WINDOW_META.codeFiveHour.labelKey,
    undefined,
    rateWindows.fiveHourWindow,
    rawLimitReached,
    rawAllowed
  );
  addWindow(
    WINDOW_META.codeWeekly.id,
    t(WINDOW_META.codeWeekly.labelKey),
    WINDOW_META.codeWeekly.labelKey,
    undefined,
    rateWindows.weeklyWindow,
    rawLimitReached,
    rawAllowed
  );

  const codeReviewWindows = pickClassifiedWindows(codeReviewLimit);
  const codeReviewLimitReached = codeReviewLimit?.limit_reached ?? codeReviewLimit?.limitReached;
  const codeReviewAllowed = codeReviewLimit?.allowed;
  addWindow(
    WINDOW_META.codeReviewFiveHour.id,
    t(WINDOW_META.codeReviewFiveHour.labelKey),
    WINDOW_META.codeReviewFiveHour.labelKey,
    undefined,
    codeReviewWindows.fiveHourWindow,
    codeReviewLimitReached,
    codeReviewAllowed
  );
  addWindow(
    WINDOW_META.codeReviewWeekly.id,
    t(WINDOW_META.codeReviewWeekly.labelKey),
    WINDOW_META.codeReviewWeekly.labelKey,
    undefined,
    codeReviewWindows.weeklyWindow,
    codeReviewLimitReached,
    codeReviewAllowed
  );

  const normalizeWindowId = (raw: string) =>
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  if (Array.isArray(additionalRateLimits)) {
    additionalRateLimits.forEach((limitItem, index) => {
      const rateInfo = limitItem?.rate_limit ?? limitItem?.rateLimit ?? null;
      if (!rateInfo) return;

      const limitName =
        normalizeStringValue(limitItem?.limit_name ?? limitItem?.limitName) ??
        normalizeStringValue(limitItem?.metered_feature ?? limitItem?.meteredFeature) ??
        `additional-${index + 1}`;

      const idPrefix = normalizeWindowId(limitName) || `additional-${index + 1}`;
      const additionalPrimaryWindow = rateInfo.primary_window ?? rateInfo.primaryWindow ?? null;
      const additionalSecondaryWindow = rateInfo.secondary_window ?? rateInfo.secondaryWindow ?? null;
      const additionalLimitReached = rateInfo.limit_reached ?? rateInfo.limitReached;
      const additionalAllowed = rateInfo.allowed;

      addWindow(
        `${idPrefix}-five-hour-${index}`,
        t('codex_quota.additional_primary_window', { name: limitName }),
        'codex_quota.additional_primary_window',
        { name: limitName },
        additionalPrimaryWindow,
        additionalLimitReached,
        additionalAllowed
      );
      addWindow(
        `${idPrefix}-weekly-${index}`,
        t('codex_quota.additional_secondary_window', { name: limitName }),
        'codex_quota.additional_secondary_window',
        { name: limitName },
        additionalSecondaryWindow,
        additionalLimitReached,
        additionalAllowed
      );
    });
  }

  return windows;
};

interface CodexQuotaData {
  planType: string | null;
  windows: CodexQuotaWindow[];
  rateLimitResetCreditsAvailableCount: number | null;
  rateLimitResetCredits: CodexRateLimitResetCredit[];
  rateLimitResetCreditsError: string;
}

interface CodexResetCreditsData {
  availableCount: number | null;
  credits: CodexRateLimitResetCredit[];
  error: string;
}

const buildCodexRequestHeader = (
  file: AuthFileItem,
  t: TFunction
): Record<string, string> => {
  const accountId = resolveCodexChatgptAccountId(file);
  if (!accountId) {
    throw new Error(t('codex_quota.missing_account_id'));
  }

  return {
    ...CODEX_REQUEST_HEADERS,
    'Chatgpt-Account-Id': accountId,
  };
};

const fetchCodexResetCredits = async (
  authIndex: string,
  requestHeader: Record<string, string>,
  t: TFunction
): Promise<CodexResetCreditsData> => {
  try {
    const result = await apiCallApi.request({
      authIndex,
      method: 'GET',
      url: CODEX_RATE_LIMIT_RESET_CREDITS_URL,
      header: {
        ...requestHeader,
        Accept: 'application/json',
        'OpenAI-Beta': 'codex-1',
        Originator: 'Codex Desktop',
      },
    });

    if (result.statusCode < 200 || result.statusCode >= 300) {
      return {
        availableCount: null,
        credits: [],
        error: t('codex_quota.reset_credits_load_failed', {
          message: getApiCallErrorMessage(result),
        }),
      };
    }

    const summary = normalizeCodexResetCreditsPayload(result.body ?? result.bodyText);
    if (summary.invalidPayload) {
      return {
        availableCount: null,
        credits: [],
        error: t('codex_quota.reset_credits_invalid_payload'),
      };
    }

    const availableCount = summary.availableCount === null
      ? null
      : Math.max(0, Math.floor(summary.availableCount));
    return { availableCount, credits: summary.credits, error: '' };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      availableCount: null,
      credits: [],
      error: t('codex_quota.reset_credits_load_failed', { message }),
    };
  }
};

const fetchCodexQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<CodexQuotaData> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('codex_quota.missing_auth_index'));
  }

  const planTypeFromFile = resolveCodexPlanType(file);
  const requestHeader = buildCodexRequestHeader(file, t);
  const [result, resetCredits] = await Promise.all([
    apiCallApi.request({
      authIndex,
      method: 'GET',
      url: CODEX_USAGE_URL,
      header: requestHeader,
    }),
    fetchCodexResetCredits(authIndex, requestHeader, t),
  ]);

  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(result), result.statusCode);
  }

  const payload = parseCodexUsagePayload(result.body ?? result.bodyText);
  if (!payload) {
    throw new Error(t('codex_quota.empty_windows'));
  }

  const planTypeFromUsage = normalizePlanType(payload.plan_type ?? payload.planType);
  const windows = buildCodexQuotaWindows(payload, t);
  const usageResetCredits = payload.rate_limit_reset_credits ?? payload.rateLimitResetCredits;
  const usageAvailableCount = normalizeNumberValue(
    usageResetCredits?.available_count ?? usageResetCredits?.availableCount
  );
  const availableCount = resetCredits.availableCount
    ?? (resetCredits.credits.length > 0 ? resetCredits.credits.length : null)
    ?? (usageAvailableCount === null ? null : Math.max(0, Math.floor(usageAvailableCount)));

  return {
    planType: planTypeFromUsage ?? planTypeFromFile,
    windows,
    rateLimitResetCreditsAvailableCount: availableCount,
    rateLimitResetCredits: resetCredits.credits,
    rateLimitResetCreditsError: resetCredits.error,
  };
};

const createCodexRedeemRequestId = (): string => crypto.randomUUID();

const consumeCodexRateLimitResetCredit = async (
  file: AuthFileItem,
  t: TFunction
): Promise<void> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('codex_quota.missing_auth_index'));
  }

  const requestHeader = buildCodexRequestHeader(file, t);
  const result = await apiCallApi.request({
    authIndex,
    method: 'POST',
    url: CODEX_RATE_LIMIT_RESET_CREDITS_CONSUME_URL,
    header: {
      ...requestHeader,
      Accept: 'application/json',
      'OpenAI-Beta': 'codex-1',
      Originator: 'Codex Desktop',
    },
    data: JSON.stringify({ redeem_request_id: createCodexRedeemRequestId() }),
  });

  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(result), result.statusCode);
  }
};

const resetCodexQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<CodexQuotaData> => {
  await consumeCodexRateLimitResetCredit(file, t);
  return fetchCodexQuota(file, t);
};

const GEMINI_CLI_G1_CREDIT_TYPE = 'GOOGLE_ONE_AI';

const GEMINI_CLI_TIER_LABELS: Record<string, string> = {
  'free-tier': 'tier_free',
  'legacy-tier': 'tier_legacy',
  'standard-tier': 'tier_standard',
  'g1-pro-tier': 'tier_pro',
  'g1-ultra-tier': 'tier_ultra',
};

const resolveGeminiCliTierLabel = (
  payload: GeminiCliCodeAssistPayload | null,
  t: TFunction
): string | null => {
  if (!payload) return null;
  const currentTier: GeminiCliUserTier | null | undefined =
    payload.currentTier ?? payload.current_tier;
  const paidTier: GeminiCliUserTier | null | undefined =
    payload.paidTier ?? payload.paid_tier;
  const rawId = normalizeStringValue(paidTier?.id) ?? normalizeStringValue(currentTier?.id);
  if (!rawId) return null;
  const tierId = rawId.toLowerCase();
  const labelKey = GEMINI_CLI_TIER_LABELS[tierId];
  return labelKey ? t(`gemini_cli_quota.${labelKey}`) : rawId;
};

const resolveGeminiCliTierId = (
  payload: GeminiCliCodeAssistPayload | null
): string | null => {
  if (!payload) return null;
  const currentTier: GeminiCliUserTier | null | undefined =
    payload.currentTier ?? payload.current_tier;
  const paidTier: GeminiCliUserTier | null | undefined =
    payload.paidTier ?? payload.paid_tier;
  const rawId = normalizeStringValue(paidTier?.id) ?? normalizeStringValue(currentTier?.id);
  return rawId ? rawId.toLowerCase() : null;
};

const resolveGeminiCliCreditBalance = (
  payload: GeminiCliCodeAssistPayload | null
): number | null => {
  if (!payload) return null;
  const paidTier: GeminiCliUserTier | null | undefined =
    payload.paidTier ?? payload.paid_tier;
  const currentTier: GeminiCliUserTier | null | undefined =
    payload.currentTier ?? payload.current_tier;
  const tier = paidTier ?? currentTier;
  if (!tier) return null;
  const credits: GeminiCliCredits[] =
    tier.availableCredits ?? tier.available_credits ?? [];
  let total = 0;
  let found = false;
  for (const credit of credits) {
    const creditType = normalizeStringValue(credit.creditType ?? credit.credit_type);
    if (creditType !== GEMINI_CLI_G1_CREDIT_TYPE) continue;
    const amount = normalizeNumberValue(credit.creditAmount ?? credit.credit_amount);
    if (amount !== null) {
      total += amount;
      found = true;
    }
  }
  return found ? total : null;
};

const fetchGeminiCliCodeAssist = async (
  authIndex: string,
  projectId: string,
  t: TFunction
): Promise<{ tierLabel: string | null; tierId: string | null; creditBalance: number | null }> => {
  try {
    const result = await apiCallApi.request({
      authIndex,
      method: 'POST',
      url: GEMINI_CLI_CODE_ASSIST_URL,
      header: { ...GEMINI_CLI_REQUEST_HEADERS },
      data: JSON.stringify({
        cloudaicompanionProject: projectId,
        metadata: {
          ideType: 'IDE_UNSPECIFIED',
          platform: 'PLATFORM_UNSPECIFIED',
          pluginType: 'GEMINI',
          duetProject: projectId,
        },
      }),
    });

    if (result.statusCode < 200 || result.statusCode >= 300) {
      return { tierLabel: null, tierId: null, creditBalance: null };
    }

    const payload = parseGeminiCliCodeAssistPayload(result.body ?? result.bodyText);
    return {
      tierLabel: resolveGeminiCliTierLabel(payload, t),
      tierId: resolveGeminiCliTierId(payload),
      creditBalance: resolveGeminiCliCreditBalance(payload),
    };
  } catch {
    return { tierLabel: null, tierId: null, creditBalance: null };
  }
};

const readGeminiCliSupplementarySnapshot = (
  fileName: string,
  requestId: number
): { tierLabel: string | null; tierId: string | null; creditBalance: number | null } => {
  const cached = geminiCliSupplementaryCache.get(fileName);
  if (!cached || cached.requestId !== requestId) {
    return { tierLabel: null, tierId: null, creditBalance: null };
  }

  return {
    tierLabel: cached.tierLabel,
    tierId: cached.tierId,
    creditBalance: cached.creditBalance,
  };
};

const scheduleGeminiCliSupplementaryRefresh = (
  fileName: string,
  authIndex: string,
  projectId: string,
  t: TFunction
): number => {
  const requestId = (geminiCliSupplementaryRequestIds.get(fileName) ?? 0) + 1;
  geminiCliSupplementaryRequestIds.set(fileName, requestId);
  geminiCliSupplementaryCache.delete(fileName);

  void (async () => {
    const supplementary = await fetchGeminiCliCodeAssist(authIndex, projectId, t);
    if (geminiCliSupplementaryRequestIds.get(fileName) !== requestId) {
      return;
    }

    geminiCliSupplementaryCache.set(fileName, { requestId, ...supplementary });

    useQuotaStore.getState().setGeminiCliQuota((prev) => {
      const current = prev[fileName];
      if (!current || current.status !== 'success') {
        return prev;
      }

      if (
        current.tierLabel === supplementary.tierLabel &&
        current.tierId === supplementary.tierId &&
        current.creditBalance === supplementary.creditBalance
      ) {
        return prev;
      }

      return {
        ...prev,
        [fileName]: {
          ...current,
          tierLabel: supplementary.tierLabel,
          tierId: supplementary.tierId,
          creditBalance: supplementary.creditBalance,
        },
      };
    });
  })();

  return requestId;
};

const fetchGeminiCliQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<{
  fileName: string;
  supplementaryRequestId: number;
  buckets: GeminiCliQuotaBucketState[];
  tierLabel: string | null;
  tierId: string | null;
  creditBalance: number | null;
}> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('gemini_cli_quota.missing_auth_index'));
  }

  const projectId = resolveGeminiCliProjectId(file);
  if (!projectId) {
    throw new Error(t('gemini_cli_quota.missing_project_id'));
  }

  const quotaResponse = await apiCallApi.request({
    authIndex,
    method: 'POST',
    url: GEMINI_CLI_QUOTA_URL,
    header: { ...GEMINI_CLI_REQUEST_HEADERS },
    data: JSON.stringify({ project: projectId }),
  });
  if (quotaResponse.statusCode < 200 || quotaResponse.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(quotaResponse), quotaResponse.statusCode);
  }

  const payload = parseGeminiCliQuotaPayload(quotaResponse.body ?? quotaResponse.bodyText);
  const buckets = Array.isArray(payload?.buckets) ? payload?.buckets : [];

  const parsedBuckets = buckets
    .map((bucket) => {
      const modelId = normalizeGeminiCliModelId(bucket.modelId ?? bucket.model_id);
      if (!modelId) return null;
      const tokenType = normalizeStringValue(bucket.tokenType ?? bucket.token_type);
      const remainingFractionRaw = normalizeQuotaFraction(
        bucket.remainingFraction ?? bucket.remaining_fraction
      );
      const remainingAmount = normalizeNumberValue(
        bucket.remainingAmount ?? bucket.remaining_amount
      );
      const resetTime = normalizeStringValue(bucket.resetTime ?? bucket.reset_time) ?? undefined;
      let fallbackFraction: number | null = null;
      if (remainingAmount !== null) {
        fallbackFraction = remainingAmount <= 0 ? 0 : null;
      } else if (resetTime) {
        fallbackFraction = 0;
      }
      const remainingFraction = remainingFractionRaw ?? fallbackFraction;
      return {
        modelId,
        tokenType,
        remainingFraction,
        remainingAmount,
        resetTime,
      };
    })
    .filter((bucket): bucket is GeminiCliParsedBucket => bucket !== null);

  const builtBuckets = buildGeminiCliQuotaBuckets(parsedBuckets);
  const supplementaryRequestId = scheduleGeminiCliSupplementaryRefresh(
    file.name,
    authIndex,
    projectId,
    t
  );
  const supplementarySnapshot = readGeminiCliSupplementarySnapshot(
    file.name,
    supplementaryRequestId
  );

  return {
    fileName: file.name,
    supplementaryRequestId,
    buckets: builtBuckets,
    tierLabel: supplementarySnapshot.tierLabel,
    tierId: supplementarySnapshot.tierId,
    creditBalance: supplementarySnapshot.creditBalance,
  };
};

const translateAntigravityQuotaLabel = (value: string, key: string | null, t: TFunction): string =>
  key ? t(`antigravity_quota.${key}`) : value;

const translateAntigravityQuotaDescription = (
  value: string | undefined,
  t: TFunction
): string | undefined => {
  if (!value) return undefined;
  const modelsMatch = value.match(/^models within this group:\s*(.+)$/i);
  if (modelsMatch) {
    return t('antigravity_quota.group_models_description', {
      models: modelsMatch[1].trim(),
    });
  }
  const descriptionKey = resolveAntigravityDescriptionKey(value);
  if (descriptionKey) return t(`antigravity_quota.${descriptionKey}`);
  return value;
};

const getAntigravityPlanLabel = (
  subscription: AntigravityQuotaSubscription | null | undefined,
  t: TFunction
): string | null => {
  if (!subscription) return null;
  if (subscription.plan === 'free') return t('antigravity_subscription.plan_free');
  if (subscription.plan === 'pro') return t('antigravity_subscription.plan_pro');
  if (subscription.plan === 'ultra') return t('antigravity_subscription.plan_ultra');
  if (subscription.plan === 'ultra-lite') return t('antigravity_subscription.plan_ultra_lite');
  return (
    subscription.tierName ||
    subscription.tierId ||
    (subscription.plan === 'unknown' ? t('antigravity_subscription.plan_unknown') : null)
  );
};

/**
 * Antigravity 渲染入口：承载倒计时状态（renderQuotaItems 是普通函数，无法挂 hooks）。
 * 倒计时基准为「Date.now + 服务器时钟偏移」，并在最近的分钟边界自动刷新。
 */
const AntigravityQuotaItems = ({
  quota,
  t,
  helpers,
}: {
  quota: AntigravityQuotaState;
  t: TFunction;
  helpers: QuotaRenderHelpers;
}): ReactNode => {
  const serverTimeOffsetMs = quota.serverTimeOffsetMs ?? 0;
  const resetTimestamps = useMemo(
    () =>
      (quota.groups ?? []).flatMap((group) =>
        (group.buckets ?? [])
          .map((bucket) => (bucket.resetTime ? new Date(bucket.resetTime).getTime() : Number.NaN))
          .filter(Number.isFinite)
      ),
    [quota.groups]
  );
  // 首屏直接显示准确文案；后续 effect 会在最近的分钟边界更新并重新排程。
  const [nowMs, setNowMs] = useState(() => Date.now() + serverTimeOffsetMs);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const updateCountdown = () => {
      const currentNowMs = Date.now() + serverTimeOffsetMs;
      setNowMs(currentNowMs);
      const delay = getNextAntigravityCountdownUpdateDelay(resetTimestamps, currentNowMs);
      if (delay !== null) {
        timeoutId = setTimeout(updateCountdown, delay);
      }
    };

    updateCountdown();
    return () => {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, [resetTimestamps, serverTimeOffsetMs]);

  return renderAntigravityItems(quota, t, helpers, nowMs);
};

/** renderQuotaItems 以普通函数调用，无法挂 hooks；此处经 createElement 挂载倒计时组件。 */
const renderAntigravityItemsWithCountdown = (
  quota: AntigravityQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => React.createElement(AntigravityQuotaItems, { quota, t, helpers });

const renderAntigravityItems = (
  quota: AntigravityQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers,
  nowMs: number
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h } = React;
  const groups = quota.groups ?? [];
  const planLabel = getAntigravityPlanLabel(quota.subscription, t);
  const isPremiumPlan =
    quota.subscription?.plan === 'ultra' || quota.subscription?.plan === 'ultra-lite';

  const nodes: ReactNode[] = [];

  if (planLabel) {
    nodes.push(
      h(
        'div',
        { key: 'antigravity-plan', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('antigravity_quota.plan_label')),
        h(
          'span',
          { className: isPremiumPlan ? styleMap.premiumPlanValue : styleMap.codexPlanValue },
          planLabel
        )
      )
    );
  }

  if (groups.length === 0) {
    nodes.push(
      h(
        'div',
        { key: 'antigravity-empty', className: styleMap.quotaMessage },
        t('antigravity_quota.empty_models')
      )
    );
    return nodes;
  }

  groups.forEach((group) => {
    const groupLabel = translateAntigravityQuotaLabel(
      group.label,
      resolveAntigravityGroupLabelKey(group.label),
      t
    );
    const groupModels = resolveAntigravityGroupModels(group.description);
    const groupDescription = groupModels
      ? t('antigravity_quota.group_models_description', {
          models: groupModels.join(', '),
        })
      : translateAntigravityQuotaDescription(group.description, t) ??
        (group.models.length > 0
          ? t('antigravity_quota.group_models_description', {
              models: group.models.join(', '),
            })
          : undefined);

    nodes.push(
      h(
        'div',
        { key: `group-${group.id}`, className: styleMap.antigravityQuotaGroup },
        h(
          'div',
          { className: styleMap.antigravityQuotaGroupHeader },
          h('span', { className: styleMap.antigravityQuotaGroupTitle }, groupLabel),
          groupDescription && h(
            'span',
            { className: styleMap.antigravityQuotaGroupDescription },
            groupDescription
          )
        ),
        ...(group.buckets && group.buckets.length > 0
          ? group.buckets.map((bucket) => {
              const percent = Math.round(Math.max(0, Math.min(1, bucket.remainingFraction)) * 100);
              const percentLabel = t('antigravity_quota.remaining_percent', { percent });
              return h(
                'div',
                { key: bucket.id, className: styleMap.quotaRow },
                h(
                  'div',
                  { className: styleMap.quotaRowHeader },
                  h(
                    'span',
                    {
                      className: styleMap.quotaModel,
                      title: translateAntigravityQuotaDescription(bucket.description, t),
                    },
                    translateAntigravityQuotaLabel(
                      bucket.label,
                      resolveAntigravityBucketLabelKey(bucket.label, bucket.window),
                      t
                    )
                  ),
                  h(
                    'div',
                    { className: styleMap.quotaMeta },
                    h('span', { className: styleMap.quotaPercent }, percentLabel),
                    h(
                      'span',
                      { className: styleMap.quotaReset },
                      formatAntigravityResetLabel(bucket.resetTime, t, nowMs)
                    )
                  )
                ),
                h(QuotaProgressBar, {
                  percent,
                  highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
                  mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
                })
              );
            })
          : [
              h(
                'div',
                { key: group.id, className: styleMap.quotaRow },
                h(
                  'div',
                  { className: styleMap.quotaRowHeader },
                  h('span', { className: styleMap.quotaModel }, groupLabel),
                  h(
                    'div',
                    { className: styleMap.quotaMeta },
                    h(
                      'span',
                      { className: styleMap.quotaPercent },
                      `${Math.round(Math.max(0, Math.min(1, group.remainingFraction)) * 100)}%`
                    ),
                    h(
                      'span',
                      { className: styleMap.quotaReset },
                      formatAntigravityResetLabel(group.resetTime, t, nowMs)
                    )
                  )
                ),
                h(QuotaProgressBar, {
                  percent: Math.round(Math.max(0, Math.min(1, group.remainingFraction)) * 100),
                  highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
                  mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
                })
              ),
            ])
      )
    );
  });

  return nodes;
};

const PREMIUM_GEMINI_CLI_TIER_IDS = new Set(['g1-ultra-tier']);
const PREMIUM_CODEX_PLAN_TYPES = new Set(['pro', 'prolite', 'pro-lite', 'pro_lite']);

const renderCodexItems = (
  quota: CodexQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const windows = quota.windows ?? [];
  const planType = quota.planType ?? null;
  const resetCredits = quota.rateLimitResetCredits ?? [];
  const resetCreditsAvailableCount = quota.rateLimitResetCreditsAvailableCount ?? null;

  const getPlanLabel = (pt?: string | null): string | null => {
    const normalized = normalizePlanType(pt);
    if (!normalized) return null;
    if (normalized === 'pro') return t('codex_quota.plan_pro');
    if (PREMIUM_CODEX_PLAN_TYPES.has(normalized) && normalized !== 'pro') {
      return t('codex_quota.plan_prolite');
    }
    if (normalized === 'plus') return t('codex_quota.plan_plus');
    if (normalized === 'team') return t('codex_quota.plan_team');
    if (normalized === 'free') return t('codex_quota.plan_free');
    return pt || normalized;
  };

  const planLabel = getPlanLabel(planType);
  const isPremiumPlan = PREMIUM_CODEX_PLAN_TYPES.has(normalizePlanType(planType) ?? '');
  const nodes: ReactNode[] = [];

  if (planLabel) {
    const valueClass = isPremiumPlan ? styleMap.premiumPlanValue : styleMap.codexPlanValue;
    nodes.push(
      h(
        'div',
        { key: 'plan', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('codex_quota.plan_label')),
        h('span', { className: valueClass }, planLabel)
      )
    );
  }

  if (resetCreditsAvailableCount !== null) {
    nodes.push(
      h(
        'div',
        { key: 'reset-credits', className: styleMap.codexResetCredits },
        h('span', { className: styleMap.codexPlanLabel }, t('codex_quota.reset_credits_label')),
        h(
          'span',
          { className: styleMap.codexPlanValue },
          t('codex_quota.reset_credits_available', { count: resetCreditsAvailableCount })
        )
      )
    );
  }

  if (resetCredits.length > 0) {
    nodes.push(
      h(
        'div',
        { key: 'reset-credit-expiries', className: styleMap.codexResetCreditExpiries },
        ...resetCredits.map((credit) =>
          h(
            'span',
            { key: credit.id, className: styleMap.codexResetCreditExpiry },
            t('codex_quota.reset_credit_expires_at', {
              time: formatQuotaResetTime(credit.expiresAt),
            })
          )
        )
      )
    );
  }

  if (quota.rateLimitResetCreditsError) {
    nodes.push(
      h(
        'div',
        { key: 'reset-credits-error', className: styleMap.quotaWarning },
        quota.rateLimitResetCreditsError
      )
    );
  }

  if (windows.length === 0) {
    nodes.push(
      h('div', { key: 'empty', className: styleMap.quotaMessage }, t('codex_quota.empty_windows'))
    );
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...windows.map((window) => {
      const used = window.usedPercent;
      const clampedUsed = used === null ? null : Math.max(0, Math.min(100, used));
      const remaining = clampedUsed === null ? null : Math.max(0, Math.min(100, 100 - clampedUsed));
      const percentLabel = remaining === null ? '--' : `${Math.round(remaining)}%`;
      const windowLabel = window.labelKey
        ? t(window.labelKey, window.labelParams as Record<string, string | number>)
        : window.label;

      return h(
        'div',
        { key: window.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, windowLabel),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel),
            h('span', { className: styleMap.quotaReset }, window.resetLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent: remaining,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

const renderGeminiCliItems = (
  quota: GeminiCliQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const buckets = quota.buckets ?? [];
  const tierLabel = quota.tierLabel ?? null;
  const tierId = quota.tierId ?? null;
  const creditBalance = quota.creditBalance ?? null;
  const isPremiumTier = tierId !== null && PREMIUM_GEMINI_CLI_TIER_IDS.has(tierId);
  const nodes: ReactNode[] = [];

  if (tierLabel) {
    const valueClass = isPremiumTier ? styleMap.premiumPlanValue : styleMap.codexPlanValue;
    nodes.push(
      h(
        'div',
        { key: 'tier', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('gemini_cli_quota.tier_label')),
        h('span', { className: valueClass }, tierLabel)
      )
    );
  }

  if (creditBalance !== null) {
    nodes.push(
      h(
        'div',
        { key: 'credits', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('gemini_cli_quota.credit_label')),
        h(
          'span',
          { className: styleMap.codexPlanValue },
          t('gemini_cli_quota.credit_amount', { count: creditBalance })
        )
      )
    );
  }

  if (buckets.length === 0) {
    nodes.push(
      h('div', { key: 'empty', className: styleMap.quotaMessage }, t('gemini_cli_quota.empty_buckets'))
    );
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...buckets.map((bucket) => {
      const fraction = bucket.remainingFraction;
      const clamped = fraction === null ? null : Math.max(0, Math.min(1, fraction));
      const percent = clamped === null ? null : Math.round(clamped * 100);
      const percentLabel = percent === null ? '--' : `${percent}%`;
      const remainingAmountLabel =
        bucket.remainingAmount === null || bucket.remainingAmount === undefined
          ? null
          : t('gemini_cli_quota.remaining_amount', {
            count: bucket.remainingAmount,
          });
      const titleBase =
        bucket.modelIds && bucket.modelIds.length > 0 ? bucket.modelIds.join(', ') : bucket.label;
      const title = bucket.tokenType ? `${titleBase} (${bucket.tokenType})` : titleBase;

      const resetLabel = formatQuotaResetTime(bucket.resetTime);

      return h(
        'div',
        { key: bucket.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel, title }, bucket.label),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel),
            remainingAmountLabel
              ? h('span', { className: styleMap.quotaAmount }, remainingAmountLabel)
              : null,
            h('span', { className: styleMap.quotaReset }, resetLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

const buildClaudeQuotaWindows = (
  payload: ClaudeUsagePayload,
  t: TFunction
): ClaudeQuotaWindow[] => {
  const windows: ClaudeQuotaWindow[] = [];

  for (const { key, id, labelKey } of CLAUDE_USAGE_WINDOW_KEYS) {
    const window = payload[key as keyof ClaudeUsagePayload];
    if (!window || typeof window !== 'object' || !('utilization' in window)) continue;
    const typedWindow = window as { utilization: number; resets_at: string };
    const usedPercent = normalizeNumberValue(typedWindow.utilization);
    const resetLabel = formatQuotaResetTime(typedWindow.resets_at);
    windows.push({
      id,
      label: t(labelKey),
      labelKey,
      usedPercent,
      resetLabel,
    });
  }

  return windows;
};

const normalizeFlagValue = (value: unknown): boolean | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'on'].includes(trimmed)) return true;
    if (['false', '0', 'no', 'n', 'off'].includes(trimmed)) return false;
  }
  return undefined;
};

const parseClaudeProfilePayload = (payload: unknown): ClaudeProfileResponse | null => {
  if (payload === undefined || payload === null) return null;
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    if (!trimmed) return null;
    try {
      return JSON.parse(trimmed) as ClaudeProfileResponse;
    } catch {
      return null;
    }
  }
  if (typeof payload === 'object') {
    return payload as ClaudeProfileResponse;
  }
  return null;
};

const resolveClaudePlanType = (profile: ClaudeProfileResponse | null): string | null => {
  if (!profile) return null;

  const hasClaudeMax = normalizeFlagValue(profile.account?.has_claude_max);
  if (hasClaudeMax) return 'plan_max';

  const hasClaudePro = normalizeFlagValue(profile.account?.has_claude_pro);
  if (hasClaudePro) return 'plan_pro';

  const organizationType = normalizeStringValue(profile.organization?.organization_type)?.toLowerCase();
  const subscriptionStatus = normalizeStringValue(profile.organization?.subscription_status)?.toLowerCase();

  if (organizationType === 'claude_team' && subscriptionStatus === 'active') {
    return 'plan_team';
  }

  if (hasClaudeMax === false && hasClaudePro === false) return 'plan_free';

  return null;
};

const fetchClaudeQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<{ windows: ClaudeQuotaWindow[]; extraUsage?: ClaudeExtraUsage | null; planType?: string | null }> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('claude_quota.missing_auth_index'));
  }

  const [usageResult, profileResult] = await Promise.allSettled([
    apiCallApi.request({
      authIndex,
      method: 'GET',
      url: CLAUDE_USAGE_URL,
      header: { ...CLAUDE_REQUEST_HEADERS },
    }),
    apiCallApi.request({
      authIndex,
      method: 'GET',
      url: CLAUDE_PROFILE_URL,
      header: { ...CLAUDE_REQUEST_HEADERS },
    }),
  ]);

  if (usageResult.status === 'rejected') {
    throw usageResult.reason;
  }

  const result = usageResult.value;

  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(result), result.statusCode);
  }

  const payload = parseClaudeUsagePayload(result.body ?? result.bodyText);
  if (!payload) {
    throw new Error(t('claude_quota.empty_windows'));
  }

  const windows = buildClaudeQuotaWindows(payload, t);
  const planType =
    profileResult.status === 'fulfilled' &&
      profileResult.value.statusCode >= 200 &&
      profileResult.value.statusCode < 300
      ? resolveClaudePlanType(
        parseClaudeProfilePayload(profileResult.value.body ?? profileResult.value.bodyText)
      )
      : null;

  return { windows, extraUsage: payload.extra_usage, planType };
};

const renderClaudeItems = (
  quota: ClaudeQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const windows = quota.windows ?? [];
  const extraUsage = quota.extraUsage ?? null;
  const planType = quota.planType ?? null;
  const nodes: ReactNode[] = [];

  if (planType) {
    nodes.push(
      h(
        'div',
        { key: 'plan', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('claude_quota.plan_label')),
        h('span', { className: styleMap.codexPlanValue }, t(`claude_quota.${planType}`))
      )
    );
  }

  if (extraUsage && extraUsage.is_enabled) {
    const usedLabel = `$${(extraUsage.used_credits / 100).toFixed(2)} / $${(extraUsage.monthly_limit / 100).toFixed(2)}`;
    nodes.push(
      h(
        'div',
        { key: 'extra', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('claude_quota.extra_usage_label')),
        h('span', { className: styleMap.codexPlanValue }, usedLabel)
      )
    );
  }

  if (windows.length === 0) {
    nodes.push(
      h('div', { key: 'empty', className: styleMap.quotaMessage }, t('claude_quota.empty_windows'))
    );
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...windows.map((window) => {
      const used = window.usedPercent;
      const clampedUsed = used === null ? null : Math.max(0, Math.min(100, used));
      const remaining = clampedUsed === null ? null : Math.max(0, Math.min(100, 100 - clampedUsed));
      const percentLabel = remaining === null ? '--' : `${Math.round(remaining)}%`;
      const windowLabel = window.labelKey ? t(window.labelKey) : window.label;

      return h(
        'div',
        { key: window.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, windowLabel),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel),
            h('span', { className: styleMap.quotaReset }, window.resetLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent: remaining,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

export const CLAUDE_CONFIG: QuotaConfig<
  ClaudeQuotaState,
  { windows: ClaudeQuotaWindow[]; extraUsage?: ClaudeExtraUsage | null; planType?: string | null }
> = {
  type: 'claude',
  i18nPrefix: 'claude_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isClaudeFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchClaudeQuota,
  storeSelector: (state) => state.claudeQuota,
  storeSetter: 'setClaudeQuota',
  buildLoadingState: () => ({ status: 'loading', windows: [] }),
  buildSuccessState: (data) => ({
    status: 'success',
    windows: data.windows,
    extraUsage: data.extraUsage,
    planType: data.planType,
  }),
  buildErrorState: (message, status) => ({
    status: 'error',
    windows: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.claudeCard,
  controlsClassName: styles.claudeControls,
  controlClassName: styles.claudeControl,
  gridClassName: styles.claudeGrid,
  renderQuotaItems: renderClaudeItems,
};

export const ANTIGRAVITY_CONFIG: QuotaConfig<AntigravityQuotaState, AntigravityQuotaData> = {
  type: 'antigravity',
  i18nPrefix: 'antigravity_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isAntigravityFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchAntigravityQuota,
  storeSelector: (state) => state.antigravityQuota,
  storeSetter: 'setAntigravityQuota',
  buildLoadingState: () => ({ status: 'loading', groups: [], subscription: null }),
  buildSuccessState: (data) => ({
    status: 'success',
    groups: data.groups,
    subscription: data.subscription,
    serverTimeOffsetMs: data.serverTimeOffsetMs,
  }),
  buildErrorState: (message, status) => ({
    status: 'error',
    groups: [],
    subscription: null,
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.antigravityCard,
  controlsClassName: styles.antigravityControls,
  controlClassName: styles.antigravityControl,
  gridClassName: styles.antigravityGrid,
  renderQuotaItems: renderAntigravityItemsWithCountdown,
};

export const CODEX_CONFIG: QuotaConfig<CodexQuotaState, CodexQuotaData> = {
  type: 'codex',
  i18nPrefix: 'codex_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isCodexFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchCodexQuota,
  resetQuota: resetCodexQuota,
  canResetQuota: (quota) =>
    (quota.rateLimitResetCreditsAvailableCount ?? 0) > 0,
  storeSelector: (state) => state.codexQuota,
  storeSetter: 'setCodexQuota',
  buildLoadingState: () => ({
    status: 'loading',
    windows: [],
    rateLimitResetCreditsAvailableCount: null,
    rateLimitResetCredits: [],
  }),
  buildSuccessState: (data) => ({
    status: 'success',
    windows: data.windows,
    planType: data.planType,
    rateLimitResetCreditsAvailableCount: data.rateLimitResetCreditsAvailableCount,
    rateLimitResetCredits: data.rateLimitResetCredits,
    rateLimitResetCreditsError: data.rateLimitResetCreditsError,
  }),
  buildErrorState: (message, status) => ({
    status: 'error',
    windows: [],
    rateLimitResetCreditsAvailableCount: null,
    rateLimitResetCredits: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.codexCard,
  controlsClassName: styles.codexControls,
  controlClassName: styles.codexControl,
  gridClassName: styles.codexGrid,
  renderQuotaItems: renderCodexItems,
};

export const GEMINI_CLI_CONFIG: QuotaConfig<
  GeminiCliQuotaState,
  {
    fileName: string;
    supplementaryRequestId: number;
    buckets: GeminiCliQuotaBucketState[];
    tierLabel: string | null;
    tierId: string | null;
    creditBalance: number | null;
  }
> = {
  type: 'gemini-cli',
  i18nPrefix: 'gemini_cli_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) =>
    isGeminiCliFile(file) && !isRuntimeOnlyAuthFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchGeminiCliQuota,
  storeSelector: (state) => state.geminiCliQuota,
  storeSetter: 'setGeminiCliQuota',
  buildLoadingState: () => ({ status: 'loading', buckets: [], tierLabel: null, tierId: null, creditBalance: null }),
  buildSuccessState: (data) => {
    const supplementarySnapshot = readGeminiCliSupplementarySnapshot(
      data.fileName,
      data.supplementaryRequestId
    );

    return {
      status: 'success',
      buckets: data.buckets,
      tierLabel: supplementarySnapshot.tierLabel ?? data.tierLabel,
      tierId: supplementarySnapshot.tierId ?? data.tierId,
      creditBalance: supplementarySnapshot.creditBalance ?? data.creditBalance,
    };
  },
  buildErrorState: (message, status) => ({
    status: 'error',
    buckets: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.geminiCliCard,
  controlsClassName: styles.geminiCliControls,
  controlClassName: styles.geminiCliControl,
  gridClassName: styles.geminiCliGrid,
  renderQuotaItems: renderGeminiCliItems,
};

const CODEBUDDY_RESOURCE_URL = 'https://www.codebuddy.cn/billing/meter/get-user-resource';
const CODEBUDDY_PACKAGE_CODES = [
  'TCACA_code_008_cfWoLwvjU4',
  'TCACA_code_009_0XmEQc2xOf',
  'TCACA_code_038_OhvqZtiPKr',
  'TCACA_code_007_nzdH5h4Nl0',
  'TCACA_code_028_NtpWi0jzXs',
  'TCACA_code_029_6wCGEWquYy',
  'TCACA_code_030_BjSt89qTvr'
];
const CODEBUDDY_REQUEST_HEADERS = {
  Accept: 'application/json, text/plain, */*',
  'Content-Type': 'application/json',
  Origin: 'https://www.codebuddy.cn',
  Referer: 'https://www.codebuddy.cn/profile/plans-usage',
  'x-client-platform': 'web'
};

const toCodebuddyNumber = (value: unknown): number => {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
};

/**
 * CodeBuddy timestamps arrive as `YYYY-MM-DD HH:MM:SS` in China Standard Time
 * with no zone marker, so parse that shape as UTC+8 instead of letting the
 * browser fall back to its own local zone.
 */
const CODEBUDDY_NAIVE_TIME_REGEX = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/;

/**
 * Cycle bounds sit within minutes of midnight CST (`00:05` starts, `23:59:59`
 * ends), so the calendar day must be rendered in the issuer's zone as well —
 * a viewer west of UTC+8 would otherwise see every date shifted one day back.
 */
const CODEBUDDY_TIME_ZONE = 'Asia/Shanghai';

/**
 * `CapacityType` 4 identifies the IDE subscription; every other type is a
 * one-off package that expires instead of rolling over. `InUsage` only marks
 * which package the account currently deducts from — a gift package is
 * normally the one being consumed, so it must not imply a subscription.
 */
const isCodebuddySubscription = (account: CodebuddyResourceAccount): boolean =>
  Number(account.CapacityType) === 4;

const parseCodebuddyInstantMs = (value: unknown): number | null => {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    return value < 1e11 ? value * 1000 : value;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return parseCodebuddyInstantMs(Number(trimmed));

  const normalized = CODEBUDDY_NAIVE_TIME_REGEX.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}+08:00`
    : trimmed;
  const ms = new Date(normalized).getTime();
  return Number.isFinite(ms) ? ms : null;
};

/** Expiry of one-off packages: ExpiredTime, then DeductionEndTime, then the cycle end. */
const resolveCodebuddyExpiresAt = (account: CodebuddyResourceAccount): string | undefined => {
  const candidates = [account.ExpiredTime, account.DeductionEndTime, account.CycleEndTime];
  for (const candidate of candidates) {
    const ms = parseCodebuddyInstantMs(candidate);
    if (ms !== null) return new Date(ms).toISOString();
  }
  return undefined;
};

const formatCodebuddyDate = (value: unknown): string => {
  const ms = parseCodebuddyInstantMs(value);
  return ms === null
    ? '-'
    : formatQuotaExpiryDate(new Date(ms).toISOString(), {
        timeZone: CODEBUDDY_TIME_ZONE
      });
};

const parseCodebuddyResourcePayload = (value: unknown): CodebuddyResourceResponse | null => {
  if (typeof value === 'string') {
    try {
      return parseCodebuddyResourcePayload(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== 'object') return null;
  return value as CodebuddyResourceResponse;
};

const resolveCodebuddyPackageLabel = (
  packageCode: unknown,
  packageName: unknown,
  t: TFunction,
  isPrimaryUsage: boolean
): string => {
  const code = typeof packageCode === 'string' ? packageCode.trim() : '';
  const name = typeof packageName === 'string' ? packageName.trim() : '';

  if (isPrimaryUsage) {
    return t('codebuddy_quota.base_usage');
  }
  if (code === 'TCACA_code_007_nzdH5h4Nl0') {
    return t('codebuddy_quota.gift_package');
  }
  // The official catalog identifies this product as the extra/add-on package.
  if (code === 'TCACA_code_009_0XmEQc2xOf') {
    return t('codebuddy_quota.top_up_package');
  }
  return name || code || t('codebuddy_quota.base_usage');
};

const buildCodebuddyQuotaData = (
  payload: CodebuddyResourceResponse | null,
  t: TFunction
): CodebuddyQuotaData => {
  if (!payload || Number(payload.code) !== 0) {
    throw new Error(payload?.msg || t('codebuddy_quota.empty_data'));
  }

  const accounts = payload.data?.Response?.Data?.Accounts ?? [];
  const rows: CodebuddyQuotaRow[] = accounts
    .map((account, index) => {
      // Capacity* is the lifetime/account total. Use CycleCapacity* for the
      // currently active billing cycle when CodeBuddy provides those fields.
      const isPrimaryUsage = isCodebuddySubscription(account);
      const hasCycleValues =
        account.CycleCapacitySize !== undefined ||
        account.CycleCapacityRemain !== undefined ||
        account.CycleCapacityUsed !== undefined;
      const limit = toCodebuddyNumber(account.CycleCapacitySize ?? account.CapacitySize);
      const remaining = toCodebuddyNumber(
        account.CycleCapacityRemain ?? account.CapacityRemain
      );
      const used =
        account.CycleCapacityUsed !== undefined
          ? toCodebuddyNumber(account.CycleCapacityUsed)
          : hasCycleValues
            ? Math.max(0, limit - remaining)
            : toCodebuddyNumber(account.CapacityUsed);

      return {
        id: String(account.AccountId ?? account.PackageCode ?? index),
        label: resolveCodebuddyPackageLabel(
          account.PackageCode,
          account.PackageName,
          t,
          isPrimaryUsage
        ),
        used,
        limit,
        remaining,
        unit: account.CapacityUnit,
        packageCode: account.PackageCode,
        packageName: account.PackageName,
        capacityType: Number(account.CapacityType),
        inUsage: account.InUsage,
        cycleStart: account.CycleStartTime,
        cycleEnd: account.CycleEndTime,
        expiresAt: resolveCodebuddyExpiresAt(account)
      };
    })
    .filter(
      (row) => row.remaining > 0 || row.inUsage === true || row.capacityType === 4
    );

  if (rows.length === 0) throw new Error(t('codebuddy_quota.empty_data'));
  return {
    rows,
    totalUsed: rows.reduce((sum, row) => sum + row.used, 0),
    totalLimit: rows.reduce((sum, row) => sum + row.limit, 0),
    totalRemaining: rows.reduce((sum, row) => sum + row.remaining, 0)
  };
};

const fetchCodebuddyQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<CodebuddyQuotaData> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  const rawAccessToken = file['access_token'] ?? file['accessToken'];
  const accessToken = typeof rawAccessToken === 'string' ? rawAccessToken.trim() : '';
  if (!authIndex && !accessToken) {
    throw new Error(t('codebuddy_quota.missing_auth_index'));
  }

  const result = await apiCallApi.request({
    ...(authIndex ? { authIndex } : {}),
    method: 'POST',
    url: CODEBUDDY_RESOURCE_URL,
    header: {
      ...CODEBUDDY_REQUEST_HEADERS,
      ...(authIndex
        ? { Authorization: 'Bearer $TOKEN$' }
        : accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : {})
    },
    data: JSON.stringify({
      PageNumber: 1,
      PageSize: 200,
      ProductCode: 'p_tcaca',
      Status: [0, 3],
      OnlyValidPeriod: true,
      PackageCodes: CODEBUDDY_PACKAGE_CODES,
      NeedInUsage: true
    })
  });

  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(result), result.statusCode);
  }
  return buildCodebuddyQuotaData(
    parseCodebuddyResourcePayload(result.body ?? result.bodyText),
    t
  );
};

type CodebuddyQuotaRenderRow = CodebuddyQuotaRow & { estimated?: boolean };

/**
 * Shared row layout for CodeBuddy and CodeBuddy AI: the plan/package name sits
 * on top, then every quota batch shows its limit, remaining percentage and
 * expiry/reset date above its own progress bar.
 */
const renderCodebuddyQuotaRows = (
  title: string,
  rows: CodebuddyQuotaRenderRow[],
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const summary = h(
    'div',
    { key: 'summary', className: styleMap.codexPlan },
    h('span', { className: styleMap.codexPlanLabel }, title)
  );

  const rowNodes = rows.map((row) => {
    const remainingPercent = row.limit > 0
      ? Math.max(0, Math.min(100, Math.round((row.remaining / row.limit) * 100)))
      : null;
    // Subscription rows expire at CycleEndTime; gift/top-up packages carry their
    // own expiry (ExpiredTime / DeductionEndTime).
    const isSubscriptionRow = row.capacityType === 4;
    const expiryLabel = formatCodebuddyDate(
      isSubscriptionRow ? row.cycleEnd : row.expiresAt
    );
    const period = expiryLabel === '-'
      ? ''
      : t('codebuddy_quota.expires_hint', { hint: expiryLabel });
    const periodTitle = !isSubscriptionRow && row.estimated
      ? t('codebuddy_ai_quota.expires_estimated', { date: expiryLabel })
      : undefined;
    return h(
      'div',
      { key: row.id, className: styleMap.quotaRow },
      h(
        'div',
        { className: styleMap.quotaRowHeader },
        h('span', { className: styleMap.quotaModel }, row.label),
        h(
          'div',
          { className: styleMap.quotaMeta },
          h('span', { className: styleMap.quotaPercent }, formatCreditAmount(row.limit)),
          h(
            'span',
            { className: styleMap.quotaAmount },
            remainingPercent == null ? '-' : `${remainingPercent}%`
          ),
          period
            ? h(
                'span',
                {
                  className: styleMap.quotaReset,
                  ...(periodTitle ? { title: periodTitle } : {}),
                },
                period
              )
            : null
        )
      ),
      h(QuotaProgressBar, {
        percent: remainingPercent,
        highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
        mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD
      })
    );
  });

  return h(Fragment, null, summary, ...rowNodes);
};

const renderCodebuddyItems = (
  quota: CodebuddyQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const rows = quota.rows ?? [];
  // The card title names the plan itself, so prefer the subscription row and
  // only fall back to the package being consumed when no subscription exists.
  const baseUsageRow =
    rows.find((row) => row.capacityType === 4) ?? rows.find((row) => row.inUsage === true);
  return renderCodebuddyQuotaRows(
    baseUsageRow?.packageName ?? t('codebuddy_quota.remaining'),
    rows,
    t,
    helpers
  );
};

export const CODEBUDDY_CONFIG: QuotaConfig<CodebuddyQuotaState, CodebuddyQuotaData> = {
  type: 'codebuddy',
  i18nPrefix: 'codebuddy_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isCodebuddyFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchCodebuddyQuota,
  storeSelector: (state) => state.codebuddyQuota,
  storeSetter: 'setCodebuddyQuota',
  buildLoadingState: () => ({ status: 'loading', rows: [] }),
  buildSuccessState: (data) => ({
    status: 'success',
    rows: data.rows,
    totalUsed: data.totalUsed,
    totalLimit: data.totalLimit,
    totalRemaining: data.totalRemaining
  }),
  buildErrorState: (message, status) => ({
    status: 'error',
    rows: [],
    error: message,
    errorStatus: status
  }),
  cardClassName: styles.kimiCard,
  controlsClassName: styles.kimiControls,
  controlClassName: styles.kimiControl,
  gridClassName: styles.kimiGrid,
  renderQuotaItems: renderCodebuddyItems
};

const fetchKimiQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<KimiQuotaRow[]> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('kimi_quota.missing_auth_index'));
  }

  const result = await apiCallApi.request({
    authIndex,
    method: 'GET',
    url: KIMI_USAGE_URL,
    header: { ...KIMI_REQUEST_HEADERS },
  });

  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(result), result.statusCode);
  }

  const payload = parseKimiUsagePayload(result.body ?? result.bodyText);
  if (!payload) {
    throw new Error(t('kimi_quota.empty_data'));
  }

  return buildKimiQuotaRows(payload);
};

const renderKimiItems = (
  quota: KimiQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h } = React;
  const rows = quota.rows ?? [];

  if (rows.length === 0) {
    return h('div', { className: styleMap.quotaMessage }, t('kimi_quota.empty_data'));
  }

  return rows.map((row) => {
    const limit = row.limit;
    const used = row.used;
    const remaining =
      limit > 0
        ? Math.max(0, Math.min(100, Math.round(((limit - used) / limit) * 100)))
        : used > 0
          ? 0
          : null;
    const percentLabel = remaining === null ? '--' : `${remaining}%`;
    const rowLabel = row.labelKey
      ? t(row.labelKey, (row.labelParams ?? {}) as Record<string, string | number>)
      : row.label ?? '';
    const resetLabel = formatKimiResetHint(t, row.resetHint);

    return h(
      'div',
      { key: row.id, className: styleMap.quotaRow },
      h(
        'div',
        { className: styleMap.quotaRowHeader },
        h('span', { className: styleMap.quotaModel }, rowLabel),
        h(
          'div',
          { className: styleMap.quotaMeta },
          h('span', { className: styleMap.quotaPercent }, percentLabel),
          limit > 0
            ? h('span', { className: styleMap.quotaAmount }, `${used} / ${limit}`)
            : null,
          resetLabel
            ? h('span', { className: styleMap.quotaReset }, resetLabel)
            : null
        )
      ),
      h(QuotaProgressBar, {
        percent: remaining,
        highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
        mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
      })
    );
  });
};

export const KIMI_CONFIG: QuotaConfig<KimiQuotaState, KimiQuotaRow[]> = {
  type: 'kimi',
  i18nPrefix: 'kimi_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isKimiFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchKimiQuota,
  storeSelector: (state) => state.kimiQuota,
  storeSetter: 'setKimiQuota',
  buildLoadingState: () => ({ status: 'loading', rows: [] }),
  buildSuccessState: (rows) => ({ status: 'success', rows }),
  buildErrorState: (message, status) => ({
    status: 'error',
    rows: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.kimiCard,
  controlsClassName: styles.kimiControls,
  controlClassName: styles.kimiControl,
  gridClassName: styles.kimiGrid,
  renderQuotaItems: renderKimiItems,
};

interface QoderQuotaData {
  rows: QoderQuotaRow[];
  userType?: string;
  usageType?: string;
  isQuotaExceeded?: boolean;
  expiresAt?: string;
}

const fetchQoderQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<QoderQuotaData> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('qoder_quota.missing_auth_index'));
  }

  const result = await apiCallApi.request({
    authIndex,
    method: 'GET',
    url: QODER_USAGE_URL,
    header: { ...QODER_REQUEST_HEADERS },
  });

  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(result), result.statusCode);
  }

  const payload = parseQoderUsagePayload(result.body ?? result.bodyText);
  if (!payload) {
    throw new Error(t('qoder_quota.empty_data'));
  }

  const rows = buildQoderQuotaRows(payload);
  return {
    rows,
    userType: typeof payload.userType === 'string' ? payload.userType : undefined,
    usageType: typeof payload.usageType === 'string' ? payload.usageType : undefined,
    isQuotaExceeded: Boolean(payload.isQuotaExceeded),
    expiresAt: resolveQoderExpiresAt(payload.expiresAt),
  };
};

const renderQoderItems = (
  quota: QoderQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const rows = quota.rows ?? [];
  const planLabel = formatQoderPlanLabel(quota.userType) || null;
  const resetLabel = formatQuotaResetTime(quota.expiresAt);
  const hasReset = Boolean(quota.expiresAt) && resetLabel !== '-';
  const nodes: ReactNode[] = [];

  if (planLabel || hasReset) {
    const planNodes: ReactNode[] = [];
    if (planLabel) {
      planNodes.push(
        h('span', { key: 'plan-label', className: styleMap.codexPlanLabel }, t('qoder_quota.plan_label')),
        h('span', { key: 'plan-value', className: styleMap.codexPlanValue }, planLabel)
      );
    }
    if (planLabel && hasReset) {
      planNodes.push(h('span', { key: 'plan-sep', className: styleMap.codexPlanLabel }, '·'));
    }
    if (hasReset) {
      planNodes.push(
        h('span', { key: 'reset-label', className: styleMap.codexPlanLabel }, t('qoder_quota.reset_label')),
        h('span', { key: 'reset-value', className: styleMap.codexPlanValue }, resetLabel)
      );
    }
    nodes.push(h('div', { key: 'plan-reset', className: styleMap.codexPlan }, ...planNodes));
  }

  if (rows.length === 0) {
    nodes.push(h('div', { key: 'empty', className: styleMap.quotaMessage }, t('qoder_quota.empty_data')));
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...rows.map((row) => {
      const limit = row.limit;
      const used = row.used;

      let remainingPercent: number | null = null;
      if (typeof row.usedPercent === 'number' && Number.isFinite(row.usedPercent)) {
        remainingPercent = Math.max(0, Math.min(100, Math.round(100 - row.usedPercent)));
      } else if (limit > 0) {
        remainingPercent = Math.max(0, Math.min(100, Math.round(((limit - used) / limit) * 100)));
      } else if (row.limitReached) {
        remainingPercent = 0;
      }

      if (row.limitReached && remainingPercent !== null && remainingPercent > 0 && limit <= 0) {
        remainingPercent = 0;
      }

      const percentLabel = remainingPercent === null ? '--' : `${remainingPercent}%`;
      const rowLabel = row.labelKey ? t(row.labelKey) : row.label ?? t('qoder_quota.credits');

      return h(
        'div',
        { key: row.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, rowLabel),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent: remainingPercent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

export const QODER_CONFIG: QuotaConfig<QoderQuotaState, QoderQuotaData> = {
  type: 'qoder',
  i18nPrefix: 'qoder_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isQoderFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchQoderQuota,
  renderHeaderActions: () => React.createElement(QoderAutoCheckinToggle),
  storeSelector: (state) => state.qoderQuota,
  storeSetter: 'setQoderQuota',
  buildLoadingState: () => ({ status: 'loading', rows: [] }),
  buildSuccessState: (data) => ({
    status: 'success',
    rows: data.rows,
    userType: data.userType,
    usageType: data.usageType,
    isQuotaExceeded: data.isQuotaExceeded ?? data.rows.some((row) => row.limitReached),
    expiresAt: data.expiresAt,
  }),
  buildErrorState: (message, status) => ({
    status: 'error',
    rows: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.qoderCard,
  controlsClassName: styles.qoderControls,
  controlClassName: styles.qoderControl,
  gridClassName: styles.qoderGrid,
  renderQuotaItems: renderQoderItems,
};

const PREMIUM_COPILOT_PLAN_TYPES = new Set([
  'individual',
  'business',
  'enterprise',
  'pro+',
  'pro_plus',
  'proplus',
  'max',
]);

const resolveCopilotPlanType = (
  plan?: string | null,
  accessTypeSku?: string | null
): string | null => {
  const sku = (accessTypeSku ?? '').toLowerCase();
  const planNorm = (plan ?? '').toLowerCase().trim();

  // Free limited SKU can still report copilot_plan=individual; prefer free.
  if (sku.includes('free') || planNorm === 'free') {
    return 'free';
  }
  if (planNorm === 'individual' || planNorm === 'pro') {
    return 'individual';
  }
  if (planNorm === 'business' || planNorm === 'pro+' || planNorm === 'pro_plus' || planNorm === 'proplus') {
    return 'business';
  }
  if (planNorm === 'enterprise' || planNorm === 'max') {
    return 'enterprise';
  }
  return planNorm || null;
};

const getCopilotPlanLabel = (planType?: string | null, t?: TFunction): string | null => {
  if (!planType || !t) return planType ?? null;
  if (planType === 'free') return t('copilot_quota.plan_free');
  if (planType === 'individual') return t('copilot_quota.plan_individual');
  if (planType === 'business') return t('copilot_quota.plan_business');
  if (planType === 'enterprise') return t('copilot_quota.plan_enterprise');
  return planType;
};

const fetchCopilotQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<CopilotQuotaData> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('copilot_quota.missing_auth_index'));
  }

  try {
    const result = await apiClient.get<Record<string, unknown>>(`/copilot-quota?auth_index=${encodeURIComponent(authIndex)}`);

    const payload = result as Record<string, unknown>;
    const rows: CopilotQuotaRow[] = [];
    const rawPlan = typeof payload.copilot_plan === 'string' ? payload.copilot_plan : null;
    const accessTypeSku =
      typeof payload.access_type_sku === 'string' ? payload.access_type_sku : null;
    const quotaResetDate =
      typeof payload.quota_reset_date === 'string' && payload.quota_reset_date.trim()
        ? payload.quota_reset_date
        : null;
    const planType = resolveCopilotPlanType(rawPlan, accessTypeSku);

    const quotaSnapshots = payload.quota_snapshots as Record<string, unknown> | undefined;
    if (!quotaSnapshots || typeof quotaSnapshots !== 'object') {
      return { rows, planType, accessTypeSku, quotaResetDate };
    }

    const parseQuotaDetail = (detail: unknown) => {
      if (!detail || typeof detail !== 'object') {
        return null;
      }
      const d = detail as Record<string, unknown>;
      const entitlement = Number(d.entitlement ?? d.Entitlement ?? 0);
      // GitHub may return remaining=-1 when overshot; clamp for display.
      const remainingRaw = Number(d.remaining ?? d.Remaining ?? d.quota_remaining ?? d.QuotaRemaining ?? 0);
      const remaining = Number.isFinite(remainingRaw) ? Math.max(0, remainingRaw) : 0;
      const unlimited = Boolean(d.unlimited ?? d.Unlimited ?? false);
      // Skip empty/unavailable buckets (common for free premium_interactions).
      if (!Number.isFinite(entitlement) || entitlement <= 0) {
        return null;
      }
      if (unlimited && entitlement <= 0) {
        return null;
      }
      const used = Math.max(0, entitlement - remaining);
      // GitHub historically returned fraction (0-1); current API returns percent (0-100).
      let percentRemaining = Number(d.percent_remaining ?? d.PercentRemaining ?? NaN);
      if (!Number.isFinite(percentRemaining)) {
        percentRemaining = (remaining / entitlement) * 100;
      } else if (percentRemaining > 0 && percentRemaining <= 1) {
        percentRemaining = percentRemaining * 100;
      } else if (percentRemaining === 0 && remaining > 0) {
        percentRemaining = (remaining / entitlement) * 100;
      }
      percentRemaining = Math.round(Math.max(0, Math.min(100, percentRemaining)));

      return {
        used,
        limit: entitlement,
        remaining,
        remainingPercent: percentRemaining,
      };
    };

    const chatData = parseQuotaDetail(quotaSnapshots.chat ?? quotaSnapshots.Chat);
    if (chatData) {
      rows.push({
        id: 'chat',
        labelKey: 'copilot_quota.chat_label',
        ...chatData,
      });
    }

    const completionsData = parseQuotaDetail(quotaSnapshots.completions ?? quotaSnapshots.Completions);
    if (completionsData) {
      rows.push({
        id: 'completions',
        labelKey: 'copilot_quota.completions_label',
        ...completionsData,
      });
    }

    // Pro / Business / Enterprise primarily meter premium interactions.
    const premiumData = parseQuotaDetail(quotaSnapshots.premium_interactions ?? quotaSnapshots.PremiumInteractions);
    if (premiumData) {
      rows.push({
        id: 'premium_interactions',
        labelKey: 'copilot_quota.premium_interactions_label',
        ...premiumData,
      });
    }

    return { rows, planType, accessTypeSku, quotaResetDate };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : t('common.unknown_error');
    const status = getStatusFromError(err);
    throw createStatusError(message, status);
  }
};

const renderCopilotItems = (
  quota: CopilotQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const rows = quota.rows ?? [];
  const planType = quota.planType ?? null;
  const planLabel = getCopilotPlanLabel(planType, t);
  const resetLabel = formatQuotaResetDate(quota.quotaResetDate ?? undefined);
  const hasReset = Boolean(quota.quotaResetDate) && resetLabel !== '-';
  const nodes: ReactNode[] = [];

  if (planLabel || hasReset) {
    const isPremiumPlan = PREMIUM_COPILOT_PLAN_TYPES.has(planType ?? '');
    const valueClass = isPremiumPlan ? styleMap.premiumPlanValue : styleMap.codexPlanValue;
    const planNodes: ReactNode[] = [];
    if (planLabel) {
      planNodes.push(
        h('span', { key: 'plan-label', className: styleMap.codexPlanLabel }, t('copilot_quota.plan_label')),
        h('span', { key: 'plan-value', className: valueClass }, planLabel)
      );
    }
    if (planLabel && hasReset) {
      planNodes.push(h('span', { key: 'plan-sep', className: styleMap.codexPlanLabel }, '·'));
    }
    if (hasReset) {
      planNodes.push(
        h('span', { key: 'reset-label', className: styleMap.codexPlanLabel }, t('copilot_quota.reset_label')),
        h('span', { key: 'reset-value', className: styleMap.codexPlanValue }, resetLabel)
      );
    }
    nodes.push(h('div', { key: 'plan-reset', className: styleMap.codexPlan }, ...planNodes));
  }

  if (rows.length === 0) {
    nodes.push(h('div', { key: 'empty', className: styleMap.quotaMessage }, t('copilot_quota.empty')));
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...rows.map((row: CopilotQuotaRow) => {
      const remaining = row.remainingPercent ?? null;
      const clampedRemaining = remaining === null ? null : Math.max(0, Math.min(100, remaining));
      const percentLabel = clampedRemaining === null ? '--' : `${Math.round(clampedRemaining)}%`;
      const rowLabel = row.labelKey ? t(row.labelKey) : row.label || row.id;

      return h(
        'div',
        { key: row.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, rowLabel),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent: clampedRemaining,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

export const COPILOT_CONFIG: QuotaConfig<CopilotQuotaState, CopilotQuotaData> = {
  type: 'copilot',
  i18nPrefix: 'copilot_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isCopilotFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchCopilotQuota,
  storeSelector: (state) => state.copilotQuota,
  storeSetter: 'setCopilotQuota',
  buildLoadingState: () => ({ status: 'loading', rows: [] }),
  buildSuccessState: (data) => ({
    status: 'success',
    rows: data.rows,
    planType: data.planType,
    accessTypeSku: data.accessTypeSku,
    quotaResetDate: data.quotaResetDate,
  }),
  buildErrorState: (message, status) => ({
    status: 'error',
    rows: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.codexCard,
  controlsClassName: styles.codexControls,
  controlClassName: styles.codexControl,
  gridClassName: styles.codexGrid,
  renderQuotaItems: renderCopilotItems,
};

const resolveKiroPlanLabel = (payload: Record<string, unknown>): string | null => {
  const usage = payload.usage as Record<string, unknown> | undefined;
  const quotaStatus = payload.quota_status as Record<string, unknown> | undefined;
  const subscription =
    (usage?.subscriptionInfo as Record<string, unknown> | undefined) ??
    (usage?.subscription_info as Record<string, unknown> | undefined) ??
    (quotaStatus?.subscription as Record<string, unknown> | undefined);
  if (!subscription) return null;
  const title =
    subscription.subscriptionTitle ??
    subscription.subscription_title ??
    subscription.type ??
    subscription.subscription_type;
  if (typeof title !== 'string') return null;
  const trimmed = title.trim();
  return trimmed || null;
};

const resolveKiroNextReset = (payload: Record<string, unknown>): string | undefined => {
  const usage = payload.usage as Record<string, unknown> | undefined;
  const quotaStatus = payload.quota_status as Record<string, unknown> | undefined;
  const raw =
    quotaStatus?.next_reset ??
    usage?.nextDateReset ??
    usage?.next_date_reset;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    // API may return ms or seconds; values above year 2100-in-seconds are treated as ms.
    const ms = raw > 1e12 ? raw : raw > 1e10 ? raw : raw * 1000;
    return new Date(ms).toISOString();
  }
  return undefined;
};

const pushKiroQuotaRow = (
  rows: KiroQuotaRow[],
  id: string,
  labelKey: string,
  used: number,
  limit: number
) => {
  if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) return;
  const remaining = limit - used;
  rows.push({
    id,
    labelKey,
    used,
    limit,
    remaining: remaining > 0 ? remaining : 0,
    remainingPercent: Math.round((Math.max(0, remaining) / limit) * 100),
  });
};

const fetchKiroQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<KiroQuotaData> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('kiro_quota.missing_auth_index'));
  }

  try {
    const result = await apiClient.get<Record<string, unknown>>(
      `/kiro-quota?auth_index=${encodeURIComponent(authIndex)}`
    );

    const payload = result as Record<string, unknown>;
    const rows: KiroQuotaRow[] = [];
    const planType = resolveKiroPlanLabel(payload);
    const nextReset = resolveKiroNextReset(payload);

    const usage = payload.usage as Record<string, unknown> | undefined;
    const usageBreakdownList = usage?.usageBreakdownList as Array<Record<string, unknown>> | undefined;
    if (usageBreakdownList && Array.isArray(usageBreakdownList)) {
      for (const breakdown of usageBreakdownList) {
        const resourceType = String(breakdown.resourceType ?? '');
        const used = Number(breakdown.currentUsageWithPrecision ?? 0);
        const limit = Number(breakdown.usageLimitWithPrecision ?? 0);

        let id = '';
        let labelKey = '';
        if (resourceType === 'CREDIT' || resourceType.includes('CREDIT')) {
          id = 'credit';
          labelKey = 'kiro_quota.credit_label';
        } else if (resourceType === 'AGENTIC_REQUEST' || resourceType.includes('AGENTIC')) {
          id = 'agentic_request';
          labelKey = 'kiro_quota.agentic_request_label';
        } else if (resourceType) {
          id = resourceType.toLowerCase();
          labelKey = '';
        }

        if (id) {
          if (labelKey) {
            pushKiroQuotaRow(rows, id, labelKey, used, limit);
          } else {
            const remaining = limit - used;
            rows.push({
              id,
              label: resourceType,
              used,
              limit,
              remaining: remaining > 0 ? remaining : 0,
              remainingPercent: limit ? Math.round((Math.max(0, remaining) / limit) * 100) : undefined,
            });
          }
        }

        const freeTrial = breakdown.freeTrialInfo as Record<string, unknown> | undefined;
        if (freeTrial) {
          const freeUsed = Number(freeTrial.currentUsageWithPrecision ?? 0);
          const freeLimit = Number(freeTrial.usageLimitWithPrecision ?? 0);
          pushKiroQuotaRow(rows, `${id || 'base'}_free_trial`, 'kiro_quota.free_trial_label', freeUsed, freeLimit);
        }
      }
    }

    return { rows, planType, nextReset };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : t('common.unknown_error');
    const status = getStatusFromError(err);
    throw createStatusError(message, status);
  }
};

const renderKiroItems = (
  quota: KiroQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const rows = quota.rows ?? [];
  const planLabel = quota.planType?.trim() || null;
  const resetLabel = formatQuotaResetTime(quota.nextReset);
  const hasReset = Boolean(quota.nextReset) && resetLabel !== '-';
  const nodes: ReactNode[] = [];

  if (planLabel || hasReset) {
    const planNodes: ReactNode[] = [];
    if (planLabel) {
      planNodes.push(
        h('span', { key: 'plan-label', className: styleMap.codexPlanLabel }, t('kiro_quota.plan_label')),
        h('span', { key: 'plan-value', className: styleMap.codexPlanValue }, planLabel)
      );
    }
    if (planLabel && hasReset) {
      planNodes.push(h('span', { key: 'plan-sep', className: styleMap.codexPlanLabel }, '·'));
    }
    if (hasReset) {
      planNodes.push(
        h('span', { key: 'reset-label', className: styleMap.codexPlanLabel }, t('kiro_quota.reset_label')),
        h('span', { key: 'reset-value', className: styleMap.codexPlanValue }, resetLabel)
      );
    }
    nodes.push(h('div', { key: 'plan-reset', className: styleMap.codexPlan }, ...planNodes));
  }

  if (rows.length === 0) {
    nodes.push(h('div', { key: 'empty', className: styleMap.quotaMessage }, t('kiro_quota.empty')));
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...rows.map((row: KiroQuotaRow) => {
      const remaining = row.remainingPercent ?? null;
      const clampedRemaining = remaining === null ? null : Math.max(0, Math.min(100, remaining));
      const percentLabel = clampedRemaining === null ? '--' : `${Math.round(clampedRemaining)}%`;
      const rowLabel = row.labelKey ? t(row.labelKey) : row.label || row.id;

      return h(
        'div',
        { key: row.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, rowLabel),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent: clampedRemaining,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

export const KIRO_CONFIG: QuotaConfig<KiroQuotaState, KiroQuotaData> = {
  type: 'kiro',
  i18nPrefix: 'kiro_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isKiroFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchKiroQuota,
  storeSelector: (state) => state.kiroQuota,
  storeSetter: 'setKiroQuota',
  buildLoadingState: () => ({ status: 'loading', rows: [] }),
  buildSuccessState: (data) => ({
    status: 'success',
    rows: data.rows,
    planType: data.planType,
    nextReset: data.nextReset,
  }),
  buildErrorState: (message, status) => ({
    status: 'error',
    rows: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.kiroCard,
  controlsClassName: styles.codexControls,
  controlClassName: styles.codexControl,
  gridClassName: styles.codexGrid,
  renderQuotaItems: renderKiroItems,
};

const toXaiRecord = (value: unknown): Record<string, unknown> | null => {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
};

const resolveXaiUserId = (file: AuthFileItem): string | null => {
  const metadata = toXaiRecord(file.metadata);
  const attributes = toXaiRecord(file.attributes);
  const oauth = toXaiRecord(file.oauth ?? metadata?.oauth ?? attributes?.oauth);
  const user = toXaiRecord(file.user ?? metadata?.user ?? attributes?.user);

  const candidates = [
    file.sub,
    file.subject,
    file.user_id,
    file.userId,
    metadata?.sub,
    metadata?.subject,
    metadata?.user_id,
    metadata?.userId,
    attributes?.sub,
    attributes?.subject,
    attributes?.user_id,
    attributes?.userId,
    oauth?.sub,
    oauth?.subject,
    user?.sub,
    user?.id,
  ];

  for (const candidate of candidates) {
    const userId = normalizeStringValue(candidate);
    if (userId) return userId;
  }

  return null;
};

const buildXaiRequestHeaders = (file: AuthFileItem): Record<string, string> => {
  const headers: Record<string, string> = { ...XAI_REQUEST_HEADERS };
  const userId = resolveXaiUserId(file);
  if (userId) {
    headers['x-userid'] = userId;
  }
  return headers;
};

const requestXaiBilling = async (
  authIndex: string,
  url: string,
  header: Record<string, string>
): Promise<XaiBillingSummary | null> => {
  const result = await apiCallApi.request({
    authIndex,
    method: 'GET',
    url,
    header,
  });

  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(result), result.statusCode);
  }

  const payload = parseXaiBillingPayload(result.body ?? result.bodyText);
  return buildXaiBillingSummary(payload?.config);
};

const XAI_PAID_HEALTH_REQUEST_TIMEOUT_MS = 15000;

const requestXaiPaidHealth = async (authIndex: string): Promise<XaiBillingSummary> => {
  const [profileRequest, chatRequest] = await Promise.allSettled([
    apiCallApi.request(
      {
        authIndex,
        method: 'GET',
        url: XAI_API_ME_URL,
        header: XAI_API_REQUEST_HEADERS,
      },
      { timeout: XAI_PAID_HEALTH_REQUEST_TIMEOUT_MS }
    ),
    apiCallApi.request(
      {
        authIndex,
        method: 'POST',
        url: XAI_API_CHAT_URL,
        header: {
          ...XAI_API_REQUEST_HEADERS,
          'Content-Type': 'application/json',
        },
        data: JSON.stringify({
          model: XAI_PAID_HEALTH_MODEL,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 1,
          stream: false,
        }),
      },
      { timeout: XAI_PAID_HEALTH_REQUEST_TIMEOUT_MS }
    ),
  ]);

  if (chatRequest.status === 'rejected') throw chatRequest.reason;
  if (chatRequest.value.statusCode < 200 || chatRequest.value.statusCode >= 300) {
    throw createStatusError(
      getApiCallErrorMessage(chatRequest.value),
      chatRequest.value.statusCode
    );
  }

  const profile =
    profileRequest.status === 'fulfilled' &&
    profileRequest.value.statusCode >= 200 &&
    profileRequest.value.statusCode < 300
      ? profileRequest.value.body
      : null;
  return buildXaiPaidHealthSummary(profile);
};

const fetchXaiQuota = async (file: AuthFileItem, t: TFunction): Promise<XaiBillingSummary> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('xai_quota.missing_auth_index'));
  }

  if (isPaidXaiAuthFile(file)) {
    return requestXaiPaidHealth(authIndex);
  }

  const requestHeader = buildXaiRequestHeaders(file);
  const [weeklyResult, monthlyResult] = await Promise.allSettled([
    requestXaiBilling(authIndex, XAI_BILLING_WEEKLY_URL, requestHeader),
    requestXaiBilling(authIndex, XAI_BILLING_MONTHLY_URL, requestHeader),
  ]);
  const weeklySummary = weeklyResult.status === 'fulfilled' ? weeklyResult.value : null;
  const monthlySummary = monthlyResult.status === 'fulfilled' ? monthlyResult.value : null;
  const summary = mergeXaiBillingSummaries(weeklySummary, monthlySummary);
  if (summary) return summary;

  const billingError =
    weeklyResult.status === 'rejected' && monthlyResult.status === 'rejected'
      ? weeklyResult.reason
      : new Error(t('xai_quota.empty_data'));

  try {
    return await requestXaiPaidHealth(authIndex);
  } catch {
    // Preserve the original free billing error when neither account mode can be queried.
    throw billingError;
  }
};

const formatUsdFromCents = (cents: number | null): string => {
  if (cents === null) return '--';
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
};

const formatXaiRemainingAmount = (billing: XaiBillingSummary): string => {
  const remainingCents =
    billing.monthlyLimitCents !== null && billing.includedUsedCents !== null
      ? Math.max(0, billing.monthlyLimitCents - billing.includedUsedCents)
      : null;
  const remaining = formatUsdFromCents(remainingCents);
  const limit = formatUsdFromCents(billing.monthlyLimitCents);
  if (billing.monthlyLimitCents === null) return remaining;
  return `${remaining} / ${limit}`;
};

const formatXaiOnDemandAmount = (billing: XaiBillingSummary): string => {
  const remainingCents =
    billing.onDemandCapCents !== null && billing.onDemandUsedCents !== null
      ? Math.max(0, billing.onDemandCapCents - billing.onDemandUsedCents)
      : null;
  const remaining = formatUsdFromCents(remainingCents);
  const cap = formatUsdFromCents(billing.onDemandCapCents);
  if (billing.onDemandCapCents === null) return remaining;
  return `${remaining} / ${cap}`;
};

const formatXaiPercent = (value: number | null): string => {
  if (value === null) return '--';
  return `${Math.round(value)}%`;
};

const formatXaiPeriodRange = (start?: string, end?: string): string => {
  const startLabel = formatQuotaResetTime(start);
  const endLabel = formatQuotaResetTime(end);
  if (startLabel !== '-' && endLabel !== '-') return `${startLabel} ~ ${endLabel}`;
  if (endLabel !== '-') return endLabel;
  if (startLabel !== '-') return startLabel;
  return '';
};

const XAI_SUPERGROK_LIMIT_CENTS = 15_000;
const XAI_SUPERGROK_HEAVY_LIMIT_CENTS = 150_000;

const resolveXaiPlan = (
  monthlyLimitCents: number | null
): { labelKey: string; premium: boolean } | null => {
  if (monthlyLimitCents === XAI_SUPERGROK_LIMIT_CENTS) {
    return { labelKey: 'plan_supergrok', premium: false };
  }
  if (monthlyLimitCents === XAI_SUPERGROK_HEAVY_LIMIT_CENTS) {
    return { labelKey: 'plan_supergrok_heavy', premium: true };
  }
  return null;
};

const renderXaiItems = (
  quota: XaiQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const billing = quota.billing;

  if (!billing) {
    return h('div', { className: styleMap.quotaMessage }, t('xai_quota.empty_data'));
  }

  if (billing.mode === 'paid-health') {
    return h(
      Fragment,
      null,
      h(
        'div',
        { key: 'plan', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('xai_quota.plan_label')),
        h('span', { className: styleMap.premiumPlanValue }, t('xai_quota.plan_paid'))
      ),
      h('div', { className: styleMap.quotaMessage }, t('xai_quota.paid_health'))
    );
  }

  const clampedUsed =
    billing.usedPercent === null ? null : Math.max(0, Math.min(100, billing.usedPercent));
  const remaining = clampedUsed === null ? null : Math.max(0, Math.min(100, 100 - clampedUsed));
  const percentLabel = formatXaiPercent(remaining);
  const amountLabel = formatXaiRemainingAmount(billing);
  const resetLabel = formatQuotaResetTime(billing.billingPeriodEnd);
  const onDemandCap = billing.onDemandCapCents ?? 0;
  const clampedOnDemandUsed =
    billing.onDemandUsedPercent === null
      ? null
      : Math.max(0, Math.min(100, billing.onDemandUsedPercent));
  const onDemandRemaining =
    clampedOnDemandUsed === null ? null : Math.max(0, Math.min(100, 100 - clampedOnDemandUsed));
  const onDemandPercentLabel = formatXaiPercent(onDemandRemaining);
  const onDemandAmountLabel = formatXaiOnDemandAmount(billing);
  const plan = resolveXaiPlan(billing.monthlyLimitCents);
  const weeklyUsed =
    billing.periodType === 'weekly' && billing.usagePercent !== null
      ? Math.max(0, Math.min(100, billing.usagePercent))
      : null;
  const weeklyRemaining = weeklyUsed === null ? null : Math.max(0, Math.min(100, 100 - weeklyUsed));
  const weeklyPeriodLabel = formatXaiPeriodRange(billing.periodStart, billing.periodEnd);
  const weeklyResetLabel = formatQuotaResetTime(billing.periodEnd);
  const hasWeeklyData =
    billing.periodType === 'weekly' &&
    (weeklyUsed !== null || Boolean(billing.periodEnd) || billing.productUsage.length > 0);
  const hasMonthlyData =
    billing.monthlyLimitCents !== null ||
    billing.usedCents !== null ||
    Boolean(billing.billingPeriodEnd);

  return h(
    Fragment,
    null,
    plan
      ? h(
          'div',
          { key: 'plan', className: styleMap.codexPlan },
          h('span', { className: styleMap.codexPlanLabel }, t('xai_quota.plan_label')),
          h(
            'span',
            { className: plan.premium ? styleMap.premiumPlanValue : styleMap.codexPlanValue },
            t(`xai_quota.${plan.labelKey}`)
          )
        )
      : null,
    hasWeeklyData
      ? h(
          'div',
          { key: 'weekly-limit', className: styleMap.quotaRow },
          h(
            'div',
            { className: styleMap.quotaRowHeader },
            h('span', { className: styleMap.quotaModel }, t('xai_quota.weekly_limit')),
            h(
              'div',
              { className: styleMap.quotaMeta },
              h(
                'span',
                { className: styleMap.quotaPercent },
                weeklyUsed === null
                  ? t('xai_quota.usage_unavailable')
                  : t('xai_quota.used_percent', {
                      percent: formatXaiPercent(weeklyUsed),
                    })
              ),
              weeklyPeriodLabel
                ? h('span', { className: styleMap.quotaAmount }, weeklyPeriodLabel)
                : null,
              weeklyResetLabel !== '-'
                ? h(
                    'span',
                    { className: styleMap.quotaReset },
                    t('xai_quota.reset_at', {
                      time: weeklyResetLabel,
                    })
                  )
                : null
            )
          ),
          h(QuotaProgressBar, {
            percent: weeklyRemaining,
            highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
            mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
          })
        )
      : null,
    ...billing.productUsage.map((item) => {
      const used =
        item.usagePercent === null ? null : Math.max(0, Math.min(100, item.usagePercent));
      const remainingPercent = used === null ? null : Math.max(0, Math.min(100, 100 - used));
      return h(
        'div',
        { key: `product-${item.product}`, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h(
            'span',
            { className: styleMap.quotaModel },
            t('xai_quota.product_usage', { product: item.product })
          ),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h(
              'span',
              { className: styleMap.quotaPercent },
              t('xai_quota.used_percent', {
                percent: formatXaiPercent(used),
              })
            )
          )
        ),
        h(QuotaProgressBar, {
          percent: remainingPercent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    }),
    onDemandCap > 0
      ? h(
          'div',
          { key: 'pay-as-you-go', className: styleMap.quotaRow },
          h(
            'div',
            { className: styleMap.quotaRowHeader },
            h('span', { className: styleMap.quotaModel }, t('xai_quota.pay_as_you_go_label')),
            h(
              'div',
              { className: styleMap.quotaMeta },
              h('span', { className: styleMap.quotaPercent }, onDemandPercentLabel),
              h('span', { className: styleMap.quotaAmount }, onDemandAmountLabel)
            )
          ),
          h(QuotaProgressBar, {
            percent: onDemandRemaining,
            highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
            mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
          })
        )
      : h(
          'div',
          { key: 'pay-as-you-go', className: styleMap.codexPlan },
          h('span', { className: styleMap.codexPlanLabel }, t('xai_quota.pay_as_you_go_label')),
          h('span', { className: styleMap.codexPlanValue }, t('xai_quota.pay_as_you_go_disabled'))
        ),
    hasMonthlyData
      ? h(
          'div',
          { key: 'monthly-credits', className: styleMap.quotaRow },
          h(
            'div',
            { className: styleMap.quotaRowHeader },
            h('span', { className: styleMap.quotaModel }, t('xai_quota.monthly_credits')),
            h(
              'div',
              { className: styleMap.quotaMeta },
              h('span', { className: styleMap.quotaPercent }, percentLabel),
              h('span', { className: styleMap.quotaAmount }, amountLabel),
              resetLabel !== '-' ? h('span', { className: styleMap.quotaReset }, resetLabel) : null
            )
          ),
          h(QuotaProgressBar, {
            percent: remaining,
            highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
            mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
          })
        )
      : null
  );
};

export const XAI_CONFIG: QuotaConfig<XaiQuotaState, XaiBillingSummary> = {
  type: 'xai',
  i18nPrefix: 'xai_quota',
  filterFn: (file) => isXaiFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchXaiQuota,
  storeSelector: (state) => state.xaiQuota,
  storeSetter: 'setXaiQuota',
  buildLoadingState: () => ({ status: 'loading', billing: null }),
  buildSuccessState: (billing) => ({ status: 'success', billing }),
  buildErrorState: (message, status) => ({
    status: 'error',
    billing: null,
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.xaiCard,
  controlsClassName: styles.xaiControls,
  controlClassName: styles.xaiControl,
  gridClassName: styles.xaiGrid,
  renderQuotaItems: renderXaiItems,
};

const PREMIUM_CURSOR_PLAN_TYPES = new Set([
  'pro',
  'pro+',
  'pro_plus',
  'proplus',
  'business',
  'ultra',
  'team',
  'enterprise',
]);

const getCursorPlanLabel = (membershipType?: string | null, t?: TFunction): string | null => {
  if (!membershipType || !t) return membershipType ?? null;
  const key = membershipType.trim().toLowerCase().replace(/[\s_]+/g, '-');
  const i18nKey = `cursor_quota.plan_${key.replace(/-/g, '_')}`;
  const translated = t(i18nKey);
  if (translated !== i18nKey) return translated;
  if (key === 'pro+') {
    const plusKey = 'cursor_quota.plan_pro_plus';
    const plusTranslated = t(plusKey);
    if (plusTranslated !== plusKey) return plusTranslated;
  }
  return membershipType;
};

const parseCursorUsageSummary = (body: unknown): CursorQuotaData | null => {
  if (!body || typeof body !== 'object') return null;
  const payload = body as Record<string, unknown>;
  const membershipType =
    typeof payload.membershipType === 'string'
      ? payload.membershipType
      : typeof payload.membership_type === 'string'
        ? payload.membership_type
        : null;
  const isUnlimited = Boolean(payload.isUnlimited ?? payload.is_unlimited ?? false);
  const billingCycleEnd =
    typeof payload.billingCycleEnd === 'string'
      ? payload.billingCycleEnd
      : typeof payload.billing_cycle_end === 'string'
        ? payload.billing_cycle_end
        : null;

  const individualUsage =
    (payload.individualUsage as Record<string, unknown> | undefined) ??
    (payload.individual_usage as Record<string, unknown> | undefined) ??
    null;
  const plan =
    (individualUsage?.plan as Record<string, unknown> | undefined) ?? null;
  const onDemand =
    (individualUsage?.onDemand as Record<string, unknown> | undefined) ??
    (individualUsage?.on_demand as Record<string, unknown> | undefined) ??
    null;
  const onDemandEnabled = Boolean(onDemand?.enabled ?? false);

  const rows: CursorQuotaRow[] = [];
  if (plan && typeof plan === 'object') {
    const used = normalizeNumberValue(plan.used);
    const limit = normalizeNumberValue(plan.limit);
    const remaining = normalizeNumberValue(plan.remaining);
    const totalPercentUsed = normalizeNumberValue(
      plan.totalPercentUsed ?? plan.total_percent_used
    );
    const autoPercentUsed = normalizeNumberValue(
      plan.autoPercentUsed ?? plan.auto_percent_used
    );
    const apiPercentUsed = normalizeNumberValue(
      plan.apiPercentUsed ?? plan.api_percent_used
    );

    let remainingPercent: number | null = null;
    if (isUnlimited) {
      remainingPercent = 100;
    } else if (totalPercentUsed !== null) {
      remainingPercent = Math.max(0, Math.min(100, 100 - totalPercentUsed));
    } else if (limit !== null && limit > 0 && remaining !== null) {
      remainingPercent = Math.max(0, Math.min(100, (remaining / limit) * 100));
    } else if (limit !== null && limit > 0 && used !== null) {
      remainingPercent = Math.max(0, Math.min(100, ((limit - used) / limit) * 100));
    }

    rows.push({
      id: 'plan',
      labelKey: 'cursor_quota.plan_usage',
      used: used ?? undefined,
      limit: limit ?? undefined,
      remaining: remaining ?? undefined,
      remainingPercent: remainingPercent === null ? undefined : Math.round(remainingPercent),
    });

    if (autoPercentUsed !== null) {
      rows.push({
        id: 'auto',
        labelKey: 'cursor_quota.auto_usage',
        remainingPercent: Math.round(Math.max(0, Math.min(100, 100 - autoPercentUsed))),
      });
    }
    if (apiPercentUsed !== null) {
      rows.push({
        id: 'api',
        labelKey: 'cursor_quota.api_usage',
        remainingPercent: Math.round(Math.max(0, Math.min(100, 100 - apiPercentUsed))),
      });
    }
  }

  if (onDemandEnabled && onDemand) {
    const used = normalizeNumberValue(onDemand.used);
    const limit = normalizeNumberValue(onDemand.limit);
    const remaining = normalizeNumberValue(onDemand.remaining);
    let remainingPercent: number | null = null;
    if (limit !== null && limit > 0 && remaining !== null) {
      remainingPercent = Math.max(0, Math.min(100, (remaining / limit) * 100));
    } else if (limit !== null && limit > 0 && used !== null) {
      remainingPercent = Math.max(0, Math.min(100, ((limit - used) / limit) * 100));
    }
    rows.push({
      id: 'on-demand',
      labelKey: 'cursor_quota.on_demand_usage',
      used: used ?? undefined,
      limit: limit ?? undefined,
      remaining: remaining ?? undefined,
      remainingPercent: remainingPercent === null ? undefined : Math.round(remainingPercent),
    });
  }

  return {
    rows,
    membershipType,
    isUnlimited,
    billingCycleEnd,
    onDemandEnabled,
  };
};

const fetchCursorQuota = async (file: AuthFileItem, t: TFunction): Promise<CursorQuotaData> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('cursor_quota.missing_auth_index'));
  }

  const result = await apiCallApi.request({
    authIndex,
    method: 'GET',
    url: CURSOR_USAGE_SUMMARY_URL,
    header: { ...CURSOR_REQUEST_HEADERS },
  });

  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(result), result.statusCode);
  }

  const data = parseCursorUsageSummary(result.body ?? result.bodyText);
  if (!data) {
    throw new Error(t('cursor_quota.empty_data'));
  }
  return data;
};

const renderCursorItems = (
  quota: CursorQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const rows = quota.rows ?? [];
  const planLabel = getCursorPlanLabel(quota.membershipType, t);
  const resetLabel = formatQuotaResetTime(quota.billingCycleEnd ?? undefined);
  const hasReset = Boolean(quota.billingCycleEnd) && resetLabel !== '-';
  const nodes: ReactNode[] = [];

  if (planLabel || hasReset || quota.isUnlimited) {
    const isPremium = PREMIUM_CURSOR_PLAN_TYPES.has(
      (quota.membershipType ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-')
    );
    const valueClass = isPremium ? styleMap.premiumPlanValue : styleMap.codexPlanValue;
    const planNodes: ReactNode[] = [];
    if (planLabel) {
      planNodes.push(
        h('span', { key: 'plan-label', className: styleMap.codexPlanLabel }, t('cursor_quota.plan_label')),
        h(
          'span',
          { key: 'plan-value', className: valueClass },
          quota.isUnlimited ? `${planLabel} · ${t('cursor_quota.unlimited')}` : planLabel
        )
      );
    } else if (quota.isUnlimited) {
      planNodes.push(
        h('span', { key: 'plan-label', className: styleMap.codexPlanLabel }, t('cursor_quota.plan_label')),
        h('span', { key: 'plan-value', className: valueClass }, t('cursor_quota.unlimited'))
      );
    }
    if ((planLabel || quota.isUnlimited) && hasReset) {
      planNodes.push(h('span', { key: 'plan-sep', className: styleMap.codexPlanLabel }, '·'));
    }
    if (hasReset) {
      planNodes.push(
        h('span', { key: 'reset-label', className: styleMap.codexPlanLabel }, t('cursor_quota.reset_label')),
        h('span', { key: 'reset-value', className: styleMap.codexPlanValue }, resetLabel)
      );
    }
    nodes.push(h('div', { key: 'plan-reset', className: styleMap.codexPlan }, ...planNodes));
  }

  if (rows.length === 0) {
    nodes.push(h('div', { key: 'empty', className: styleMap.quotaMessage }, t('cursor_quota.empty_data')));
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...rows.map((row: CursorQuotaRow) => {
      const remaining = row.remainingPercent ?? null;
      const clampedRemaining = remaining === null ? null : Math.max(0, Math.min(100, remaining));
      const percentLabel = clampedRemaining === null ? '--' : `${Math.round(clampedRemaining)}%`;
      const rowLabel = row.labelKey ? t(row.labelKey) : row.label || row.id;

      return h(
        'div',
        { key: row.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, rowLabel),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent: clampedRemaining,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

export const CURSOR_CONFIG: QuotaConfig<CursorQuotaState, CursorQuotaData> = {
  type: 'cursor',
  i18nPrefix: 'cursor_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isCursorFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchCursorQuota,
  storeSelector: (state) => state.cursorQuota,
  storeSetter: 'setCursorQuota',
  buildLoadingState: () => ({ status: 'loading', rows: [] }),
  buildSuccessState: (data) => ({
    status: 'success',
    rows: data.rows,
    membershipType: data.membershipType,
    isUnlimited: data.isUnlimited,
    billingCycleEnd: data.billingCycleEnd,
    onDemandEnabled: data.onDemandEnabled,
  }),
  buildErrorState: (message, status) => ({
    status: 'error',
    rows: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.cursorCard,
  controlsClassName: styles.cursorControls,
  controlClassName: styles.cursorControl,
  gridClassName: styles.cursorGrid,
  renderQuotaItems: renderCursorItems,
};

// Command Code quota comes from the official /alpha/billing/credits endpoint.
// It authenticates with the standard Bearer API key ($TOKEN$ resolves to the
// auth file's API key server-side), so no web session cookie is needed.
// The monthly allowance is reverse-derived inside buildCommandCodeQuotaData.
const fetchCommandCodeQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<CommandCodeQuotaData> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('commandcode_quota.missing_auth_index'));
  }

  const creditsResult = await apiCallApi.request({
    authIndex,
    method: 'GET',
    url: COMMAND_CODE_CREDITS_URL,
    header: { ...COMMAND_CODE_REQUEST_HEADERS },
  });

  if (creditsResult.statusCode < 200 || creditsResult.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(creditsResult), creditsResult.statusCode);
  }

  const creditsData = parseCommandCodeCreditsPayload(creditsResult.body ?? creditsResult.bodyText);
  const data = buildCommandCodeQuotaData(creditsData);
  if (!data) {
    throw new Error(t('commandcode_quota.empty_data'));
  }
  return data;
};

const renderCommandCodeItems = (
  quota: CommandCodeQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const data = quota.data;
  if (!data || !data.rows || data.rows.length === 0) {
    return h('div', { className: styleMap.quotaMessage }, t('commandcode_quota.empty_data'));
  }

  const nodes: ReactNode[] = [];

  // Monthly remaining percentage lives in the rows produced by
  // buildCommandCodeQuotaData (null when fail-closed).
  const totalCreditsRow = data.rows.find((row) => row.id === 'total_credits');
  const remainingPercent = totalCreditsRow
    ? (() => {
        const value = String(totalCreditsRow.value);
        const match = value.match(/^(\d+)%$/);
        return match ? Number(match[1]) : null;
      })()
    : null;

  // Display plan type label when the rolling-window caps matched a known plan
  const planType = data.planType ?? null;
  if (planType) {
    nodes.push(
      h(
        'div',
        { key: 'plan', className: styleMap.codexPlan },
        h('span', { key: 'plan-label', className: styleMap.codexPlanLabel }, t('commandcode_quota.plan_label')),
        h('span', { key: 'plan-value', className: styleMap.codexPlanValue }, planType)
      )
    );
  }

  // Render rolling window limit progress bars (5-hour and weekly) above total cost
  const renderWindowBar = (windowData: CommandCodeQuotaData['fiveHourWindow'], labelKey: string, key: string) => {
    if (!windowData || windowData.cap <= 0) return null;
    const remainingLabel = `${Math.round(windowData.remainingPercent)}%`;
    const resetTime = windowData.resetAt > 0
      ? new Date(windowData.resetAt).toLocaleString()
      : null;
    return h(
      'div',
      { key, className: styleMap.quotaRow },
      h(
        'div',
        { className: styleMap.quotaRowHeader },
        h('span', { className: styleMap.quotaModel }, t(labelKey)),
        h(
          'div',
          { className: styleMap.quotaMeta },
          h('span', { className: styleMap.quotaPercent }, remainingLabel),
          resetTime ? h('span', { className: styleMap.quotaAmount }, resetTime) : null
        )
      ),
      h(QuotaProgressBar, {
        percent: windowData.remainingPercent,
        highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
        mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
      })
    );
  };

  const fiveHourNode = renderWindowBar(data.fiveHourWindow, 'commandcode_quota.five_hour_label', 'five-hour');
  const weeklyNode = renderWindowBar(data.weeklyWindow, 'commandcode_quota.weekly_label', 'weekly');
  if (fiveHourNode) nodes.push(fiveHourNode);
  if (weeklyNode) nodes.push(weeklyNode);

  nodes.push(
    ...data.rows.map((row) => {
      const label = row.labelKey ? t(row.labelKey) : row.label;
      const showProgressBar = row.id === 'total_credits' && remainingPercent !== null;

      return h(
        'div',
        { key: row.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, label),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, String(row.value)),
            row.subValue ? h('span', { className: styleMap.quotaAmount }, row.subValue) : null
          )
        ),
        showProgressBar
          ? h(QuotaProgressBar, {
              percent: remainingPercent,
              highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
              mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
            })
          : null
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

export const COMMAND_CODE_CONFIG: QuotaConfig<CommandCodeQuotaState, CommandCodeQuotaData> = {
  type: 'commandcode',
  i18nPrefix: 'commandcode_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isCommandCodeFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchCommandCodeQuota,
  storeSelector: (state) => state.commandCodeQuota,
  storeSetter: 'setCommandCodeQuota',
  buildLoadingState: () => ({ status: 'loading', data: null }),
  buildSuccessState: (data) => ({ status: 'success', data }),
  buildErrorState: (message, status) => ({
    status: 'error',
    data: null,
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.commandCodeCard,
  controlsClassName: styles.qoderControls,
  controlClassName: styles.qoderControl,
  gridClassName: styles.qoderGrid,
  renderQuotaItems: renderCommandCodeItems,
};

// Devin quota fetch and render
const fetchDevinQuota = async (file: AuthFileItem, t: TFunction): Promise<DevinQuotaData> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('devin_quota.missing_identity'));
  }

  const result = await apiCallApi.request({
    authIndex,
    method: 'POST',
    url: 'https://server.codeium.com/exa.seat_management_pb.SeatManagementService/GetUserStatus',
    header: {
      'Content-Type': 'application/json',
      'Connect-Protocol-Version': '1',
    },
    data: JSON.stringify({
      metadata: {
        ideName: 'chisel',
        ideVersion: '3000.10.21',
        apiKey: '$TOKEN$',
        locale: 'en',
        os: 'darwin',
        extensionVersion: '3000.10.21',
        clientName: 'chisel',
      },
    }),
  });

  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw createStatusError(getApiCallErrorMessage(result), result.statusCode);
  }

  const payload = result.body ?? result.bodyText;
  const quota = readDevinQuotaResponse(payload);

  if (!quota.windows.some((w) => w.remainingPercent !== null || w.resetAtMs !== null)) {
    throw new Error(t('devin_quota.empty_data'));
  }

  return {
    ...quota,
    windows: quota.windows.map((w) => ({
      ...w,
      label: t(`devin_quota.${w.id}`),
    })),
  };
};

const renderDevinItems = (
  quota: DevinQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h } = React;

  const nodes: ReactNode[] = [];

  // Plan info
  if (quota.plan || quota.planEndMs) {
    const planNodes: ReactNode[] = [];
    if (quota.plan) {
      planNodes.push(
        h('span', { key: 'plan-label', className: styleMap.codexPlanLabel }, t('devin_quota.plan_label')),
        h('span', { key: 'plan-value', className: styleMap.codexPlanValue }, quota.plan)
      );
    }
    if (quota.planEndMs) {
      const endDate = new Date(quota.planEndMs);
      const endDateStr = endDate.toLocaleDateString();
      if (quota.plan) {
        planNodes.push(h('span', { key: 'plan-sep', className: styleMap.codexPlanLabel }, '·'));
      }
      planNodes.push(
        h('span', { key: 'end-label', className: styleMap.codexPlanLabel }, t('devin_quota.plan_end')),
        h('span', { key: 'end-value', className: styleMap.codexPlanValue }, endDateStr)
      );
    }
    nodes.push(h('div', { key: 'plan', className: styleMap.codexPlan }, ...planNodes));
  }

  // Quota windows (daily, weekly)
  for (const window of quota.windows) {
    const remainingLabel = window.remainingPercent !== null
      ? `${Math.round(window.remainingPercent)}%`
      : t('devin_quota.unavailable');
    const resetTime = window.resetAtMs
      ? new Date(window.resetAtMs).toLocaleString()
      : t('devin_quota.reset_unknown');

    nodes.push(
      h(
        'div',
        { key: window.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, window.label || t(`devin_quota.${window.id}`)),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, remainingLabel),
            h('span', { className: styleMap.quotaAmount }, resetTime)
          )
        ),
        h(QuotaProgressBar, {
          percent: window.remainingPercent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      )
    );
  }

  // Observed at
  // if (quota.observedAtMs) {
  //   const observedDate = new Date(quota.observedAtMs);
  //   nodes.push(
  //     h(
  //       'div',
  //       { key: 'observed', className: styleMap.quotaMeta },
  //       h('span', { className: styleMap.quotaReset }, t('devin_quota.observed_at', { time: observedDate.toLocaleString() }))
  //     )
  //   );
  // }

  return h(React.Fragment, null, ...nodes);
};

export const DEVIN_CONFIG: QuotaConfig<DevinQuotaState, DevinQuotaData> = {
  type: 'devin',
  i18nPrefix: 'devin_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isDevinFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchDevinQuota,
  storeSelector: (state) => state.devinQuota,
  storeSetter: 'setDevinQuota',
  buildLoadingState: () => ({ status: 'loading', windows: [], observedAtMs: null, plan: null, planStartMs: null, planEndMs: null }),
  buildSuccessState: (data) => ({
    status: 'success',
    windows: data.windows,
    observedAtMs: data.observedAtMs,
    plan: data.plan,
    planStartMs: data.planStartMs,
    planEndMs: data.planEndMs,
  }),
  buildErrorState: (message, status) => ({
    status: 'error',
    windows: [],
    observedAtMs: null,
    plan: null,
    planStartMs: null,
    planEndMs: null,
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.devinCard,
  controlsClassName: styles.codexControls,
  controlClassName: styles.codexControl,
  gridClassName: styles.codexGrid,
  renderQuotaItems: renderDevinItems,
};

const fetchLobsterAIQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<LobsterAIQuotaState> => {
  const rawAuthIndex = file['auth_index'] ?? file.authIndex;
  const authIndex = normalizeAuthIndex(rawAuthIndex);
  if (!authIndex) {
    throw new Error(t('lobsterai_quota.missing_auth_index'));
  }

  const result = await apiClient.get<Record<string, unknown>>(
    `/lobsterai-quota?auth_index=${encodeURIComponent(authIndex)}`
  );

  const payload = result as Record<string, unknown>;
  const readNumber = (value: unknown): number | undefined =>
    typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  const readString = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  };

  const creditsRemaining = readNumber(payload.credits_remaining);
  if (creditsRemaining === undefined) {
    throw new Error(t('lobsterai_quota.empty_data'));
  }

  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  const items = rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      type: readString(item.type) ?? 'credit',
      label: readString(item.label),
      labelEn: readString(item.label_en),
      creditsRemaining: readNumber(item.credits_remaining) ?? 0,
      expiresAt: readString(item.expires_at),
    }));

  return {
    status: 'success',
    creditsRemaining,
    cycleCreditsLimit: readNumber(payload.cycle_credits_limit),
    cycleCreditsUsed: readNumber(payload.cycle_credits_used),
    planName: readString(payload.plan_name),
    subscriptionStatus: readString(payload.subscription_status),
    items,
  };
};

// groupCreditItems collapses the ledger's per-grant entries into one row per
// bucket type.
//
// The upstream models a bucket as a single type (subscription / free / campaign
// / bonus / invitation / boost) but can emit several entries for one type when
// grants carry different expiries — a daily check-in campaign credits the
// account once per day, for instance. Rendering those verbatim would produce a
// row per grant, so amounts are summed per type and the soonest expiry is kept
// as the one deadline the user can act on.
const groupCreditItems = (items: LobsterAICreditItem[]): LobsterAICreditItem[] => {
  const grouped: LobsterAICreditItem[] = [];
  const indexByType = new Map<string, number>();
  for (const item of items) {
    const existing = indexByType.get(item.type);
    if (existing === undefined) {
      indexByType.set(item.type, grouped.length);
      grouped.push({ ...item });
      continue;
    }
    const target = grouped[existing];
    target.creditsRemaining += item.creditsRemaining;
    if (!target.label && item.label) target.label = item.label;
    if (!target.labelEn && item.labelEn) target.labelEn = item.labelEn;
    // Expiries arrive as RFC3339 from one server, so a string comparison orders
    // them correctly; the earliest one is what the user has to spend before.
    if (item.expiresAt && (!target.expiresAt || item.expiresAt < target.expiresAt)) {
      target.expiresAt = item.expiresAt;
    }
  }
  return grouped;
};

const renderLobsterAIItems = (
  quota: LobsterAIQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;

  // The headline and the bucket rows read the credit ledger behind
  // profile-summary, so they always reconcile with each other.
  const summary = h(
    'div',
    { key: 'summary', className: styleMap.codexPlan },
    h(
      'span',
      { className: styleMap.codexPlanLabel },
      quota.planName ? quota.planName : t('lobsterai_quota.plan_unknown')
    ),
    h(
      'span',
      { className: styleMap.quotaAmount },
      t('lobsterai_quota.total_remaining', { credits: formatCreditAmount(quota.creditsRemaining) })
    )
  );

  // The plan/free cycle counter is the only part of the snapshot with a limit,
  // so it is the only thing that can carry a meter. It describes exactly one
  // ledger bucket — the subscription on a paid plan, the free grant otherwise —
  // so the meter is drawn inside that bucket's row instead of as a separate
  // row. A separate row printed the same credits twice and, on a free account,
  // mislabelled the free grant as a plan the account does not have.
  const status = (quota.subscriptionStatus ?? '').toLowerCase();
  const cycleBucketType = status === 'active' || status === 'enterprise' ? 'subscription' : 'free';
  const cycleLimit = quota.cycleCreditsLimit ?? 0;
  const cycleUsed = quota.cycleCreditsUsed ?? 0;
  let cyclePercent: number | null = null;
  if (cycleLimit > 0) {
    cyclePercent = Math.max(
      0,
      Math.min(100, Math.round(((cycleLimit - cycleUsed) / cycleLimit) * 100))
    );
  }

  const itemNodes = groupCreditItems(quota.items).map((item) => {
    const label = item.label || item.labelEn || t(`lobsterai_quota.item_${item.type}`, {
      defaultValue: item.type
    });
    const expiry = item.expiresAt ? formatQuotaResetDate(item.expiresAt) : '';
    // Draw the meter only when it describes this bucket and both sources still
    // agree on the remainder. On a disagreement the bucket keeps its own number
    // and the bar is skipped, so the two can never contradict each other.
    const showMeter =
      cyclePercent !== null &&
      item.type === cycleBucketType &&
      item.creditsRemaining <= cycleLimit;
    return h(
      'div',
      { key: item.type, className: styleMap.quotaRow },
      h(
        'div',
        { className: styleMap.quotaRowHeader },
        h('span', { className: styleMap.quotaModel }, label),
        h(
          'div',
          { className: styleMap.quotaMeta },
          h(
            'span',
            { className: styleMap.quotaAmount },
            formatCreditAmount(item.creditsRemaining)
          ),
          expiry ? h('span', { className: styleMap.quotaReset }, expiry) : null
        )
      ),
      showMeter
        ? h(QuotaProgressBar, {
            percent: cyclePercent,
            highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
            mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD
          })
        : null
    );
  });

  return h(Fragment, null, summary, ...itemNodes);
};

/** formatCreditAmount trims trailing zeros so whole credits read as integers. */
const formatCreditAmount = (value: number): string => {
  if (!Number.isFinite(value)) return '-';
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
};

export const LOBSTERAI_CONFIG: QuotaConfig<LobsterAIQuotaState, LobsterAIQuotaState> = {
  type: 'lobsterai',
  i18nPrefix: 'lobsterai_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isLobsterAIFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchLobsterAIQuota,
  renderHeaderActions: () => React.createElement(LobsterAIAutoCheckinToggle),
  storeSelector: (state) => state.lobsteraiQuota,
  storeSetter: 'setLobsterAIQuota',
  buildLoadingState: () => ({
    status: 'loading',
    creditsRemaining: 0,
    items: [],
  }),
  buildSuccessState: (data) => data,
  buildErrorState: (message, status) => ({
    status: 'error',
    creditsRemaining: 0,
    items: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.lobsteraiCard,
  controlsClassName: styles.lobsteraiControls,
  controlClassName: styles.lobsteraiControl,
  gridClassName: styles.lobsteraiGrid,
  renderQuotaItems: renderLobsterAIItems,
};

const fetchQwenworkQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<QwenworkQuotaState> => {
  const authIndex = normalizeAuthIndex(file['auth_index'] ?? file.authIndex);
  if (!authIndex) {
    throw new Error(t('qwenwork_quota.missing_auth_index'));
  }

  const payload = await apiClient.get<Record<string, unknown>>(
    `/qwenwork-quota?auth_index=${encodeURIComponent(authIndex)}`
  );

  const readNumber = (value: unknown): number | undefined =>
    typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  const readString = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  };

  const quotaRemaining = readNumber(payload.quota_remain);
  const quotaTotal = readNumber(payload.quota_total);
  if (quotaRemaining === undefined && quotaTotal === undefined) {
    throw new Error(t('qwenwork_quota.empty_data'));
  }

  return {
    status: 'success',
    planName: readString(payload.plan_name),
    isPersonal: payload.is_personal === true,
    quotaTotal,
    quotaRemaining,
    monthly: readNumber(payload.monthly),
    longterm: readNumber(payload.longterm),
    daily: readNumber(payload.daily),
    nextRefreshDate: readString(payload.next_refresh_date),
    nextDueDate: readString(payload.next_due_date)
  };
};

const renderQwenworkItems = (
  quota: QwenworkQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;

  const summary = h(
    'div',
    { key: 'summary', className: styleMap.codexPlan },
    h('span', { className: styleMap.codexPlanLabel }, quota.planName ?? t('qwenwork_quota.plan_unknown'))
  );

  const nodes: ReactNode[] = [summary];

  // The plan quota is the only counter with a limit, so it is the only row that
  // can carry a meter.
  if (quota.quotaTotal !== undefined && quota.quotaTotal > 0 && quota.quotaRemaining !== undefined) {
    const usedPercent = Math.min(
      100,
      Math.max(0, ((quota.quotaTotal - quota.quotaRemaining) / quota.quotaTotal) * 100)
    );
    const resetDate = quota.nextRefreshDate ? formatQuotaResetDate(quota.nextRefreshDate) : '';
    nodes.push(
      h('div', { key: 'plan-quota', className: styleMap.quotaRow },
        h('div', { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, t('qwenwork_quota.plan_quota')),
          h('div', { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaAmount },
              t('qwenwork_quota.quota_value', {
                remaining: formatCreditAmount(quota.quotaRemaining),
                total: formatCreditAmount(quota.quotaTotal)
              })
            ),
            resetDate ? h('span', { className: styleMap.quotaReset }, resetDate) : null
          )
        ),
        h(QuotaProgressBar, {
          percent: 100 - usedPercent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD
        })
      )
    );
  }

  // Wallet balances have no limit, so they are listed as plain amounts.
  const wallets: Array<{ key: string; labelKey: string; value?: number }> = [
    { key: 'monthly', labelKey: 'qwenwork_quota.wallet_monthly', value: quota.monthly },
    { key: 'longterm', labelKey: 'qwenwork_quota.wallet_longterm', value: quota.longterm },
    { key: 'daily', labelKey: 'qwenwork_quota.wallet_daily', value: quota.daily }
  ];
  for (const wallet of wallets) {
    if (wallet.value === undefined) continue;
    nodes.push(
      h('div', { key: wallet.key, className: styleMap.quotaRow },
        h('div', { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, t(wallet.labelKey)),
          h('div', { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaAmount }, formatCreditAmount(wallet.value))
          )
        )
      )
    );
  }

  if (quota.nextDueDate) {
    nodes.push(
      h('div', { key: 'due', className: styleMap.quotaRow },
        h('div', { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, t('qwenwork_quota.next_due')),
          h('div', { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaReset }, formatQuotaResetDate(quota.nextDueDate))
          )
        )
      )
    );
  }

  return h(Fragment, null, ...nodes);
};

export const QWENWORK_CONFIG: QuotaConfig<QwenworkQuotaState, QwenworkQuotaState> = {
  type: 'qwenwork',
  i18nPrefix: 'qwenwork_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isQwenworkFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchQwenworkQuota,
  storeSelector: (state) => state.qwenworkQuota,
  storeSetter: 'setQwenworkQuota',
  buildLoadingState: () => ({ status: 'loading' }),
  buildSuccessState: (data) => data,
  buildErrorState: (message, status) => ({
    status: 'error',
    error: message,
    errorStatus: status
  }),
  cardClassName: styles.qwenworkCard,
  controlsClassName: styles.qwenworkControls,
  controlClassName: styles.qwenworkControl,
  gridClassName: styles.qwenworkGrid,
  renderQuotaItems: renderQwenworkItems,
};

// ---------------------------------------------------------------------------
// CodeBuddy AI (WorkBuddy AI)
// ---------------------------------------------------------------------------
// The international CodeBuddy AI provider reports current-cycle totals through
// `get-user-resource-summary` and per-batch expiry details through the paid/free
// package endpoints. The legacy `get-user-resource` endpoint stays as a fallback.

const CODEBUDDY_AI_SUMMARY_PATH = '/billing/meter/get-user-resource-summary';
const CODEBUDDY_AI_PAID_PATH = '/billing/meter/get-user-resource-paid-packages';
const CODEBUDDY_AI_FREE_PATH = '/billing/meter/get-user-resource-free-packages';
const CODEBUDDY_AI_LEGACY_PATHS = [
  '/billing/meter/get-user-resource',
  '/v2/billing/meter/get-user-resource',
];
const CODEBUDDY_AI_DEFAULT_DOMAIN = 'www.codebuddy.ai';
const CODEBUDDY_AI_CLIENT_VERSION = '5.12.5';
const CODEBUDDY_AI_REQUEST_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
  'User-Agent': 'axios/1.16.1',
  'X-Client-Version': CODEBUDDY_AI_CLIENT_VERSION,
  'X-Client-Platform': 'windows',
  'X-Client-Product': 'workbuddy-ai',
};

type CodebuddyAiCredential = {
  accessToken: string;
  userId: string;
  domain: string;
};

type CodebuddyAiRequestResult = {
  statusCode: number;
  payload: Record<string, unknown> | null;
  message: string;
};

type CodebuddyAiSummaryPackage = {
  packageCode: string;
  cycleTotal: number;
  cycleRemain: number;
};

type CodebuddyAiSummary = {
  planName?: string;
  totalRemaining: number;
  totalLimit: number;
  packages: CodebuddyAiSummaryPackage[];
};

const isCodebuddyAiRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCodebuddyAiCreditUnit = (value: unknown): boolean => {
  if (value === undefined || value === null) return true;
  if (typeof value !== 'string') return false;
  const unit = value.trim().toLowerCase();
  return unit === '' || unit === 'credit' || unit === 'credits';
};

const normalizeCodebuddyAiDomain = (raw: string): string => {
  const value = raw.trim().toLowerCase();
  if (!value) return CODEBUDDY_AI_DEFAULT_DOMAIN;
  const withoutScheme = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  const host = withoutScheme.split('/')[0] ?? '';
  return host || CODEBUDDY_AI_DEFAULT_DOMAIN;
};

const resolveCodebuddyAiBaseUrl = (domain: string): string => {
  if (domain === 'workbuddy.ai' || domain.endsWith('.workbuddy.ai')) {
    return 'https://www.workbuddy.ai';
  }
  return 'https://www.codebuddy.ai';
};

const CODEBUDDY_AI_CST_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: CODEBUDDY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const readCodebuddyAiCstParts = (ms: number) => {
  const parts = CODEBUDDY_AI_CST_FORMATTER.formatToParts(new Date(ms));
  const read = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  };
};

const formatCodebuddyAiCstDate = (ms: number): string => {
  const { year, month, day } = readCodebuddyAiCstParts(ms);
  return `${year}-${month}-${day}`;
};

const formatCodebuddyAiCstDateTime = (ms: number): string => {
  const { year, month, day, hour, minute, second } = readCodebuddyAiCstParts(ms);
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
};

const decodeCodebuddyAiJwtSubject = (token: string): string => {
  const parts = token.split('.');
  if (parts.length < 2) return '';
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload: unknown = JSON.parse(atob(padded));
    return isCodebuddyAiRecord(payload) ? normalizeStringValue(payload.sub) ?? '' : '';
  } catch {
    return '';
  }
};

const parseCodebuddyAiAuthRecord = (
  record: Record<string, unknown> | null
): CodebuddyAiCredential => {
  const nested = record && isCodebuddyAiRecord(record.token) ? record.token : null;
  const read = (...keys: string[]): string => {
    for (const source of [record, nested]) {
      if (!source) continue;
      for (const key of keys) {
        const value = normalizeStringValue(source[key]);
        if (value) return value;
      }
    }
    return '';
  };
  return {
    accessToken: read('access_token', 'accessToken'),
    userId: read('user_id', 'userId'),
    domain: read('domain'),
  };
};

const loadCodebuddyAiCredential = async (file: AuthFileItem): Promise<CodebuddyAiCredential> => {
  let download: Record<string, unknown> | null;
  try {
    download = await authFilesApi.downloadJsonObject(file.name);
  } catch {
    download = null;
  }
  const fromDownload = parseCodebuddyAiAuthRecord(download);
  const accessToken =
    fromDownload.accessToken ||
    normalizeStringValue(file['access_token'] ?? file['accessToken']) ||
    '';
  const explicitUserId =
    fromDownload.userId || normalizeStringValue(file['user_id'] ?? file['userId']) || '';
  const domain = normalizeCodebuddyAiDomain(
    fromDownload.domain || normalizeStringValue(file['domain']) || ''
  );
  return {
    accessToken,
    userId: explicitUserId || decodeCodebuddyAiJwtSubject(accessToken),
    domain,
  };
};

const createCodebuddyAiRequestId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  let id = '';
  for (let index = 0; index < 32; index += 1) {
    id += Math.floor(Math.random() * 16).toString(16);
  }
  return id;
};

const buildCodebuddyAiHeaders = (
  credential: CodebuddyAiCredential,
  includeAcceptLanguage: boolean
): Record<string, string> => {
  const headers: Record<string, string> = {
    ...CODEBUDDY_AI_REQUEST_HEADERS,
    Authorization: `Bearer ${credential.accessToken}`,
    'X-Request-ID': createCodebuddyAiRequestId(),
    'X-Domain': credential.domain,
  };
  if (includeAcceptLanguage) {
    headers['Accept-Language'] = 'en';
  }
  if (credential.userId) {
    headers['X-User-Id'] = credential.userId;
  }
  return headers;
};

const requestCodebuddyAiJson = async (
  credential: CodebuddyAiCredential,
  authIndex: string | null,
  path: string,
  body: Record<string, unknown>,
  includeAcceptLanguage: boolean
): Promise<CodebuddyAiRequestResult> => {
  const result = await apiCallApi.request({
    ...(authIndex ? { authIndex } : {}),
    method: 'POST',
    url: `${resolveCodebuddyAiBaseUrl(credential.domain)}${path}`,
    header: buildCodebuddyAiHeaders(credential, includeAcceptLanguage),
    data: JSON.stringify(body),
  });
  return {
    statusCode: result.statusCode,
    payload: isCodebuddyAiRecord(result.body) ? result.body : null,
    message: getApiCallErrorMessage(result),
  };
};

const assertCodebuddyAiResponseSuccess = (response: CodebuddyAiRequestResult): void => {
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw createStatusError(response.message, response.statusCode);
  }
};

const readCodebuddyAiEnvelope = (
  payload: Record<string, unknown> | null
): { code: number; msg: string; data: unknown } => {
  if (!payload) return { code: 1, msg: '', data: null };
  const hasCode = payload.code !== undefined && payload.code !== null;
  const parsedCode = hasCode ? Number(payload.code) : payload.data !== undefined ? 0 : 1;
  return {
    code: Number.isFinite(parsedCode) ? parsedCode : 1,
    msg: normalizeStringValue(payload.msg ?? payload.message ?? payload.error) ?? '',
    data: payload.data ?? null,
  };
};

const isCodebuddyAiSubscriptionAccount = (account: Record<string, unknown>): boolean =>
  Number(account.CapacityType) === 4;

const resolveCodebuddyAiExpiry = (
  account: Record<string, unknown>
): { ms: number; estimated: boolean } | null => {
  const deductionMs = parseCodebuddyInstantMs(account.DeductionEndTime);
  if (deductionMs !== null) return { ms: deductionMs, estimated: false };
  const expiredMs = parseCodebuddyInstantMs(account.ExpiredTime);
  if (expiredMs !== null) return { ms: expiredMs, estimated: false };
  const cycleMs = parseCodebuddyInstantMs(account.CycleEndTime);
  if (cycleMs !== null) return { ms: cycleMs, estimated: true };
  return null;
};

/**
 * Subscription accounts carry the plan's long-lived deduction deadline in
 * DeductionEndTime (years away), while the current cycle's quota actually
 * expires at CycleEndTime — that instant is what the card shows as "到期".
 */
const resolveCodebuddyAiCycleEndMs = (account: Record<string, unknown>): number | null =>
  parseCodebuddyInstantMs(account.CycleEndTime);

const resolveCodebuddyAiDetailRemain = (account: Record<string, unknown>): number => {
  const preciseCycle = toCodebuddyNumber(account.CycleCapacityRemainPrecise);
  const plainCycle = toCodebuddyNumber(account.CycleCapacityRemain);
  if (preciseCycle > 0 || plainCycle > 0) {
    return preciseCycle > 0 ? preciseCycle : plainCycle;
  }
  const precise = toCodebuddyNumber(account.CapacityRemainPrecise);
  if (precise > 0) return precise;
  return toCodebuddyNumber(account.CapacityRemain);
};

const resolveCodebuddyAiDetailSize = (account: Record<string, unknown>): number => {
  const preciseCycle = toCodebuddyNumber(account.CycleCapacitySizePrecise);
  const plainCycle = toCodebuddyNumber(account.CycleCapacitySize);
  if (preciseCycle > 0 || plainCycle > 0) {
    return preciseCycle > 0 ? preciseCycle : plainCycle;
  }
  const precise = toCodebuddyNumber(account.CapacitySizePrecise);
  if (precise > 0) return precise;
  return toCodebuddyNumber(account.CapacitySize);
};

type CodebuddyAiDetailBatch = {
  detail: Record<string, unknown>;
  packageCode: string;
  packageName?: string;
  isSubscription: boolean;
  remain: number;
  limit: number;
  endMs: number | null;
  estimated: boolean;
};

const collectCodebuddyAiDetailBatches = (
  details: Record<string, unknown>[],
  nowMs: number
): CodebuddyAiDetailBatch[] => {
  // The paid and free endpoints can return the same batch twice; keep the
  // larger balance, just like the legacy expiry-bucket aggregation.
  const merged = new Map<string, CodebuddyAiDetailBatch>();
  for (const detail of details) {
    if (!isCodebuddyAiCreditUnit(detail.CapacityUnit)) continue;
    const isSubscription = isCodebuddyAiSubscriptionAccount(detail);
    let endMs: number | null;
    let estimated = false;
    if (isSubscription) {
      endMs = resolveCodebuddyAiCycleEndMs(detail);
    } else {
      const expiry = resolveCodebuddyAiExpiry(detail);
      if (!expiry || expiry.ms <= nowMs) continue;
      endMs = expiry.ms;
      estimated = expiry.estimated;
    }
    const packageCode = normalizeStringValue(detail.PackageCode) ?? '';
    const packageName = normalizeStringValue(detail.PackageName) ?? undefined;
    const mergeKey = `${packageCode}|${isSubscription ? 'sub' : 'pkg'}|${
      endMs === null ? 'none' : Math.floor(endMs / 1000)
    }`;
    const remain = resolveCodebuddyAiDetailRemain(detail);
    const limit = resolveCodebuddyAiDetailSize(detail);
    const current = merged.get(mergeKey);
    if (!current || remain > current.remain) {
      merged.set(mergeKey, {
        detail,
        packageCode,
        packageName,
        isSubscription,
        remain,
        limit,
        endMs,
        estimated,
      });
    }
  }
  return Array.from(merged.values());
};

const sortCodebuddyAiRows = (rows: CodebuddyAiQuotaRow[]): CodebuddyAiQuotaRow[] =>
  rows.sort((left, right) => {
    const rank = (row: CodebuddyAiQuotaRow): number => {
      if (row.capacityType === 4) return 0;
      return row.expiresAt ? 1 : 2;
    };
    const rankDiff = rank(left) - rank(right);
    if (rankDiff !== 0) return rankDiff;
    const leftTime = left.expiresAt ? Date.parse(left.expiresAt) : Number.POSITIVE_INFINITY;
    const rightTime = right.expiresAt ? Date.parse(right.expiresAt) : Number.POSITIVE_INFINITY;
    return leftTime - rightTime;
  });

const buildCodebuddyAiRows = (
  details: Record<string, unknown>[],
  summary: CodebuddyAiSummary,
  nowMs: number,
  t: TFunction
): CodebuddyAiQuotaRow[] => {
  const summaryByCode = new Map(summary.packages.map((pkg) => [pkg.packageCode, pkg] as const));
  const batches = collectCodebuddyAiDetailBatches(details, nowMs);
  const batchesPerCode = new Map<string, number>();
  for (const batch of batches) {
    if (!batch.packageCode) continue;
    batchesPerCode.set(batch.packageCode, (batchesPerCode.get(batch.packageCode) ?? 0) + 1);
  }

  const rows: CodebuddyAiQuotaRow[] = [];
  const coveredCodes = new Set<string>();
  let rowIndex = 0;

  for (const batch of batches) {
    const summaryPkg = batch.packageCode ? summaryByCode.get(batch.packageCode) : undefined;
    let remain = batch.remain;
    if (
      remain <= 0 &&
      batch.packageCode &&
      (batchesPerCode.get(batch.packageCode) ?? 0) === 1 &&
      summaryPkg
    ) {
      remain = summaryPkg.cycleRemain;
    }
    if (remain <= 0 && !batch.isSubscription) continue;

    let limit = batch.limit;
    if (limit <= 0 && summaryPkg) limit = summaryPkg.cycleTotal;
    if (limit < remain) limit = remain;

    const capacityTypeValue = Number(batch.detail.CapacityType);
    rows.push({
      id: `codebuddy-ai-detail-${rowIndex}`,
      label: resolveCodebuddyPackageLabel(
        batch.packageCode,
        batch.packageName,
        t,
        batch.isSubscription
      ),
      used: Math.max(0, limit - remain),
      limit,
      remaining: remain,
      unit: typeof batch.detail.CapacityUnit === 'string' ? batch.detail.CapacityUnit : undefined,
      packageCode: batch.packageCode || undefined,
      packageName: batch.packageName,
      capacityType: Number.isFinite(capacityTypeValue) ? capacityTypeValue : undefined,
      inUsage: typeof batch.detail.InUsage === 'boolean' ? batch.detail.InUsage : undefined,
      cycleStart:
        typeof batch.detail.CycleStartTime === 'string' ? batch.detail.CycleStartTime : undefined,
      cycleEnd:
        batch.isSubscription && batch.endMs !== null
          ? new Date(batch.endMs).toISOString()
          : undefined,
      expiresAt:
        !batch.isSubscription && batch.endMs !== null
          ? new Date(batch.endMs).toISOString()
          : undefined,
      ...(batch.estimated ? { estimated: true } : {}),
    });
    if (batch.packageCode) coveredCodes.add(batch.packageCode);
    rowIndex += 1;
  }

  // Summary-only packages (for example when the paid/free detail endpoints
  // failed or the subscription package is not listed there) still need a row.
  for (const pkg of summary.packages) {
    if (!pkg.packageCode || coveredCodes.has(pkg.packageCode)) continue;
    if (pkg.cycleRemain <= 0) continue;
    const limit = Math.max(pkg.cycleTotal, pkg.cycleRemain);
    rows.push({
      id: `codebuddy-ai-summary-${rowIndex}`,
      label: resolveCodebuddyPackageLabel(pkg.packageCode, undefined, t, false),
      used: Math.max(0, limit - pkg.cycleRemain),
      limit,
      remaining: pkg.cycleRemain,
      packageCode: pkg.packageCode,
    });
    rowIndex += 1;
  }

  if (rows.length === 0 && (summary.totalLimit > 0 || summary.totalRemaining > 0)) {
    const limit = Math.max(summary.totalLimit, summary.totalRemaining);
    rows.push({
      id: 'codebuddy-ai-total',
      label: t('codebuddy_quota.remaining'),
      used: Math.max(0, limit - summary.totalRemaining),
      limit,
      remaining: summary.totalRemaining,
    });
  }

  return sortCodebuddyAiRows(rows);
};

const fetchCodebuddyAiSummary = async (
  credential: CodebuddyAiCredential,
  authIndex: string | null,
  t: TFunction
): Promise<CodebuddyAiSummary> => {
  const response = await requestCodebuddyAiJson(
    credential,
    authIndex,
    CODEBUDDY_AI_SUMMARY_PATH,
    {},
    true
  );
  assertCodebuddyAiResponseSuccess(response);
  const envelope = readCodebuddyAiEnvelope(response.payload);
  if (envelope.code !== 0) {
    throw new Error(envelope.msg || t('codebuddy_ai_quota.empty_data'));
  }
  const data = isCodebuddyAiRecord(envelope.data) ? envelope.data : null;
  if (!data) {
    return { planName: undefined, totalRemaining: 0, totalLimit: 0, packages: [] };
  }

  const rawPackages = Array.isArray(data.Packages) ? data.Packages : [];
  const packageTotals = new Map<string, { cycleTotal: number; cycleRemain: number }>();
  let totalRemaining = 0;
  let totalLimit = 0;

  for (const raw of rawPackages) {
    if (!isCodebuddyAiRecord(raw)) continue;
    if (!isCodebuddyAiCreditUnit(raw.CapacityUnit)) continue;
    const total = toCodebuddyNumber(raw.CycleTotalCapacity);
    let remain = toCodebuddyNumber(raw.CycleRemainCapacity);
    if (total > 0 && remain > total) remain = total;
    totalRemaining += remain;
    totalLimit += total;
    const packageCode = normalizeStringValue(raw.PackageCode) ?? '';
    if (!packageCode) continue;
    const current = packageTotals.get(packageCode);
    if (current) {
      current.cycleTotal += total;
      current.cycleRemain += remain;
    } else {
      packageTotals.set(packageCode, { cycleTotal: total, cycleRemain: remain });
    }
  }

  return {
    planName: normalizeStringValue(data.SubscriptionPackageName) ?? undefined,
    totalRemaining,
    totalLimit,
    packages: Array.from(packageTotals.entries()).map(([packageCode, totals]) => ({
      packageCode,
      ...totals,
    })),
  };
};

const fetchCodebuddyAiPackageDetails = async (
  credential: CodebuddyAiCredential,
  authIndex: string | null,
  packageCodes: string[],
  nowMs: number
): Promise<Record<string, unknown>[]> => {
  const today = formatCodebuddyAiCstDate(nowMs);
  const paidBody = {
    PageNumber: 1,
    PageSize: 200,
    PackageCodes: packageCodes,
    Status: [0, 3],
    NeedRenewInfo: true,
  };
  const freeBody = {
    PageNumber: 1,
    PageSize: 200,
    PackageCodes: packageCodes,
    Status: [0, 3],
    SlicePeriodStartTime: `${today} 00:00:00`,
    SlicePeriodEndTime: `${today} 23:59:59`,
  };
  const responses = await Promise.all([
    requestCodebuddyAiJson(credential, authIndex, CODEBUDDY_AI_PAID_PATH, paidBody, true).catch(
      () => null
    ),
    requestCodebuddyAiJson(credential, authIndex, CODEBUDDY_AI_FREE_PATH, freeBody, true).catch(
      () => null
    ),
  ]);

  const accounts: Record<string, unknown>[] = [];
  for (const response of responses) {
    if (!response || response.statusCode < 200 || response.statusCode >= 300) continue;
    const envelope = readCodebuddyAiEnvelope(response.payload);
    if (envelope.code !== 0) continue;
    const data = isCodebuddyAiRecord(envelope.data) ? envelope.data : null;
    const list = data && Array.isArray(data.Accounts) ? data.Accounts : [];
    for (const item of list) {
      if (isCodebuddyAiRecord(item)) accounts.push(item);
    }
  }
  return accounts;
};

const buildCodebuddyAiLegacyQuota = (
  payload: Record<string, unknown> | null,
  nowMs: number,
  t: TFunction
): CodebuddyAiQuotaData => {
  const envelope = readCodebuddyAiEnvelope(payload);
  if (envelope.code !== 0) {
    throw new Error(envelope.msg || t('codebuddy_ai_quota.empty_data'));
  }
  const data = isCodebuddyAiRecord(envelope.data) ? envelope.data : null;
  const response = data && isCodebuddyAiRecord(data.Response) ? data.Response : null;
  const responseData = response && isCodebuddyAiRecord(response.Data) ? response.Data : null;
  const rawAccounts =
    responseData && Array.isArray(responseData.Accounts)
      ? responseData.Accounts
      : data && Array.isArray(data.Accounts)
        ? data.Accounts
        : [];

  let totalRemaining = 0;
  let totalLimit = 0;
  const rows: CodebuddyAiQuotaRow[] = [];

  for (const raw of rawAccounts) {
    if (!isCodebuddyAiRecord(raw)) continue;
    if (!isCodebuddyAiCreditUnit(raw.CapacityUnit)) continue;

    const isSubscription = isCodebuddyAiSubscriptionAccount(raw);
    const cycleSize = toCodebuddyNumber(raw.CycleCapacitySize);
    let remain: number;
    let size: number;
    if (cycleSize > 0) {
      size = cycleSize;
      remain = Math.min(toCodebuddyNumber(raw.CycleCapacityRemain), size);
      let used = size - remain;
      const cycleUsed = toCodebuddyNumber(raw.CycleCapacityUsed);
      if (cycleUsed > used) {
        used = cycleUsed;
        if (size >= used) remain = size - used;
      }
    } else {
      remain = toCodebuddyNumber(raw.CapacityRemain);
      size = toCodebuddyNumber(raw.CapacitySize);
    }
    if (size < remain) size = remain;

    totalRemaining += remain;
    totalLimit += size;

    const expiry = isSubscription ? null : resolveCodebuddyAiExpiry(raw);
    const inUsage = typeof raw.InUsage === 'boolean' ? raw.InUsage : undefined;
    // Keep the same filter as the CodeBuddy card: subscription rows always
    // stay, one-off packages only when they still have balance or are active.
    if (!isSubscription) {
      if (expiry && expiry.ms <= nowMs) continue;
      if (remain <= 0 && inUsage !== true) continue;
    }

    const packageCode = normalizeStringValue(raw.PackageCode) ?? '';
    const packageName = normalizeStringValue(raw.PackageName) ?? undefined;
    const cycleEndMs = isSubscription ? resolveCodebuddyAiCycleEndMs(raw) : null;
    const capacityTypeValue = Number(raw.CapacityType);
    rows.push({
      id: `codebuddy-ai-legacy-${rows.length}`,
      label: resolveCodebuddyPackageLabel(packageCode, packageName, t, isSubscription),
      used: Math.max(0, size - remain),
      limit: size,
      remaining: remain,
      unit: typeof raw.CapacityUnit === 'string' ? raw.CapacityUnit : undefined,
      packageCode: packageCode || undefined,
      packageName,
      capacityType: Number.isFinite(capacityTypeValue) ? capacityTypeValue : undefined,
      inUsage,
      cycleStart: typeof raw.CycleStartTime === 'string' ? raw.CycleStartTime : undefined,
      cycleEnd: cycleEndMs === null ? undefined : new Date(cycleEndMs).toISOString(),
      expiresAt: expiry ? new Date(expiry.ms).toISOString() : undefined,
      ...(expiry?.estimated ? { estimated: true } : {}),
    });
  }

  return {
    totalRemaining,
    totalLimit,
    rows: sortCodebuddyAiRows(rows),
  };
};

const fetchCodebuddyAiLegacyQuota = async (
  credential: CodebuddyAiCredential,
  authIndex: string | null,
  t: TFunction
): Promise<CodebuddyAiQuotaData> => {
  const nowMs = Date.now();
  const body = {
    PageNumber: 1,
    PageSize: 100,
    ProductCode: 'p_tcaca',
    Status: [0, 3],
    PackageEndTimeRangeBegin: formatCodebuddyAiCstDateTime(nowMs),
    PackageEndTimeRangeEnd: formatCodebuddyAiCstDateTime(
      nowMs + 101 * 365 * 24 * 60 * 60 * 1000
    ),
  };

  let lastError: unknown = null;
  for (const path of CODEBUDDY_AI_LEGACY_PATHS) {
    let response: CodebuddyAiRequestResult;
    try {
      response = await requestCodebuddyAiJson(credential, authIndex, path, body, false);
    } catch (err) {
      lastError = err;
      continue;
    }
    if (response.statusCode === 404) {
      lastError = createStatusError(response.message, response.statusCode);
      continue;
    }
    assertCodebuddyAiResponseSuccess(response);
    return buildCodebuddyAiLegacyQuota(response.payload, nowMs, t);
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(t('codebuddy_ai_quota.empty_data'));
};

const fetchCodebuddyAiQuotaSnapshot = async (
  credential: CodebuddyAiCredential,
  authIndex: string | null,
  t: TFunction
): Promise<CodebuddyAiQuotaData> => {
  let summary: CodebuddyAiSummary;
  try {
    summary = await fetchCodebuddyAiSummary(credential, authIndex, t);
  } catch (err) {
    if (getStatusFromError(err) === 401) throw err;
    try {
      return await fetchCodebuddyAiLegacyQuota(credential, authIndex, t);
    } catch (legacyErr) {
      if (getStatusFromError(legacyErr) === 401) throw legacyErr;
      throw err;
    }
  }

  const nowMs = Date.now();
  const packageCodes = summary.packages.map((pkg) => pkg.packageCode);
  const details = await fetchCodebuddyAiPackageDetails(
    credential,
    authIndex,
    packageCodes,
    nowMs
  );
  return {
    planName: summary.planName,
    totalRemaining: summary.totalRemaining,
    totalLimit: summary.totalLimit,
    rows: buildCodebuddyAiRows(details, summary, nowMs, t),
  };
};

const refreshCodebuddyAiAuth = async (
  file: AuthFileItem,
  authIndex: string | null
): Promise<boolean> => {
  try {
    const result = await authFilesApi.refreshAuthFile(file.name, authIndex ?? undefined);
    return result?.ok === true || result?.status === 'ok';
  } catch {
    return false;
  }
};

const fetchCodebuddyAiQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<CodebuddyAiQuotaData> => {
  const authIndex = normalizeAuthIndex(file['auth_index'] ?? file.authIndex);
  const credential = await loadCodebuddyAiCredential(file);
  if (!credential.accessToken) {
    throw new Error(t('codebuddy_ai_quota.missing_credential'));
  }

  try {
    return await fetchCodebuddyAiQuotaSnapshot(credential, authIndex, t);
  } catch (err) {
    if (getStatusFromError(err) !== 401) throw err;
    const refreshed = await refreshCodebuddyAiAuth(file, authIndex);
    if (!refreshed) throw err;
    const nextCredential = await loadCodebuddyAiCredential(file);
    if (!nextCredential.accessToken || nextCredential.accessToken === credential.accessToken) {
      throw err;
    }
    return fetchCodebuddyAiQuotaSnapshot(nextCredential, authIndex, t);
  }
};

const renderCodebuddyAiItems = (
  quota: CodebuddyAiQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const rows = quota.rows ?? [];
  // Match the CodeBuddy card: the header names the subscription package and
  // every row carries its own limit, remaining percentage and expiry.
  const baseUsageRow =
    rows.find((row) => row.capacityType === 4) ?? rows.find((row) => row.inUsage === true);
  const title =
    quota.planName ?? baseUsageRow?.packageName ?? t('codebuddy_ai_quota.plan_unknown');
  if (rows.length === 0) {
    const { styles: styleMap } = helpers;
    const { createElement: h } = React;
    return h(
      'div',
      { className: styleMap.quotaMessage },
      t('codebuddy_ai_quota.no_expiry')
    );
  }
  return renderCodebuddyQuotaRows(title, rows, t, helpers);
};

export const CODEBUDDY_AI_CONFIG: QuotaConfig<CodebuddyAiQuotaState, CodebuddyAiQuotaData> = {
  type: 'codebuddy-ai',
  i18nPrefix: 'codebuddy_ai_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isCodebuddyAiFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchCodebuddyAiQuota,
  storeSelector: (state) => state.codebuddyAiQuota,
  storeSetter: 'setCodebuddyAiQuota',
  buildLoadingState: () => ({ status: 'loading', rows: [] }),
  buildSuccessState: (data) => ({ status: 'success', ...data }),
  buildErrorState: (message, status) => ({
    status: 'error',
    rows: [],
    error: message,
    errorStatus: status,
  }),
  cardClassName: styles.codebuddyAiCard,
  controlsClassName: styles.codebuddyAiControls,
  controlClassName: styles.codebuddyAiControl,
  gridClassName: styles.codebuddyAiGrid,
  renderQuotaItems: renderCodebuddyAiItems,
};

