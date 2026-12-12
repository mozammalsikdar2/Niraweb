import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  PanelRightOpen,
  RotateCcw,
} from 'lucide-react';
import { DEFAULT_MODEL_ID } from '../config/models';
import {
  ArtifactData,
  ImageAspectRatio,
  Message,
  ThemeMode,
} from '../types/chat';
import { extractArtifactFromMessage } from '../utils/artifactExtractor';
import { formatFileSize } from '../utils/fileUpload';
import { MarkdownRenderer } from './MarkdownRenderer';
import { NiraLogo } from './NiraLogo';

interface ChatMessageListProps {
  messages: Message[];
  streamingMessageId: string | null;
  theme: ThemeMode;
  onRegenerate: (assistantMessageId: string) => void;
  onSwitchToPollinations: (assistantMessageId: string) => void;
  activeArtifactMessageId: string | null;
  isArtifactPanelOpen: boolean;
  onOpenArtifact: (artifact: ArtifactData) => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getAspectFrameClasses(aspectRatio?: ImageAspectRatio): string {
  if (aspectRatio === '16:9') return 'aspect-video max-w-[600px]';
  if (aspectRatio === '9:16') return 'aspect-[9/16] max-w-[320px]';
  return 'aspect-square max-w-[460px]';
}

interface ImageSkeletonCardProps {
  aspectRatio?: ImageAspectRatio;
  styleLabel?: string;
  width?: number;
  height?: number;
}

const ImageSkeletonCard: React.FC<ImageSkeletonCardProps> = ({
  aspectRatio = '1:1',
  styleLabel = 'Realistic',
  width = 1024,
  height = 1024,
}) => {
  const frameClasses = getAspectFrameClasses(aspectRatio);

  return (
    <div className="mt-2 w-full max-w-[600px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#111827]/85">
      <div
        className={`relative w-full overflow-hidden bg-slate-200/75 dark:bg-[#0D1322] ${frameClasses}`}
      >
        <div className="nira-shimmer-bar pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/55 to-transparent dark:via-[#38BDF8]/10" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-6 text-center">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/90 text-[#3B82F6] shadow-md dark:bg-[#111827]/90 dark:text-[#38BDF8]">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-slate-800 dark:text-slate-100">
              Generating 4K HD image…
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {styleLabel} · {aspectRatio} · {width}×{height}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 px-4 py-2.5 text-xs text-slate-500 dark:border-white/[0.07] dark:text-slate-400">
        <span>Pollinations Flux · 100% Free</span>
        <span className="font-mono text-[11px] tabular-nums">
          {width}×{height}
        </span>
      </div>
    </div>
  );
};

interface GeneratedImageCardProps {
  imageUrl: string;
  imagePrompt: string;
  aspectRatio?: ImageAspectRatio;
  styleLabel?: string;
  width?: number;
  height?: number;
}

const GeneratedImageCard: React.FC<GeneratedImageCardProps> = ({
  imageUrl,
  imagePrompt,
  aspectRatio = '1:1',
  styleLabel,
  width = 1024,
  height = 1024,
}) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'done'>('idle');

  const frameClasses = getAspectFrameClasses(aspectRatio);

  const handleDownloadHD = async () => {
    if (downloadState === 'downloading') return;
    setDownloadState('downloading');

    const safeSlug =
      imagePrompt
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 36) || 'artwork';
    const filename = `nira-ai-${safeSlug}-${width}x${height}.png`;

    try {
      const response = await fetch(imageUrl, { mode: 'cors' });
      if (!response.ok) throw new Error('Fetch failed');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
      setDownloadState('done');
      window.setTimeout(() => setDownloadState('idle'), 2000);
    } catch {
      // Fallback: trigger direct download link cleanly
      const link = document.createElement('a');
      link.href = imageUrl;
      link.download = filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadState('done');
      window.setTimeout(() => setDownloadState('idle'), 1800);
    }
  };

  return (
    <div className="mt-3 w-full max-w-[600px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 shadow-md shadow-slate-900/[0.04] backdrop-blur-md dark:border-white/[0.08] dark:bg-[#111827]/85 dark:shadow-xl dark:shadow-black/30">
      <div
        className={`relative w-full overflow-hidden bg-slate-100 dark:bg-[#0D1322] ${frameClasses}`}
      >
        {!loaded && !failed && (
          <div className="absolute inset-0 overflow-hidden bg-slate-200/75 dark:bg-[#0D1322]">
            <div className="nira-shimmer-bar pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/55 to-transparent dark:via-[#38BDF8]/10" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <ImageIcon className="h-6 w-6 animate-pulse text-[#3B82F6] dark:text-[#38BDF8]" />
              <span>Finalizing HD preview…</span>
            </div>
          </div>
        )}
        {failed ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-2 p-6 text-center">
            <ImageIcon className="h-7 w-7 text-slate-400 dark:text-slate-500" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Image preview unavailable right now
            </p>
            <p className="max-w-xs text-xs text-slate-500 dark:text-slate-400">
              Pollinations image generation may be busy. You can open the direct image link below or click Regenerate.
            </p>
          </div>
        ) : (
          <img
            src={imageUrl}
            alt={imagePrompt}
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`h-full w-full object-cover transition-opacity duration-300 ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/80 px-4 py-2.5 text-xs dark:border-white/[0.07]">
        <div className="min-w-0 truncate text-slate-500 dark:text-slate-400 tabular-nums">
          <span>Nira Studio</span>
          {styleLabel && (
            <>
              <span aria-hidden="true"> · </span>
              <span>{styleLabel}</span>
            </>
          )}
          <span aria-hidden="true"> · </span>
          <span>
            {width}×{height}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href={imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-slate-100 whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open</span>
          </a>
          <button
            type="button"
            onClick={handleDownloadHD}
            disabled={downloadState === 'downloading'}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-3 py-1.5 font-medium text-white shadow-sm shadow-[#3B82F6]/25 transition-all hover:brightness-110 disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-[#3B82F6] whitespace-nowrap"
          >
            {downloadState === 'downloading' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Downloading…</span>
              </>
            ) : downloadState === 'done' ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Downloaded</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>Download HD Image</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  messages,
  streamingMessageId,
  theme,
  onRegenerate,
  onSwitchToPollinations,
  activeArtifactMessageId,
  isArtifactPanelOpen,
  onOpenArtifact,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-7 px-4 py-6 sm:px-6">
      {messages.map((msg, msgIdx) => {
        const isUser = msg.role === 'user';
        const isStreaming = msg.id === streamingMessageId;
        const prevUserPrompt =
          msgIdx > 0 && messages[msgIdx - 1]?.role === 'user'
            ? messages[msgIdx - 1].content
            : undefined;
        const artifact = !isUser ? extractArtifactFromMessage(msg, prevUserPrompt) : null;
        const isViewingThisArtifact =
          Boolean(artifact) && isArtifactPanelOpen && activeArtifactMessageId === msg.id;

        if (isUser) {
          const userAttachments = msg.attachments ?? [];
          return (
            <div key={msg.id} className="group flex flex-col items-end">
              {userAttachments.length > 0 && (
                <div className="mb-2 flex max-w-[85%] flex-wrap justify-end gap-2">
                  {userAttachments.map((att) =>
                    att.kind === 'image' && att.dataUrl ? (
                      <div
                        key={att.id}
                        className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#111827]"
                      >
                        <img
                          src={att.dataUrl}
                          alt={att.name}
                          referrerPolicy="no-referrer"
                          className="max-h-44 max-w-[220px] object-cover"
                        />
                        <div className="truncate px-2.5 py-1 font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                          {att.name}
                        </div>
                      </div>
                    ) : (
                      <div
                        key={att.id}
                        className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-3 py-1.5 dark:border-white/[0.08] dark:bg-[#111827]"
                      >
                        {att.kind === 'pdf' ? (
                          <FileText className="h-3.5 w-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
                        ) : att.kind === 'document' ? (
                          <FileText className="h-3.5 w-3.5 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
                        ) : (
                          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
                        )}
                        <span className="max-w-[180px] truncate font-mono text-xs font-medium text-slate-800 dark:text-slate-200">
                          {att.name}
                        </span>
                        <span className="font-mono text-[10.5px] tabular-nums text-slate-400 dark:text-slate-500">
                          {att.metaLabel ? `${att.metaLabel}` : formatFileSize(att.size)}
                        </span>
                      </div>
                    )
                  )}
                </div>
              )}

              {msg.content && (
                <div className="max-w-[85%] rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-[15px] leading-relaxed text-slate-900 shadow-xs dark:border-white/[0.08] dark:bg-[#111827]/90 dark:text-slate-100">
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                </div>
              )}

              <div className="mt-1.5 flex items-center gap-2 text-[11px] tabular-nums text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-slate-500">
                <span>{formatTime(msg.createdAt)}</span>
                {msg.content && (
                  <button
                    type="button"
                    onClick={() => handleCopy(msg.id, msg.content)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/[0.07] dark:hover:text-slate-200"
                  >
                    {copiedId === msg.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        }

        const showImageSkeleton = Boolean(msg.imageLoading && !msg.imageUrl && isStreaming);

        return (
          <article key={msg.id} className="flex items-start gap-3.5">
            <div className="mt-0.5 shrink-0">
              <NiraLogo
                size={30}
                variant="circle"
                className="shadow-sm shadow-[#3B82F6]/20 ring-[#3B82F6]/30 dark:ring-[#38BDF8]/35"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
                  Nira AI
                </span>
                {msg.modelName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{msg.modelName}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatTime(msg.createdAt)}</span>
              </div>

              {msg.error ? (
                <div className="rounded-xl border border-red-200 bg-red-50/80 p-3.5 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-200">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">Could not complete request</p>
                      <p className="mt-1 text-xs leading-relaxed text-red-800/90 dark:text-red-200/80">
                        {msg.error}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {msg.modelId !== DEFAULT_MODEL_ID && (
                          <button
                            type="button"
                            onClick={() => onSwitchToPollinations(msg.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-900 transition-colors hover:bg-red-50 dark:border-red-800 dark:bg-[#161923] dark:text-red-200 dark:hover:bg-red-950/50 whitespace-nowrap"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Retry with Gemini 4 Free</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRegenerate(msg.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-800 transition-colors hover:bg-red-100/80 dark:text-red-200 dark:hover:bg-red-950/60 whitespace-nowrap"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Try again</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {showImageSkeleton ? (
                    <ImageSkeletonCard
                      aspectRatio={msg.imageAspectRatio}
                      styleLabel={msg.imageStyleLabel}
                      width={msg.imageWidth}
                      height={msg.imageHeight}
                    />
                  ) : (
                    <MarkdownRenderer
                      content={msg.content}
                      theme={theme}
                      isStreaming={isStreaming}
                    />
                  )}

                  {artifact && (
                    <button
                      type="button"
                      onClick={() => onOpenArtifact(artifact)}
                      className={`mt-3.5 flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left backdrop-blur-md transition-all focus-visible:outline-2 focus-visible:outline-[#3B82F6] ${
                        isViewingThisArtifact
                          ? 'border-[#3B82F6]/45 bg-gradient-to-r from-[#3B82F6]/[0.08] to-[#06B6D4]/[0.06] dark:border-[#38BDF8]/40 dark:from-[#3B82F6]/15 dark:to-[#06B6D4]/12'
                          : 'border-slate-200/90 bg-white/85 hover:border-[#3B82F6]/40 hover:bg-white dark:border-white/[0.08] dark:bg-[#111827]/80 dark:hover:border-[#38BDF8]/40 dark:hover:bg-[#151F33]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B82F6]/15 to-[#06B6D4]/15 text-[#2563EB] dark:text-[#67E8F9]">
                          <Layers className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {artifact.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {isStreaming && !artifact.isComplete
                              ? 'Streaming single-file web app…'
                              : 'Interactive HTML · Tailwind CSS · JS'}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#38BDF8] whitespace-nowrap">
                        <PanelRightOpen className="h-3.5 w-3.5" />
                        <span>{isViewingThisArtifact ? 'Viewing live' : 'Open preview'}</span>
                      </span>
                    </button>
                  )}

                  {msg.imageUrl && msg.imagePrompt && (
                    <GeneratedImageCard
                      imageUrl={msg.imageUrl}
                      imagePrompt={msg.imagePrompt}
                      aspectRatio={msg.imageAspectRatio}
                      styleLabel={msg.imageStyleLabel}
                      width={msg.imageWidth}
                      height={msg.imageHeight}
                    />
                  )}

                  {!isStreaming && (msg.content || msg.imageUrl) && (
                    <div className="mt-3 flex items-center gap-1">
                      {msg.content && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          {copiedId === msg.id ? (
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
                      )}

                      <button
                        type="button"
                        onClick={() => onRegenerate(msg.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Regenerate</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};
