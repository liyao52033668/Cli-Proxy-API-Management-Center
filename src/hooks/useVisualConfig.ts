import { useCallback, useMemo, useReducer } from 'react';
import { isMap, isScalar, isSeq, parse as parseYaml, parseDocument } from 'yaml';
import type {
  DisableImageGenerationValue,
  PayloadFilterRule,
  PayloadModelEntry,
  PayloadParamEntry,
  PayloadParamValueType,
  PayloadReplaceRule,
  PayloadReplacementEntry,
  PayloadRule,
  SensitiveWordReplacementEntry,
  VisualConfigValues,
  VisualConfigValidationErrors,
  PayloadParamValidationErrorCode,
} from '@/types/visualConfig';
import { DEFAULT_VISUAL_VALUES } from '@/types/visualConfig';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function extractApiKeyValue(raw: unknown): string | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed ? trimmed : null;
  }

  const record = asRecord(raw);
  if (!record) return null;

  const candidates = [record['api-key'], record.apiKey, record.key, record.Key];
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (trimmed) return trimmed;
    }
  }

  return null;
}

function parseApiKeysText(raw: unknown): string {
  if (!Array.isArray(raw)) return '';

  const keys: string[] = [];
  for (const item of raw) {
    const key = extractApiKeyValue(item);
    if (key) keys.push(key);
  }
  return keys.join('\n');
}

function resolveApiKeysText(parsed: Record<string, unknown>): string {
  if (Object.prototype.hasOwnProperty.call(parsed, 'api-keys')) {
    return parseApiKeysText(parsed['api-keys']);
  }

  const auth = asRecord(parsed.auth);
  const providers = asRecord(auth?.providers);
  const configApiKeyProvider = asRecord(providers?.['config-api-key']);
  if (!configApiKeyProvider) return '';

  if (Object.prototype.hasOwnProperty.call(configApiKeyProvider, 'api-key-entries')) {
    return parseApiKeysText(configApiKeyProvider['api-key-entries']);
  }

  return parseApiKeysText(configApiKeyProvider['api-keys']);
}

type YamlDocument = ReturnType<typeof parseDocument>;
type YamlPath = string[];

function docHas(doc: YamlDocument, path: YamlPath): boolean {
  return doc.hasIn(path);
}

function ensureMapInDoc(doc: YamlDocument, path: YamlPath): void {
  const existing = doc.getIn(path, true);
  if (isMap(existing)) return;
  // Use a YAML node here; plain objects are not treated as collections by subsequent `setIn`.
  doc.setIn(path, doc.createNode({}));
}

function deleteIfMapEmpty(doc: YamlDocument, path: YamlPath): void {
  const value = doc.getIn(path, true);
  if (!isMap(value)) return;
  if (value.items.length === 0) doc.deleteIn(path);
}

function setBooleanInDoc(doc: YamlDocument, path: YamlPath, value: boolean): void {
  if (value) {
    doc.setIn(path, true);
    return;
  }
  if (docHas(doc, path)) doc.setIn(path, false);
}

function setStringInDoc(doc: YamlDocument, path: YamlPath, value: unknown): void {
  const safe = typeof value === 'string' ? value : '';
  const trimmed = safe.trim();
  if (trimmed !== '') {
    doc.setIn(path, safe);
    return;
  }
  // Preserve existing empty-string keys to avoid dropping template blocks/comments.
  // Only keep the key when it already exists in the YAML.
  if (docHas(doc, path)) {
    doc.setIn(path, '');
  }
}

function setIntFromStringInDoc(doc: YamlDocument, path: YamlPath, value: unknown): void {
  const safe = typeof value === 'string' ? value : '';
  const trimmed = safe.trim();
  if (trimmed === '') {
    if (docHas(doc, path)) doc.deleteIn(path);
    return;
  }

  if (!/^-?\d+$/.test(trimmed)) {
    return;
  }

  const parsed = Number(trimmed);
  if (Number.isFinite(parsed)) {
    doc.setIn(path, parsed);
    return;
  }
}

function setNumberFromStringInDoc(doc: YamlDocument, path: YamlPath, value: unknown): void {
  const safe = typeof value === 'string' ? value : '';
  const trimmed = safe.trim();
  if (trimmed === '') {
    if (docHas(doc, path)) doc.deleteIn(path);
    return;
  }

  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return;
  }

  const parsed = Number(trimmed);
  if (Number.isFinite(parsed)) {
    doc.setIn(path, parsed);
  }
}

function setStringSeqInDoc(doc: YamlDocument, path: YamlPath, values: string[]): void {
  const existing = doc.getIn(path, true);
  if (!isSeq(existing)) {
    doc.setIn(path, values);
    return;
  }
  // Rewrite the sequence in place, reusing the item nodes whose text is unchanged so
  // per-item comments survive the edit.
  const available = existing.items.slice();
  existing.items = values.map((value) => {
    const matchIndex = available.findIndex(
      (item) => isScalar(item) && typeof item.value === 'string' && item.value.trim() === value
    );
    if (matchIndex === -1) return doc.createNode(value);
    return available.splice(matchIndex, 1)[0];
  });
}

function getIntegerError(value: string): 'integer' | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!/^-?\d+$/.test(trimmed)) return 'integer';
  return undefined;
}

function getNonNegativeIntegerError(value: string): 'non_negative_integer' | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!/^-?\d+$/.test(trimmed)) return 'non_negative_integer';
  return Number(trimmed) >= 0 ? undefined : 'non_negative_integer';
}

function getNonNegativeNumberError(value: string): 'non_negative_number' | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return 'non_negative_number';
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? undefined : 'non_negative_number';
}

function getPortError(value: string): 'port_range' | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!/^\d+$/.test(trimmed)) return 'port_range';
  const parsed = Number(trimmed);
  return parsed >= 1 && parsed <= 65535 ? undefined : 'port_range';
}

function normalizeQoderWaitMode(raw: unknown): string {
  const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (normalized === 'wait' || normalized === 'silent') return 'wait';
  if (normalized === 'fast') return 'fast';
  return 'visible';
}

function normalizeQoderStructuredHistory(raw: unknown): string {
  const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (
    normalized === 'on' ||
    normalized === 'true' ||
    normalized === '1' ||
    normalized === 'yes' ||
    normalized === 'force'
  ) {
    return 'on';
  }
  if (
    normalized === 'off' ||
    normalized === 'false' ||
    normalized === '0' ||
    normalized === 'no' ||
    normalized === 'disable' ||
    normalized === 'disabled'
  ) {
    return 'off';
  }
  return 'auto';
}

export function getVisualConfigValidationErrors(
  values: VisualConfigValues
): VisualConfigValidationErrors {
  return {
    port: getPortError(values.port),
    logsMaxTotalSizeMb: getNonNegativeIntegerError(values.logsMaxTotalSizeMb),
    errorLogsMaxFiles: getNonNegativeIntegerError(values.errorLogsMaxFiles),
    redisUsageQueueRetentionSeconds: getNonNegativeIntegerError(
      values.redisUsageQueueRetentionSeconds
    ),
    requestRetry: getNonNegativeIntegerError(values.requestRetry),
    maxRetryCredentials: getNonNegativeIntegerError(values.maxRetryCredentials),
    maxRetryInterval: getNonNegativeIntegerError(values.maxRetryInterval),
    transientErrorCooldownSeconds: getIntegerError(values.transientErrorCooldownSeconds),
    authAutoRefreshWorkers: getNonNegativeIntegerError(values.authAutoRefreshWorkers),
    antigravityConnectionPoolMaxIdleConnsPerHost: getNonNegativeIntegerError(
      values.antigravityConnectionPoolMaxIdleConnsPerHost
    ),
    antigravityRateLimitRpm: getNonNegativeIntegerError(values.antigravityRateLimitRpm),
    qoderQueueMaxRounds: getNonNegativeIntegerError(values.qoderQueueMaxRounds),
    qoderQueueMaxWaitSeconds: getNonNegativeIntegerError(values.qoderQueueMaxWaitSeconds),
    qoderQueueBudgetSeconds: getNonNegativeIntegerError(values.qoderQueueBudgetSeconds),
    qoderQueueJitterSeconds: getNonNegativeIntegerError(values.qoderQueueJitterSeconds),
    qoderToolResultKeepChars: getNonNegativeIntegerError(values.qoderToolResultKeepChars),
    qoderToolResultKeepTail: getNonNegativeIntegerError(values.qoderToolResultKeepTail),
    qoderMaxRequestBodyMb: getNonNegativeNumberError(values.qoderMaxRequestBodyMb),
    qoderPacingMaxConcurrency: getNonNegativeIntegerError(values.qoderPacingMaxConcurrency),
    qoderPacingMinGapMs: getNonNegativeIntegerError(values.qoderPacingMinGapMs),
    'streaming.keepaliveSeconds': getNonNegativeIntegerError(values.streaming.keepaliveSeconds),
    'streaming.bootstrapRetries': getNonNegativeIntegerError(values.streaming.bootstrapRetries),
    'streaming.nonstreamKeepaliveInterval': getNonNegativeIntegerError(
      values.streaming.nonstreamKeepaliveInterval
    ),
  };
}

export function getPayloadParamValidationError(
  param: PayloadParamEntry
): PayloadParamValidationErrorCode | undefined {
  const trimmedValue = param.value.trim();

  switch (param.valueType) {
    case 'number': {
      if (!trimmedValue) return 'payload_invalid_number';
      const parsed = Number(trimmedValue);
      return Number.isFinite(parsed) ? undefined : 'payload_invalid_number';
    }
    case 'boolean': {
      const normalized = trimmedValue.toLowerCase();
      return normalized === 'true' || normalized === 'false'
        ? undefined
        : 'payload_invalid_boolean';
    }
    case 'json': {
      if (!trimmedValue) return 'payload_invalid_json';
      try {
        JSON.parse(param.value);
        return undefined;
      } catch {
        return 'payload_invalid_json';
      }
    }
    default:
      return undefined;
  }
}

function hasPayloadParamValidationErrors(rules: PayloadRule[]): boolean {
  return rules.some((rule) =>
    rule.params.some((param) => Boolean(getPayloadParamValidationError(param)))
  );
}

function deepClone<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

function arePayloadModelEntriesEqual(
  left: PayloadRule['models'],
  right: PayloadRule['models']
): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (!a || !b) return false;
    if (a.id !== b.id || a.name !== b.name || a.protocol !== b.protocol) return false;
  }
  return true;
}

function arePayloadParamEntriesEqual(
  left: PayloadRule['params'],
  right: PayloadRule['params']
): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (!a || !b) return false;
    if (a.id !== b.id || a.path !== b.path || a.valueType !== b.valueType || a.value !== b.value) {
      return false;
    }
  }
  return true;
}

function arePayloadRulesEqual(left: PayloadRule[], right: PayloadRule[]): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (!a || !b) return false;
    if (a.id !== b.id) return false;
    if (!arePayloadModelEntriesEqual(a.models, b.models)) return false;
    if (!arePayloadParamEntriesEqual(a.params, b.params)) return false;
  }
  return true;
}

function arePayloadFilterRulesEqual(
  left: PayloadFilterRule[],
  right: PayloadFilterRule[]
): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (!a || !b) return false;
    if (a.id !== b.id) return false;
    if (!arePayloadModelEntriesEqual(a.models, b.models)) return false;
    if (a.params.length !== b.params.length) return false;
    for (let j = 0; j < a.params.length; j += 1) {
      if (a.params[j] !== b.params[j]) return false;
    }
  }
  return true;
}

function arePayloadReplaceRulesEqual(
  left: PayloadReplaceRule[],
  right: PayloadReplaceRule[]
): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (!a || !b) return false;
    if (a.targetMode !== b.targetMode || a.role !== b.role) return false;
    if (a.positions !== b.positions) return false;
    if (!arePayloadModelEntriesEqual(a.models, b.models)) return false;
    if (a.paths.length !== b.paths.length) return false;
    for (let j = 0; j < a.paths.length; j += 1) {
      if (a.paths[j] !== b.paths[j]) return false;
    }
    if (a.replacements.length !== b.replacements.length) return false;
    for (let j = 0; j < a.replacements.length; j += 1) {
      const ra = a.replacements[j];
      const rb = b.replacements[j];
      if (!ra || !rb) return false;
      if (ra.kind !== rb.kind || ra.from !== rb.from || ra.to !== rb.to) return false;
    }
  }
  return true;
}

/**
 * Parses a `sensitive-words-replace` mapping into an editable ordered list.
 * Map iteration order in JS follows insertion order, which is the order the
 * operator wrote in YAML, so entries stay stable across load and save.
 */
function parseSensitiveWordReplacements(
  raw: unknown,
  fieldPrefix: string
): SensitiveWordReplacementEntry[] {
  const record = asRecord(raw);
  if (!record) return [];
  return Object.keys(record).map((from, index) => {
    const value = record[from];
    return {
      id: `${fieldPrefix}-replacement-${index}`,
      from,
      to: typeof value === 'string' ? value : String(value ?? ''),
    };
  });
}

function areSensitiveWordReplacementsEqual(
  left: SensitiveWordReplacementEntry[],
  right: SensitiveWordReplacementEntry[]
): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (!a || !b) return false;
    if (a.from !== b.from || a.to !== b.to) return false;
  }
  return true;
}

/**
 * Builds the mapping written back to YAML, dropping entries without a phrase or
 * a replacement (the backend ignores those anyway).
 */
function serializeSensitiveWordReplacements(
  entries: SensitiveWordReplacementEntry[]
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of entries) {
    const from = String(entry.from ?? '').trim();
    const to = String(entry.to ?? '').trim();
    if (!from || !to) continue;
    out[from] = to;
  }
  return out;
}

function parsePayloadParamValue(raw: unknown): { valueType: PayloadParamValueType; value: string } {
  if (typeof raw === 'number') {
    return { valueType: 'number', value: String(raw) };
  }

  if (typeof raw === 'boolean') {
    return { valueType: 'boolean', value: String(raw) };
  }

  if (raw === null || typeof raw === 'object') {
    try {
      const json = JSON.stringify(raw, null, 2);
      return { valueType: 'json', value: json ?? 'null' };
    } catch {
      return { valueType: 'json', value: String(raw) };
    }
  }

  return { valueType: 'string', value: String(raw ?? '') };
}

function parseRawPayloadParamValue(raw: unknown): string {
  if (typeof raw === 'string') return raw;

  try {
    const json = JSON.stringify(raw, null, 2);
    return json ?? '';
  } catch {
    return String(raw ?? '');
  }
}

function parsePayloadProtocol(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  return raw.trim() ? raw : undefined;
}

function parseDisableImageGenerationValue(raw: unknown): DisableImageGenerationValue {
  if (raw === true) return 'true';
  if (raw === 'true') return 'true';
  if (raw === 'chat') return 'chat';
  return 'false';
}

function deleteLegacyApiKeysProvider(doc: YamlDocument): void {
  if (docHas(doc, ['auth', 'providers', 'config-api-key', 'api-key-entries'])) {
    doc.deleteIn(['auth', 'providers', 'config-api-key', 'api-key-entries']);
  }
  if (docHas(doc, ['auth', 'providers', 'config-api-key', 'api-keys'])) {
    doc.deleteIn(['auth', 'providers', 'config-api-key', 'api-keys']);
  }
  deleteIfMapEmpty(doc, ['auth', 'providers', 'config-api-key']);
  deleteIfMapEmpty(doc, ['auth', 'providers']);
  deleteIfMapEmpty(doc, ['auth']);
}

/** Field names an api-keys object entry may use for the key string (mirrors extractApiKeyValue). */
const API_KEY_FIELD_NAMES = ['api-key', 'apiKey', 'key', 'Key'] as const;

function extractApiKeyEntryKeyValue(item: unknown): string | null {
  if (!isMap(item)) return null;

  const valuesByField = new Map<string, unknown>();
  for (const pair of item.items) {
    if (isScalar(pair.key) && typeof pair.key.value === 'string') {
      valuesByField.set(pair.key.value, isScalar(pair.value) ? pair.value.value : pair.value);
    }
  }

  for (const fieldName of API_KEY_FIELD_NAMES) {
    const candidate = valuesByField.get(fieldName);
    if (typeof candidate === 'string' && candidate.trim() !== '') return candidate.trim();
  }
  return null;
}

/**
 * Collects object-form entries from the current `api-keys` sequence, keyed by key string.
 * Used to preserve per-key fields the visual editor does not model (e.g. the models
 * whitelist) when the key list is rewritten.
 */
function collectApiKeyEntryNodes(doc: YamlDocument): Map<string, unknown> {
  const entryNodes = new Map<string, unknown>();
  const seqNode = doc.getIn(['api-keys'], true);
  if (!isSeq(seqNode)) return entryNodes;

  for (const item of seqNode.items) {
    const keyValue = extractApiKeyEntryKeyValue(item);
    if (keyValue && !entryNodes.has(keyValue)) entryNodes.set(keyValue, item);
  }
  return entryNodes;
}

function parsePayloadRules(rules: unknown): PayloadRule[] {
  if (!Array.isArray(rules)) return [];

  return rules.map((rule, index) => {
    const record = asRecord(rule) ?? {};

    const modelsRaw = record.models;
    const models = Array.isArray(modelsRaw)
      ? modelsRaw.map((model, modelIndex) => {
          const modelRecord = asRecord(model);
          const nameRaw =
            typeof model === 'string' ? model : (modelRecord?.name ?? modelRecord?.id ?? '');
          const name = typeof nameRaw === 'string' ? nameRaw : String(nameRaw ?? '');
          return {
            id: `model-${index}-${modelIndex}`,
            name,
            protocol: parsePayloadProtocol(modelRecord?.protocol),
            raw: deepClone(model),
          };
        })
      : [];

    const paramsRecord = asRecord(record.params);
    const params = paramsRecord
      ? Object.entries(paramsRecord).map(([path, value], pIndex) => {
          const parsedValue = parsePayloadParamValue(value);
          return {
            id: `param-${index}-${pIndex}`,
            path,
            valueType: parsedValue.valueType,
            value: parsedValue.value,
          };
        })
      : [];

    return { id: `payload-rule-${index}`, models, params };
  });
}

function parsePayloadFilterRules(rules: unknown): PayloadFilterRule[] {
  if (!Array.isArray(rules)) return [];

  return rules.map((rule, index) => {
    const record = asRecord(rule) ?? {};

    const modelsRaw = record.models;
    const models = Array.isArray(modelsRaw)
      ? modelsRaw.map((model, modelIndex) => {
          const modelRecord = asRecord(model);
          const nameRaw =
            typeof model === 'string' ? model : (modelRecord?.name ?? modelRecord?.id ?? '');
          const name = typeof nameRaw === 'string' ? nameRaw : String(nameRaw ?? '');
          return {
            id: `filter-model-${index}-${modelIndex}`,
            name,
            protocol: parsePayloadProtocol(modelRecord?.protocol),
            raw: deepClone(model),
          };
        })
      : [];

    const paramsRaw = record.params;
    const params = Array.isArray(paramsRaw) ? paramsRaw.map(String) : [];

    return { id: `payload-filter-rule-${index}`, models, params };
  });
}

const PAYLOAD_REPLACE_ROLES = ['user', 'system', 'developer'] as const;

function parsePayloadReplaceTargetMode(
  record: Record<string, unknown> | null
): PayloadReplaceRule['targetMode'] {
  if (Array.isArray(record?.paths)) return 'paths';
  if (record?.all === true) return 'all';
  return 'positions';
}

function parsePayloadReplaceRole(record: Record<string, unknown> | null): PayloadReplaceRule['role'] {
  const roleRaw = typeof record?.role === 'string' ? record.role.trim().toLowerCase() : '';
  const match = PAYLOAD_REPLACE_ROLES.find((role) => role === roleRaw);
  return match ?? 'user';
}

function parsePayloadReplacementEntries(raw: unknown, ruleIndex: number): PayloadReplacementEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: PayloadReplacementEntry[] = [];
  raw.forEach((item, index) => {
    const record = asRecord(item);
    if (!record) return;
    const keys = Object.keys(record);
    // A two-key entry with pattern/replacement is a Go RE2 rule; anything else
    // is a literal "from": "to" mapping.
    if (keys.length === 2 && keys.includes('pattern') && keys.includes('replacement')) {
      const pattern = record.pattern;
      const replacement = record.replacement;
      entries.push({
        id: `payload-replace-replacement-${ruleIndex}-${index}`,
        kind: 'regex',
        from: typeof pattern === 'string' ? pattern : String(pattern ?? ''),
        to: typeof replacement === 'string' ? replacement : String(replacement ?? ''),
      });
      return;
    }
    for (const key of keys) {
      const value = record[key];
      entries.push({
        id: `payload-replace-replacement-${ruleIndex}-${index}`,
        kind: 'literal',
        from: key,
        to: typeof value === 'string' ? value : String(value ?? ''),
      });
    }
  });
  return entries;
}

function parsePayloadReplaceRules(rules: unknown): PayloadReplaceRule[] {
  if (!Array.isArray(rules)) return [];

  return rules.map((rule, index) => {
    const record = asRecord(rule) ?? {};

    const modelsRaw = record.models;
    const models = Array.isArray(modelsRaw)
      ? modelsRaw.map((model, modelIndex) => {
          const modelRecord = asRecord(model);
          const nameRaw =
            typeof model === 'string' ? model : (modelRecord?.name ?? modelRecord?.id ?? '');
          const name = typeof nameRaw === 'string' ? nameRaw : String(nameRaw ?? '');
          return {
            id: `replace-model-${index}-${modelIndex}`,
            name,
            protocol: parsePayloadProtocol(modelRecord?.protocol),
            raw: deepClone(model),
          };
        })
      : [];

    const target = asRecord(record.target);
    const targetMode = parsePayloadReplaceTargetMode(target);
    const positionsRaw = Array.isArray(target?.positions) ? target?.positions : [];
    const positions = (positionsRaw as unknown[])
      .map((value) => String(value ?? '').trim())
      .filter((value) => value !== '')
      .join(', ');
    const pathsRaw = Array.isArray(target?.paths) ? target!.paths : [];
    const paths = (pathsRaw as unknown[]).map((value) => String(value ?? ''));

    return {
      id: `payload-replace-rule-${index}`,
      models,
      targetMode,
      role: parsePayloadReplaceRole(target),
      positions,
      paths,
      replacements: parsePayloadReplacementEntries(record.replacements, index),
    };
  });
}

function parseRawPayloadRules(rules: unknown): PayloadRule[] {
  if (!Array.isArray(rules)) return [];

  return rules.map((rule, index) => {
    const record = asRecord(rule) ?? {};

    const modelsRaw = record.models;
    const models = Array.isArray(modelsRaw)
      ? modelsRaw.map((model, modelIndex) => {
          const modelRecord = asRecord(model);
          const nameRaw =
            typeof model === 'string' ? model : (modelRecord?.name ?? modelRecord?.id ?? '');
          const name = typeof nameRaw === 'string' ? nameRaw : String(nameRaw ?? '');
          return {
            id: `raw-model-${index}-${modelIndex}`,
            name,
            protocol: parsePayloadProtocol(modelRecord?.protocol),
            raw: deepClone(model),
          };
        })
      : [];

    const paramsRecord = asRecord(record.params);
    const params = paramsRecord
      ? Object.entries(paramsRecord).map(([path, value], pIndex) => ({
          id: `raw-param-${index}-${pIndex}`,
          path,
          valueType: 'json' as const,
          value: parseRawPayloadParamValue(value),
        }))
      : [];

    return { id: `payload-raw-rule-${index}`, models, params };
  });
}

/**
 * True when the parsed entry still matches what it was parsed from, meaning the user
 * did not edit the model name or protocol in the visual editor.
 */
function rawPayloadModelEntryMatches(
  raw: unknown,
  name: string,
  protocol: string | undefined
): boolean {
  if (typeof raw === 'string') return raw === name && protocol === undefined;

  const record = asRecord(raw);
  if (!record) return false;

  const rawNameValue = record.name ?? record.id;
  const rawName = rawNameValue == null ? '' : String(rawNameValue);
  if (rawName !== name) return false;

  const rawProtocol =
    typeof record.protocol === 'string' && record.protocol.trim() !== ''
      ? record.protocol
      : undefined;
  return rawProtocol === protocol;
}

/**
 * Serializes model entries while re-emitting the original YAML value for untouched
 * entries, so advanced fields (headers, match filters, ...) are not lost on save.
 */
function serializePayloadModelEntries(
  entries: PayloadModelEntry[]
): Array<Record<string, unknown> | string> {
  const serialized: Array<Record<string, unknown> | string> = [];
  for (const entry of entries || []) {
    if (!entry.name?.trim()) continue;
    if (
      entry.raw !== undefined &&
      rawPayloadModelEntryMatches(entry.raw, entry.name, entry.protocol)
    ) {
      serialized.push(entry.raw as Record<string, unknown> | string);
      continue;
    }
    const obj: Record<string, unknown> = { name: entry.name.trim() };
    if (entry.protocol) obj.protocol = entry.protocol;
    serialized.push(obj);
  }
  return serialized;
}

function serializePayloadRulesForYaml(rules: PayloadRule[]): Array<Record<string, unknown>> {
  return rules
    .map((rule) => {
      const models = serializePayloadModelEntries(rule.models);

      const params: Record<string, unknown> = {};
      for (const param of rule.params || []) {
        if (!param.path?.trim()) continue;
        let value: unknown = param.value;
        if (param.valueType === 'number') {
          const num = Number(param.value);
          value = Number.isFinite(num) ? num : param.value;
        } else if (param.valueType === 'boolean') {
          value = param.value === 'true';
        } else if (param.valueType === 'json') {
          try {
            value = JSON.parse(param.value);
          } catch {
            value = param.value;
          }
        }
        params[param.path.trim()] = value;
      }

      return { models, params };
    })
    .filter((rule) => rule.models.length > 0);
}

function serializePayloadFilterRulesForYaml(
  rules: PayloadFilterRule[]
): Array<Record<string, unknown>> {
  return rules
    .map((rule) => {
      const models = serializePayloadModelEntries(rule.models);

      const params = (Array.isArray(rule.params) ? rule.params : [])
        .map((path) => String(path).trim())
        .filter(Boolean);

      return { models, params };
    })
    .filter((rule) => rule.models.length > 0);
}

/**
 * Parses the free-text position list ("1, 3") into the numeric array the backend
 * expects, dropping anything that is not a positive integer.
 */
function parseReplacePositions(raw: string): number[] {
  return raw
    .split(/[,\s]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => Number(part))
    .filter((value) => Number.isInteger(value) && value >= 1);
}

function serializePayloadReplaceRulesForYaml(
  rules: PayloadReplaceRule[]
): Array<Record<string, unknown>> {
  return rules
    .map((rule) => {
      const models = serializePayloadModelEntries(rule.models);

      const target: Record<string, unknown> = {};
      if (rule.targetMode === 'paths') {
        const paths = rule.paths.map((path) => String(path ?? '').trim()).filter(Boolean);
        target.paths = paths;
      } else {
        target.role = rule.role;
        if (rule.targetMode === 'all') {
          target.all = true;
        } else {
          target.positions = parseReplacePositions(rule.positions);
        }
      }

      // Regex steps must be emitted before literal ones only if they were entered
      // that way; the backend applies the list in order, so preserve array order.
      const replacements = rule.replacements
        .map((entry) => {
          const from = String(entry.from ?? '');
          const to = String(entry.to ?? '');
          if (entry.kind === 'regex') {
            if (!from) return null;
            return { pattern: from, replacement: to };
          }
          if (!from) return null;
          return { [from]: to };
        })
        .filter((entry): entry is Record<string, string> => entry !== null);

      return { models, target, replacements };
    })
    .filter((rule) => rule.models.length > 0);
}

function serializeRawPayloadRulesForYaml(rules: PayloadRule[]): Array<Record<string, unknown>> {
  return rules
    .map((rule) => {
      const models = serializePayloadModelEntries(rule.models);

      const params: Record<string, unknown> = {};
      for (const param of rule.params || []) {
        if (!param.path?.trim()) continue;
        params[param.path.trim()] = param.value;
      }

      return { models, params };
    })
    .filter((rule) => rule.models.length > 0);
}

type VisualConfigState = {
  visualValues: VisualConfigValues;
  baselineValues: VisualConfigValues;
  dirtyFields: Set<string>;
  visualParseError: string | null;
};

type VisualConfigAction =
  | {
      type: 'load_success';
      values: VisualConfigValues;
    }
  | {
      type: 'load_error';
      error: string;
    }
  | {
      type: 'set_values';
      values: Partial<VisualConfigValues>;
    };

function createInitialVisualConfigState(): VisualConfigState {
  const initialValues = deepClone(DEFAULT_VISUAL_VALUES);
  return {
    visualValues: initialValues,
    baselineValues: deepClone(initialValues),
    dirtyFields: new Set(),
    visualParseError: null,
  };
}

function mergeVisualConfigValues(
  currentValues: VisualConfigValues,
  patch: Partial<VisualConfigValues>
): VisualConfigValues {
  const nextValues: VisualConfigValues = { ...currentValues, ...patch } as VisualConfigValues;
  if (patch.streaming) {
    nextValues.streaming = { ...currentValues.streaming, ...patch.streaming };
  }
  return nextValues;
}

function getNextDirtyFields(
  currentDirtyFields: Set<string>,
  patch: Partial<VisualConfigValues>,
  nextValues: VisualConfigValues,
  baselineValues: VisualConfigValues
): Set<string> {
  const nextDirtyFields = new Set(currentDirtyFields);
  const updateDirty = (key: string, isEqual: boolean) => {
    if (isEqual) {
      nextDirtyFields.delete(key);
    } else {
      nextDirtyFields.add(key);
    }
  };

  if (Object.prototype.hasOwnProperty.call(patch, 'host')) {
    updateDirty('host', nextValues.host === baselineValues.host);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'port')) {
    updateDirty('port', nextValues.port === baselineValues.port);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'tlsEnable')) {
    updateDirty('tlsEnable', nextValues.tlsEnable === baselineValues.tlsEnable);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'tlsCert')) {
    updateDirty('tlsCert', nextValues.tlsCert === baselineValues.tlsCert);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'tlsKey')) {
    updateDirty('tlsKey', nextValues.tlsKey === baselineValues.tlsKey);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'trustedProxies')) {
    const left = nextValues.trustedProxies;
    const right = baselineValues.trustedProxies;
    updateDirty(
      'trustedProxies',
      left.length === right.length && left.every((item, index) => item === right[index])
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'rmAllowRemote')) {
    updateDirty('rmAllowRemote', nextValues.rmAllowRemote === baselineValues.rmAllowRemote);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'rmSecretKey')) {
    updateDirty('rmSecretKey', nextValues.rmSecretKey === baselineValues.rmSecretKey);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'rmDisableControlPanel')) {
    updateDirty(
      'rmDisableControlPanel',
      nextValues.rmDisableControlPanel === baselineValues.rmDisableControlPanel
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'rmDisableAutoUpdatePanel')) {
    updateDirty(
      'rmDisableAutoUpdatePanel',
      nextValues.rmDisableAutoUpdatePanel === baselineValues.rmDisableAutoUpdatePanel
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'rmPanelRepo')) {
    updateDirty('rmPanelRepo', nextValues.rmPanelRepo === baselineValues.rmPanelRepo);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'corsAllowedOrigins')) {
    const left = nextValues.corsAllowedOrigins;
    const right = baselineValues.corsAllowedOrigins;
    updateDirty(
      'corsAllowedOrigins',
      left.length === right.length && left.every((item, index) => item === right[index])
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'authDir')) {
    updateDirty('authDir', nextValues.authDir === baselineValues.authDir);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'incognitoBrowser')) {
    updateDirty(
      'incognitoBrowser',
      nextValues.incognitoBrowser === baselineValues.incognitoBrowser
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'apiKeysText')) {
    updateDirty('apiKeysText', nextValues.apiKeysText === baselineValues.apiKeysText);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'ignoredAuthJsonPaths')) {
    const left = nextValues.ignoredAuthJsonPaths;
    const right = baselineValues.ignoredAuthJsonPaths;
    updateDirty(
      'ignoredAuthJsonPaths',
      left.length === right.length && left.every((item, index) => item === right[index])
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'debug')) {
    updateDirty('debug', nextValues.debug === baselineValues.debug);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'commercialMode')) {
    updateDirty('commercialMode', nextValues.commercialMode === baselineValues.commercialMode);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'requestLog')) {
    updateDirty('requestLog', nextValues.requestLog === baselineValues.requestLog);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'loggingToFile')) {
    updateDirty('loggingToFile', nextValues.loggingToFile === baselineValues.loggingToFile);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'logsMaxTotalSizeMb')) {
    updateDirty(
      'logsMaxTotalSizeMb',
      nextValues.logsMaxTotalSizeMb === baselineValues.logsMaxTotalSizeMb
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'errorLogsMaxFiles')) {
    updateDirty(
      'errorLogsMaxFiles',
      nextValues.errorLogsMaxFiles === baselineValues.errorLogsMaxFiles
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'usageStatisticsEnabled')) {
    updateDirty(
      'usageStatisticsEnabled',
      nextValues.usageStatisticsEnabled === baselineValues.usageStatisticsEnabled
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'allowQueryApiKey')) {
    updateDirty('allowQueryApiKey', nextValues.allowQueryApiKey === baselineValues.allowQueryApiKey);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'redisUsageQueueRetentionSeconds')) {
    updateDirty(
      'redisUsageQueueRetentionSeconds',
      nextValues.redisUsageQueueRetentionSeconds === baselineValues.redisUsageQueueRetentionSeconds
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'proxyUrl')) {
    updateDirty('proxyUrl', nextValues.proxyUrl === baselineValues.proxyUrl);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'forceModelPrefix')) {
    updateDirty(
      'forceModelPrefix',
      nextValues.forceModelPrefix === baselineValues.forceModelPrefix
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'passthroughHeaders')) {
    updateDirty(
      'passthroughHeaders',
      nextValues.passthroughHeaders === baselineValues.passthroughHeaders
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'enableGeminiCliEndpoint')) {
    updateDirty(
      'enableGeminiCliEndpoint',
      nextValues.enableGeminiCliEndpoint === baselineValues.enableGeminiCliEndpoint
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'disableUtls')) {
    updateDirty('disableUtls', nextValues.disableUtls === baselineValues.disableUtls);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'disableImageGeneration')) {
    updateDirty(
      'disableImageGeneration',
      nextValues.disableImageGeneration === baselineValues.disableImageGeneration
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'gptImage2BaseModel')) {
    updateDirty(
      'gptImage2BaseModel',
      nextValues.gptImage2BaseModel === baselineValues.gptImage2BaseModel
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'requestRetry')) {
    updateDirty('requestRetry', nextValues.requestRetry === baselineValues.requestRetry);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'maxRetryCredentials')) {
    updateDirty(
      'maxRetryCredentials',
      nextValues.maxRetryCredentials === baselineValues.maxRetryCredentials
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'maxRetryInterval')) {
    updateDirty(
      'maxRetryInterval',
      nextValues.maxRetryInterval === baselineValues.maxRetryInterval
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'transientErrorCooldownSeconds')) {
    updateDirty(
      'transientErrorCooldownSeconds',
      nextValues.transientErrorCooldownSeconds === baselineValues.transientErrorCooldownSeconds
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'authAutoRefreshWorkers')) {
    updateDirty(
      'authAutoRefreshWorkers',
      nextValues.authAutoRefreshWorkers === baselineValues.authAutoRefreshWorkers
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'disableCooling')) {
    updateDirty('disableCooling', nextValues.disableCooling === baselineValues.disableCooling);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'codexModelLevelCooling')) {
    updateDirty(
      'codexModelLevelCooling',
      nextValues.codexModelLevelCooling === baselineValues.codexModelLevelCooling
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'claudeModelLevelCooling')) {
    updateDirty(
      'claudeModelLevelCooling',
      nextValues.claudeModelLevelCooling === baselineValues.claudeModelLevelCooling
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'wsAuth')) {
    updateDirty('wsAuth', nextValues.wsAuth === baselineValues.wsAuth);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'xaiInjectXSearch')) {
    updateDirty(
      'xaiInjectXSearch',
      nextValues.xaiInjectXSearch === baselineValues.xaiInjectXSearch
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'quotaSwitchProject')) {
    updateDirty(
      'quotaSwitchProject',
      nextValues.quotaSwitchProject === baselineValues.quotaSwitchProject
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'quotaSwitchPreviewModel')) {
    updateDirty(
      'quotaSwitchPreviewModel',
      nextValues.quotaSwitchPreviewModel === baselineValues.quotaSwitchPreviewModel
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'quotaAntigravityCredits')) {
    updateDirty(
      'quotaAntigravityCredits',
      nextValues.quotaAntigravityCredits === baselineValues.quotaAntigravityCredits
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'antigravityConnectionPoolEnabled')) {
    updateDirty(
      'antigravityConnectionPoolEnabled',
      nextValues.antigravityConnectionPoolEnabled === baselineValues.antigravityConnectionPoolEnabled
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'antigravityConnectionPoolIdleConnTimeout')) {
    updateDirty(
      'antigravityConnectionPoolIdleConnTimeout',
      nextValues.antigravityConnectionPoolIdleConnTimeout ===
        baselineValues.antigravityConnectionPoolIdleConnTimeout
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'antigravityConnectionPoolMaxIdleConnsPerHost')) {
    updateDirty(
      'antigravityConnectionPoolMaxIdleConnsPerHost',
      nextValues.antigravityConnectionPoolMaxIdleConnsPerHost ===
        baselineValues.antigravityConnectionPoolMaxIdleConnsPerHost
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'antigravityRateLimitRpm')) {
    updateDirty(
      'antigravityRateLimitRpm',
      nextValues.antigravityRateLimitRpm === baselineValues.antigravityRateLimitRpm
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'antigravityFingerprintProfile')) {
    updateDirty(
      'antigravityFingerprintProfile',
      nextValues.antigravityFingerprintProfile === baselineValues.antigravityFingerprintProfile
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderIdentityGuard')) {
    updateDirty(
      'qoderIdentityGuard',
      nextValues.qoderIdentityGuard === baselineValues.qoderIdentityGuard
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderAutoCheckin')) {
    updateDirty(
      'qoderAutoCheckin',
      nextValues.qoderAutoCheckin === baselineValues.qoderAutoCheckin
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderQueueMaxRounds')) {
    updateDirty(
      'qoderQueueMaxRounds',
      nextValues.qoderQueueMaxRounds === baselineValues.qoderQueueMaxRounds
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderQueueMaxWaitSeconds')) {
    updateDirty(
      'qoderQueueMaxWaitSeconds',
      nextValues.qoderQueueMaxWaitSeconds === baselineValues.qoderQueueMaxWaitSeconds
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderQueueBudgetSeconds')) {
    updateDirty(
      'qoderQueueBudgetSeconds',
      nextValues.qoderQueueBudgetSeconds === baselineValues.qoderQueueBudgetSeconds
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderQueueJitterSeconds')) {
    updateDirty(
      'qoderQueueJitterSeconds',
      nextValues.qoderQueueJitterSeconds === baselineValues.qoderQueueJitterSeconds
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderQueueWaitMode')) {
    updateDirty(
      'qoderQueueWaitMode',
      nextValues.qoderQueueWaitMode === baselineValues.qoderQueueWaitMode
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderToolResultKeepChars')) {
    updateDirty(
      'qoderToolResultKeepChars',
      nextValues.qoderToolResultKeepChars === baselineValues.qoderToolResultKeepChars
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderToolResultKeepTail')) {
    updateDirty(
      'qoderToolResultKeepTail',
      nextValues.qoderToolResultKeepTail === baselineValues.qoderToolResultKeepTail
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderStructuredToolHistory')) {
    updateDirty(
      'qoderStructuredToolHistory',
      nextValues.qoderStructuredToolHistory === baselineValues.qoderStructuredToolHistory
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderMaxRequestBodyMb')) {
    updateDirty(
      'qoderMaxRequestBodyMb',
      nextValues.qoderMaxRequestBodyMb === baselineValues.qoderMaxRequestBodyMb
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderPacingMaxConcurrency')) {
    updateDirty(
      'qoderPacingMaxConcurrency',
      nextValues.qoderPacingMaxConcurrency === baselineValues.qoderPacingMaxConcurrency
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'qoderPacingMinGapMs')) {
    updateDirty(
      'qoderPacingMinGapMs',
      nextValues.qoderPacingMinGapMs === baselineValues.qoderPacingMinGapMs
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'devinSensitiveWords')) {
    const left = nextValues.devinSensitiveWords;
    const right = baselineValues.devinSensitiveWords;
    updateDirty(
      'devinSensitiveWords',
      left.length === right.length && left.every((item, index) => item === right[index])
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'devinSensitiveWordsReplace')) {
    updateDirty(
      'devinSensitiveWordsReplace',
      areSensitiveWordReplacementsEqual(
        nextValues.devinSensitiveWordsReplace,
        baselineValues.devinSensitiveWordsReplace
      )
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'antigravitySensitiveWords')) {
    const left = nextValues.antigravitySensitiveWords;
    const right = baselineValues.antigravitySensitiveWords;
    updateDirty(
      'antigravitySensitiveWords',
      left.length === right.length && left.every((item, index) => item === right[index])
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'antigravitySensitiveWordsReplace')) {
    updateDirty(
      'antigravitySensitiveWordsReplace',
      areSensitiveWordReplacementsEqual(
        nextValues.antigravitySensitiveWordsReplace,
        baselineValues.antigravitySensitiveWordsReplace
      )
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'codebuddyAiSensitiveWords')) {
    const left = nextValues.codebuddyAiSensitiveWords;
    const right = baselineValues.codebuddyAiSensitiveWords;
    updateDirty(
      'codebuddyAiSensitiveWords',
      left.length === right.length && left.every((item, index) => item === right[index])
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'routingStrategy')) {
    updateDirty('routingStrategy', nextValues.routingStrategy === baselineValues.routingStrategy);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'routingSessionAffinity')) {
    updateDirty(
      'routingSessionAffinity',
      nextValues.routingSessionAffinity === baselineValues.routingSessionAffinity
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'routingSessionAffinityTTL')) {
    updateDirty(
      'routingSessionAffinityTTL',
      nextValues.routingSessionAffinityTTL === baselineValues.routingSessionAffinityTTL
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'payloadDefaultRules')) {
    updateDirty(
      'payloadDefaultRules',
      arePayloadRulesEqual(nextValues.payloadDefaultRules, baselineValues.payloadDefaultRules)
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'payloadDefaultRawRules')) {
    updateDirty(
      'payloadDefaultRawRules',
      arePayloadRulesEqual(nextValues.payloadDefaultRawRules, baselineValues.payloadDefaultRawRules)
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'payloadOverrideRules')) {
    updateDirty(
      'payloadOverrideRules',
      arePayloadRulesEqual(nextValues.payloadOverrideRules, baselineValues.payloadOverrideRules)
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'payloadOverrideRawRules')) {
    updateDirty(
      'payloadOverrideRawRules',
      arePayloadRulesEqual(
        nextValues.payloadOverrideRawRules,
        baselineValues.payloadOverrideRawRules
      )
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'payloadFilterRules')) {
    updateDirty(
      'payloadFilterRules',
      arePayloadFilterRulesEqual(nextValues.payloadFilterRules, baselineValues.payloadFilterRules)
    );
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'payloadReplaceRules')) {
    updateDirty(
      'payloadReplaceRules',
      arePayloadReplaceRulesEqual(nextValues.payloadReplaceRules, baselineValues.payloadReplaceRules)
    );
  }
  if (patch.streaming) {
    const streamingPatch = patch.streaming;
    if (Object.prototype.hasOwnProperty.call(streamingPatch, 'keepaliveSeconds')) {
      updateDirty(
        'streaming.keepaliveSeconds',
        nextValues.streaming.keepaliveSeconds === baselineValues.streaming.keepaliveSeconds
      );
    }
    if (Object.prototype.hasOwnProperty.call(streamingPatch, 'bootstrapRetries')) {
      updateDirty(
        'streaming.bootstrapRetries',
        nextValues.streaming.bootstrapRetries === baselineValues.streaming.bootstrapRetries
      );
    }
    if (Object.prototype.hasOwnProperty.call(streamingPatch, 'nonstreamKeepaliveInterval')) {
      updateDirty(
        'streaming.nonstreamKeepaliveInterval',
        nextValues.streaming.nonstreamKeepaliveInterval ===
          baselineValues.streaming.nonstreamKeepaliveInterval
      );
    }
  }

  return nextDirtyFields;
}

function visualConfigReducer(
  state: VisualConfigState,
  action: VisualConfigAction
): VisualConfigState {
  switch (action.type) {
    case 'load_success':
      return {
        visualValues: action.values,
        baselineValues: deepClone(action.values),
        dirtyFields: new Set(),
        visualParseError: null,
      };
    case 'load_error':
      return {
        ...state,
        visualParseError: action.error,
      };
    case 'set_values': {
      const nextValues = mergeVisualConfigValues(state.visualValues, action.values);
      const nextDirtyFields = getNextDirtyFields(
        state.dirtyFields,
        action.values,
        nextValues,
        state.baselineValues
      );

      return {
        ...state,
        visualValues: nextValues,
        dirtyFields: nextDirtyFields,
      };
    }
    default:
      return state;
  }
}

export function useVisualConfig() {
  const [state, dispatch] = useReducer(
    visualConfigReducer,
    undefined,
    createInitialVisualConfigState
  );
  const { visualValues, visualParseError, dirtyFields } = state;
  const visualDirty = state.dirtyFields.size > 0;
  const visualValidationErrors = useMemo(
    () => getVisualConfigValidationErrors(visualValues),
    [visualValues]
  );
  const visualHasPayloadValidationErrors = useMemo(
    () =>
      hasPayloadParamValidationErrors(visualValues.payloadDefaultRules) ||
      hasPayloadParamValidationErrors(visualValues.payloadDefaultRawRules) ||
      hasPayloadParamValidationErrors(visualValues.payloadOverrideRules) ||
      hasPayloadParamValidationErrors(visualValues.payloadOverrideRawRules),
    [
      visualValues.payloadDefaultRules,
      visualValues.payloadDefaultRawRules,
      visualValues.payloadOverrideRules,
      visualValues.payloadOverrideRawRules,
    ]
  );

  const loadVisualValuesFromYaml = useCallback((yamlContent: string) => {
    try {
      const document = parseDocument(yamlContent);
      if (document.errors.length > 0) {
        throw new Error(document.errors[0]?.message ?? 'Invalid YAML');
      }

      const parsedRaw: unknown = parseYaml(yamlContent) || {};
      const parsed = asRecord(parsedRaw) ?? {};
      const tls = asRecord(parsed.tls);
      const remoteManagement = asRecord(parsed['remote-management']);
      const quotaExceeded = asRecord(parsed['quota-exceeded']);
      const antigravity = asRecord(parsed.antigravity);
      const antigravityConnPool = asRecord(antigravity?.['connection-pool']);
      const antigravityRateLimit = asRecord(antigravity?.['rate-limit']);
      const devin = asRecord(parsed.devin);
      const codebuddyAi = asRecord(parsed['codebuddy-ai']);
      const routing = asRecord(parsed.routing);
      const payload = asRecord(parsed.payload);
      const streaming = asRecord(parsed.streaming);
      const xai = asRecord(parsed.xai);
      const claude = asRecord(parsed.claude);
      const qoder = asRecord(parsed.qoder);

      const newValues: VisualConfigValues = {
        host: typeof parsed.host === 'string' ? parsed.host : '',
        port: String(parsed.port ?? ''),

        tlsEnable: Boolean(tls?.enable),
        tlsCert: typeof tls?.cert === 'string' ? tls.cert : '',
        tlsKey: typeof tls?.key === 'string' ? tls.key : '',

        trustedProxies: Array.isArray(parsed['trusted-proxies'])
          ? parsed['trusted-proxies'].map(String)
          : [],

        rmAllowRemote: Boolean(remoteManagement?.['allow-remote']),
        rmSecretKey:
          typeof remoteManagement?.['secret-key'] === 'string'
            ? remoteManagement['secret-key']
            : '',
        rmDisableControlPanel: Boolean(remoteManagement?.['disable-control-panel']),
        rmDisableAutoUpdatePanel: Boolean(remoteManagement?.['disable-auto-update-panel']),
        rmPanelRepo:
          typeof remoteManagement?.['panel-github-repository'] === 'string'
            ? remoteManagement['panel-github-repository']
            : typeof remoteManagement?.['panel-repo'] === 'string'
              ? remoteManagement['panel-repo']
              : '',
        corsAllowedOrigins: Array.isArray(remoteManagement?.['cors-allowed-origins'])
          ? remoteManagement['cors-allowed-origins'].map(String)
          : [],

        authDir: typeof parsed['auth-dir'] === 'string' ? parsed['auth-dir'] : '',
        incognitoBrowser: Boolean(parsed['incognito-browser']),
        apiKeysText: resolveApiKeysText(parsed),
        ignoredAuthJsonPaths: Array.isArray(parsed['ignored-auth-json-paths'])
          ? parsed['ignored-auth-json-paths'].map(String)
          : [],

        debug: Boolean(parsed.debug),
        commercialMode: Boolean(parsed['commercial-mode']),
        requestLog: Boolean(parsed['request-log']),
        loggingToFile: Boolean(parsed['logging-to-file']),
        logsMaxTotalSizeMb: String(parsed['logs-max-total-size-mb'] ?? ''),
        errorLogsMaxFiles: String(parsed['error-logs-max-files'] ?? ''),
        usageStatisticsEnabled: Boolean(parsed['usage-statistics-enabled']),
        allowQueryApiKey: Boolean(parsed['allow-query-api-key']),
        redisUsageQueueRetentionSeconds: String(
          parsed['redis-usage-queue-retention-seconds'] ?? ''
        ),

        proxyUrl: typeof parsed['proxy-url'] === 'string' ? parsed['proxy-url'] : '',
        forceModelPrefix: Boolean(parsed['force-model-prefix']),
        passthroughHeaders: Boolean(parsed['passthrough-headers']),
        enableGeminiCliEndpoint: Boolean(parsed['enable-gemini-cli-endpoint']),
        disableUtls: Boolean(parsed['disable-utls']),
        disableImageGeneration: parseDisableImageGenerationValue(parsed['disable-image-generation']),
        gptImage2BaseModel:
          typeof parsed['gpt-image-2-base-model'] === 'string'
            ? parsed['gpt-image-2-base-model']
            : '',
        requestRetry: String(parsed['request-retry'] ?? ''),
        maxRetryCredentials: String(parsed['max-retry-credentials'] ?? ''),
        maxRetryInterval: String(parsed['max-retry-interval'] ?? ''),
        transientErrorCooldownSeconds: String(parsed['transient-error-cooldown-seconds'] ?? ''),
        authAutoRefreshWorkers: String(parsed['auth-auto-refresh-workers'] ?? ''),
        disableCooling: Boolean(parsed['disable-cooling']),
        codexModelLevelCooling: Boolean(parsed['codex-model-level-cooling']),
        claudeModelLevelCooling: Boolean(claude?.['model-level-cooling']),
        wsAuth: Boolean(parsed['ws-auth']),
        xaiInjectXSearch: Boolean(xai?.['inject-x-search']),

        quotaSwitchProject: Boolean(quotaExceeded?.['switch-project'] ?? true),
        quotaSwitchPreviewModel: Boolean(quotaExceeded?.['switch-preview-model'] ?? true),
        quotaAntigravityCredits: Boolean(quotaExceeded?.['antigravity-credits'] ?? true),
        antigravityConnectionPoolEnabled: Boolean(antigravityConnPool?.enabled),
        antigravityConnectionPoolIdleConnTimeout:
          typeof antigravityConnPool?.['idle-conn-timeout'] === 'string'
            ? antigravityConnPool['idle-conn-timeout']
            : '',
        antigravityConnectionPoolMaxIdleConnsPerHost: String(
          antigravityConnPool?.['max-idle-conns-per-host'] ?? ''
        ),
        antigravityRateLimitRpm: String(antigravityRateLimit?.rpm ?? ''),
        antigravityFingerprintProfile:
          typeof antigravity?.['fingerprint-profile'] === 'string'
            ? antigravity['fingerprint-profile']
            : '',
        qoderIdentityGuard:
          qoder?.['identity-guard'] === undefined || qoder?.['identity-guard'] === null
            ? true
            : Boolean(qoder['identity-guard']),
        qoderAutoCheckin: Boolean(qoder?.['auto-checkin']),
        qoderQueueMaxRounds: String(qoder?.['queue-max-rounds'] ?? '3'),
        qoderQueueMaxWaitSeconds: String(qoder?.['queue-max-wait-seconds'] ?? '180'),
        qoderQueueBudgetSeconds: String(qoder?.['queue-budget-seconds'] ?? '600'),
        qoderQueueJitterSeconds: String(qoder?.['queue-jitter-seconds'] ?? '2'),
        qoderQueueWaitMode: normalizeQoderWaitMode(qoder?.['queue-wait-mode']),
        qoderToolResultKeepChars: String(qoder?.['tool-result-keep-chars'] ?? '2000'),
        qoderToolResultKeepTail: String(qoder?.['tool-result-keep-tail'] ?? '1'),
        qoderStructuredToolHistory: normalizeQoderStructuredHistory(
          qoder?.['structured-tool-history']
        ),
        qoderMaxRequestBodyMb: String(qoder?.['max-request-body-mb'] ?? '29'),
        qoderPacingMaxConcurrency: String(qoder?.['pacing-max-concurrency'] ?? '0'),
        qoderPacingMinGapMs: String(qoder?.['pacing-min-gap-ms'] ?? '0'),
        devinSensitiveWords: Array.isArray(devin?.['sensitive-words'])
          ? devin['sensitive-words'].map(String)
          : [],
        devinSensitiveWordsReplace: parseSensitiveWordReplacements(
          devin?.['sensitive-words-replace'],
          'devin'
        ),
        antigravitySensitiveWords: Array.isArray(antigravity?.['sensitive-words'])
          ? antigravity['sensitive-words'].map(String)
          : [],
        antigravitySensitiveWordsReplace: parseSensitiveWordReplacements(
          antigravity?.['sensitive-words-replace'],
          'antigravity'
        ),
        codebuddyAiSensitiveWords: Array.isArray(codebuddyAi?.['sensitive-words'])
          ? codebuddyAi['sensitive-words'].map(String)
          : [],

        routingStrategy: routing?.strategy === 'fill-first' ? 'fill-first' : 'round-robin',
        routingSessionAffinity: Boolean(
          routing?.['session-affinity'] ??
            routing?.sessionAffinity ??
            routing?.['sessionAffinity']
        ),
        routingSessionAffinityTTL:
          typeof routing?.['session-affinity-ttl'] === 'string'
            ? routing['session-affinity-ttl']
            : typeof routing?.sessionAffinityTTL === 'string'
              ? routing.sessionAffinityTTL
              : typeof routing?.['sessionAffinityTTL'] === 'string'
                ? routing['sessionAffinityTTL']
                : '',

        payloadDefaultRules: parsePayloadRules(payload?.default),
        payloadDefaultRawRules: parseRawPayloadRules(payload?.['default-raw']),
        payloadOverrideRules: parsePayloadRules(payload?.override),
        payloadOverrideRawRules: parseRawPayloadRules(payload?.['override-raw']),
        payloadFilterRules: parsePayloadFilterRules(payload?.filter),
        payloadReplaceRules: parsePayloadReplaceRules(payload?.replace),

        streaming: {
          keepaliveSeconds: String(streaming?.['keepalive-seconds'] ?? ''),
          bootstrapRetries: String(streaming?.['bootstrap-retries'] ?? ''),
          nonstreamKeepaliveInterval: String(parsed['nonstream-keepalive-interval'] ?? ''),
        },
      };

      dispatch({ type: 'load_success', values: newValues });
      return { ok: true as const };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Invalid YAML';
      dispatch({ type: 'load_error', error: message });
      return { ok: false as const, error: message };
    }
  }, []);

  const applyVisualChangesToYaml = useCallback(
    (currentYaml: string): string => {
      try {
        const doc = parseDocument(currentYaml);
        if (doc.errors.length > 0) return currentYaml;
        if (!isMap(doc.contents)) {
          doc.contents = doc.createNode({}) as unknown as typeof doc.contents;
        }
        const values = visualValues;
        // Only write back fields the user actually changed; untouched parts of the YAML
        // (per-key model whitelists, payload rule match filters, comments, ...) survive.
        const isDirty = (...keys: string[]) => keys.some((key) => dirtyFields.has(key));

        if (isDirty('host')) {
          setStringInDoc(doc, ['host'], values.host);
        }
        if (isDirty('port')) {
          setIntFromStringInDoc(doc, ['port'], values.port);
        }

        if (isDirty('tlsEnable', 'tlsCert', 'tlsKey')) {
          ensureMapInDoc(doc, ['tls']);
          setBooleanInDoc(doc, ['tls', 'enable'], values.tlsEnable);
          setStringInDoc(doc, ['tls', 'cert'], values.tlsCert);
          setStringInDoc(doc, ['tls', 'key'], values.tlsKey);
          deleteIfMapEmpty(doc, ['tls']);
        }

        if (isDirty('trustedProxies')) {
          const trustedProxies = values.trustedProxies
            .map((item) => item.trim())
            .filter(Boolean);
          if (trustedProxies.length > 0) {
            // An empty list means "do not trust forwarded headers" (backend default),
            // so a cleared list removes the key instead of writing an empty sequence.
            setStringSeqInDoc(doc, ['trusted-proxies'], trustedProxies);
          } else if (docHas(doc, ['trusted-proxies'])) {
            doc.deleteIn(['trusted-proxies']);
          }
        }

        if (
          isDirty(
            'rmAllowRemote',
            'rmSecretKey',
            'rmDisableControlPanel',
            'rmDisableAutoUpdatePanel',
            'rmPanelRepo',
            'corsAllowedOrigins'
          )
        ) {
          ensureMapInDoc(doc, ['remote-management']);
          setBooleanInDoc(doc, ['remote-management', 'allow-remote'], values.rmAllowRemote);
          setStringInDoc(doc, ['remote-management', 'secret-key'], values.rmSecretKey);
          setBooleanInDoc(
            doc,
            ['remote-management', 'disable-control-panel'],
            values.rmDisableControlPanel
          );
          setBooleanInDoc(
            doc,
            ['remote-management', 'disable-auto-update-panel'],
            values.rmDisableAutoUpdatePanel
          );
          setStringInDoc(doc, ['remote-management', 'panel-github-repository'], values.rmPanelRepo);
          if (docHas(doc, ['remote-management', 'panel-repo'])) {
            doc.deleteIn(['remote-management', 'panel-repo']);
          }
          const corsAllowedOrigins = values.corsAllowedOrigins
            .map((origin) => origin.trim())
            .filter(Boolean);
          if (corsAllowedOrigins.length > 0) {
            doc.setIn(['remote-management', 'cors-allowed-origins'], corsAllowedOrigins);
          } else if (docHas(doc, ['remote-management', 'cors-allowed-origins'])) {
            doc.deleteIn(['remote-management', 'cors-allowed-origins']);
          }
          deleteIfMapEmpty(doc, ['remote-management']);
        }

        if (isDirty('authDir')) {
          setStringInDoc(doc, ['auth-dir'], values.authDir);
        }
        if (isDirty('incognitoBrowser')) {
          setBooleanInDoc(doc, ['incognito-browser'], values.incognitoBrowser);
        }
        if (isDirty('ignoredAuthJsonPaths')) {
          const ignoredAuthJsonPaths = values.ignoredAuthJsonPaths
            .map((path) => path.trim())
            .filter(Boolean);
          if (ignoredAuthJsonPaths.length > 0) {
            doc.setIn(['ignored-auth-json-paths'], ignoredAuthJsonPaths);
          } else if (docHas(doc, ['ignored-auth-json-paths'])) {
            doc.deleteIn(['ignored-auth-json-paths']);
          }
        }
        if (isDirty('apiKeysText')) {
          // Preserve object-form entries (and their model whitelists) for keys that still exist.
          const preservedEntries = collectApiKeyEntryNodes(doc);
          const usedEntryKeys = new Set<string>();
          const apiKeys = values.apiKeysText
            .split('\n')
            .map((key) => key.trim())
            .filter(Boolean);
          if (apiKeys.length > 0) {
            const nextEntries: Array<unknown> = apiKeys.map((key) => {
              const preserved = preservedEntries.get(key);
              if (preserved && !usedEntryKeys.has(key)) {
                usedEntryKeys.add(key);
                return preserved;
              }
              return key;
            });
            doc.setIn(['api-keys'], nextEntries);
          } else if (docHas(doc, ['api-keys'])) {
            doc.deleteIn(['api-keys']);
          }
          deleteLegacyApiKeysProvider(doc);
        }

        if (isDirty('debug')) {
          setBooleanInDoc(doc, ['debug'], values.debug);
        }

        if (isDirty('commercialMode')) {
          setBooleanInDoc(doc, ['commercial-mode'], values.commercialMode);
        }
        if (isDirty('requestLog')) {
          setBooleanInDoc(doc, ['request-log'], values.requestLog);
        }
        if (isDirty('loggingToFile')) {
          setBooleanInDoc(doc, ['logging-to-file'], values.loggingToFile);
        }
        if (isDirty('logsMaxTotalSizeMb')) {
          setIntFromStringInDoc(doc, ['logs-max-total-size-mb'], values.logsMaxTotalSizeMb);
        }
        if (isDirty('errorLogsMaxFiles')) {
          setIntFromStringInDoc(doc, ['error-logs-max-files'], values.errorLogsMaxFiles);
        }
        if (isDirty('usageStatisticsEnabled')) {
          setBooleanInDoc(doc, ['usage-statistics-enabled'], values.usageStatisticsEnabled);
        }
        if (isDirty('allowQueryApiKey')) {
          setBooleanInDoc(doc, ['allow-query-api-key'], values.allowQueryApiKey);
        }
        if (isDirty('redisUsageQueueRetentionSeconds')) {
          setIntFromStringInDoc(
            doc,
            ['redis-usage-queue-retention-seconds'],
            values.redisUsageQueueRetentionSeconds
          );
        }

        if (isDirty('proxyUrl')) {
          setStringInDoc(doc, ['proxy-url'], values.proxyUrl);
        }
        if (isDirty('forceModelPrefix')) {
          setBooleanInDoc(doc, ['force-model-prefix'], values.forceModelPrefix);
        }
        if (isDirty('passthroughHeaders')) {
          setBooleanInDoc(doc, ['passthrough-headers'], values.passthroughHeaders);
        }
        if (isDirty('enableGeminiCliEndpoint')) {
          setBooleanInDoc(doc, ['enable-gemini-cli-endpoint'], values.enableGeminiCliEndpoint);
        }
        if (isDirty('disableUtls')) {
          setBooleanInDoc(doc, ['disable-utls'], values.disableUtls);
        }
        if (isDirty('disableImageGeneration')) {
          if (values.disableImageGeneration === 'true') {
            doc.setIn(['disable-image-generation'], true);
          } else if (values.disableImageGeneration === 'chat') {
            doc.setIn(['disable-image-generation'], 'chat');
          } else if (docHas(doc, ['disable-image-generation'])) {
            doc.setIn(['disable-image-generation'], false);
          }
        }
        if (isDirty('gptImage2BaseModel')) {
          const trimmedBaseModel = values.gptImage2BaseModel.trim();
          if (trimmedBaseModel !== '') {
            doc.setIn(['gpt-image-2-base-model'], trimmedBaseModel);
          } else if (docHas(doc, ['gpt-image-2-base-model'])) {
            doc.deleteIn(['gpt-image-2-base-model']);
          }
        }
        if (isDirty('requestRetry')) {
          setIntFromStringInDoc(doc, ['request-retry'], values.requestRetry);
        }
        if (isDirty('maxRetryCredentials')) {
          setIntFromStringInDoc(doc, ['max-retry-credentials'], values.maxRetryCredentials);
        }
        if (isDirty('maxRetryInterval')) {
          setIntFromStringInDoc(doc, ['max-retry-interval'], values.maxRetryInterval);
        }
        if (isDirty('transientErrorCooldownSeconds')) {
          setIntFromStringInDoc(
            doc,
            ['transient-error-cooldown-seconds'],
            values.transientErrorCooldownSeconds
          );
        }
        if (isDirty('authAutoRefreshWorkers')) {
          setIntFromStringInDoc(
            doc,
            ['auth-auto-refresh-workers'],
            values.authAutoRefreshWorkers
          );
        }
        if (isDirty('disableCooling')) {
          setBooleanInDoc(doc, ['disable-cooling'], values.disableCooling);
        }
        if (isDirty('codexModelLevelCooling')) {
          setBooleanInDoc(doc, ['codex-model-level-cooling'], values.codexModelLevelCooling);
        }

        if (isDirty('claudeModelLevelCooling')) {
          ensureMapInDoc(doc, ['claude']);
          setBooleanInDoc(
            doc,
            ['claude', 'model-level-cooling'],
            values.claudeModelLevelCooling
          );
          deleteIfMapEmpty(doc, ['claude']);
        }
        if (isDirty('wsAuth')) {
          setBooleanInDoc(doc, ['ws-auth'], values.wsAuth);
        }

        if (isDirty('xaiInjectXSearch')) {
          ensureMapInDoc(doc, ['xai']);
          setBooleanInDoc(doc, ['xai', 'inject-x-search'], values.xaiInjectXSearch);
          deleteIfMapEmpty(doc, ['xai']);
        }

        if (
          isDirty(
            'qoderIdentityGuard',
            'qoderAutoCheckin',
            'qoderQueueMaxRounds',
            'qoderQueueMaxWaitSeconds',
            'qoderQueueBudgetSeconds',
            'qoderQueueJitterSeconds',
            'qoderQueueWaitMode',
            'qoderToolResultKeepChars',
            'qoderToolResultKeepTail',
            'qoderStructuredToolHistory',
            'qoderMaxRequestBodyMb',
            'qoderPacingMaxConcurrency',
            'qoderPacingMinGapMs'
          )
        ) {
          ensureMapInDoc(doc, ['qoder']);
          if (isDirty('qoderIdentityGuard')) {
            // The backend default is true, so unset means enabled. Only an explicit
            // false needs to be persisted; drop the key again when re-enabled.
            if (values.qoderIdentityGuard) {
              if (docHas(doc, ['qoder', 'identity-guard'])) {
                doc.deleteIn(['qoder', 'identity-guard']);
              }
            } else {
              doc.setIn(['qoder', 'identity-guard'], false);
            }
          }
          if (isDirty('qoderAutoCheckin')) {
            setBooleanInDoc(doc, ['qoder', 'auto-checkin'], values.qoderAutoCheckin);
          }
          if (isDirty('qoderQueueMaxRounds')) {
            setIntFromStringInDoc(doc, ['qoder', 'queue-max-rounds'], values.qoderQueueMaxRounds);
          }
          if (isDirty('qoderQueueMaxWaitSeconds')) {
            setIntFromStringInDoc(
              doc,
              ['qoder', 'queue-max-wait-seconds'],
              values.qoderQueueMaxWaitSeconds
            );
          }
          if (isDirty('qoderQueueBudgetSeconds')) {
            setIntFromStringInDoc(
              doc,
              ['qoder', 'queue-budget-seconds'],
              values.qoderQueueBudgetSeconds
            );
          }
          if (isDirty('qoderQueueJitterSeconds')) {
            setIntFromStringInDoc(
              doc,
              ['qoder', 'queue-jitter-seconds'],
              values.qoderQueueJitterSeconds
            );
          }
          if (isDirty('qoderQueueWaitMode')) {
            setStringInDoc(doc, ['qoder', 'queue-wait-mode'], values.qoderQueueWaitMode);
          }
          if (isDirty('qoderToolResultKeepChars')) {
            setIntFromStringInDoc(
              doc,
              ['qoder', 'tool-result-keep-chars'],
              values.qoderToolResultKeepChars
            );
          }
          if (isDirty('qoderToolResultKeepTail')) {
            setIntFromStringInDoc(
              doc,
              ['qoder', 'tool-result-keep-tail'],
              values.qoderToolResultKeepTail
            );
          }
          if (isDirty('qoderStructuredToolHistory')) {
            setStringInDoc(
              doc,
              ['qoder', 'structured-tool-history'],
              values.qoderStructuredToolHistory
            );
          }
          if (isDirty('qoderMaxRequestBodyMb')) {
            setNumberFromStringInDoc(
              doc,
              ['qoder', 'max-request-body-mb'],
              values.qoderMaxRequestBodyMb
            );
          }
          if (isDirty('qoderPacingMaxConcurrency')) {
            setIntFromStringInDoc(
              doc,
              ['qoder', 'pacing-max-concurrency'],
              values.qoderPacingMaxConcurrency
            );
          }
          if (isDirty('qoderPacingMinGapMs')) {
            setIntFromStringInDoc(
              doc,
              ['qoder', 'pacing-min-gap-ms'],
              values.qoderPacingMinGapMs
            );
          }
          deleteIfMapEmpty(doc, ['qoder']);
        }

        if (
          isDirty(
            'antigravityConnectionPoolEnabled',
            'antigravityConnectionPoolIdleConnTimeout',
            'antigravityConnectionPoolMaxIdleConnsPerHost'
          )
        ) {
          ensureMapInDoc(doc, ['antigravity']);
          ensureMapInDoc(doc, ['antigravity', 'connection-pool']);
          setBooleanInDoc(
            doc,
            ['antigravity', 'connection-pool', 'enabled'],
            values.antigravityConnectionPoolEnabled
          );
          setStringInDoc(
            doc,
            ['antigravity', 'connection-pool', 'idle-conn-timeout'],
            values.antigravityConnectionPoolIdleConnTimeout
          );
          setIntFromStringInDoc(
            doc,
            ['antigravity', 'connection-pool', 'max-idle-conns-per-host'],
            values.antigravityConnectionPoolMaxIdleConnsPerHost
          );
          deleteIfMapEmpty(doc, ['antigravity', 'connection-pool']);
          deleteIfMapEmpty(doc, ['antigravity']);
        }

        if (isDirty('antigravityRateLimitRpm')) {
          if (values.antigravityRateLimitRpm.trim()) {
            ensureMapInDoc(doc, ['antigravity']);
            ensureMapInDoc(doc, ['antigravity', 'rate-limit']);
            setIntFromStringInDoc(
              doc,
              ['antigravity', 'rate-limit', 'rpm'],
              values.antigravityRateLimitRpm
            );
          } else if (docHas(doc, ['antigravity', 'rate-limit', 'rpm'])) {
            doc.deleteIn(['antigravity', 'rate-limit', 'rpm']);
          }
          deleteIfMapEmpty(doc, ['antigravity', 'rate-limit']);
          deleteIfMapEmpty(doc, ['antigravity']);
        }

        if (isDirty('antigravityFingerprintProfile')) {
          ensureMapInDoc(doc, ['antigravity']);
          setStringInDoc(
            doc,
            ['antigravity', 'fingerprint-profile'],
            values.antigravityFingerprintProfile
          );
          deleteIfMapEmpty(doc, ['antigravity']);
        }

        if (isDirty('devinSensitiveWords')) {
          const devinSensitiveWords = values.devinSensitiveWords
            .map((word) => word.trim())
            .filter(Boolean);
          if (devinSensitiveWords.length > 0) {
            ensureMapInDoc(doc, ['devin']);
            setStringSeqInDoc(doc, ['devin', 'sensitive-words'], devinSensitiveWords);
          } else if (docHas(doc, ['devin', 'sensitive-words'])) {
            doc.deleteIn(['devin', 'sensitive-words']);
          }
          deleteIfMapEmpty(doc, ['devin']);
        }

        if (isDirty('devinSensitiveWordsReplace')) {
          const replacements = serializeSensitiveWordReplacements(
            values.devinSensitiveWordsReplace
          );
          if (Object.keys(replacements).length > 0) {
            ensureMapInDoc(doc, ['devin']);
            doc.setIn(['devin', 'sensitive-words-replace'], replacements);
          } else if (docHas(doc, ['devin', 'sensitive-words-replace'])) {
            doc.deleteIn(['devin', 'sensitive-words-replace']);
          }
          deleteIfMapEmpty(doc, ['devin']);
        }

        if (isDirty('antigravitySensitiveWords')) {
          const antigravitySensitiveWords = values.antigravitySensitiveWords
            .map((word) => word.trim())
            .filter(Boolean);
          if (antigravitySensitiveWords.length > 0) {
            ensureMapInDoc(doc, ['antigravity']);
            setStringSeqInDoc(doc, ['antigravity', 'sensitive-words'], antigravitySensitiveWords);
          } else if (docHas(doc, ['antigravity', 'sensitive-words'])) {
            doc.deleteIn(['antigravity', 'sensitive-words']);
          }
          deleteIfMapEmpty(doc, ['antigravity']);
        }

        if (isDirty('antigravitySensitiveWordsReplace')) {
          const replacements = serializeSensitiveWordReplacements(
            values.antigravitySensitiveWordsReplace
          );
          if (Object.keys(replacements).length > 0) {
            ensureMapInDoc(doc, ['antigravity']);
            doc.setIn(['antigravity', 'sensitive-words-replace'], replacements);
          } else if (docHas(doc, ['antigravity', 'sensitive-words-replace'])) {
            doc.deleteIn(['antigravity', 'sensitive-words-replace']);
          }
          deleteIfMapEmpty(doc, ['antigravity']);
        }

        if (isDirty('codebuddyAiSensitiveWords')) {
          const codebuddyAiSensitiveWords = values.codebuddyAiSensitiveWords
            .map((word) => word.trim())
            .filter(Boolean);
          if (codebuddyAiSensitiveWords.length > 0) {
            ensureMapInDoc(doc, ['codebuddy-ai']);
            setStringSeqInDoc(doc, ['codebuddy-ai', 'sensitive-words'], codebuddyAiSensitiveWords);
          } else if (docHas(doc, ['codebuddy-ai', 'sensitive-words'])) {
            doc.deleteIn(['codebuddy-ai', 'sensitive-words']);
          }
          deleteIfMapEmpty(doc, ['codebuddy-ai']);
        }

        if (
          isDirty('quotaSwitchProject', 'quotaSwitchPreviewModel', 'quotaAntigravityCredits')
        ) {
          ensureMapInDoc(doc, ['quota-exceeded']);
          doc.setIn(['quota-exceeded', 'switch-project'], values.quotaSwitchProject);
          doc.setIn(['quota-exceeded', 'switch-preview-model'], values.quotaSwitchPreviewModel);
          doc.setIn(
            ['quota-exceeded', 'antigravity-credits'],
            values.quotaAntigravityCredits
          );
          deleteIfMapEmpty(doc, ['quota-exceeded']);
        }

        if (isDirty('routingStrategy', 'routingSessionAffinity', 'routingSessionAffinityTTL')) {
          ensureMapInDoc(doc, ['routing']);
          doc.setIn(['routing', 'strategy'], values.routingStrategy);
          setBooleanInDoc(doc, ['routing', 'session-affinity'], values.routingSessionAffinity);
          setStringInDoc(
            doc,
            ['routing', 'session-affinity-ttl'],
            values.routingSessionAffinityTTL
          );
          deleteIfMapEmpty(doc, ['routing']);
        }

        const keepaliveSeconds =
          typeof values.streaming?.keepaliveSeconds === 'string'
            ? values.streaming.keepaliveSeconds
            : '';
        const bootstrapRetries =
          typeof values.streaming?.bootstrapRetries === 'string'
            ? values.streaming.bootstrapRetries
            : '';
        const nonstreamKeepaliveInterval =
          typeof values.streaming?.nonstreamKeepaliveInterval === 'string'
            ? values.streaming.nonstreamKeepaliveInterval
            : '';

        if (isDirty('streaming.keepaliveSeconds', 'streaming.bootstrapRetries')) {
          ensureMapInDoc(doc, ['streaming']);
          setIntFromStringInDoc(doc, ['streaming', 'keepalive-seconds'], keepaliveSeconds);
          setIntFromStringInDoc(doc, ['streaming', 'bootstrap-retries'], bootstrapRetries);
          deleteIfMapEmpty(doc, ['streaming']);
        }

        if (isDirty('streaming.nonstreamKeepaliveInterval')) {
          setIntFromStringInDoc(doc, ['nonstream-keepalive-interval'], nonstreamKeepaliveInterval);
        }

        if (
          isDirty(
            'payloadDefaultRules',
            'payloadDefaultRawRules',
            'payloadOverrideRules',
            'payloadOverrideRawRules',
            'payloadFilterRules',
            'payloadReplaceRules'
          )
        ) {
          ensureMapInDoc(doc, ['payload']);
          if (values.payloadDefaultRules.length > 0) {
            doc.setIn(
              ['payload', 'default'],
              serializePayloadRulesForYaml(values.payloadDefaultRules)
            );
          } else if (docHas(doc, ['payload', 'default'])) {
            doc.deleteIn(['payload', 'default']);
          }
          if (values.payloadDefaultRawRules.length > 0) {
            doc.setIn(
              ['payload', 'default-raw'],
              serializeRawPayloadRulesForYaml(values.payloadDefaultRawRules)
            );
          } else if (docHas(doc, ['payload', 'default-raw'])) {
            doc.deleteIn(['payload', 'default-raw']);
          }
          if (values.payloadOverrideRules.length > 0) {
            doc.setIn(
              ['payload', 'override'],
              serializePayloadRulesForYaml(values.payloadOverrideRules)
            );
          } else if (docHas(doc, ['payload', 'override'])) {
            doc.deleteIn(['payload', 'override']);
          }
          if (values.payloadOverrideRawRules.length > 0) {
            doc.setIn(
              ['payload', 'override-raw'],
              serializeRawPayloadRulesForYaml(values.payloadOverrideRawRules)
            );
          } else if (docHas(doc, ['payload', 'override-raw'])) {
            doc.deleteIn(['payload', 'override-raw']);
          }
          if (values.payloadFilterRules.length > 0) {
            doc.setIn(
              ['payload', 'filter'],
              serializePayloadFilterRulesForYaml(values.payloadFilterRules)
            );
          } else if (docHas(doc, ['payload', 'filter'])) {
            doc.deleteIn(['payload', 'filter']);
          }
          if (values.payloadReplaceRules.length > 0) {
            doc.setIn(
              ['payload', 'replace'],
              serializePayloadReplaceRulesForYaml(values.payloadReplaceRules)
            );
          } else if (docHas(doc, ['payload', 'replace'])) {
            doc.deleteIn(['payload', 'replace']);
          }
          deleteIfMapEmpty(doc, ['payload']);
        }

        return doc.toString({ indent: 2, lineWidth: 120, minContentWidth: 0 });
      } catch {
        return currentYaml;
      }
    },
    [visualValues, dirtyFields]
  );

  const setVisualValues = useCallback((newValues: Partial<VisualConfigValues>) => {
    dispatch({ type: 'set_values', values: newValues });
  }, []);

  return {
    visualValues,
    visualDirty,
    visualDirtyFields: dirtyFields,
    visualParseError,
    visualValidationErrors,
    visualHasPayloadValidationErrors,
    loadVisualValuesFromYaml,
    applyVisualChangesToYaml,
    setVisualValues,
  };
}

export const VISUAL_CONFIG_PROTOCOL_OPTIONS = [
  {
    value: '',
    labelKey: 'config_management.visual.payload_rules.provider_default',
    defaultLabel: 'Default',
  },
  {
    value: 'openai',
    labelKey: 'config_management.visual.payload_rules.provider_openai',
    defaultLabel: 'OpenAI',
  },
  {
    value: 'openai-response',
    labelKey: 'config_management.visual.payload_rules.provider_openai_response',
    defaultLabel: 'OpenAI Response',
  },
  {
    value: 'gemini',
    labelKey: 'config_management.visual.payload_rules.provider_gemini',
    defaultLabel: 'Gemini',
  },
  {
    value: 'claude',
    labelKey: 'config_management.visual.payload_rules.provider_claude',
    defaultLabel: 'Claude',
  },
  {
    value: 'codex',
    labelKey: 'config_management.visual.payload_rules.provider_codex',
    defaultLabel: 'Codex',
  },
  {
    value: 'antigravity',
    labelKey: 'config_management.visual.payload_rules.provider_antigravity',
    defaultLabel: 'Antigravity',
  },
] as const;

export const VISUAL_CONFIG_PAYLOAD_VALUE_TYPE_OPTIONS = [
  {
    value: 'string',
    labelKey: 'config_management.visual.payload_rules.value_type_string',
    defaultLabel: 'String',
  },
  {
    value: 'number',
    labelKey: 'config_management.visual.payload_rules.value_type_number',
    defaultLabel: 'Number',
  },
  {
    value: 'boolean',
    labelKey: 'config_management.visual.payload_rules.value_type_boolean',
    defaultLabel: 'Boolean',
  },
  {
    value: 'json',
    labelKey: 'config_management.visual.payload_rules.value_type_json',
    defaultLabel: 'JSON',
  },
] as const satisfies ReadonlyArray<{
  value: PayloadParamValueType;
  labelKey: string;
  defaultLabel: string;
}>;
