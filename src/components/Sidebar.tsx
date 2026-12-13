import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  Download,
  FileJson,
  FileText,
  Gauge,
  History,
  Images,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  MessageSquareText,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  AIModelPreset,
  AppSettings,
  ChatSession,
  CloudUser,
  SavedAppRecord,
  ThemeMode,
  WorkspaceMode,
  WorkspaceView,
} from '../types/chat';
import {
  exportAllAsJson,
  exportAllAsMarkdown,
  exportChatAsJson,
  exportChatAsMarkdown,
} from '../utils/exportChat';
import { NiraLogo, NiraWordmark } from './NiraLogo';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  chats: ChatSession[];
  savedApps: SavedAppRecord[];
  activeChatId: string | null;
  activeView: WorkspaceView;
  workspaceMode: WorkspaceMode;
  onNavigateView: (view: WorkspaceView) => void;
  onSwitchWorkspaceMode: (mode: WorkspaceMode) => void;
  onOpenCommandPalette: () => void;
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  onDeleteChat: (chatId: string) => void;
  onRenameChat: (chatId: string, newTitle: string) => void;
  selectedModel: AIModelPreset;
  settings: AppSettings;
  liveOpenRouterModels: AIModelPreset[];
  isRefreshingOpenRouter: boolean;
  onRefreshOpenRouter: () => void;
  onSelectModel: (modelId: string) => void;
  onOpenSettings: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  cloudUser: CloudUser | null;
  isAdmin: boolean;
  cloudSyncing: boolean;
  authLoading: boolean;
  onSignInGoogle: () => void;
  onSignOut: () => void;
}

interface ChatGroup {
  label: string;
  items: ChatSession[];
}

function groupChatsByDate(chats: ChatSession[]): ChatGroup[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const oneDay = 24 * 60 * 60 * 1000;
  const startOfYesterday = startOfToday - oneDay;
  const startOfSevenDays = startOfToday - 7 * oneDay;

  const groups: Record<string, ChatSession[]> = {
    Today: [],
    Yesterday: [],
    'Previous 7 days': [],
    Older: [],
  };

  for (const chat of chats) {
    const ts = chat.updatedAt;
    if (ts >= startOfToday) {
      groups.Today.push(chat);
    } else if (ts >= startOfYesterday) {
      groups.Yesterday.push(chat);
    } else if (ts >= startOfSevenDays) {
      groups['Previous 7 days'].push(chat);
    } else {
      groups.Older.push(chat);
    }
  }

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  chats,
  savedApps,
  activeChatId,
  activeView,
  workspaceMode,
  onNavigateView,
  onSwitchWorkspaceMode,
  onOpenCommandPalette,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onRenameChat,
  isRefreshingOpenRouter,
  onRefreshOpenRouter,
  onOpenSettings,
  theme,
  onToggleTheme,
  cloudUser,
  isAdmin,
  cloudSyncing,
  authLoading,
  onSignInGoogle,
  onSignOut,
}) => {
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [footerMenuOpen, setFooterMenuOpen] = useState(false);

  const footerMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!footerMenuOpen) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (footerMenuRef.current && !footerMenuRef.current.contains(e.target as Node)) {
        setFooterMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFooterMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [footerMenuOpen]);

  const sortedChats = useMemo(
    () => [...chats].sort((a, b) => b.updatedAt - a.updatedAt),
    [chats]
  );

  const groupedChats = useMemo(() => groupChatsByDate(sortedChats), [sortedChats]);

  // Keep sidebar open side-by-side unless the user explicitly clicks the 3-line menu icon to collapse it
  const closeOnMobile = () => {};

  const startRename = (chat: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(chat.id);
    setEditTitle(chat.title);
  };

  const commitRename = () => {
    if (editingChatId && editTitle.trim()) {
      onRenameChat(editingChatId, editTitle.trim());
    }
    setEditingChatId(null);
    setEditTitle('');
  };

  const navItemClass = (active: boolean) =>
    `flex w-full items-center justify-between gap-1.5 rounded-xl px-2 py-1.5 text-[12px] font-medium transition-colors sm:gap-2 sm:px-2.5 sm:py-2 sm:text-[13px] ${
      active
        ? 'bg-slate-200/80 text-slate-950 dark:bg-white/[0.09] dark:text-white'
        : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.05] dark:hover:text-white'
    }`;

  if (!isOpen) {
    return null;
  }

  return (
    <aside
      aria-label="Workspace navigation"
      className="relative flex h-full w-[156px] shrink-0 flex-col border-r border-slate-200/85 bg-[#F5F7FB] dark:border-white/[0.08] dark:bg-[#0A0F1C] sm:w-[216px] lg:w-[254px]"
    >
      {/* Brand Header: Logo + Name on left, 3-line collapse button on right (matches Studio layout) */}
      <div className="flex h-13 shrink-0 items-center justify-between gap-1 px-2.5 sm:h-14 sm:px-3.5">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            closeOnMobile();
          }}
          className="inline-flex min-w-0 items-center gap-1.5 rounded-xl py-1 text-left focus-visible:outline-2 focus-visible:outline-[#3B82F6] sm:gap-2"
        >
          <NiraLogo size={22} variant="rounded" className="shrink-0 shadow-xs sm:h-[26px] sm:w-[26px]" />
          <NiraWordmark className="text-[13px] sm:text-[15.5px]" />
          <span className="hidden items-center rounded-md bg-gradient-to-r from-[#3B82F6]/12 to-[#06B6D4]/12 px-1.5 py-0.5 font-display text-[10px] font-semibold tracking-wider text-[#2563EB] ring-1 ring-inset ring-[#3B82F6]/25 sm:inline-flex dark:from-[#3B82F6]/20 dark:to-[#06B6D4]/20 dark:text-[#67E8F9] dark:ring-[#38BDF8]/30 whitespace-nowrap">
            FREE
          </span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Hide navigation menu"
          title="Hide menu"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-[#3B82F6] sm:h-8 sm:w-8 sm:rounded-xl dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-[18px] w-[18px] sm:h-5 sm:w-5"
          >
            <path d="M8 6L3 12L8 18" />
            <path d="M11.5 6H21" />
            <path d="M11.5 12H21" />
            <path d="M11.5 18H21" />
          </svg>
        </button>
      </div>

      {/* Structured Studio Navigation Sections (Explore · Build · Manage) + History */}
      <div className="min-h-[160px] flex-1 space-y-4 overflow-y-auto px-1.5 pt-1 pb-4 sm:space-y-5 sm:px-2.5">
          {/* EXPLORE */}
          <div>
            <div className="mb-1 px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
              Explore
            </div>
            <nav aria-label="Explore navigation" className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onNewChat();
                  onSwitchWorkspaceMode('auto');
                  closeOnMobile();
                }}
                className={navItemClass(
                  activeView === 'workspace' &&
                    !activeChatId &&
                    (workspaceMode === 'auto' || workspaceMode === 'chat')
                )}
              >
                <span className="inline-flex items-center gap-2.5">
                  <MessageSquareText className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>Playground</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setHistoryExpanded((prev) => !prev)}
                className={navItemClass(false)}
              >
                <span className="inline-flex items-center gap-2.5">
                  <History className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>History</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500">
                  {chats.length > 0 && <span className="font-mono tabular-nums">{chats.length}</span>}
                  {historyExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>
            </nav>

            {/* Collapsible Chat History directly under History */}
            {historyExpanded && groupedChats.length > 0 && (
              <div className="mt-1.5 ml-3 border-l border-slate-200/80 pl-2 dark:border-white/[0.08]">
                <nav aria-label="Chat history" className="space-y-2.5">
                  {groupedChats.map((group) => (
                    <div key={group.label}>
                      <div className="px-2 pb-0.5 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                        {group.label}
                      </div>
                      <ul className="space-y-0.5">
                        {group.items.map((chat) => {
                          const isActive = activeView === 'workspace' && chat.id === activeChatId;
                          const isEditing = editingChatId === chat.id;

                          return (
                            <li key={chat.id}>
                              {isEditing ? (
                                <div className="flex items-center gap-1 rounded-lg bg-white px-2 py-1 ring-1 ring-[#3B82F6] dark:bg-[#111827] dark:ring-[#38BDF8]">
                                  <input
                                    type="text"
                                    value={editTitle}
                                    onChange={(e) => setEditTitle(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') commitRename();
                                      if (e.key === 'Escape') {
                                        setEditingChatId(null);
                                        setEditTitle('');
                                      }
                                    }}
                                    autoFocus
                                    className="min-w-0 flex-1 bg-transparent text-xs text-slate-900 focus:outline-none dark:text-slate-100"
                                  />
                                  <button
                                    type="button"
                                    onClick={commitRename}
                                    aria-label="Save title"
                                    className="rounded p-0.5 text-emerald-600 hover:bg-slate-100 dark:text-emerald-400 dark:hover:bg-white/10"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div
                                  onClick={() => {
                                    onSelectChat(chat.id);
                                    closeOnMobile();
                                  }}
                                  role="button"
                                  tabIndex={0}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      onSelectChat(chat.id);
                                      closeOnMobile();
                                    }
                                  }}
                                  className={`group flex cursor-pointer items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-[12px] transition-colors ${
                                    isActive
                                      ? 'bg-slate-200/80 font-medium text-slate-950 dark:bg-white/[0.09] dark:text-slate-50'
                                      : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.04] dark:hover:text-slate-100'
                                  }`}
                                >
                                  <span className="truncate">{chat.title}</span>
                                  <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        exportChatAsMarkdown(chat);
                                      }}
                                      aria-label={`Export ${chat.title} as Markdown`}
                                      title="Export Markdown (.md)"
                                      className="rounded p-0.5 text-slate-500 hover:bg-slate-300/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
                                    >
                                      <FileText className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        exportChatAsJson(chat);
                                      }}
                                      aria-label={`Export ${chat.title} as JSON`}
                                      title="Export JSON (.json)"
                                      className="rounded p-0.5 text-slate-500 hover:bg-slate-300/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
                                    >
                                      <FileJson className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => startRename(chat, e)}
                                      aria-label={`Rename ${chat.title}`}
                                      title="Rename"
                                      className="rounded p-0.5 text-slate-500 hover:bg-slate-300/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
                                    >
                                      <Pencil className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteChat(chat.id);
                                      }}
                                      aria-label={`Delete ${chat.title}`}
                                      title="Delete"
                                      className="rounded p-0.5 text-slate-500 hover:bg-red-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </nav>
              </div>
            )}
          </div>

          {/* BUILD */}
          <div>
            <div className="mb-1 px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
              Build
            </div>
            <nav aria-label="Build navigation" className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onNewChat();
                  onSwitchWorkspaceMode('builder');
                  closeOnMobile();
                }}
                className={navItemClass(
                  activeView === 'workspace' && !activeChatId && workspaceMode === 'builder'
                )}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Plus className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>New app</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onNavigateView('apps');
                  closeOnMobile();
                }}
                className={navItemClass(activeView === 'apps')}
              >
                <span className="inline-flex items-center gap-2.5">
                  <LayoutGrid className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>My apps</span>
                </span>
                {savedApps.length > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                    {savedApps.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onNavigateView('gallery');
                  closeOnMobile();
                }}
                className={navItemClass(activeView === 'gallery')}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Images className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>Gallery</span>
                </span>
              </button>
            </nav>
          </div>

          {/* MANAGE */}
          <div>
            <div className="mb-1 px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
              Manage
            </div>
            <nav aria-label="Manage navigation" className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onNavigateView('dashboard');
                  closeOnMobile();
                }}
                className={navItemClass(activeView === 'dashboard')}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Gauge className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>Dashboard</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onNavigateView('docs');
                  closeOnMobile();
                }}
                className={navItemClass(activeView === 'docs')}
              >
                <span className="inline-flex items-center gap-2.5">
                  <BookMarked className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>Documentation</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onNavigateView('admin');
                    closeOnMobile();
                  }}
                  className={navItemClass(activeView === 'admin')}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Shield className="h-4 w-4 shrink-0 text-blue-500 dark:text-blue-300" />
                    <span>Admin console</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                </button>
              )}
            </nav>
          </div>
        </div>

        {/* Signature Studio Bottom Utility Icon Bar + Floating Settings Popover + Workspace Profile Row */}
        <div
          ref={footerMenuRef}
          className="relative shrink-0 border-t border-slate-200/80 px-2.5 pt-2 pb-2.5 dark:border-white/[0.08]"
        >
          {/* Floating Settings Popover Menu (matches screenshot's bottom-left popup panel) */}
          {footerMenuOpen && (
            <div
              role="menu"
              aria-label="Workspace settings menu"
              className="absolute right-2 bottom-full left-2 z-50 mb-2 overflow-hidden rounded-2xl border border-slate-200/90 bg-white/98 p-1.5 shadow-2xl shadow-slate-900/15 backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#11192C]/98 dark:shadow-black/60"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setFooterMenuOpen(false);
                  closeOnMobile();
                  onOpenSettings();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
              >
                <Settings className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>User settings</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setFooterMenuOpen(false);
                  onNavigateView('gallery');
                  closeOnMobile();
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
              >
                <span className="inline-flex items-center gap-2.5">
                  <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>Studio gallery</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </button>

              <div className="my-1.5 border-t border-slate-200/80 dark:border-white/[0.08]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onRefreshOpenRouter();
                  setFooterMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400 ${
                    isRefreshingOpenRouter ? 'animate-spin' : ''
                  }`}
                />
                <span>Refresh OpenRouter :free</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  exportAllAsJson(chats, savedApps);
                  setFooterMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
              >
                <Download className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>Backup workspace (.json)</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  exportAllAsMarkdown(chats);
                  setFooterMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
              >
                <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>Export all chats (.md)</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setFooterMenuOpen(false);
                  closeOnMobile();
                  onOpenSettings();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>{cloudUser ? 'Cloud sync active' : 'Local-only privacy'}</span>
              </button>

              {cloudUser ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setFooterMenuOpen(false);
                    onSignOut();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>Sign out</span>
                </button>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setFooterMenuOpen(false);
                    onSignInGoogle();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[#2563EB] transition-colors hover:bg-[#3B82F6]/10 dark:text-[#67E8F9] dark:hover:bg-[#3B82F6]/15"
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                  <span>Sign in with Google</span>
                </button>
              )}
            </div>
          )}

          {/* 4-Icon Utility Toolbar Row (Theme · Settings Popover · Search ⌘K · New Session) */}
          <div className="mb-2 grid grid-cols-4 gap-1 px-0.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-8.5 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-100"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setFooterMenuOpen((prev) => !prev)}
              aria-label="Workspace settings menu"
              aria-expanded={footerMenuOpen}
              title="Settings & workspace menu"
              className={`inline-flex h-8.5 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-[#3B82F6] ${
                footerMenuOpen
                  ? 'bg-slate-200/90 text-slate-950 dark:bg-white/[0.12] dark:text-white'
                  : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-100'
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setFooterMenuOpen(false);
                closeOnMobile();
                onOpenCommandPalette();
              }}
              aria-label="Search workspace (Cmd+K)"
              title="Search workspace (⌘K)"
              className="inline-flex h-8.5 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-100"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setFooterMenuOpen(false);
                onNewChat();
                closeOnMobile();
              }}
              aria-label="Start new session"
              title="New session (⌘⇧O)"
              className="inline-flex h-8.5 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-100"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          {/* Bottom Cloud Account / Sign-In Strip */}
          {cloudUser ? (
            <button
              type="button"
              onClick={() => setFooterMenuOpen((prev) => !prev)}
              className="flex w-full items-center justify-between gap-1.5 rounded-xl px-1.5 py-1.5 text-left transition-colors hover:bg-slate-200/60 sm:gap-2 sm:px-2 dark:hover:bg-white/[0.06]"
            >
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
                {cloudUser.photoURL ? (
                  <img
                    src={cloudUser.photoURL}
                    alt={cloudUser.displayName}
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-slate-200 sm:h-6 sm:w-6 dark:ring-white/15"
                  />
                ) : (
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] to-[#06B6D4] text-[10px] font-bold text-white sm:h-6 sm:w-6">
                    {cloudUser.displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-medium text-slate-800 sm:text-xs dark:text-slate-100">
                    {cloudUser.displayName}
                  </div>
                  <div className="hidden items-center gap-1 truncate text-[10px] text-slate-500 sm:flex dark:text-slate-400">
                    <Cloud className="h-2.5 w-2.5 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
                    <span>{cloudSyncing ? 'Syncing cloud…' : 'Cloud synced'}</span>
                  </div>
                </div>
              </div>
              <span className="hidden shrink-0 text-[10px] font-medium text-emerald-600 sm:inline dark:text-emerald-400">
                Synced
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={authLoading}
              className="flex w-full items-center justify-between gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2 py-1.5 text-left transition-colors hover:border-[#3B82F6]/40 hover:bg-slate-50 disabled:opacity-60 sm:gap-2 sm:px-2.5 sm:py-2 dark:border-white/[0.1] dark:bg-[#101829] dark:hover:border-[#38BDF8]/40 dark:hover:bg-[#152038]"
            >
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                {authLoading ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#3B82F6] sm:h-4 sm:w-4" />
                ) : (
                  <LogIn className="h-3.5 w-3.5 shrink-0 text-[#3B82F6] sm:h-4 sm:w-4 dark:text-[#38BDF8]" />
                )}
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-semibold text-slate-800 sm:text-xs dark:text-slate-100">
                    {authLoading ? 'Signing in…' : 'Sign in'}
                  </div>
                  <div className="hidden truncate text-[10px] text-slate-500 sm:block dark:text-slate-400">
                    Cloud sync &amp; Live Publish
                  </div>
                </div>
              </div>
              <span className="hidden shrink-0 sm:inline-flex">
                <NiraLogo size={20} variant="circle" />
              </span>
            </button>
          )}
        </div>
      </aside>
  );
};
