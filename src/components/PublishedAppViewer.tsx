import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  FolderArchive,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { fetchPublishedApp } from '../services/cloudSync';
import { PublishedAppRecord } from '../types/chat';
import { downloadProjectAsZip } from '../utils/artifactExtractor';
import { NiraLogo, NiraWordmark } from './NiraLogo';

interface PublishedAppViewerProps {
  slug: string;
  onExitToWorkspace: () => void;
  onRemixApp: (app: PublishedAppRecord) => void;
}

export const PublishedAppViewer: React.FC<PublishedAppViewerProps> = ({
  slug,
  onExitToWorkspace,
  onRemixApp,
}) => {
  const [app, setApp] = useState<PublishedAppRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchPublishedApp(slug)
      .then((found) => {
        if (!active) return;
        if (!found) {
          setError('This published app link could not be found or was unpublished.');
        } else {
          setApp(found);
        }
      })
      .catch(() => {
        if (active) {
          setError('Unable to load this published app right now. Please retry.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      // ignore
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  if (loading) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-[#FAFBFD] text-slate-900 dark:bg-[#070B14] dark:text-slate-100">
        <Loader2 className="h-6 w-6 animate-spin text-[#3B82F6] dark:text-[#38BDF8]" />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Loading published Nira AI app…
        </p>
      </div>
    );
  }

  if (error || !app) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center bg-[#FAFBFD] p-6 text-center text-slate-900 dark:bg-[#070B14] dark:text-slate-100">
        <NiraLogo size={44} variant="rounded" className="mb-4 shadow-md" />
        <h1 className="font-display text-lg font-bold">Published app unavailable</h1>
        <p className="mt-1.5 max-w-md text-xs text-slate-500 dark:text-slate-400">
          {error || 'The requested link does not exist.'}
        </p>
        <button
          type="button"
          onClick={onExitToWorkspace}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Open Nira AI Workspace</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-white dark:bg-[#070B14]">
      {/* Minimal Live Share Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200/85 bg-white/95 px-4 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0B101D]/95">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onExitToWorkspace}
            title="Back to Nira AI"
            className="inline-flex items-center gap-2 rounded-lg text-slate-700 transition-colors hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
          >
            <NiraLogo size={24} variant="rounded" />
            <NiraWordmark className="hidden text-xs sm:inline-flex" />
          </button>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            /
          </span>
          <div className="min-w-0">
            <div className="truncate font-display text-xs font-semibold text-slate-900 dark:text-slate-50">
              {app.title}
            </div>
            <div className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
              by {app.authorName} · {app.files.length}{' '}
              {app.files.length === 1 ? 'file' : 'files'}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/[0.1] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-white/[0.08] whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={() => void downloadProjectAsZip(app.title, app.files, app.html)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/[0.1] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-white/[0.08] whitespace-nowrap"
          >
            <FolderArchive className="h-3.5 w-3.5 text-[#3B82F6] dark:text-[#38BDF8]" />
            <span className="hidden sm:inline">ZIP</span>
          </button>

          <button
            type="button"
            onClick={() => onRemixApp(app)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-3 text-xs font-semibold text-white shadow-xs transition-all hover:brightness-110 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Remix in Nira</span>
          </button>
        </div>
      </header>

      {/* Full-Screen Live App */}
      <iframe
        title={app.title}
        srcDoc={app.html}
        sandbox="allow-scripts allow-forms allow-modals allow-popups"
        className="min-h-0 flex-1 w-full border-0 bg-white"
      />
    </div>
  );
};
