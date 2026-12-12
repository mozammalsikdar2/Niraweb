import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  RefreshCw,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { MODEL_PRESETS, PROVIDERS } from '../config/models';
import { AIModelPreset, AppSettings, GeminiThinkingLevel } from '../types/chat';
import { CapabilityBadge } from './CapabilityBadge';
import { ModelBrandIcon, inferBrandKey } from './ModelLogoMarquee';

const QUICK_GEMINI_IDS = new Set([
  'gemini-auto',
  'gemini-4-hydrogen',
  'gemini-4-hydrogen-deep',
]);

const THINKING_LEVEL_OPTIONS: Array<{
  id: GeminiThinkingLevel;
  label: string;
  hint: string;
}> = [
  { id: 'instant', label: 'Instant', hint: 'Fastest (~0.5s)' },
  { id: 'low', label: 'Low', hint: 'Quick reasoning' },
  { id: 'medium', label: 'Medium', hint: 'Balanced' },
  { id: 'high', label: 'High', hint: 'Deep analysis' },
  { id: 'xhigh', label: 'Extra High', hint: 'Max reasoning' },
];

interface ModelSelectorProps {
  selectedModel: AIModelPreset;
  settings: AppSettings;
  liveOpenRouterModels?: AIModelPreset[];
  isRefreshingOpenRouter?: boolean;
  onRefreshOpenRouter?: () => void;
  onSelectModel: (modelId: string) => void;
  onChangeThinkingLevel?: (level: GeminiThinkingLevel) => void;
  onOpenSettings: () => void;
  variant?: 'topbar' | 'sidebar';
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  selectedModel,
  settings,
  liveOpenRouterModels = [],
  isRefreshingOpenRouter = false,
  onRefreshOpenRouter,
  onSelectModel,
  onChangeThinkingLevel,
  onOpenSettings,
  variant = 'topbar',
}) => {
  const [open, setOpen] = useState(false);
  const [thinkingOpen, setThinkingOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isSidebar = variant === 'sidebar';

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const padding = 12;
    const desiredWidth = isSidebar
      ? Math.max(rect.width, 264)
      : viewportW < 640
        ? Math.min(340, viewportW - padding * 2)
        : 420;
    const clampedWidth = Math.min(desiredWidth, viewportW - padding * 2);
    const maxLeft = Math.max(padding, viewportW - clampedWidth - padding);
    const left = Math.min(Math.max(padding, rect.left), maxLeft);
    const top = rect.bottom + 8;
    setMenuPos({ top, left, width: clampedWidth });
  }, [isSidebar]);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setThinkingOpen(false);
      return;
    }
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleReposition = () => updateMenuPosition();

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updateMenuPosition]);

  const displayName =
    selectedModel.isCustomOpenRouter && settings.customOpenRouterModel.trim()
      ? settings.customOpenRouterModel.split('/').pop() || selectedModel.name
      : selectedModel.id === 'gemini-4-hydrogen'
        ? 'Gemini 4 Hydrogen'
        : selectedModel.id === 'gemini-4-hydrogen-deep'
          ? 'Gemini 4 Deep'
          : selectedModel.id === 'gemini-auto'
            ? 'Gemini Auto'
            : selectedModel.name;

  const normalizedQuery = query.trim().toLowerCase();

  const matchesQuery = (model: AIModelPreset) => {
    if (!normalizedQuery) return true;
    return (
      model.name.toLowerCase().includes(normalizedQuery) ||
      (model.subtitle?.toLowerCase().includes(normalizedQuery) ?? false) ||
      model.description.toLowerCase().includes(normalizedQuery) ||
      model.apiModel.toLowerCase().includes(normalizedQuery) ||
      model.providerLabel.toLowerCase().includes(normalizedQuery)
    );
  };

  const quickGeminiModels = useMemo(
    () => MODEL_PRESETS.filter((m) => QUICK_GEMINI_IDS.has(m.id) && matchesQuery(m)),
    [normalizedQuery]
  );

  const flagshipModels = useMemo(
    () =>
      MODEL_PRESETS.filter(
        (m) => m.category === 'flagship' && !QUICK_GEMINI_IDS.has(m.id) && matchesQuery(m)
      ),
    [normalizedQuery]
  );

  const globalProviders = useMemo(() => {
    const liveSlugs = new Set(liveOpenRouterModels.map((m) => m.apiModel.toLowerCase()));

    return PROVIDERS.filter((p) => p.id !== 'pollinations').map((provider) => {
      const staticModels = MODEL_PRESETS.filter(
        (m) => m.category === 'byok' && m.provider === provider.id
      );

      let combinedModels: AIModelPreset[];
      if (provider.id === 'openrouter') {
        const nonCustomStatic = staticModels.filter(
          (m) => !m.isCustomOpenRouter && !liveSlugs.has(m.apiModel.toLowerCase())
        );
        const customStatic = staticModels.filter((m) => m.isCustomOpenRouter);
        combinedModels = [...liveOpenRouterModels, ...nonCustomStatic, ...customStatic];
      } else {
        combinedModels = staticModels;
      }

      const filtered = combinedModels.filter(matchesQuery);

      return {
        provider,
        models: filtered,
        totalCount: combinedModels.length,
      };
    });
  }, [liveOpenRouterModels, normalizedQuery]);

  const hasAnyMatches =
    quickGeminiModels.length > 0 ||
    flagshipModels.length > 0 ||
    globalProviders.some((group) => group.models.length > 0);

  const currentThinkingLabel =
    THINKING_LEVEL_OPTIONS.find((t) => t.id === (settings.thinkingLevel ?? 'instant'))?.label ??
    'Instant';

  const renderModelOption = (model: AIModelPreset) => {
    const isSelected = model.id === selectedModel.id;
    const subtitle =
      model.isCustomOpenRouter && settings.customOpenRouterModel.trim()
        ? settings.customOpenRouterModel.trim()
        : model.description;

    return (
      <button
        key={model.id}
        type="button"
        role="option"
        aria-selected={isSelected}
        onClick={() => {
          onSelectModel(model.id);
          setOpen(false);
        }}
        className={`flex w-full items-start justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all duration-150 ${
          isSelected
            ? 'bg-gradient-to-r from-[#3B82F6]/12 to-[#06B6D4]/10 text-slate-950 ring-1 ring-inset ring-[#3B82F6]/25 dark:from-[#3B82F6]/18 dark:to-[#06B6D4]/14 dark:text-slate-50 dark:ring-[#38BDF8]/25'
            : 'text-slate-800 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-white/[0.05]'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <ModelBrandIcon brand={inferBrandKey(model)} className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate text-[13px] font-medium">{model.name}</span>
            <CapabilityBadge model={model} size="xs" />
            {model.isLiveOpenRouter && (
              <span className="shrink-0 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400">
                · Live
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11.5px] text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
        <div className="flex shrink-0 items-center pt-0.5">
          {isSelected && (
            <Check className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />
          )}
        </div>
      </button>
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={
          isSidebar
            ? 'flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white/90 px-3 py-2 text-left transition-all hover:border-[#3B82F6]/35 hover:bg-white focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:border-white/[0.08] dark:bg-[#111827]/85 dark:hover:border-white/[0.15] dark:hover:bg-[#151F33]'
            : 'inline-flex max-w-[230px] sm:max-w-[390px] items-center gap-2 rounded-2xl border border-slate-200/85 bg-white/90 px-3 py-1.5 text-left text-sm backdrop-blur-md transition-all hover:border-[#3B82F6]/35 hover:bg-white focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:border-white/[0.08] dark:bg-[#111827]/85 dark:hover:border-white/[0.16] dark:hover:bg-[#151F33]'
        }
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <ModelBrandIcon brand={inferBrandKey(selectedModel)} className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate font-display text-[13px] font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {displayName}
            </span>
            {!isSidebar && (
              <span className="hidden sm:inline-flex">
                <CapabilityBadge model={selectedModel} size="xs" />
              </span>
            )}
          </div>
          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {selectedModel.subtitle
              ? `${selectedModel.subtitle} · Thinking: ${currentThinkingLabel}`
              : selectedModel.category === 'flagship'
                ? 'Flagship · Instant Ready'
                : `${selectedModel.providerLabel} · Instant Ready`}
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#3B82F6] dark:text-[#38BDF8]' : ''
          }`}
        />
      </button>

      {open &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            role="listbox"
            style={{
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
            }}
            className="fixed z-[9999] overflow-hidden rounded-2xl border border-slate-200/90 bg-white/98 shadow-2xl shadow-slate-900/18 backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#111827]/98 dark:shadow-black/75"
          >
          {/* Search filter */}
          <div className="border-b border-slate-200/75 px-3 py-2.5 dark:border-white/[0.07]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter free AI models (Gemini 4, DeepSeek, Qwen, Llama, Gemma, :free)..."
                aria-label="Filter free models"
                className="w-full rounded-xl border border-slate-200/85 bg-slate-50/80 py-1.5 pr-7 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#090D16]/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#38BDF8]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear filter"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-[450px] overflow-y-auto py-2">
            {!hasAnyMatches ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No models match &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <>
                {/* Quick Gemini Studio Modes (100% Free) */}
                {quickGeminiModels.length > 0 && (
                  <div className="px-2 pb-2">
                    <div className="flex items-center justify-between px-2.5 pb-1">
                      <span className="font-display text-[11px] font-semibold tracking-tight text-slate-600 dark:text-slate-300">
                        Google Gemini · Free Tier
                      </span>
                      <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        100% FREE ONLY
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {quickGeminiModels.map((model) => {
                        const isSelected = model.id === selectedModel.id;
                        return (
                          <button
                            key={model.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              onSelectModel(model.id);
                              setOpen(false);
                            }}
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-150 ${
                              isSelected
                                ? 'bg-slate-100/95 text-slate-950 dark:bg-white/[0.08] dark:text-white'
                                : 'text-slate-800 hover:bg-slate-100/70 dark:text-slate-200 dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                              {isSelected && (
                                <Check className="h-4 w-4 text-slate-900 dark:text-[#38BDF8]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[14px] font-medium leading-tight">
                                  {model.name}
                                </span>
                                {model.badgeLabel && (
                                  <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:bg-white/[0.1] dark:text-slate-200">
                                    {model.badgeLabel}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                                {model.subtitle || model.description}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Collapsible Thinking level control */}
                    {onChangeThinkingLevel && (
                      <div className="mt-1.5 border-t border-slate-200/75 pt-1.5 dark:border-white/[0.07]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setThinkingOpen((prev) => !prev);
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13.5px] font-medium text-slate-800 transition-colors hover:bg-slate-100/70 dark:text-slate-200 dark:hover:bg-white/[0.04]"
                        >
                          <span className="pl-7">Thinking level</span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                            <span>{currentThinkingLabel}</span>
                            <ChevronDown
                              className={`h-4 w-4 transition-transform duration-150 ${
                                thinkingOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </span>
                        </button>

                        {thinkingOpen && (
                          <div className="mt-1 space-y-0.5 pl-7 pr-2 pb-1">
                            {THINKING_LEVEL_OPTIONS.map((option) => {
                              const active = (settings.thinkingLevel ?? 'instant') === option.id;
                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onChangeThinkingLevel(option.id);
                                  }}
                                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                                    active
                                      ? 'bg-[#3B82F6]/12 font-medium text-[#2563EB] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]'
                                      : 'text-slate-700 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-white/[0.05]'
                                  }`}
                                >
                                  <span>{option.label}</span>
                                  <span className="text-[11px] opacity-75">{option.hint}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Category 1: Flagship & Reasoning */}
                {flagshipModels.length > 0 && (
                  <div
                    className={
                      quickGeminiModels.length > 0
                        ? 'border-t border-slate-200/75 pt-2 dark:border-white/[0.07]'
                        : ''
                    }
                  >
                    <div className="flex items-center justify-between px-3.5 py-1.5">
                      <span className="bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] bg-clip-text font-display text-[11.5px] font-semibold tracking-tight text-transparent">
                        More Free Flagship Models
                      </span>
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        Instant Access
                      </span>
                    </div>
                    <div className="space-y-0.5 px-1.5">{flagshipModels.map(renderModelOption)}</div>
                  </div>
                )}

                {/* Category 2: Global Frontier Models */}
                {globalProviders.some((g) => g.models.length > 0) && (
                  <div
                    className={
                      flagshipModels.length > 0
                        ? 'mt-2.5 border-t border-slate-200/75 pt-2.5 dark:border-white/[0.07]'
                        : ''
                    }
                  >
                    <div className="flex items-center justify-between px-3.5 pb-1">
                      <span className="font-display text-[11.5px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                        Global Free Models Directory
                      </span>
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        All Free · No Paid
                      </span>
                    </div>

                    {globalProviders.map((group) => {
                      if (group.models.length === 0) return null;
                      const isOpenRouter = group.provider.id === 'openrouter';

                      return (
                        <div key={group.provider.id} className="mt-1.5">
                          <div className="flex items-center justify-between px-3.5 py-1">
                            <span className="text-[11.5px] font-medium text-slate-600 dark:text-slate-300">
                              {group.provider.name}
                              {isOpenRouter && liveOpenRouterModels.length > 0 && (
                                <span className="ml-1 font-mono text-[10.5px] tabular-nums text-slate-400 dark:text-slate-500">
                                  · {liveOpenRouterModels.length} live
                                </span>
                              )}
                            </span>

                            <div className="flex items-center gap-2">
                              {isOpenRouter && onRefreshOpenRouter && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRefreshOpenRouter();
                                  }}
                                  disabled={isRefreshingOpenRouter}
                                  title="Refresh live :free models from OpenRouter"
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 transition-colors hover:text-[#3B82F6] disabled:opacity-50 dark:text-slate-400 dark:hover:text-[#38BDF8]"
                                >
                                  <RefreshCw
                                    className={`h-3 w-3 ${
                                      isRefreshingOpenRouter ? 'animate-spin' : ''
                                    }`}
                                  />
                                  <span>{isRefreshingOpenRouter ? 'Syncing' : 'Refresh'}</span>
                                </button>
                              )}

                              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                Ready
                              </span>
                            </div>
                          </div>

                          <div className="space-y-0.5 px-1.5">
                            {group.models.map(renderModelOption)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="border-t border-slate-200/75 bg-slate-50/85 px-3 py-2 dark:border-white/[0.07] dark:bg-[#0B101D]/90">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSettings();
              }}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
            >
              <span className="inline-flex items-center gap-1.5">
                <Settings className="h-3.5 w-3.5" />
                <span>Workspace settings &amp; live models</span>
              </span>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400">Zero setup</span>
            </button>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
};
