import React, { useEffect, useMemo, useState } from 'react';
import {
  Braces,
  Check,
  CheckCircle2,
  Cloud,
  Download,
  FileText,
  Globe,
  Languages,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SYSTEM_PROMPT,
  PROVIDERS,
  SYSTEM_INSTRUCTION_PRESETS,
} from '../config/models';
import {
  AppSettings,
  ChatSession,
  CloudUser,
  GeminiThinkingLevel,
  OpenRouterFreeCache,
  SafetyThresholdLevel,
  SavedAppRecord,
  SpeechLang,
  ThemeMode,
} from '../types/chat';
import { exportAllAsJson, exportAllAsMarkdown } from '../utils/exportChat';
import { loadSpeechLang, saveSpeechLang } from '../utils/storage';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  cloudUser: CloudUser | null;
  chats: ChatSession[];
  savedApps: SavedAppRecord[];
  onClearAllChats: () => void;
  openRouterCache: OpenRouterFreeCache | null;
  isRefreshingOpenRouter: boolean;
  openRouterRefreshError: string | null;
  onRefreshOpenRouter: () => Promise<void>;
  onSelectLiveModel: (modelId: string) => void;
}

type SettingsTab = 'run' | 'tools' | 'workspace' | 'models';

const THINKING_LEVEL_OPTIONS: { id: GeminiThinkingLevel; label: string }[] = [
  { id: 'instant', label: 'Instant' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'xhigh', label: 'Extra High' },
];

const MAX_TOKEN_PRESETS: { value: number; label: string }[] = [
  { value: 2048, label: '2K' },
  { value: 8192, label: '8K' },
  { value: 16384, label: '16K' },
  { value: 65536, label: '64K' },
];

const SAFETY_LEVEL_OPTIONS: {
  id: SafetyThresholdLevel;
  label: string;
  desc: string;
  filterLabel: string;
}[] = [
  {
    id: 'strict',
    label: 'Strict',
    desc: 'Block low probability & above',
    filterLabel: 'Block few+',
  },
  {
    id: 'default',
    label: 'Default',
    desc: 'Google Studio balanced filter',
    filterLabel: 'Block some',
  },
  {
    id: 'relaxed',
    label: 'Relaxed',
    desc: 'Block only high probability',
    filterLabel: 'Block high only',
  },
];

const SAFETY_CATEGORIES = [
  'Harassment',
  'Hate speech',
  'Sexually explicit',
  'Dangerous content',
];

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: () => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-label={label}
    aria-checked={checked}
    onClick={onChange}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#3B82F6] ${
      checked ? 'bg-[#005CFF] dark:bg-[#2563EB]' : 'bg-slate-300 dark:bg-slate-700'
    }`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
        checked ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  theme,
  onToggleTheme,
  cloudUser,
  chats,
  savedApps,
  onClearAllChats,
  openRouterCache,
  isRefreshingOpenRouter,
  openRouterRefreshError,
  onRefreshOpenRouter,
  onSelectLiveModel,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('run');
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [speechLang, setSpeechLang] = useState<SpeechLang>(() => loadSpeechLang());
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [liveFilter, setLiveFilter] = useState('');

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
      setSpeechLang(loadSpeechLang());
      setConfirmClear(false);
      setSavedNotice(false);
    }
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const filteredLiveModels = useMemo(() => {
    const list = openRouterCache?.models ?? [];
    const q = liveFilter.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q)
    );
  }, [liveFilter, openRouterCache]);

  const activeSafetyMeta =
    SAFETY_LEVEL_OPTIONS.find((opt) => opt.id === draft.safetyThreshold) ??
    SAFETY_LEVEL_OPTIONS[1];

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const rawSlug =
      draft.customOpenRouterModel.trim() || 'meta-llama/llama-3.3-70b-instruct:free';
    const safeFreeSlug = rawSlug.toLowerCase().endsWith(':free') ? rawSlug : `${rawSlug}:free`;
    const cleaned: AppSettings = {
      ...draft,
      customOpenRouterModel: safeFreeSlug,
      systemPrompt: draft.systemPrompt.trim() || DEFAULT_SYSTEM_PROMPT,
      stopSequences: draft.stopSequences.trim(),
    };
    saveSpeechLang(speechLang);
    onSaveSettings(cleaned);
    setSavedNotice(true);
    window.setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 450);
  };

  const handleResetAll = () => {
    setDraft(DEFAULT_SETTINGS);
    onSaveSettings(DEFAULT_SETTINGS);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050811]/70 p-3 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white/98 shadow-2xl backdrop-blur-2xl dark:border-white/[0.09] dark:bg-[#0F1624]/98">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 sm:px-6 dark:border-white/[0.08]">
          <div>
            <h2
              id="settings-modal-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-50"
            >
              Run &amp; Studio settings
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Google AI Studio-style model controls, grounding tools, safety &amp; workspace preferences
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Studio Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-2.5 sm:px-6 dark:border-white/[0.08]">
          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-2xl border border-slate-200/80 bg-slate-100 p-0.5 sm:rounded-full dark:border-white/[0.07] dark:bg-[#090E1B]">
            {(
              [
                { id: 'run', label: 'Run settings', Icon: SlidersHorizontal },
                { id: 'tools', label: 'Tools & Safety', Icon: ShieldCheck },
                { id: 'workspace', label: 'Workspace', Icon: Globe },
                { id: 'models', label: 'Models', Icon: Sparkles },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            {/* TAB 1: RUN SETTINGS (Google AI Studio core parameters) */}
            {activeTab === 'run' && (
              <>
                {/* Temperature */}
                <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.07] dark:bg-[#0B101D]/80">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label
                        htmlFor="studio-temperature"
                        className="text-sm font-medium text-slate-900 dark:text-slate-100"
                      >
                        Temperature
                      </label>
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                        Lower values give more deterministic, focused answers; higher values increase creativity.
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:border-white/[0.1] dark:bg-[#141D30] dark:text-slate-100">
                      {draft.temperature.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="studio-temperature"
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={draft.temperature}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, temperature: parseFloat(e.target.value) }))
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#005CFF] dark:accent-[#38BDF8]"
                  />
                  <div className="flex justify-between font-mono text-[10.5px] text-slate-400">
                    <span>0.0 Precise</span>
                    <span>1.0 Balanced</span>
                    <span>2.0 Creative</span>
                  </div>
                </div>

                {/* Thinking Level */}
                <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.07] dark:bg-[#0B101D]/80">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        Thinking level
                      </div>
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                        Control how deeply Gemini 4 Hydrogen reasons before streaming your answer.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {THINKING_LEVEL_OPTIONS.map((opt) => {
                      const active = draft.thinkingLevel === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, thinkingLevel: opt.id }))}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-medium transition-all ${
                            active
                              ? 'border-[#3B82F6] bg-[#3B82F6]/12 text-[#1D4ED8] dark:border-[#38BDF8] dark:bg-[#38BDF8]/15 dark:text-[#67E8F9]'
                              : 'border-slate-200/80 bg-white text-slate-600 hover:text-slate-950 dark:border-white/[0.08] dark:bg-[#131C30] dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Top-P & Output Length side-by-side */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {/* Top-P */}
                  <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.07] dark:bg-[#0B101D]/80">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="studio-top-p"
                        className="text-xs font-semibold text-slate-900 dark:text-slate-100"
                      >
                        Top P (nucleus sampling)
                      </label>
                      <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-900 dark:border-white/[0.1] dark:bg-[#141D30] dark:text-slate-100">
                        {draft.topP.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="studio-top-p"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={draft.topP}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, topP: parseFloat(e.target.value) }))
                      }
                      className="h-1.5 w-full cursor-pointer accent-[#005CFF] dark:accent-[#38BDF8]"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Limits token sampling to the top cumulative probability mass.
                    </p>
                  </div>

                  {/* Output Length */}
                  <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.07] dark:bg-[#0B101D]/80">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="studio-max-tokens"
                        className="text-xs font-semibold text-slate-900 dark:text-slate-100"
                      >
                        Output length
                      </label>
                      <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-900 dark:border-white/[0.1] dark:bg-[#141D30] dark:text-slate-100">
                        {draft.maxOutputTokens.toLocaleString()}
                      </span>
                    </div>
                    <input
                      id="studio-max-tokens"
                      type="range"
                      min={512}
                      max={65536}
                      step={512}
                      value={draft.maxOutputTokens}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          maxOutputTokens: parseInt(e.target.value, 10),
                        }))
                      }
                      className="h-1.5 w-full cursor-pointer accent-[#005CFF] dark:accent-[#38BDF8]"
                    />
                    <div className="flex items-center gap-1">
                      {MAX_TOKEN_PRESETS.map((preset) => (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, maxOutputTokens: preset.value }))
                          }
                          className={`flex-1 rounded-lg py-1 font-mono text-[10.5px] font-medium transition-colors ${
                            draft.maxOutputTokens === preset.value
                              ? 'bg-[#3B82F6] text-white'
                              : 'bg-white text-slate-600 hover:text-slate-900 dark:bg-[#141D30] dark:text-slate-300'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Stop Sequences */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="studio-stop-sequences"
                    className="block text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    Add stop sequence
                  </label>
                  <input
                    id="studio-stop-sequences"
                    type="text"
                    value={draft.stopSequences}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, stopSequences: e.target.value }))
                    }
                    placeholder="Optional comma-separated sequences (e.g. END, ###)"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#005CFF] focus:outline-none dark:border-white/[0.09] dark:bg-[#0B101D] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#38BDF8]"
                  />
                </div>

                {/* System Instructions + Quick Presets */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="system-prompt"
                      className="text-sm font-medium text-slate-900 dark:text-slate-100"
                    >
                      System instructions
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, systemPrompt: DEFAULT_SYSTEM_PROMPT }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset default</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {SYSTEM_INSTRUCTION_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, systemPrompt: preset.prompt }))
                        }
                        className="rounded-lg border border-slate-200/90 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-[#3B82F6]/40 hover:bg-[#3B82F6]/8 hover:text-[#1D4ED8] dark:border-white/[0.08] dark:bg-[#131C30] dark:text-slate-300 dark:hover:text-[#67E8F9]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <textarea
                    id="system-prompt"
                    rows={4}
                    value={draft.systemPrompt}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, systemPrompt: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 focus:border-[#005CFF] focus:outline-none sm:text-sm dark:border-white/[0.09] dark:bg-[#0B101D] dark:text-slate-100 dark:focus:border-[#38BDF8]"
                  />
                </div>
              </>
            )}

            {/* TAB 2: TOOLS & SAFETY (Google AI Studio Tools + Safety Settings) */}
            {activeTab === 'tools' && (
              <>
                <div className="space-y-3">
                  <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                    Tools &amp; Grounding
                  </div>

                  {/* Grounding with Google Search */}
                  <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/85 bg-slate-50/70 px-4 py-3.5 dark:border-white/[0.08] dark:bg-[#0B101D]/80">
                    <div className="flex items-start gap-3">
                      <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
                      <div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          Grounding with Google Search
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Connect Gemini to live Google Search for up-to-date news, prices, sports, and facts.
                        </p>
                      </div>
                    </div>
                    <ToggleSwitch
                      checked={draft.useGoogleSearch}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          useGoogleSearch: !prev.useGoogleSearch,
                          structuredJsonOutput: !prev.useGoogleSearch
                            ? false
                            : prev.structuredJsonOutput,
                        }))
                      }
                      label="Grounding with Google Search"
                    />
                  </div>

                  {/* Code Execution */}
                  <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/85 bg-slate-50/70 px-4 py-3.5 dark:border-white/[0.08] dark:bg-[#0B101D]/80">
                    <div className="flex items-start gap-3">
                      <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500 dark:text-indigo-400" />
                      <div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          Code execution
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Let Gemini run Python calculations and data analysis to verify answers.
                        </p>
                      </div>
                    </div>
                    <ToggleSwitch
                      checked={draft.enableCodeExecution}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          enableCodeExecution: !prev.enableCodeExecution,
                          structuredJsonOutput: !prev.enableCodeExecution
                            ? false
                            : prev.structuredJsonOutput,
                        }))
                      }
                      label="Code execution"
                    />
                  </div>

                  {/* Structured JSON Output */}
                  <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/85 bg-slate-50/70 px-4 py-3.5 dark:border-white/[0.08] dark:bg-[#0B101D]/80">
                    <div className="flex items-start gap-3">
                      <Braces className="mt-0.5 h-4 w-4 shrink-0 text-[#06B6D4]" />
                      <div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          Structured output (JSON mode)
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Return valid JSON objects in chat mode (automatically skipped in App Builder).
                        </p>
                      </div>
                    </div>
                    <ToggleSwitch
                      checked={draft.structuredJsonOutput}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          structuredJsonOutput: !prev.structuredJsonOutput,
                          useGoogleSearch: !prev.structuredJsonOutput
                            ? false
                            : prev.useGoogleSearch,
                          enableCodeExecution: !prev.structuredJsonOutput
                            ? false
                            : prev.enableCodeExecution,
                        }))
                      }
                      label="Structured output JSON mode"
                    />
                  </div>
                </div>

                {/* Safety Settings */}
                <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-white/[0.08]">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                      Safety settings
                    </div>
                    <span className="text-[11px] font-medium text-[#2563EB] dark:text-[#38BDF8]">
                      {activeSafetyMeta.filterLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {SAFETY_LEVEL_OPTIONS.map((opt) => {
                      const active = draft.safetyThreshold === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, safetyThreshold: opt.id }))}
                          className={`rounded-xl border p-3 text-left transition-all ${
                            active
                              ? 'border-[#3B82F6] bg-[#3B82F6]/10 dark:border-[#38BDF8] dark:bg-[#38BDF8]/12'
                              : 'border-slate-200/85 bg-white hover:border-slate-300 dark:border-white/[0.08] dark:bg-[#0B101D]'
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {opt.label}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.07] dark:bg-[#0B101D]/80">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {SAFETY_CATEGORIES.map((category) => (
                        <div
                          key={category}
                          className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs dark:bg-[#131C30]"
                        >
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {category}
                          </span>
                          <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                            {activeSafetyMeta.filterLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* TAB 3: WORKSPACE & DATA */}
            {activeTab === 'workspace' && (
              <>
                {/* Appearance Theme */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-slate-50/70 px-4 py-3.5 dark:border-white/[0.08] dark:bg-[#0B101D]/80">
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      Appearance
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Switch between crisp Studio Light and Midnight Dark mode.
                    </p>
                  </div>
                  <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/[0.08] dark:bg-[#131C30]">
                    <button
                      type="button"
                      onClick={() => {
                        if (theme !== 'light') onToggleTheme();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                        theme === 'light'
                          ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <Sun className="h-3.5 w-3.5" />
                      <span>Light</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (theme !== 'dark') onToggleTheme();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                        theme === 'dark'
                          ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <Moon className="h-3.5 w-3.5" />
                      <span>Dark</span>
                    </button>
                  </div>
                </div>

                {/* Auto-open Live Preview Toggle */}
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/85 bg-slate-50/70 px-4 py-3.5 dark:border-white/[0.08] dark:bg-[#0B101D]/80">
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      Auto-open live Studio Preview
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Automatically open the right-side live preview pane whenever an app or website is built.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draft.autoOpenPreview}
                    onChange={() =>
                      setDraft((prev) => ({ ...prev, autoOpenPreview: !prev.autoOpenPreview }))
                    }
                    label="Auto-open live Studio Preview"
                  />
                </div>

                {/* Smooth Streaming Toggle */}
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/85 bg-slate-50/70 px-4 py-3.5 dark:border-white/[0.08] dark:bg-[#0B101D]/80">
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      Smooth streaming text reveal
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Animates token reveal smoothly if a provider returns a buffered response.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draft.smoothStreaming}
                    onChange={() =>
                      setDraft((prev) => ({ ...prev, smoothStreaming: !prev.smoothStreaming }))
                    }
                    label="Smooth streaming text reveal"
                  />
                </div>

                {/* Voice Input Language */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-slate-50/70 px-4 py-3.5 dark:border-white/[0.08] dark:bg-[#0B101D]/80">
                  <div className="flex items-start gap-2.5">
                    <Languages className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        Voice-to-Text language
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Default microphone recognition language for voice input.
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/[0.08] dark:bg-[#131C30]">
                    {(
                      [
                        { id: 'bn-BD', label: 'বাংলা' },
                        { id: 'en-US', label: 'English' },
                      ] as const
                    ).map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => {
                          setSpeechLang(lang.id);
                          saveSpeechLang(lang.id);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                          speechLang === lang.id
                            ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Data, Cloud Sync & Backup */}
                <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-white/[0.08]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      Storage, Sync &amp; Backup
                    </div>
                    {cloudUser && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        <Cloud className="h-3 w-3" />
                        <span>Synced to {cloudUser.email}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {chats.length} saved {chats.length === 1 ? 'chat' : 'chats'} · {savedApps.length}{' '}
                    generated {savedApps.length === 1 ? 'app' : 'apps'} stored in your workspace.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => exportAllAsMarkdown(chats)}
                      disabled={chats.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#131C30] dark:text-slate-200 dark:hover:bg-[#1B2742] whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Export Markdown</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => exportAllAsJson(chats, savedApps)}
                      disabled={chats.length === 0 && savedApps.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#131C30] dark:text-slate-200 dark:hover:bg-[#1B2742] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export JSON</span>
                    </button>

                    {!confirmClear ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClear(true)}
                        disabled={chats.length === 0 && savedApps.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Clear all data</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClearAllChats();
                            setConfirmClear(false);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-red-700 whitespace-nowrap"
                        >
                          Confirm delete all
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClear(false)}
                          className="rounded-xl px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.07] whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* TAB 4: MODELS DIRECTORY */}
            {activeTab === 'models' && (
              <>
                {/* Pre-configured AI Engines */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                      Connected Free AI Engines
                    </div>
                    <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                      100% Free Only · No Paid Models
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {PROVIDERS.map((provider) => (
                      <div
                        key={provider.id}
                        className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 dark:border-white/[0.07] dark:bg-[#0B101D]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {provider.name}
                          </div>
                          <div className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                            {provider.subtitle}
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Ready</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live OpenRouter :free Model Directory */}
                <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-white/[0.08]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        Live Global <code className="font-mono text-xs">:free</code> Models
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {openRouterCache && openRouterCache.models.length > 0
                          ? `${openRouterCache.models.length} live :free models synced · Updated ${new Date(
                              openRouterCache.fetchedAt
                            ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : 'Auto-fetch all latest :free frontier models directly from OpenRouter.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void onRefreshOpenRouter()}
                      disabled={isRefreshingOpenRouter}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-3.5 py-2 text-xs font-medium text-white shadow-sm shadow-[#3B82F6]/25 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${isRefreshingOpenRouter ? 'animate-spin' : ''}`}
                      />
                      <span>
                        {isRefreshingOpenRouter ? 'Fetching models...' : 'Refresh Free Models'}
                      </span>
                    </button>
                  </div>

                  {openRouterRefreshError && (
                    <div className="rounded-xl border border-red-200 bg-red-50/80 px-3.5 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-300">
                      {openRouterRefreshError}
                    </div>
                  )}

                  {openRouterCache && openRouterCache.models.length > 0 && (
                    <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-2.5 dark:border-white/[0.08] dark:bg-[#0B101D]">
                      <div className="relative mb-2">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={liveFilter}
                          onChange={(e) => setLiveFilter(e.target.value)}
                          placeholder="Search synced :free models (e.g. deepseek, qwen, llama, gemma)..."
                          aria-label="Filter synced OpenRouter free models"
                          className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-7 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#005CFF] focus:outline-none dark:border-white/[0.08] dark:bg-[#131C30] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#38BDF8]"
                        />
                        {liveFilter && (
                          <button
                            type="button"
                            onClick={() => setLiveFilter('')}
                            aria-label="Clear filter"
                            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
                        {filteredLiveModels.length === 0 ? (
                          <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                            No synced models match &ldquo;{liveFilter}&rdquo;.
                          </p>
                        ) : (
                          filteredLiveModels.map((model) => (
                            <div
                              key={model.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 dark:bg-[#131C30]"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                                  {model.name}
                                </div>
                                <div className="truncate font-mono text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400">
                                  {model.id}
                                  {model.contextLength
                                    ? ` · ${Math.round(model.contextLength / 1000)}K ctx`
                                    : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onSelectLiveModel(`or_live_${model.id}`)}
                                className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-[#005CFF]/40 hover:bg-[#005CFF]/8 hover:text-[#005CFF] dark:border-white/[0.1] dark:bg-[#1A2540] dark:text-slate-200 dark:hover:border-[#38BDF8]/50 dark:hover:text-[#67E8F9]"
                              >
                                Use
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Custom OpenRouter :free model slug */}
                <div className="space-y-1.5 border-t border-slate-200/80 pt-4 dark:border-white/[0.08]">
                  <label
                    htmlFor="custom-openrouter-model"
                    className="block text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    Custom OpenRouter <code className="font-mono text-xs">:free</code> model slug
                  </label>
                  <input
                    id="custom-openrouter-model"
                    type="text"
                    value={draft.customOpenRouterModel}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, customOpenRouterModel: e.target.value }))
                    }
                    placeholder="meta-llama/llama-3.3-70b-instruct:free"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#005CFF] focus:outline-none dark:border-white/[0.09] dark:bg-[#0B101D] dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-[#38BDF8]"
                  />
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-slate-50/80 px-5 py-3.5 sm:px-6 dark:border-white/[0.08] dark:bg-[#090E1B]/90">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset defaults</span>
              </button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  <span>Saved</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.07] dark:hover:text-slate-100 whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-[#3B82F6]/25 transition-all hover:brightness-110 focus-visible:outline-2 focus-visible:outline-[#3B82F6] whitespace-nowrap"
              >
                Save settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
