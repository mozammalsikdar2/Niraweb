import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { MODEL_PRESETS } from '../config/models';
import { STUDIO_TEMPLATES, StudioTemplate, formatRelativeTime } from '../config/templates';
import {
  AIModelPreset,
  ChatSession,
  SavedAppRecord,
  ThemeMode,
  WorkspaceMode,
  WorkspaceView,
} from '../types/chat';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  chats: ChatSession[];
  savedApps: SavedAppRecord[];
  liveOpenRouterModels: AIModelPreset[];
  selectedModelId: string;
  theme: ThemeMode;
  onNewChat: () => void;
  onSelectChat: (chatId: string) => void;
  onOpenSavedApp: (app: SavedAppRecord) => void;
  onLaunchTemplate: (template: StudioTemplate) => void;
  onSelectModel: (modelId: string) => void;
  onSwitchMode: (mode: WorkspaceMode) => void;
  onNavigateView: (view: WorkspaceView) => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Quick Actions' | 'Saved Apps' | 'Recent Chats' | 'Templates' | 'AI Models';
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  onRun: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  chats,
  savedApps,
  liveOpenRouterModels,
  selectedModelId,
  theme,
  onNewChat,
  onSelectChat,
  onOpenSavedApp,
  onLaunchTemplate,
  onSelectModel,
  onSwitchMode,
  onNavigateView,
  onToggleTheme,
  onOpenSettings,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [isOpen]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [
      {
        id: 'act-new-chat',
        group: 'Quick Actions',
        title: 'New conversation',
        subtitle: 'Start a fresh session on the Nira AI home canvas',
        icon: <Plus className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />,
        onRun: onNewChat,
      },
      {
        id: 'act-builder',
        group: 'Quick Actions',
        title: 'Open App Builder Mode',
        subtitle: 'Generate live single-file interactive web apps with split preview',
        icon: <Layers className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />,
        onRun: () => {
          onNavigateView('workspace');
          onSwitchMode('builder');
        },
      },
      {
        id: 'act-image',
        group: 'Quick Actions',
        title: 'Open HD Image Studio',
        subtitle: 'Create 4K Flux Realism & Flux Schnell artwork for free',
        icon: <ImageIcon className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />,
        onRun: () => {
          onNavigateView('workspace');
          onSwitchMode('image');
        },
      },
      {
        id: 'act-gallery',
        group: 'Quick Actions',
        title: 'Browse Studio Gallery',
        subtitle: 'Explore ready-to-launch web apps, dashboards & reasoning blueprints',
        icon: <LayoutGrid className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />,
        onRun: () => onNavigateView('gallery'),
      },
      {
        id: 'act-theme',
        group: 'Quick Actions',
        title: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Toggle Nira AI workspace theme',
        icon:
          theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-slate-600" />
          ),
        onRun: onToggleTheme,
      },
      {
        id: 'act-settings',
        group: 'Quick Actions',
        title: 'Workspace Settings',
        subtitle: 'Customize system instructions, streaming, backup & live :free models',
        icon: <Settings className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />,
        onRun: onOpenSettings,
      },
    ];

    for (const app of savedApps.slice(0, 8)) {
      items.push({
        id: `app-${app.id}`,
        group: 'Saved Apps',
        title: app.title,
        subtitle: `Saved web app · ${formatRelativeTime(app.updatedAt)}`,
        icon: <Layers className="h-4 w-4 text-emerald-500" />,
        onRun: () => onOpenSavedApp(app),
      });
    }

    for (const chat of chats.slice(0, 10)) {
      items.push({
        id: `chat-${chat.id}`,
        group: 'Recent Chats',
        title: chat.title,
        subtitle: `${chat.messages.length} messages · ${formatRelativeTime(chat.updatedAt)}`,
        icon: <MessageSquare className="h-4 w-4 text-slate-400" />,
        onRun: () => onSelectChat(chat.id),
      });
    }

    for (const tpl of STUDIO_TEMPLATES) {
      items.push({
        id: `tpl-${tpl.id}`,
        group: 'Templates',
        title: tpl.title,
        subtitle: `${tpl.categoryLabel} · ${tpl.description}`,
        icon: <Sparkles className="h-4 w-4 text-[#06B6D4]" />,
        onRun: () => onLaunchTemplate(tpl),
      });
    }

    const combinedModels = [...MODEL_PRESETS, ...liveOpenRouterModels.slice(0, 15)];
    for (const model of combinedModels) {
      items.push({
        id: `model-${model.id}`,
        group: 'AI Models',
        title: model.name,
        subtitle: `${model.providerLabel}${model.id === selectedModelId ? ' · Active' : ''}`,
        icon: <Cpu className="h-4 w-4 text-indigo-400" />,
        onRun: () => onSelectModel(model.id),
      });
    }

    return items;
  }, [
    chats,
    liveOpenRouterModels,
    onLaunchTemplate,
    onNavigateView,
    onNewChat,
    onOpenSavedApp,
    onOpenSettings,
    onSelectChat,
    onSelectModel,
    onSwitchMode,
    onToggleTheme,
    savedApps,
    selectedModelId,
    theme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    return allItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onRun();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered, isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#040710]/65 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Nira AI Command Palette"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#0E1525]/96"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200/80 px-4 py-3.5 dark:border-white/[0.08]">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats, apps, templates, models, or actions..."
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-white/[0.08] dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching chats, apps, models, or actions for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((item, idx) => {
                const isSelected = idx === activeIndex;
                const prevGroup = idx > 0 ? filtered[idx - 1].group : null;
                const showGroupHeader = item.group !== prevGroup;

                return (
                  <React.Fragment key={item.id}>
                    {showGroupHeader && (
                      <li className="px-3 pt-2.5 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                        {item.group}
                      </li>
                    )}
                    <li>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          item.onRun();
                          onClose();
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'bg-gradient-to-r from-[#3B82F6]/12 to-[#06B6D4]/10 text-slate-950 dark:from-[#3B82F6]/20 dark:to-[#06B6D4]/12 dark:text-white'
                            : 'text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white dark:border-white/[0.08] dark:bg-[#131C31]">
                            {item.icon}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium">{item.title}</div>
                            <div className="truncate text-[11.5px] text-slate-500 dark:text-slate-400">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                        <ArrowRight
                          className={`h-3.5 w-3.5 shrink-0 transition-opacity ${
                            isSelected ? 'text-[#3B82F6] opacity-100 dark:text-[#38BDF8]' : 'opacity-0'
                          }`}
                        />
                      </button>
                    </li>
                  </React.Fragment>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200/80 px-4 py-2 text-[11px] text-slate-400 dark:border-white/[0.08] dark:text-slate-500">
          <span>↑↓ Navigate · Enter Open · Esc Close</span>
          <span className="font-mono">⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};
