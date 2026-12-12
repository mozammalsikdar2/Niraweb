import React from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Download,
  FileText,
  Keyboard,
  Layers,
  MessageSquare,
  Mic,
  Paperclip,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { MODEL_PRESETS, PROVIDERS } from '../config/models';
import { formatRelativeTime } from '../config/templates';
import {
  ChatSession,
  OpenRouterFreeCache,
  SavedAppRecord,
  WorkspaceMode,
  WorkspaceView,
} from '../types/chat';
import { exportAllAsJson, exportAllAsMarkdown } from '../utils/exportChat';

interface DashboardViewProps {
  chats: ChatSession[];
  savedApps: SavedAppRecord[];
  openRouterCache: OpenRouterFreeCache | null;
  isRefreshingOpenRouter: boolean;
  onRefreshOpenRouter: () => void;
  onOpenSettings: () => void;
  onOpenSavedApp: (app: SavedAppRecord) => void;
  onSelectChat: (chatId: string) => void;
  onNavigateView: (view: WorkspaceView) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  chats,
  savedApps,
  openRouterCache,
  isRefreshingOpenRouter,
  onRefreshOpenRouter,
  onOpenSettings,
  onOpenSavedApp,
  onSelectChat,
  onNavigateView,
}) => {
  const totalMessages = chats.reduce((sum, c) => sum + c.messages.length, 0);
  const liveFreeCount = openRouterCache?.models.length ?? 0;
  const totalReadyModels = MODEL_PRESETS.length + liveFreeCount;

  const recentChats = [...chats].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
  const recentApps = [...savedApps].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-8 sm:py-9">
      {/* Header */}
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => onNavigateView('workspace')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Playground</span>
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
            Workspace Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor your workspace, pre-configured AI engines, and saved interactive apps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportAllAsJson(chats, savedApps)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 dark:border-white/[0.1] dark:bg-[#11192C] dark:text-slate-200 dark:hover:bg-[#17223B] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Backup JSON</span>
          </button>
          <button
            type="button"
            onClick={() => exportAllAsMarkdown(chats)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 dark:border-white/[0.1] dark:bg-[#11192C] dark:text-slate-200 dark:hover:bg-[#17223B] whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Export Markdown</span>
          </button>
        </div>
      </div>

      {/* Real Grounded Workspace KPI Strip */}
      <div className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Saved chats</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {chats.length}
          </div>
          <div className="mt-1 text-[11.5px] tabular-nums text-slate-400 dark:text-slate-500">
            {totalMessages} total messages
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Built apps</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {savedApps.length}
          </div>
          <div className="mt-1 text-[11.5px] text-slate-400 dark:text-slate-500">
            Stored in LocalStorage
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ready AI models
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {totalReadyModels}
          </div>
          <div className="mt-1 text-[11.5px] text-emerald-600 dark:text-emerald-400">
            Pre-configured · Zero setup
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            OpenRouter :free pool
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {liveFreeCount}
          </div>
          <div className="mt-1 text-[11.5px] text-slate-400 dark:text-slate-500">
            {openRouterCache?.fetchedAt
              ? `Synced ${formatRelativeTime(openRouterCache.fetchedAt)}`
              : 'Click refresh to sync'}
          </div>
        </div>
      </div>

      {/* Pre-configured AI Engines Section */}
      <section className="mb-7 rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-white/[0.08] dark:bg-[#11192C]/85">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Pre-configured AI Engines
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              All frontier text, reasoning, vision, and 4K image engines are active automatically.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefreshOpenRouter}
              disabled={isRefreshingOpenRouter}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-white hover:text-slate-950 disabled:opacity-60 dark:border-white/[0.08] dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-white/[0.06] whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingOpenRouter ? 'animate-spin' : ''}`} />
              <span>Sync :free models</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-3 text-xs font-medium text-white shadow-xs transition-all hover:brightness-110 whitespace-nowrap"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Workspace Settings</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200/80 dark:divide-white/[0.07]">
          {PROVIDERS.map((provider) => (
            <div
              key={provider.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {provider.name}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Instant Ready</span>
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {provider.subtitle}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Chats & Built Apps Two-Column Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent conversations
            </h2>
            <button
              type="button"
              onClick={() => onNavigateView('workspace')}
              className="text-xs font-medium text-[#3B82F6] hover:underline dark:text-[#38BDF8]"
            >
              Open Playground
            </button>
          </div>

          {recentChats.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
              No conversations saved yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200/75 dark:divide-white/[0.06]">
              {recentChats.map((chat) => (
                <li key={chat.id}>
                  <button
                    type="button"
                    onClick={() => onSelectChat(chat.id)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:text-[#3B82F6] dark:hover:text-[#38BDF8]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                        {chat.title}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                      {formatRelativeTime(chat.updatedAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent built apps
            </h2>
            <button
              type="button"
              onClick={() => onNavigateView('apps')}
              className="text-xs font-medium text-[#3B82F6] hover:underline dark:text-[#38BDF8]"
            >
              View all apps
            </button>
          </div>

          {recentApps.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
              No web apps built yet — try App Builder mode.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200/75 dark:divide-white/[0.06]">
              {recentApps.map((app) => (
                <li key={app.id}>
                  <button
                    type="button"
                    onClick={() => onOpenSavedApp(app)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:text-[#3B82F6] dark:hover:text-[#38BDF8]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Layers className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                        {app.title}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                      <span>{formatRelativeTime(app.updatedAt)}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

interface DocumentationViewProps {
  onOpenSettings: () => void;
  onNavigateView: (view: WorkspaceView) => void;
  onSwitchWorkspaceMode: (mode: WorkspaceMode) => void;
}

export const DocumentationView: React.FC<DocumentationViewProps> = ({
  onOpenSettings,
  onNavigateView,
  onSwitchWorkspaceMode,
}) => {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-7 sm:px-8 sm:py-9">
      <div className="mb-7">
        <button
          type="button"
          onClick={() => onNavigateView('workspace')}
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Playground</span>
        </button>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          Nira AI Documentation
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Everything you need to build apps, generate 4K artwork, and explore global frontier AI models instantly.
        </p>
      </div>

      <div className="space-y-5">
        {/* 01. Multi-Model Engine */}
        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              01. Instant Frontier AI Models
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Nira AI works immediately with zero configuration and includes <strong>100% Free AI models only</strong>:{' '}
            <strong>Google Gemini 4 Hydrogen &amp; 3.5 Flash Lite</strong>,{' '}
            <strong>DeepSeek R1 &amp; V3</strong>,{' '}
            <strong>Qwen 3 &amp; Qwen 2.5 Coder 32B</strong>,{' '}
            <strong>Meta Llama 4</strong>,{' '}
            <strong>Google Gemma 3 27B</strong>, and{' '}
            <strong>Flux Realism / Flux Schnell 4K</strong> image generation.
          </p>
        </section>

        {/* 02. Pre-configured Global Engines */}
        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                02. Pre-configured Engines &amp; Live Directory
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-xs font-medium text-[#3B82F6] hover:underline dark:text-[#38BDF8]"
            >
              Open workspace settings →
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PROVIDERS.map((provider) => (
              <div
                key={provider.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/75 p-3.5 dark:border-white/[0.07] dark:bg-[#0B1120]/75"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {provider.name}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Ready</span>
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {provider.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 03. App Builder & HD Image Studio */}
        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              03. Live App Builder &amp; Flux 4K Studio
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            In default <strong>Auto</strong> mode, simply type what you want to create in English or Bengali — Nira AI automatically launches the split-screen <strong>App Builder</strong> (with Mobile, Tablet &amp; Desktop preview and 1-click <code>index.html</code> download) or <strong>Flux Realism / Flux Schnell 4K</strong> free image generation. All advanced tools stay cleanly tucked inside the <strong>+</strong> menu.
          </p>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onNavigateView('workspace');
                onSwitchWorkspaceMode('builder');
              }}
              className="rounded-xl border border-slate-200/90 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-950 dark:border-white/[0.08] dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              Try App Builder
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateView('workspace');
                onSwitchWorkspaceMode('image');
              }}
              className="rounded-xl border border-slate-200/90 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-950 dark:border-white/[0.08] dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              Try HD Image Studio
            </button>
          </div>
        </section>

        {/* 04. Voice, Uploads, Privacy & Shortcuts */}
        <section className="rounded-2xl border border-slate-200/85 bg-white p-5 dark:border-white/[0.08] dark:bg-[#11192C]/85">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              04. Voice, File Analysis &amp; Shortcuts
            </h2>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-slate-600 sm:grid-cols-3 dark:text-slate-300">
            <div className="flex items-start gap-2.5">
              <Mic className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Voice-to-Text</div>
                <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                  Switch <strong>EN / বাংলা</strong> inside the <strong>+</strong> menu to dictate naturally in English or Bengali.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Paperclip className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Files &amp; Vision</div>
                <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                  Click <strong>+</strong> or drag-and-drop code files (<code>.js</code>, <code>.py</code>, <code>.html</code>, <code>.json</code>) or images for instant Gemini 4 Vision analysis.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Shortcuts &amp; Privacy</div>
                <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                  Press <kbd className="font-mono">⌘K</kbd> to search everything or{' '}
                  <kbd className="font-mono">⌘⇧O</kbd> for a new session. Chats stay locally in your browser.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
