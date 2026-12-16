/**
 * Quota cache that survives route switches.
 */

import type {
  AntigravityQuotaState,
  ClaudeQuotaState,
  CodebuddyAiQuotaState,
  CodebuddyQuotaState,
  CodexQuotaState,
  CommandCodeQuotaState,
  CopilotQuotaState,
  CursorQuotaState,
  DevinQuotaState,
  GeminiCliQuotaState,
  KimiQuotaState,
  KiroQuotaState,
  LobsterAIQuotaState,
  QwenworkQuotaState,
  QoderQuotaState,
  XaiQuotaState
} from '@/types';
import { create } from 'zustand';

type QuotaUpdater<T> = T | ((prev: T) => T);

interface QuotaStoreState {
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

const resolveUpdater = <T,>(updater: QuotaUpdater<T>, prev: T): T => {
  if (typeof updater === 'function') {
    return (updater as (value: T) => T)(prev);
  }
  return updater;
};

export const useQuotaStore = create<QuotaStoreState>((set) => ({
  antigravityQuota: {},
  claudeQuota: {},
  codebuddyQuota: {},
  codebuddyAiQuota: {},
  commandCodeQuota: {},
  codexQuota: {},
  copilotQuota: {},
  cursorQuota: {},
  devinQuota: {},
  geminiCliQuota: {},
  kimiQuota: {},
  kiroQuota: {},
  lobsteraiQuota: {},
  qwenworkQuota: {},
  qoderQuota: {},
  xaiQuota: {},
  setAntigravityQuota: (updater) =>
    set((state) => ({
      antigravityQuota: resolveUpdater(updater, state.antigravityQuota)
    })),
  setClaudeQuota: (updater) =>
    set((state) => ({
      claudeQuota: resolveUpdater(updater, state.claudeQuota)
    })),
  setCodebuddyQuota: (updater) =>
    set((state) => ({
      codebuddyQuota: resolveUpdater(updater, state.codebuddyQuota)
    })),
  setCodebuddyAiQuota: (updater) =>
    set((state) => ({
      codebuddyAiQuota: resolveUpdater(updater, state.codebuddyAiQuota)
    })),
  setCommandCodeQuota: (updater) =>
    set((state) => ({
      commandCodeQuota: resolveUpdater(updater, state.commandCodeQuota)
    })),
  setCodexQuota: (updater) =>
    set((state) => ({
      codexQuota: resolveUpdater(updater, state.codexQuota)
    })),
  setCopilotQuota: (updater) =>
    set((state) => ({
      copilotQuota: resolveUpdater(updater, state.copilotQuota)
    })),
  setCursorQuota: (updater) =>
    set((state) => ({
      cursorQuota: resolveUpdater(updater, state.cursorQuota)
    })),
  setDevinQuota: (updater) =>
    set((state) => ({
      devinQuota: resolveUpdater(updater, state.devinQuota)
    })),
  setGeminiCliQuota: (updater) =>
    set((state) => ({
      geminiCliQuota: resolveUpdater(updater, state.geminiCliQuota)
    })),
  setKimiQuota: (updater) =>
    set((state) => ({
      kimiQuota: resolveUpdater(updater, state.kimiQuota)
    })),
  setKiroQuota: (updater) =>
    set((state) => ({
      kiroQuota: resolveUpdater(updater, state.kiroQuota)
    })),
  setLobsterAIQuota: (updater) =>
    set((state) => ({
      lobsteraiQuota: resolveUpdater(updater, state.lobsteraiQuota)
    })),
  setQwenworkQuota: (updater) =>
    set((state) => ({
      qwenworkQuota: resolveUpdater(updater, state.qwenworkQuota)
    })),
  setQoderQuota: (updater) =>
    set((state) => ({
      qoderQuota: resolveUpdater(updater, state.qoderQuota)
    })),
  setXaiQuota: (updater) =>
    set((state) => ({
      xaiQuota: resolveUpdater(updater, state.xaiQuota)
    })),
  clearQuotaCache: () =>
    set({
      antigravityQuota: {},
      claudeQuota: {},
      codebuddyQuota: {},
      codebuddyAiQuota: {},
      commandCodeQuota: {},
      codexQuota: {},
      copilotQuota: {},
      cursorQuota: {},
      devinQuota: {},
      geminiCliQuota: {},
      kimiQuota: {},
      kiroQuota: {},
      lobsteraiQuota: {},
      qwenworkQuota: {},
      qoderQuota: {},
      xaiQuota: {}
    })
}));
