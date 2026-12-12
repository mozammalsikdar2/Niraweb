import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FolderArchive,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  STUDIO_TEMPLATES,
  StudioTemplate,
  TILE_TONE_CLASSES,
  TemplateCategory,
  formatRelativeTime,
  getToneForString,
} from '../config/templates';
import { SavedAppRecord, WorkspaceView } from '../types/chat';
import { downloadProjectAsZip } from '../utils/artifactExtractor';
import { TemplateGlyph } from './WorkspaceDeck';

interface WorkspaceLibraryViewProps {
  view: Exclude<WorkspaceView, 'workspace'>;
  onChangeView: (view: WorkspaceView) => void;
  savedApps: SavedAppRecord[];
  onOpenSavedApp: (app: SavedAppRecord) => void;
  onDeleteSavedApp: (appId: string) => void;
  onLaunchTemplate: (template: StudioTemplate) => void;
  onCreateNewApp: () => void;
}

const GALLERY_CATEGORIES: { id: TemplateCategory; label: string }[] = [
  { id: 'all', label: 'All templates' },
  { id: 'web-apps', label: 'Web Apps' },
  { id: 'dashboards', label: 'Dashboards' },
  { id: 'reasoning', label: 'Reasoning' },
  { id: 'visuals', label: '4K Visuals' },
];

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

export const WorkspaceLibraryView: React.FC<WorkspaceLibraryViewProps> = ({
  view,
  onChangeView,
  savedApps,
  onOpenSavedApp,
  onDeleteSavedApp,
  onLaunchTemplate,
  onCreateNewApp,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('all');

  const filteredApps = useMemo(() => {
    const sorted = [...savedApps].sort((a, b) => b.updatedAt - a.updatedAt);
    const q = search.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((a) => a.title.toLowerCase().includes(q));
  }, [savedApps, search]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return STUDIO_TEMPLATES.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-7 sm:px-8 sm:py-9">
      {/* Page Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => onChangeView('workspace')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to workspace</span>
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
            {view === 'apps' ? 'My Apps' : 'Nira Studio Gallery'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {view === 'apps'
              ? 'Every multi-file web app you build in Nira AI is saved here — sync to cloud with Google or publish live in 1 click.'
              : 'Launch interactive web apps, dashboards, deep reasoning blueprints, and 4K visual presets in one click.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-full border border-slate-200/85 bg-slate-100/80 p-0.5 dark:border-white/[0.08] dark:bg-[#111827]">
            <button
              type="button"
              onClick={() => onChangeView('apps')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                view === 'apps'
                  ? 'bg-white text-slate-950 shadow-xs dark:bg-[#1D2A44] dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              My apps ({savedApps.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeView('gallery')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                view === 'gallery'
                  ? 'bg-white text-slate-950 shadow-xs dark:bg-[#1D2A44] dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Gallery
            </button>
          </div>

          <button
            type="button"
            onClick={onCreateNewApp}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-4 text-xs font-medium text-white shadow-sm shadow-[#3B82F6]/25 transition-all hover:brightness-110 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New app</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        {view === 'gallery' ? (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {GALLERY_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                      : 'border border-slate-200/85 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-950 dark:border-white/[0.08] dark:bg-[#111827]/80 dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {filteredApps.length} {filteredApps.length === 1 ? 'saved app' : 'saved apps'} in LocalStorage
          </div>
        )}

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={view === 'apps' ? 'Search your apps...' : 'Search gallery templates...'}
            className="h-9 w-full rounded-full border border-slate-200/90 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#111827]/90 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#38BDF8]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Grid Content */}
      {view === 'apps' ? (
        filteredApps.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-white/80 px-6 py-16 text-center dark:border-white/[0.1] dark:bg-[#0D1424]/70">
            <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B82F6]/15 to-[#06B6D4]/15 text-[#2563EB] dark:text-[#38BDF8]">
              <Layers className="h-5 w-5" />
            </div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {search ? 'No saved apps found' : 'No saved web apps yet'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {search
                ? 'Try another keyword or clear your search filter.'
                : 'Describe any website, tool, or dashboard in App Builder mode and Nira AI will build it live and save it right here.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onChangeView('gallery')}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#131C30] dark:text-slate-200 dark:hover:bg-[#1A253F]"
              >
                Browse templates
              </button>
              <button
                type="button"
                onClick={onCreateNewApp}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-4 py-2 text-xs font-medium text-white shadow-sm shadow-[#3B82F6]/25 hover:brightness-110"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Start building</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white transition-all duration-150 hover:-translate-y-0.5 hover:border-[#3B82F6]/45 hover:shadow-lg dark:border-white/[0.08] dark:bg-[#11192C]/85 dark:hover:border-[#38BDF8]/40 dark:hover:bg-[#162138]"
                >
                  <div
                    className={`relative flex h-36 items-center justify-center bg-gradient-to-br ${tone.surface}`}
                  >
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl font-display text-xl font-bold shadow-lg transition-transform duration-150 group-hover:scale-105 ${tone.iconBg} ${tone.iconText}`}
                    >
                      {initial}
                    </div>
                    <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      {app.publishedSlug && (
                        <a
                          href={`/?app=${encodeURIComponent(app.publishedSlug)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title="Open published live app"
                          aria-label={`Open live ${app.title}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200/80 bg-white/95 text-emerald-600 backdrop-blur-sm hover:text-emerald-700 dark:border-emerald-500/30 dark:bg-[#0B1120]/90 dark:text-emerald-400"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void downloadProjectAsZip(app.title, app.files ?? [], app.html);
                        }}
                        title="Download multi-file project (.zip)"
                        aria-label={`Download ${app.title} ZIP`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-white/90 text-slate-600 backdrop-blur-sm hover:text-slate-950 dark:border-white/[0.1] dark:bg-[#0B1120]/85 dark:text-slate-300 dark:hover:text-white"
                      >
                        <FolderArchive className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadAppHtml(app);
                        }}
                        title="Download index.html"
                        aria-label={`Download ${app.title}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-white/90 text-slate-600 backdrop-blur-sm hover:text-slate-950 dark:border-white/[0.1] dark:bg-[#0B1120]/85 dark:text-slate-300 dark:hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSavedApp(app.id);
                        }}
                        title="Delete saved app"
                        aria-label={`Delete ${app.title}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-white/90 text-slate-600 backdrop-blur-sm hover:text-red-600 dark:border-white/[0.1] dark:bg-[#0B1120]/85 dark:text-slate-300 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {app.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {(app.files?.length ?? 1) > 1
                          ? `${app.files?.length} project files · Multi-file app`
                          : 'Responsive HTML/CSS/JS app'}
                        {app.publishedSlug ? ' · Live' : ''}
                      </p>
                    </div>
                    <div className="mt-3.5 flex items-center justify-between text-[11.5px] text-slate-400 tabular-nums dark:text-slate-500">
                      <span>Updated {formatRelativeTime(app.updatedAt)}</span>
                      <span className="font-medium text-[#3B82F6] dark:text-[#38BDF8]">
                        Open →
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTemplates.map((tpl) => {
            const tone = TILE_TONE_CLASSES[tpl.tone];
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onLaunchTemplate(tpl)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#3B82F6]/45 hover:shadow-lg dark:border-white/[0.08] dark:bg-[#11192C]/85 dark:hover:border-[#38BDF8]/40 dark:hover:bg-[#162138]"
              >
                <div
                  className={`flex h-36 items-center justify-center bg-gradient-to-br ${tone.surface}`}
                >
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg transition-transform duration-150 group-hover:scale-105 ${tone.iconBg} ${tone.iconText}`}
                  >
                    <TemplateGlyph icon={tpl.icon} className="h-6 w-6" />
                  </div>
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {tpl.title}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {tpl.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-[11.5px] text-slate-400 dark:text-slate-500">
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
    </div>
  );
};
