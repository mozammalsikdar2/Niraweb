import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Braces,
  BrainCircuit,
  Camera,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Globe,
  Kanban,
  Languages,
  Layers,
  LayoutTemplate,
  MessageSquare,
  Moon,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Terminal,
  Timer,
} from 'lucide-react';
import { DEFAULT_SYSTEM_PROMPT, PROVIDERS } from '../config/models';
import {
  STUDIO_TEMPLATES,
  StudioTemplate,
  TILE_TONE_CLASSES,
  TemplateIconName,
  formatRelativeTime,
  getToneForString,
} from '../config/templates';
import {
  AppSettings,
  ChatSession,
  GeminiThinkingLevel,
  OpenRouterFreeCache,
  SafetyThresholdLevel,
  SavedAppRecord,
  ThemeMode,
} from '../types/chat';
import { exportAllAsJson, exportAllAsMarkdown } from '../utils/exportChat';

export type DeckTab = 'apps' | 'chats' | 'templates' | 'settings';

interface WorkspaceDeckProps {
  savedApps: SavedAppRecord[];
  chats: ChatSession[];
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  openRouterCache: OpenRouterFreeCache | null;
  isRefreshingOpenRouter: boolean;
  onRefreshOpenRouter: () => void;
  onOpenSettingsModal: () => void;
  onOpenSavedApp: (app: SavedAppRecord) => void;
  onSelectChat: (chatId: string) => void;
  onLaunchTemplate: (template: StudioTemplate) => void;
  onStartBuilder: () => void;
  onBrowseAll: (view: 'apps' | 'gallery') => void;
  activeTab?: DeckTab;
  onActiveTabChange?: (tab: DeckTab) => void;
  sectionRef?: React.RefObject<HTMLElement | null>;
}

export const TemplateGlyph: React.FC<{ icon: TemplateIconName; className?: string }> = ({
  icon,
  className = 'h-5 w-5',
}) => {
  switch (icon) {
    case 'layout':
      return <LayoutTemplate className={className} />;
    case 'kanban':
      return <Kanban className={className} />;
    case 'chart':
      return <BarChart3 className={className} />;
    case 'timer':
      return <Timer className={className} />;
    case 'languages':
      return <Languages className={className} />;
    case 'receipt':
      return <Receipt className={className} />;
    case 'brain':
      return <BrainCircuit className={className} />;
    case 'camera':
      return <Camera className={className} />;
    default:
      return <Layers className={className} />;
  }
};

function downloadAppHtml(app: SavedAppRecord): void {
  const blob = new Blob([app.html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'index.html';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const WorkspaceDeck: React.FC<WorkspaceDeckProps> = ({
  savedApps,
  chats,
  settings,
  onSaveSettings,
  theme,
  onToggleTheme,
  openRouterCache: _openRouterCache,
  isRefreshingOpenRouter,
  onRefreshOpenRouter,
  onOpenSettingsModal,
  onOpenSavedApp,
  onSelectChat,
  onLaunchTemplate,
  onStartBuilder,
  onBrowseAll,
  activeTab: controlledTab,
  onActiveTabChange,
  sectionRef,
}) => {
  const [internalTab, setInternalTab] = useState<DeckTab>('apps');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: DeckTab) => {
    setInternalTab(next);
    onActiveTabChange?.(next);
  };

  const [query, setQuery] = useState('');
  const [quickSystemPrompt, setQuickSystemPrompt] = useState(settings.systemPrompt);
  const [quickCustomSlug, setQuickCustomSlug] = useState(settings.customOpenRouterModel);
  const [savedFlash, setSavedFlash] = useState(false);

  // Keep inline Home Settings synced whenever settings change in modal
  useEffect(() => {
    setQuickSystemPrompt(settings.systemPrompt);
    setQuickCustomSlug(settings.customOpenRouterModel);
  }, [settings]);

  const filteredApps = useMemo(() => {
    const sorted = [...savedApps].sort((a, b) => b.updatedAt - a.updatedAt);
    const q = query.trim().toLowerCase();
    const list = q ? sorted.filter((a) => a.title.toLowerCase().includes(q)) : sorted;
    return list.slice(0, 4);
  }, [savedApps, query]);

  const filteredChats = useMemo(() => {
    const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
    const q = query.trim().toLowerCase();
    const list = q ? sorted.filter((c) => c.title.toLowerCase().includes(q)) : sorted;
    return list.slice(0, 4);
  }, [chats, query]);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? STUDIO_TEMPLATES.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q) ||
            t.categoryLabel.toLowerCase().includes(q)
        )
      : STUDIO_TEMPLATES;
    return list.slice(0, 4);
  }, [query]);

  const handleSaveInlineSettings = () => {
    onSaveSettings({
      ...settings,
      systemPrompt: quickSystemPrompt.trim() || DEFAULT_SYSTEM_PROMPT,
      customOpenRouterModel:
        quickCustomSlug.trim() || 'meta-llama/llama-3.3-70b-instruct:free',
    });
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1800);
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Nira Studio projects and settings"
      className="mx-auto mt-4 w-full max-w-5xl rounded-[22px] border border-slate-200/85 bg-white/95 p-3 shadow-xl shadow-slate-900/[0.05] backdrop-blur-2xl sm:mt-6 sm:rounded-[28px] sm:p-5 dark:border-white/[0.09] dark:bg-[#0D1424]/90 dark:shadow-2xl dark:shadow-black/50"
    >
      {/* Clean Unified Toolbar: Search | My projects | Recently viewed | Templates | Settings | Browse all -> */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 sm:mb-4 sm:gap-3">
        <div
          role="tablist"
          aria-label="Workspace deck tabs"
          className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-2xl border border-slate-200/90 bg-slate-50/90 p-1 sm:rounded-full dark:border-white/[0.09] dark:bg-[#090E1B]/90"
        >
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400 sm:left-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search workspace"
              className="h-7 w-20 rounded-full bg-transparent pr-1.5 pl-7 text-[11px] text-slate-900 placeholder:text-slate-500 focus:w-28 focus:bg-white focus:outline-none sm:h-8 sm:w-28 sm:pr-2 sm:pl-8 sm:text-xs sm:focus:w-40 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-[#131D33] transition-all"
            />
          </div>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'apps'}
            onClick={() => setActiveTab('apps')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all sm:px-3.5 sm:py-1.5 sm:text-xs whitespace-nowrap ${
              activeTab === 'apps'
                ? 'border border-slate-200/90 bg-white text-slate-950 shadow-2xs dark:border-white/[0.1] dark:bg-[#19243A] dark:text-slate-50'
                : 'border border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            My projects
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chats'}
            onClick={() => setActiveTab('chats')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all sm:px-3.5 sm:py-1.5 sm:text-xs whitespace-nowrap ${
              activeTab === 'chats'
                ? 'border border-slate-200/90 bg-white text-slate-950 shadow-2xs dark:border-white/[0.1] dark:bg-[#19243A] dark:text-slate-50'
                : 'border border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Recently viewed
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'templates'}
            onClick={() => setActiveTab('templates')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all sm:px-3.5 sm:py-1.5 sm:text-xs whitespace-nowrap ${
              activeTab === 'templates'
                ? 'border border-slate-200/90 bg-white text-slate-950 shadow-2xs dark:border-white/[0.1] dark:bg-[#19243A] dark:text-slate-50'
                : 'border border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Nira templates
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'settings'}
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs whitespace-nowrap ${
              activeTab === 'settings'
                ? 'border border-slate-200/90 bg-white text-slate-950 shadow-2xs dark:border-white/[0.1] dark:bg-[#19243A] dark:text-slate-50'
                : 'border border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Settings className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>Settings</span>
          </button>
        </div>

        {activeTab === 'settings' ? (
          <button
            type="button"
            onClick={() => onOpenSettingsModal()}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#2563EB] transition-colors hover:bg-[#3B82F6]/10 dark:text-[#38BDF8] dark:hover:bg-white/[0.06] whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Open full dialog</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onBrowseAll(activeTab === 'apps' ? 'apps' : 'gallery')}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.06] dark:hover:text-white whitespace-nowrap"
          >
            <span>Browse all</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === 'apps' && (
        <>
          {filteredApps.length === 0 ? (
            <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-7 text-center sm:flex-row sm:text-left dark:border-white/[0.1] dark:bg-[#090E1B]/60">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {query ? 'No saved apps match your search' : 'Build your first live web app'}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {query
                    ? 'Try clearing the filter or explore ready-to-launch studio templates.'
                    : 'Simply type what you want to build above — every generated app saves automatically in your browser.'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('templates')}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#131C30] dark:text-slate-200 dark:hover:bg-[#19243B] whitespace-nowrap"
                >
                  Explore gallery
                </button>
                <button
                  type="button"
                  onClick={onStartBuilder}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-3.5 py-2 text-xs font-medium text-white shadow-sm shadow-[#3B82F6]/25 transition-all hover:brightness-110 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create app</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {filteredApps.map((app) => {
                const tone = TILE_TONE_CLASSES[getToneForString(app.id)];
                const initial = app.title.trim().charAt(0).toUpperCase() || 'N';
                return (
                  <div
                    key={app.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenSavedApp(app)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenSavedApp(app);
                      }
                    }}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-all duration-150 hover:-translate-y-0.5 hover:border-[#3B82F6]/45 hover:shadow-md dark:border-white/[0.08] dark:bg-[#11192C]/85 dark:hover:border-[#38BDF8]/40 dark:hover:bg-[#152038]"
                  >
                    <div
                      className={`relative flex h-28 items-center justify-center bg-gradient-to-br ${tone.surface}`}
                    >
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl font-display text-lg font-bold shadow-lg transition-transform duration-150 group-hover:scale-105 ${tone.iconBg} ${tone.iconText}`}
                      >
                        {initial}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadAppHtml(app);
                        }}
                        aria-label={`Download ${app.title} HTML`}
                        title="Download index.html"
                        className="absolute top-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-white/90 text-slate-600 opacity-0 backdrop-blur-sm transition-all group-hover:opacity-100 hover:text-slate-950 dark:border-white/[0.1] dark:bg-[#0B1120]/85 dark:text-slate-300 dark:hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-3.5">
                      <div>
                        <div className="truncate font-display text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                          {app.title}
                        </div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Single-file live web app
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                        <span>{formatRelativeTime(app.updatedAt)}</span>
                        <span className="font-medium text-[#3B82F6] opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#38BDF8]">
                          Open →
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'chats' && (
        <>
          {filteredChats.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-7 text-center dark:border-white/[0.1] dark:bg-[#090E1B]/60">
              <MessageSquare className="mx-auto mb-2 h-5 w-5 text-slate-400 dark:text-slate-500" />
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {query ? 'No conversations match your filter' : 'No recent conversations yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Start chatting above — your sessions are stored privately in LocalStorage.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {filteredChats.map((chat) => {
                const lastText =
                  [...chat.messages].reverse().find((m) => m.content.trim())?.content ?? '';
                const preview = lastText.replace(/[#*`>\n]+/g, ' ').trim().slice(0, 84);
                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => onSelectChat(chat.id)}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#3B82F6]/45 hover:shadow-md dark:border-white/[0.08] dark:bg-[#11192C]/85 dark:hover:border-[#38BDF8]/40 dark:hover:bg-[#152038]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="line-clamp-1 font-display text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                          {chat.title}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#3B82F6] dark:group-hover:text-[#38BDF8]" />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {preview || 'Open conversation thread'}
                      </p>
                    </div>
                    <div className="mt-3.5 flex items-center gap-2 text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                      <span>{chat.messages.length} msgs</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(chat.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'templates' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {filteredTemplates.map((tpl) => {
            const tone = TILE_TONE_CLASSES[tpl.tone];
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onLaunchTemplate(tpl)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#3B82F6]/45 hover:shadow-md dark:border-white/[0.08] dark:bg-[#11192C]/85 dark:hover:border-[#38BDF8]/40 dark:hover:bg-[#152038]"
              >
                <div
                  className={`flex h-28 items-center justify-center bg-gradient-to-br ${tone.surface}`}
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg transition-transform duration-150 group-hover:scale-105 ${tone.iconBg} ${tone.iconText}`}
                  >
                    <TemplateGlyph icon={tpl.icon} className="h-5 w-5" />
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <div className="truncate font-display text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                      {tpl.title}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {tpl.description}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
                    <span>{tpl.categoryLabel}</span>
                    <span className="font-medium text-[#3B82F6] transition-transform group-hover:translate-x-0.5 dark:text-[#38BDF8]">
                      Launch →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Full Google AI Studio-Style Inline Home Settings Panel */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Run Settings (Temperature, Thinking Level, Top-P, Output Length) & System Instructions */}
          <div className="space-y-3 lg:col-span-6">
            <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/75 p-4 dark:border-white/[0.08] dark:bg-[#090F1E]/75">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Run settings
                </span>
                <span className="font-mono text-[10.5px] text-slate-400">Google Studio</span>
              </div>

              {/* Temperature Slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Temperature
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {settings.temperature.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={settings.temperature}
                  aria-label="Temperature"
                  onChange={(e) =>
                    onSaveSettings({ ...settings, temperature: parseFloat(e.target.value) })
                  }
                  className="h-1.5 w-full cursor-pointer accent-[#005CFF] dark:accent-[#38BDF8]"
                />
              </div>

              {/* Thinking Level Pills */}
              <div className="space-y-1.5">
                <div className="text-[11.5px] font-medium text-slate-700 dark:text-slate-300">
                  Thinking level
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(
                    [
                      { id: 'instant', label: 'Instant' },
                      { id: 'low', label: 'Low' },
                      { id: 'medium', label: 'Med' },
                      { id: 'high', label: 'High' },
                      { id: 'xhigh', label: 'Max' },
                    ] as { id: GeminiThinkingLevel; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSaveSettings({ ...settings, thinkingLevel: opt.id })}
                      className={`rounded-lg border py-1 text-[10.5px] font-medium transition-colors ${
                        settings.thinkingLevel === opt.id
                          ? 'border-[#3B82F6] bg-[#3B82F6]/12 text-[#1D4ED8] dark:border-[#38BDF8] dark:bg-[#38BDF8]/15 dark:text-[#67E8F9]'
                          : 'border-slate-200/80 bg-white text-slate-600 dark:border-white/[0.08] dark:bg-[#11192C] dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Top-P & Output Length */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-600 dark:text-slate-300">Top P</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {settings.topP.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.topP}
                    aria-label="Top P"
                    onChange={(e) =>
                      onSaveSettings({ ...settings, topP: parseFloat(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#005CFF] dark:accent-[#38BDF8]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Max tokens
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {Math.round(settings.maxOutputTokens / 1024)}K
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[2048, 8192, 16384, 65536].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onSaveSettings({ ...settings, maxOutputTokens: val })}
                        className={`rounded-md py-0.5 font-mono text-[10px] font-medium ${
                          settings.maxOutputTokens === val
                            ? 'bg-[#3B82F6] text-white'
                            : 'bg-white text-slate-600 dark:bg-[#11192C] dark:text-slate-300'
                        }`}
                      >
                        {val / 1024}K
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* System Instructions */}
              <div className="space-y-1.5 border-t border-slate-200/70 pt-3 dark:border-white/[0.07]">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-slate-800 dark:text-slate-200">
                    System instructions
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickSystemPrompt(DEFAULT_SYSTEM_PROMPT)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={quickSystemPrompt}
                  onChange={(e) => setQuickSystemPrompt(e.target.value)}
                  aria-label="System instructions"
                  className="w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-[#3B82F6] focus:outline-none dark:border-white/[0.09] dark:bg-[#11192C] dark:text-slate-100 dark:focus:border-[#38BDF8]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => exportAllAsJson(chats, savedApps)}
                    disabled={chats.length === 0 && savedApps.length === 0}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#131D33] dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportAllAsMarkdown(chats)}
                    disabled={chats.length === 0}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#131D33] dark:text-slate-200"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>.md</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSaveInlineSettings}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-3.5 text-xs font-medium text-white shadow-xs transition-all hover:brightness-110"
                >
                  {savedFlash ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <span>Save instructions</span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Tools, Grounding, Safety, Theme & Connected Engines */}
          <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/75 p-4 lg:col-span-6 dark:border-white/[0.08] dark:bg-[#090F1E]/75">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Tools, Safety &amp; Studio Preferences
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#11192C] dark:text-slate-200"
              >
                {theme === 'dark' ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
                <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
            </div>

            {/* Studio Tool Toggles */}
            <div className="space-y-2">
              {[
                {
                  key: 'useGoogleSearch' as const,
                  label: 'Grounding with Google Search',
                  Icon: Globe,
                  checked: settings.useGoogleSearch,
                },
                {
                  key: 'enableCodeExecution' as const,
                  label: 'Code execution',
                  Icon: Terminal,
                  checked: settings.enableCodeExecution,
                },
                {
                  key: 'structuredJsonOutput' as const,
                  label: 'Structured output (JSON)',
                  Icon: Braces,
                  checked: settings.structuredJsonOutput,
                },
                {
                  key: 'autoOpenPreview' as const,
                  label: 'Auto-open live right Preview',
                  Icon: Sparkles,
                  checked: settings.autoOpenPreview,
                },
              ].map(({ key, label, Icon, checked }) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2 dark:border-white/[0.07] dark:bg-[#11192C]"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-100">
                    <Icon className="h-3.5 w-3.5 text-[#3B82F6] dark:text-[#38BDF8]" />
                    <span>{label}</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-label={label}
                    aria-checked={checked}
                    onClick={() => {
                      if (key === 'structuredJsonOutput' && !checked) {
                        onSaveSettings({
                          ...settings,
                          structuredJsonOutput: true,
                          useGoogleSearch: false,
                          enableCodeExecution: false,
                        });
                      } else if (
                        (key === 'useGoogleSearch' || key === 'enableCodeExecution') &&
                        !checked
                      ) {
                        onSaveSettings({
                          ...settings,
                          [key]: true,
                          structuredJsonOutput: false,
                        });
                      } else {
                        onSaveSettings({ ...settings, [key]: !checked });
                      }
                    }}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      checked ? 'bg-[#005CFF] dark:bg-[#2563EB]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        checked ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>

            {/* Safety Filter Selector */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Safety filter
                </span>
                <button
                  type="button"
                  onClick={onRefreshOpenRouter}
                  disabled={isRefreshingOpenRouter}
                  className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline disabled:opacity-50 dark:text-[#38BDF8]"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isRefreshingOpenRouter ? 'animate-spin' : ''}`}
                  />
                  <span>{isRefreshingOpenRouter ? 'Syncing...' : 'Refresh models'}</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'strict', label: 'Strict' },
                    { id: 'default', label: 'Default' },
                    { id: 'relaxed', label: 'Relaxed' },
                  ] as { id: SafetyThresholdLevel; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSaveSettings({ ...settings, safetyThreshold: opt.id })}
                    className={`rounded-lg border py-1.5 text-[11px] font-medium transition-colors ${
                      settings.safetyThreshold === opt.id
                        ? 'border-[#3B82F6] bg-[#3B82F6]/12 text-[#1D4ED8] dark:border-[#38BDF8] dark:bg-[#38BDF8]/15 dark:text-[#67E8F9]'
                        : 'border-slate-200/80 bg-white text-slate-600 dark:border-white/[0.08] dark:bg-[#11192C] dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Connected Engines Status */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2.5 dark:border-white/[0.07]">
              {PROVIDERS.map((provider) => (
                <span
                  key={provider.id}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 text-[10.5px] font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#11192C] dark:text-slate-200"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                  <span>{provider.name}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
