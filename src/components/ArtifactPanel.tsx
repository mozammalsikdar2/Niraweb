import React, { useEffect, useMemo, useState } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileJson,
  FilePlus2,
  FileText,
  FolderArchive,
  Globe,
  Loader2,
  Monitor,
  Pencil,
  RefreshCw,
  Rocket,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from 'lucide-react';
import { ArtifactData, CloudUser, ProjectFile, ThemeMode } from '../types/chat';
import { bundleProjectFiles, downloadProjectAsZip } from '../utils/artifactExtractor';

interface ArtifactPanelProps {
  artifact: ArtifactData;
  isStreaming: boolean;
  theme: ThemeMode;
  cloudUser: CloudUser | null;
  isPublishing: boolean;
  publishError: string | null;
  onPublishLive: (artifactToPublish: ArtifactData) => Promise<{ slug: string; liveUrl: string } | null>;
  onUpdateArtifactFiles?: (artifactId: string, files: ProjectFile[], bundledHtml: string) => void;
  onClose: () => void;
}

type PanelTab = 'preview' | 'code';
type ViewportSize = 'desktop' | 'tablet' | 'mobile';

const VIEWPORT_OPTIONS: {
  id: ViewportSize;
  label: string;
  widthLabel: string;
  maxWidth: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'desktop', label: 'Desktop', widthLabel: '100%', maxWidth: '100%', Icon: Monitor },
  { id: 'tablet', label: 'Tablet', widthLabel: '768px', maxWidth: '768px', Icon: Tablet },
  { id: 'mobile', label: 'Mobile', widthLabel: '390px', maxWidth: '390px', Icon: Smartphone },
];

function getPrismLanguage(file: ProjectFile): string {
  const lang = file.language.toLowerCase();
  if (lang === 'html' || lang === 'htm' || lang === 'svg') return 'markup';
  if (lang === 'js') return 'javascript';
  if (lang === 'ts') return 'typescript';
  return lang || 'text';
}

function getFileIcon(path: string) {
  const lower = path.toLowerCase();
  if (lower.endsWith('.json')) {
    return <FileJson className="h-3.5 w-3.5 shrink-0 text-amber-500" />;
  }
  if (lower.endsWith('.css')) {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-500" />;
  }
  if (lower.endsWith('.js') || lower.endsWith('.ts')) {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-yellow-500" />;
  }
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-orange-500" />;
  }
  return <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />;
}

export const ArtifactPanel: React.FC<ArtifactPanelProps> = ({
  artifact,
  isStreaming,
  theme,
  cloudUser,
  isPublishing,
  publishError,
  onPublishLive,
  onUpdateArtifactFiles,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<PanelTab>('preview');
  const [viewport, setViewport] = useState<ViewportSize>('desktop');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  // Multi-file IDE state
  const [localFiles, setLocalFiles] = useState<ProjectFile[]>(() =>
    artifact.files && artifact.files.length > 0
      ? artifact.files
      : artifact.html.trim()
      ? [{ path: 'index.html', language: 'html', content: artifact.html }]
      : []
  );
  const [activeFilePath, setActiveFilePath] = useState<string>(
    () => artifact.files?.[0]?.path || 'index.html'
  );
  const [isEditingFile, setIsEditingFile] = useState(false);
  const [addingFile, setAddingFile] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  // Published live URL banner
  const [liveUrl, setLiveUrl] = useState<string | null>(() =>
    artifact.publishedSlug && typeof window !== 'undefined'
      ? `${window.location.origin}/?app=${encodeURIComponent(artifact.publishedSlug)}`
      : null
  );

  // Sync when switching artifacts or streaming new code
  useEffect(() => {
    const incomingFiles =
      artifact.files && artifact.files.length > 0
        ? artifact.files
        : artifact.html.trim()
        ? [{ path: 'index.html', language: 'html', content: artifact.html }]
        : [];
    setLocalFiles(incomingFiles);
    setActiveFilePath((prev) =>
      incomingFiles.some((f) => f.path === prev) ? prev : incomingFiles[0]?.path || 'index.html'
    );
    setIsEditingFile(false);
    setLiveUrl(
      artifact.publishedSlug && typeof window !== 'undefined'
        ? `${window.location.origin}/?app=${encodeURIComponent(artifact.publishedSlug)}`
        : null
    );
  }, [artifact.id, artifact.html, artifact.files, artifact.publishedSlug]);

  const bundledHtml = useMemo(
    () =>
      localFiles.length > 0
        ? bundleProjectFiles(localFiles, artifact.title)
        : artifact.html,
    [artifact.html, artifact.title, localFiles]
  );

  const activeFile = useMemo(
    () => localFiles.find((f) => f.path === activeFilePath) ?? localFiles[0],
    [activeFilePath, localFiles]
  );

  const isBuilding = (isStreaming && !artifact.isComplete) || !bundledHtml.trim();

  // When code finishes streaming, automatically present the live Preview tab and refresh iframe
  const wasBuildingRef = React.useRef(isBuilding);
  useEffect(() => {
    if (wasBuildingRef.current && !isBuilding) {
      setActiveTab('preview');
      setReloadNonce((n) => n + 1);
    }
    wasBuildingRef.current = isBuilding;
  }, [isBuilding]);

  const previewSlug = useMemo(() => {
    const clean = artifact.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28);
    return clean || 'live-app';
  }, [artifact.title]);

  const lineCount = useMemo(() => {
    const content = activeFile?.content || bundledHtml || '';
    return content ? content.split('\n').length : 0;
  }, [activeFile?.content, bundledHtml]);

  const activeViewport =
    VIEWPORT_OPTIONS.find((v) => v.id === viewport) ?? VIEWPORT_OPTIONS[0];

  const handleFileContentChange = (nextContent: string) => {
    if (!activeFile) return;
    const updated = localFiles.map((f) =>
      f.path === activeFile.path ? { ...f, content: nextContent } : f
    );
    setLocalFiles(updated);
    const nextBundled = bundleProjectFiles(updated, artifact.title);
    onUpdateArtifactFiles?.(artifact.id, updated, nextBundled);
  };

  const handleCreateNewFile = () => {
    const clean = newFileName
      .trim()
      .replace(/^\/+/, '')
      .replace(/[^a-zA-Z0-9._/-]/g, '');
    if (!clean) {
      setAddingFile(false);
      return;
    }
    if (localFiles.some((f) => f.path === clean)) {
      setActiveFilePath(clean);
      setAddingFile(false);
      setNewFileName('');
      return;
    }
    const ext = clean.split('.').pop()?.toLowerCase() || 'js';
    const lang =
      ext === 'css'
        ? 'css'
        : ext === 'html' || ext === 'htm'
        ? 'html'
        : ext === 'json'
        ? 'json'
        : ext === 'js'
        ? 'javascript'
        : ext;
    const starter =
      lang === 'css'
        ? `/* ${clean} */\n`
        : lang === 'json'
        ? `{\n  "version": "1.0"\n}\n`
        : `// ${clean}\n`;

    const updated = [...localFiles, { path: clean, language: lang, content: starter }];
    setLocalFiles(updated);
    setActiveFilePath(clean);
    setIsEditingFile(true);
    setAddingFile(false);
    setNewFileName('');
    onUpdateArtifactFiles?.(artifact.id, updated, bundleProjectFiles(updated, artifact.title));
  };

  const handleCopyCode = async () => {
    const textToCopy = activeTab === 'code' && activeFile ? activeFile.content : bundledHtml;
    try {
      await navigator.clipboard.writeText(textToCopy);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = textToCopy;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleCopyLiveUrl = async () => {
    if (!liveUrl) return;
    try {
      await navigator.clipboard.writeText(liveUrl);
    } catch {
      // ignore fallback
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([bundledHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'index.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    try {
      await downloadProjectAsZip(artifact.title, localFiles, bundledHtml);
    } finally {
      setIsZipping(false);
    }
  };

  const handlePublishClick = async () => {
    const res = await onPublishLive({
      ...artifact,
      html: bundledHtml,
      files: localFiles,
    });
    if (res) {
      setLiveUrl(res.liveUrl);
    }
  };

  return (
    <section
      aria-label="Multi-File App Studio"
      className="fixed inset-0 z-40 flex flex-col border-l border-slate-200/90 bg-white dark:border-white/[0.08] dark:bg-[#090D16] md:static md:z-auto md:h-full md:w-[54%] lg:w-[56%] xl:w-[58%]"
    >
      {/* Panel Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200/85 bg-white/90 px-3 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0D1322]/90 sm:px-4">
        {/* Left: Mobile Back-to-Chat + Artifact title & status */}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to chat"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200/90 bg-slate-50 px-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-slate-200 md:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Chat</span>
          </button>

          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-50">
              {artifact.title}
            </h2>
            <p className="truncate text-[11.5px] text-slate-500 dark:text-slate-400">
              {isBuilding
                ? localFiles.length > 0
                  ? `Writing ${localFiles[localFiles.length - 1].path}…`
                  : 'Building live preview…'
                : `${localFiles.length} ${localFiles.length === 1 ? 'file' : 'files'} · Live Studio`}
            </p>
          </div>
        </div>

        {/* Center: Preview / Code tabs */}
        <div
          role="tablist"
          aria-label="Artifact view"
          className="inline-flex shrink-0 items-center rounded-full border border-slate-200/80 bg-slate-100/90 p-0.5 dark:border-white/[0.08] dark:bg-[#090D16]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preview'}
            onClick={() => setActiveTab('preview')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
              activeTab === 'preview'
                ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'code'}
            onClick={() => setActiveTab('code')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
              activeTab === 'code'
                ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Code</span>
            <span className="font-mono text-[10.5px] opacity-80 tabular-nums">
              ({localFiles.length})
            </span>
          </button>
        </div>

        {/* Right: 1-Click Publish Live + Close */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handlePublishClick()}
            disabled={isBuilding || isPublishing}
            title={
              cloudUser
                ? liveUrl
                  ? 'Update published live app'
                  : 'Publish live shareable link'
                : 'Sign in with Google to publish live link'
            }
            className="inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-3 text-xs font-semibold text-white shadow-sm shadow-[#3B82F6]/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            {isPublishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Rocket className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isPublishing ? 'Publishing…' : liveUrl ? 'Update Live' : 'Publish Live'}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close app studio"
            title="Close preview"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Live Published Share URL Banner */}
      {(liveUrl || publishError) && (
        <div
          className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs ${
            publishError
              ? 'border-red-200 bg-red-50/90 text-red-800 dark:border-red-500/25 dark:bg-red-950/30 dark:text-red-200'
              : 'border-emerald-200/80 bg-emerald-50/80 text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-950/25 dark:text-emerald-200'
          }`}
        >
          {publishError ? (
            <span>{publishError}</span>
          ) : (
            <>
              <div className="flex min-w-0 items-center gap-2">
                <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="font-medium whitespace-nowrap">Live URL:</span>
                <a
                  href={liveUrl ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate font-mono text-[11.5px] underline decoration-emerald-500/40 underline-offset-2 hover:decoration-emerald-500"
                >
                  {liveUrl}
                </a>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyLiveUrl()}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-medium text-emerald-800 transition-colors hover:bg-white dark:bg-white/10 dark:text-emerald-100 dark:hover:bg-white/15 whitespace-nowrap"
                >
                  {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
                <a
                  href={liveUrl ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>Open</span>
                </a>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 1: Live Sandboxed Preview */}
      {activeTab === 'preview' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Preview Viewport Toolbar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/85 px-3.5 py-2 dark:border-white/[0.07] dark:bg-[#111827]/80">
            <div className="flex min-w-0 items-center gap-2">
              <div
                role="group"
                aria-label="Preview viewport size"
                className="inline-flex shrink-0 items-center rounded-xl border border-slate-200/90 bg-white p-0.5 dark:border-white/[0.08] dark:bg-[#0B101D]"
              >
                {VIEWPORT_OPTIONS.map(({ id, label, Icon }) => {
                  const isActive = viewport === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setViewport(id)}
                      aria-label={`${label} viewport`}
                      title={`${label} viewport`}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-all whitespace-nowrap ${
                        isActive
                          ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden xl:inline">{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="hidden min-w-0 items-center gap-1.5 rounded-lg border border-slate-200/85 bg-white/90 px-2.5 py-1 text-[11px] text-slate-500 dark:border-white/[0.08] dark:bg-[#0B101D] dark:text-slate-400 lg:flex">
                <Globe className="h-3 w-3 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
                <span className="truncate font-mono">
                  preview.nira.app/{previewSlug}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                disabled={isBuilding}
                aria-label="Reload live preview"
                title="Reload preview"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-45 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-100 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reload</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadZip()}
                disabled={isBuilding || isZipping}
                title="Download complete multi-file project as ZIP"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-45 dark:border-white/[0.1] dark:bg-[#151F33] dark:text-slate-200 dark:hover:bg-[#1B2842] whitespace-nowrap"
              >
                {isZipping ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FolderArchive className="h-3.5 w-3.5 text-[#3B82F6] dark:text-[#38BDF8]" />
                )}
                <span>Export ZIP</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadHtml}
                disabled={isBuilding}
                title="Download standalone index.html"
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-45 sm:inline-flex dark:border-white/[0.08] dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-white/[0.06] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>HTML</span>
              </button>
            </div>
          </div>

          {/* Sandboxed Iframe Canvas */}
          <div className="relative flex min-h-0 flex-1 items-stretch justify-center overflow-auto bg-slate-100/90 p-0 dark:bg-[#070B14]">
            {isBuilding ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
                <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B82F6]/15 to-[#06B6D4]/15 ring-1 ring-[#3B82F6]/25 dark:from-[#3B82F6]/20 dark:to-[#06B6D4]/20 dark:ring-[#38BDF8]/30">
                  <Sparkles className="h-6 w-6 text-[#3B82F6] dark:text-[#38BDF8]" />
                  <Loader2 className="absolute -right-1.5 -bottom-1.5 h-5 w-5 animate-spin rounded-full bg-white p-0.5 text-[#3B82F6] shadow-sm dark:bg-[#0B101D] dark:text-[#38BDF8]" />
                </div>

                <div className="max-w-sm">
                  <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {artifact.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {localFiles.length > 0
                      ? 'Streaming code into live workspace… Preview will appear automatically.'
                      : 'Setting up live studio preview…'}
                  </p>
                </div>

                {localFiles.length > 0 && (
                  <div className="flex max-w-md flex-wrap items-center justify-center gap-1.5">
                    {localFiles.map((file) => (
                      <span
                        key={file.path}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700 shadow-xs dark:border-white/[0.08] dark:bg-[#111827] dark:text-slate-200"
                      >
                        {getFileIcon(file.path)}
                        <span>{file.path}</span>
                      </span>
                    ))}
                  </div>
                )}

                {localFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('code')}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-[#172136]"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Watch Code Live</span>
                  </button>
                )}
              </div>
            ) : (
              <div
                style={{ width: activeViewport.maxWidth }}
                className={`h-full max-w-full bg-white transition-all duration-200 ${
                  viewport !== 'desktop'
                    ? 'my-4 h-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-slate-300/90 shadow-lg dark:border-slate-700'
                    : ''
                }`}
              >
                <iframe
                  key={`${artifact.id}_${reloadNonce}`}
                  title={artifact.title}
                  srcDoc={bundledHtml}
                  sandbox="allow-scripts allow-forms allow-modals"
                  className="h-full w-full border-0 bg-white"
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Tab 2: Multi-File Project Explorer + Live Inline Code Editor */
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Code Toolbar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/85 px-4 py-2 dark:border-white/[0.07] dark:bg-[#111827]/80">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                {activeFile?.path || 'index.html'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{lineCount} lines</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsEditingFile((prev) => !prev)}
                disabled={isBuilding}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  isEditingFile
                    ? 'border-[#3B82F6] bg-[#3B82F6]/12 text-[#2563EB] dark:border-[#38BDF8] dark:text-[#67E8F9]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/[0.09] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-white/[0.07]'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{isEditingFile ? 'Done Editing' : 'Edit Live'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-white/[0.09] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-white/[0.07] whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadZip()}
                disabled={isBuilding || isZipping}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-3 py-1.5 text-xs font-medium text-white shadow-sm shadow-[#3B82F6]/25 transition-all hover:brightness-110 whitespace-nowrap"
              >
                <FolderArchive className="h-3.5 w-3.5" />
                <span>ZIP</span>
              </button>
            </div>
          </div>

          {/* Multi-File Split: File Explorer Sidebar + Code Pane */}
          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* Project File Tree */}
            <aside className="flex w-44 shrink-0 flex-col border-r border-slate-200/80 bg-slate-50/70 dark:border-white/[0.07] dark:bg-[#0D1322] sm:w-48">
              <div className="flex items-center justify-between border-b border-slate-200/70 px-3 py-2 dark:border-white/[0.06]">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Project Files
                </span>
                <button
                  type="button"
                  onClick={() => setAddingFile(true)}
                  disabled={isBuilding}
                  title="Add new file"
                  aria-label="Add new project file"
                  className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex-1 space-y-0.5 overflow-y-auto p-1.5">
                {localFiles.map((file) => {
                  const selected = file.path === activeFile?.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setActiveFilePath(file.path)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-mono text-[11.5px] transition-colors ${
                        selected
                          ? 'bg-[#3B82F6]/12 font-semibold text-[#1D4ED8] dark:bg-[#3B82F6]/20 dark:text-[#67E8F9]'
                          : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {getFileIcon(file.path)}
                      <span className="truncate">{file.path}</span>
                    </button>
                  );
                })}

                {addingFile && (
                  <div className="mt-1 rounded-lg border border-[#3B82F6]/50 bg-white p-1.5 dark:bg-[#0B101D]">
                    <input
                      type="text"
                      value={newFileName}
                      onChange={(e) => setNewFileName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCreateNewFile();
                        if (e.key === 'Escape') {
                          setAddingFile(false);
                          setNewFileName('');
                        }
                      }}
                      placeholder="utils.js"
                      autoFocus
                      className="w-full bg-transparent font-mono text-[11.5px] text-slate-900 focus:outline-none dark:text-slate-100"
                    />
                    <div className="mt-1.5 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAddingFile(false);
                          setNewFileName('');
                        }}
                        className="rounded px-1.5 py-0.5 text-[10px] text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateNewFile}
                        className="rounded bg-[#3B82F6] px-2 py-0.5 text-[10px] font-medium text-white"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* Code Viewer or Live Editor */}
            <div className="min-h-0 flex-1 overflow-auto bg-slate-50/50 dark:bg-[#0B101D]">
              {isEditingFile && activeFile ? (
                <textarea
                  value={activeFile.content}
                  onChange={(e) => handleFileContentChange(e.target.value)}
                  spellCheck={false}
                  aria-label={`Edit ${activeFile.path}`}
                  className="h-full min-h-[420px] w-full resize-none bg-transparent p-4 font-mono text-[12.5px] leading-relaxed text-slate-900 focus:outline-none dark:text-slate-100"
                />
              ) : (
                <SyntaxHighlighter
                  language={activeFile ? getPrismLanguage(activeFile) : 'markup'}
                  style={theme === 'dark' ? oneDark : oneLight}
                  showLineNumbers
                  wrapLongLines={false}
                  customStyle={{
                    margin: 0,
                    padding: '1rem 1.25rem',
                    background: 'transparent',
                    fontSize: '0.8rem',
                    lineHeight: '1.65',
                    minHeight: '100%',
                  }}
                  lineNumberStyle={{
                    minWidth: '2.75em',
                    paddingRight: '1em',
                    opacity: 0.45,
                    userSelect: 'none',
                  }}
                  codeTagProps={{
                    style: { fontFamily: 'var(--font-mono)' },
                  }}
                >
                  {activeFile?.content || bundledHtml}
                </SyntaxHighlighter>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
