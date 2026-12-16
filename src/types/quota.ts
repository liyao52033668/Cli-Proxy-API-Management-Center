/**
 * Quota management types.
 */

// Theme types
export type ThemeColors = { bg: string; text: string; border?: string };
export type TypeColorSet = { light: ThemeColors; dark?: ThemeColors };
export type ResolvedTheme = 'light' | 'dark';

// API payload types
export interface GeminiCliQuotaBucket {
  modelId?: string;
  model_id?: string;
  tokenType?: string;
  token_type?: string;
  remainingFraction?: number | string;
  remaining_fraction?: number | string;
  remainingAmount?: number | string;
  remaining_amount?: number | string;
  resetTime?: string;
  reset_time?: string;
}

export interface GeminiCliQuotaPayload {
  buckets?: GeminiCliQuotaBucket[];
}

export interface GeminiCliCredits {
  creditType?: string;
  credit_type?: string;
  creditAmount?: string | number;
  credit_amount?: string | number;
}

export interface GeminiCliUserTier {
  id?: string;
  name?: string;
  description?: string;
  availableCredits?: GeminiCliCredits[];
  available_credits?: GeminiCliCredits[];
}

export interface GeminiCliCodeAssistPayload {
  currentTier?: GeminiCliUserTier | null;
  current_tier?: GeminiCliUserTier | null;
  paidTier?: GeminiCliUserTier | null;
  paid_tier?: GeminiCliUserTier | null;
}

export interface AntigravityQuotaInfo {
  displayName?: string;
  quotaInfo?: {
    remainingFraction?: number | string;
    remaining_fraction?: number | string;
    remaining?: number | string;
    resetTime?: string;
    reset_time?: string;
  };
  quota_info?: {
    remainingFraction?: number | string;
    remaining_fraction?: number | string;
    remaining?: number | string;
    resetTime?: string;
    reset_time?: string;
  };
}

export type AntigravityModelsPayload = Record<string, AntigravityQuotaInfo>;

/** Antigravity `retrieveUserQuotaSummary` 新格式：分组 + bucket（与旧 models 格式并存）。 */
export interface AntigravityQuotaSummaryBucketPayload {
  bucketId?: string;
  bucket_id?: string;
  displayName?: string;
  display_name?: string;
  window?: string;
  resetTime?: string;
  reset_time?: string;
  remainingFraction?: number | string;
  remaining_fraction?: number | string;
  description?: string;
}

export interface AntigravityQuotaSummaryGroupPayload {
  displayName?: string;
  display_name?: string;
  description?: string;
  buckets?: AntigravityQuotaSummaryBucketPayload[];
}

export interface AntigravityQuotaSummaryPayload {
  groups?: AntigravityQuotaSummaryGroupPayload[];
}

export interface AntigravityQuotaGroupDefinition {
  id: string;
  label: string;
  identifiers: string[];
  labelFromModel?: boolean;
}

export interface GeminiCliQuotaGroupDefinition {
  id: string;
  label: string;
  preferredModelId?: string;
  modelIds: string[];
}

export interface GeminiCliParsedBucket {
  modelId: string;
  tokenType: string | null;
  remainingFraction: number | null;
  remainingAmount: number | null;
  resetTime: string | undefined;
}

export interface CodexUsageWindow {
  used_percent?: number | string;
  usedPercent?: number | string;
  limit_window_seconds?: number | string;
  limitWindowSeconds?: number | string;
  reset_after_seconds?: number | string;
  resetAfterSeconds?: number | string;
  reset_at?: number | string;
  resetAt?: number | string;
}

export interface CodexRateLimitInfo {
  allowed?: boolean;
  limit_reached?: boolean;
  limitReached?: boolean;
  primary_window?: CodexUsageWindow | null;
  primaryWindow?: CodexUsageWindow | null;
  secondary_window?: CodexUsageWindow | null;
  secondaryWindow?: CodexUsageWindow | null;
}

export interface CodexAdditionalRateLimit {
  limit_name?: string;
  limitName?: string;
  metered_feature?: string;
  meteredFeature?: string;
  rate_limit?: CodexRateLimitInfo | null;
  rateLimit?: CodexRateLimitInfo | null;
}

export interface CodexRateLimitResetCredits {
  available_count?: number | string;
  availableCount?: number | string;
}

export interface CodexRateLimitResetCredit {
  id: string;
  status: string;
  grantedAt: string;
  expiresAt: string;
}

export interface CodexUsagePayload {
  plan_type?: string;
  planType?: string;
  rate_limit?: CodexRateLimitInfo | null;
  rateLimit?: CodexRateLimitInfo | null;
  code_review_rate_limit?: CodexRateLimitInfo | null;
  codeReviewRateLimit?: CodexRateLimitInfo | null;
  additional_rate_limits?: CodexAdditionalRateLimit[] | null;
  additionalRateLimits?: CodexAdditionalRateLimit[] | null;
  rate_limit_reset_credits?: CodexRateLimitResetCredits | null;
  rateLimitResetCredits?: CodexRateLimitResetCredits | null;
}

// Claude API payload types
export interface ClaudeUsageWindow {
  utilization: number;
  resets_at: string;
}

export interface ClaudeExtraUsage {
  is_enabled: boolean;
  monthly_limit: number;
  used_credits: number;
  utilization: number | null;
}

export interface ClaudeUsagePayload {
  five_hour?: ClaudeUsageWindow | null;
  seven_day?: ClaudeUsageWindow | null;
  seven_day_oauth_apps?: ClaudeUsageWindow | null;
  seven_day_opus?: ClaudeUsageWindow | null;
  seven_day_sonnet?: ClaudeUsageWindow | null;
  seven_day_cowork?: ClaudeUsageWindow | null;
  iguana_necktie?: ClaudeUsageWindow | null;
  extra_usage?: ClaudeExtraUsage | null;
}

export interface ClaudeProfileResponse {
  account?: {
    uuid?: string;
    full_name?: string;
    display_name?: string;
    email?: string;
    has_claude_max?: boolean;
    has_claude_pro?: boolean;
    created_at?: string;
  };
  organization?: {
    uuid?: string;
    name?: string;
    organization_type?: string;
    billing_type?: string;
    rate_limit_tier?: string;
    has_extra_usage_enabled?: boolean;
    subscription_status?: string;
    subscription_created_at?: string;
  };
}

export interface ClaudeQuotaWindow {
  id: string;
  label: string;
  labelKey?: string;
  usedPercent: number | null;
  resetLabel: string;
}

export interface ClaudeQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  windows: ClaudeQuotaWindow[];
  extraUsage?: ClaudeExtraUsage | null;
  planType?: string | null;
  error?: string;
  errorStatus?: number;
}

// Quota state types
export interface AntigravityQuotaBucket {
  id: string;
  label: string;
  window?: string;
  remainingFraction: number;
  resetTime?: string;
  description?: string;
}

export interface AntigravityQuotaGroup {
  id: string;
  label: string;
  models: string[];
  remainingFraction: number;
  resetTime?: string;
  /** 分组描述（新格式接口下分组可能携带 "models within this group: ..."）。 */
  description?: string;
  /** 新格式接口的 bucket 细分；旧 models 格式无此字段。 */
  buckets?: AntigravityQuotaBucket[];
}

export interface AntigravityQuotaSubscription {
  plan: string | null;
  tierName: string | null;
  tierId: string | null;
}

export interface AntigravityQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  groups: AntigravityQuotaGroup[];
  subscription?: AntigravityQuotaSubscription | null;
  serverTimeOffsetMs?: number | null;
  error?: string;
  errorStatus?: number;
}

export interface GeminiCliQuotaBucketState {
  id: string;
  label: string;
  remainingFraction: number | null;
  remainingAmount: number | null;
  resetTime: string | undefined;
  tokenType: string | null;
  modelIds?: string[];
}

export interface GeminiCliQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  buckets: GeminiCliQuotaBucketState[];
  tierLabel?: string | null;
  tierId?: string | null;
  creditBalance?: number | null;
  error?: string;
  errorStatus?: number;
}

export interface CodexQuotaWindow {
  id: string;
  label: string;
  labelKey?: string;
  labelParams?: Record<string, string | number>;
  usedPercent: number | null;
  resetLabel: string;
}

export interface CodexQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  windows: CodexQuotaWindow[];
  planType?: string | null;
  rateLimitResetCreditsAvailableCount?: number | null;
  rateLimitResetCredits?: CodexRateLimitResetCredit[];
  rateLimitResetCreditsError?: string;
  error?: string;
  errorStatus?: number;
}

// Devin quota types
export interface DevinQuotaWindow {
  id: 'daily' | 'weekly';
  label?: string;
  remainingPercent: number | null;
  resetAtMs: number | null;
  periodHours: number;
}

export interface DevinQuotaData {
  windows: DevinQuotaWindow[];
  observedAtMs: number | null;
  plan: string | null;
  planStartMs: number | null;
  planEndMs: number | null;
}

export interface DevinQuotaState extends DevinQuotaData {
  status: 'idle' | 'loading' | 'success' | 'error';
  error?: string;
  errorStatus?: number;
}

// Kimi API payload types
export interface KimiUsageDetail {
  used?: number;
  limit?: number;
  remaining?: number;
  name?: string;
  title?: string;
  resetAt?: string;
  reset_at?: string;
  resetTime?: string;
  reset_time?: string;
  resetIn?: number;
  reset_in?: number;
  ttl?: number;
}

export interface KimiLimitWindow {
  duration?: number;
  timeUnit?: string;
}

export interface KimiLimitItem {
  name?: string;
  title?: string;
  scope?: string;
  detail?: KimiUsageDetail;
  window?: KimiLimitWindow;
  used?: number;
  limit?: number;
  remaining?: number;
  duration?: number;
  timeUnit?: string;
  resetAt?: string;
  reset_at?: string;
  resetIn?: number;
  reset_in?: number;
  ttl?: number;
}

export interface KimiUsagePayload {
  usage?: KimiUsageDetail;
  limits?: KimiLimitItem[];
}

export interface KimiQuotaRow {
  id: string;
  label?: string;
  labelKey?: string;
  labelParams?: Record<string, string | number>;
  used: number;
  limit: number;
  resetHint?: string;
}

export interface KimiQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  rows: KimiQuotaRow[];
  error?: string;
  errorStatus?: number;
}

// LobsterAI (NetEase Youdao) credit snapshot. The upstream reports the account
// total plus a per-bucket breakdown (subscription, free grant, campaign bonus),
// so both the aggregate and the individual buckets are kept.
export interface LobsterAICreditItem {
  type: string;
  label?: string;
  labelEn?: string;
  creditsRemaining: number;
  /** ISO timestamp; absent when the bucket never expires. */
  expiresAt?: string;
}

export interface LobsterAIQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  /** Ledger balance: the authoritative spendable credit total. */
  creditsRemaining: number;
  /**
   * Plan cycle counters. They exclude campaign grants, so they describe
   * consumption pace and are NOT a limit for creditsRemaining.
   */
  cycleCreditsLimit?: number;
  cycleCreditsUsed?: number;
  planName?: string;
  subscriptionStatus?: string;
  items: LobsterAICreditItem[];
  error?: string;
  errorStatus?: number;
}

// QwenWork (千问办公) credit snapshot. The upstream reports the plan quota and
// the per-wallet balances (monthly / long-term / daily), so all are kept.
export interface QwenworkQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  planName?: string;
  isPersonal?: boolean;
  quotaTotal?: number;
  quotaRemaining?: number;
  monthly?: number;
  longterm?: number;
  daily?: number;
  /** ISO timestamp; absent when the upstream omits it. */
  nextRefreshDate?: string;
  /** ISO timestamp; absent when the upstream omits it. */
  nextDueDate?: string;
  error?: string;
  errorStatus?: number;
}

// Qoder official quota API payload types
export interface QoderUserQuota {
  total?: number;
  used?: number;
  remaining?: number;
  percentage?: number;
  unit?: string;
}

export interface QoderUsagePayload {
  userId?: string;
  userType?: string;
  usageType?: string;
  totalUsagePercentage?: number;
  isQuotaExceeded?: boolean;
  expiresAt?: number;
  upgradeUrl?: string;
  userQuota?: QoderUserQuota;
  isPlanQuotaProrated?: boolean;
}

export interface QoderQuotaRow {
  id: string;
  label?: string;
  labelKey?: string;
  used: number;
  limit: number;
  remaining?: number;
  usedPercent?: number;
  limitReached?: boolean;
  unit?: string;
  expiresHint?: string;
}

export interface QoderQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  rows: QoderQuotaRow[];
  userType?: string;
  usageType?: string;
  isQuotaExceeded?: boolean;
  /** ISO timestamp for plan/quota cycle end; omit far-future sentinels. */
  expiresAt?: string;
  error?: string;
  errorStatus?: number;
}

// Copilot API payload types
export interface CopilotQuotaDetail {
  used?: number;
  limit?: number;
  remaining?: number;
}

export interface CopilotQuotaSnapshots {
  chat?: CopilotQuotaDetail;
  completions?: CopilotQuotaDetail;
  premium_interactions?: CopilotQuotaDetail;
}

export interface CopilotUsageResponse {
  access_type_sku?: string;
  analytics_tracking_id?: string;
  assigned_date?: string;
  can_signup_for_limited?: boolean;
  chat_enabled?: boolean;
  copilot_plan?: string;
  quota_reset_date?: string;
  quota_snapshots?: CopilotQuotaSnapshots;
}

export interface CopilotQuotaRow {
  id: string;
  label?: string;
  labelKey?: string;
  used?: number;
  limit?: number;
  remaining?: number;
  remainingPercent?: number;
}

export interface CopilotQuotaData {
  rows: CopilotQuotaRow[];
  planType?: string | null;
  accessTypeSku?: string | null;
  quotaResetDate?: string | null;
}

export interface CopilotQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  rows: CopilotQuotaRow[];
  planType?: string | null;
  accessTypeSku?: string | null;
  quotaResetDate?: string | null;
  error?: string;
  errorStatus?: number;
}

// Kiro (AWS CodeWhisperer) API payload types
export interface KiroQuotaDetail {
  used?: number;
  limit?: number;
  remaining?: number;
  unit?: string;
}

export interface KiroSubscriptionInfo {
  subscriptionTitle?: string;
  subscription_title?: string;
  type?: string;
  subscription_type?: string;
  subscription_status?: string;
}

export interface KiroUsageBreakdown {
  resourceType?: string;
  usageLimitWithPrecision?: number;
  currentUsageWithPrecision?: number;
  freeTrialInfo?: {
    freeTrialStatus?: string;
    usageLimitWithPrecision?: number;
    currentUsageWithPrecision?: number;
  };
}

export interface KiroUsageQuotaResponse {
  usageBreakdownList?: KiroUsageBreakdown[];
  code_scan_units?: KiroQuotaDetail;
  code_generation_units?: KiroQuotaDetail;
  nextDateReset?: number;
  next_date_reset?: number;
  subscriptionInfo?: KiroSubscriptionInfo;
  subscription_info?: KiroSubscriptionInfo;
}

export interface KiroQuotaStatus {
  exhausted?: boolean;
  remaining?: number;
  usage_percentage?: number;
  next_reset?: string;
  subscription?: KiroSubscriptionInfo;
}

export interface KiroQuotaResponse {
  usage?: KiroUsageQuotaResponse;
  quota_status?: KiroQuotaStatus;
  auth_index?: string;
  auth_name?: string;
}

export interface KiroQuotaRow {
  id: string;
  label?: string;
  labelKey?: string;
  used?: number;
  limit?: number;
  remaining?: number;
  remainingPercent?: number;
  unit?: string;
}

export interface KiroQuotaData {
  rows: KiroQuotaRow[];
  planType?: string | null;
  nextReset?: string;
}

export interface KiroQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  rows: KiroQuotaRow[];
  planType?: string | null;
  nextReset?: string;
  error?: string;
  errorStatus?: number;
}

// xAI/Grok API payload types
export interface XaiBillingCent {
  val?: number | string;
}

export interface XaiBillingPeriod {
  type?: string;
  start?: string;
  end?: string;
}

export interface XaiBillingProductUsage {
  product?: string;
  usagePercent?: number | string | null;
  usage_percent?: number | string | null;
}

export interface XaiBillingConfig {
  currentPeriod?: XaiBillingPeriod | null;
  current_period?: XaiBillingPeriod | null;
  creditUsagePercent?: number | string | null;
  credit_usage_percent?: number | string | null;
  productUsage?: XaiBillingProductUsage[] | null;
  product_usage?: XaiBillingProductUsage[] | null;
  monthlyLimit?: XaiBillingCent | number | string | null;
  monthly_limit?: XaiBillingCent | number | string | null;
  used?: XaiBillingCent | number | string | null;
  onDemandCap?: XaiBillingCent | number | string | null;
  on_demand_cap?: XaiBillingCent | number | string | null;
  onDemandUsed?: XaiBillingCent | number | string | null;
  on_demand_used?: XaiBillingCent | number | string | null;
  billingPeriodStart?: string;
  billing_period_start?: string;
  billingPeriodEnd?: string;
  billing_period_end?: string;
}

export interface XaiBillingPayload {
  config?: XaiBillingConfig | null;
}

export type XaiBillingPeriodType = 'weekly' | 'monthly' | 'unknown';

export interface XaiProductUsageSummary {
  product: string;
  usagePercent: number | null;
}

export interface XaiBillingSummary {
  mode: 'billing' | 'paid-health';
  source?: 'cli-chat-proxy' | 'api.x.ai-fallback';
  planType?: 'paid';
  healthStatus?: 'chat-ok';
  userId?: string;
  teamId?: string;
  periodType: XaiBillingPeriodType;
  usagePercent: number | null;
  periodStart?: string;
  periodEnd?: string;
  productUsage: XaiProductUsageSummary[];
  monthlyLimitCents: number | null;
  usedCents: number | null;
  includedUsedCents: number | null;
  onDemandCapCents: number | null;
  onDemandUsedCents: number | null;
  onDemandUsedPercent: number | null;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
  usedPercent: number | null;
  /**
   * Reset instant of the *active* period (`periodEnd`) in epoch ms.
   *
   * Only meaningful as a quota window when `periodType` is 'weekly' — for a
   * monthly summary this is the billing cycle rollover, which is a spend cap
   * resetting, not rate-limited capacity coming back.
   */
  resetAtMs?: number | null;
  /** Active period length in hours, derived from `periodStart` → `periodEnd`. */
  periodHours?: number | null;
}

export interface XaiQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  billing: XaiBillingSummary | null;
  error?: string;
  errorStatus?: number;
}

// Cursor dashboard usage-summary types
export interface CursorQuotaRow {
  id: string;
  label?: string;
  labelKey?: string;
  used?: number;
  limit?: number;
  remaining?: number;
  remainingPercent?: number;
}

export interface CursorQuotaData {
  rows: CursorQuotaRow[];
  membershipType?: string | null;
  isUnlimited?: boolean;
  billingCycleEnd?: string | null;
  onDemandEnabled?: boolean;
}

export interface CursorQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  rows: CursorQuotaRow[];
  membershipType?: string | null;
  isUnlimited?: boolean;
  billingCycleEnd?: string | null;
  onDemandEnabled?: boolean;
  error?: string;
  errorStatus?: number;
}

export interface CodebuddyResourceAccount {
  AccountId?: number | string;
  CapacityType?: number | string;
  PackageCode?: string;
  PackageName?: string;
  CapacityUnit?: string;
  CapacityRemain?: number | string;
  CapacityUsed?: number | string;
  CapacitySize?: number | string;
  CycleCapacityRemain?: number | string;
  CycleCapacityUsed?: number | string;
  CycleCapacitySize?: number | string;
  CycleStartTime?: string;
  CycleEndTime?: string;
  /** Expiry instant for non-subscription packages (milliseconds or seconds). */
  DeductionEndTime?: number | string;
  /** Expiry instant for non-subscription packages (date string). */
  ExpiredTime?: string | number;
  Status?: number | string;
  InUsage?: boolean;
}

export interface CodebuddyResourceResponse {
  code?: number | string;
  msg?: string;
  data?: {
    Response?: {
      Data?: {
        TotalCount?: number | string;
        TotalDosage?: number | string;
        Accounts?: CodebuddyResourceAccount[];
      };
    };
  };
}

export interface CodebuddyQuotaRow {
  id: string;
  label: string;
  used: number;
  limit: number;
  remaining: number;
  unit?: string;
  packageCode?: string;
  packageName?: string;
  /** Raw `CapacityType`: 4 is the IDE subscription, other values are one-off packages. */
  capacityType?: number;
  /** Package currently being deducted from; says nothing about whether it is a subscription. */
  inUsage?: boolean;
  cycleStart?: string;
  cycleEnd?: string;
  /** ISO expiry instant for one-off packages (gift / top-up), resolved from the resource payload. */
  expiresAt?: string;
}

export interface CodebuddyQuotaData {
  rows: CodebuddyQuotaRow[];
  totalUsed: number;
  totalLimit: number;
  totalRemaining: number;
}

export interface CodebuddyQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  rows: CodebuddyQuotaRow[];
  totalUsed?: number;
  totalLimit?: number;
  totalRemaining?: number;
  error?: string;
  errorStatus?: number;
}

// CodeBuddy AI (WorkBuddy AI, www.codebuddy.ai) reports the current cycle in a
// summary payload and the per-package expiry batches in paid/free package lists.
export interface CodebuddyAiQuotaExpiryBucket {
  /** Calendar day in UTC+8 (YYYY-MM-DD). */
  date: string;
  /** Earliest expiry instant of this day, as an ISO timestamp. */
  expiresAt: string;
  remaining: number;
  /**
   * True when the date had to be inferred from the billing cycle end instead
   * of the authoritative deduction/expiry timestamps.
   */
  estimated?: boolean;
}

export interface CodebuddyAiQuotaData {
  planName?: string;
  totalRemaining: number;
  totalLimit: number;
  expiryBuckets: CodebuddyAiQuotaExpiryBucket[];
}

export interface CodebuddyAiQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  planName?: string;
  totalRemaining?: number;
  totalLimit?: number;
  expiryBuckets: CodebuddyAiQuotaExpiryBucket[];
  error?: string;
  errorStatus?: number;
}

// Command Code API payload types
export interface CommandCodeQuotaRow {
  id: string;
  label: string;
  labelKey?: string;
  value: string | number;
  subValue?: string;
  unit?: string;
}

export interface CommandCodeQuotaData {
  rows: CommandCodeQuotaRow[];
  totalCredits: number;
  totalMonthlyCredits?: number | null;
  /** Monthly credits left, straight from the alpha credits endpoint. */
  monthlyRemaining?: number | null;
  /** Plan key derived from rolling-window caps (null when validation fails). */
  planType?: string | null;
  fiveHourWindow?: CommandCodeWindowLimit | null;
  weeklyWindow?: CommandCodeWindowLimit | null;
}

export interface CommandCodeWindowLimit {
  used: number;
  cap: number;
  exceeded: boolean;
  resetAt: number;
  remainingPercent: number;
}

export interface CommandCodeQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  data?: CommandCodeQuotaData | null;
  error?: string;
  errorStatus?: number;
}

