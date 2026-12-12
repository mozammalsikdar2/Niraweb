import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Languages,
  Layers,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import {
  DEFAULT_MODEL_ID,
  IMAGE_ART_STYLES,
  IMAGE_ASPECT_RATIOS,
  IMAGE_ENGINE_MODELS,
  getArtStylePreset,
} from '../config/models';
import { enhanceUserPrompt, pickSurprisePrompt } from '../config/templates';
import {
  AIModelPreset,
  AppSettings,
  ImageAspectRatio,
  ImageArtStyle,
  ImageEngineModel,
  ImageGenOptions,
  MessageAttachment,
  SpeechLang,
  WorkspaceMode,
} from '../types/chat';
import { FILE_ACCEPT_ATTR, formatFileSize, parseUploadedFiles } from '../utils/fileUpload';
import { detectPromptIntent } from '../utils/intentDetector';
import {
  loadMicPermissionGranted,
  loadSpeechLang,
  saveMicPermissionGranted,
  saveSpeechLang,
} from '../utils/storage';

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionResultItem;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

// Guard so automatic one-time microphone pre-permission only runs once per session
let autoMicWarmupAttempted = false;

interface PromptComposerProps {
  value: string;
  onChange: (value: string) => void;
  attachments: MessageAttachment[];
  onChangeAttachments: (next: MessageAttachment[]) => void;
  onSubmit: () => void;
  onStop: () => void;
  isStreaming: boolean;
  selectedModel: AIModelPreset;
  settings: AppSettings;
  onSelectModel: (modelId: string) => void;
  onOpenSettings: () => void;
  lastTextModelId: string;
  mode: WorkspaceMode;
  onChangeMode: (mode: WorkspaceMode) => void;
  imageOptions: ImageGenOptions;
  onChangeImageOptions: (options: ImageGenOptions) => void;
  autoFocus?: boolean;
  showSurpriseMe?: boolean;
}

export const PromptComposer: React.FC<PromptComposerProps> = ({
  value,
  onChange,
  attachments,
  onChangeAttachments,
  onSubmit,
  onStop,
  isStreaming,
  selectedModel,
  settings,
  onSelectModel,
  onOpenSettings,
  lastTextModelId,
  mode,
  onChangeMode,
  imageOptions,
  onChangeImageOptions,
  autoFocus = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toolsMenuRef = useRef<HTMLDivElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const micPermissionStateRef = useRef<'granted' | 'prompt' | 'denied'>(
    loadMicPermissionGranted() ? 'granted' : 'prompt'
  );
  const userWantedListeningRef = useRef(false);
  const speechLangRef = useRef<SpeechLang>(loadSpeechLang());
  const valueRef = useRef(value);
  valueRef.current = value;

  const [speechLang, setSpeechLang] = useState<SpeechLang>(() => loadSpeechLang());
  speechLangRef.current = speechLang;
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [composerNotice, setComposerNotice] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [preEnhancePrompt, setPreEnhancePrompt] = useState<string | null>(null);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [showImageOptionsInMenu, setShowImageOptionsInMenu] = useState(false);

  const hasImageAttachment = attachments.some((a) => a.kind === 'image');
  const hasDocumentAttachment = attachments.some(
    (a) => a.kind === 'pdf' || a.kind === 'document'
  );
  const detectedIntent = useMemo(
    () => detectPromptIntent(value, hasImageAttachment || hasDocumentAttachment),
    [value, hasImageAttachment, hasDocumentAttachment]
  );

  const effectiveMode: Exclude<WorkspaceMode, 'auto'> =
    mode === 'auto'
      ? selectedModel.capability === 'image' && !value.trim()
        ? 'image'
        : detectedIntent.resolvedMode
      : mode;

  const isImageMode = mode === 'image' || (mode === 'auto' && effectiveMode === 'image');
  const isBuilderMode = mode === 'builder' || (mode === 'auto' && effectiveMode === 'builder');
  const canSend = Boolean(value.trim() || attachments.length > 0);

  // Close popovers on outside click / Escape
  useEffect(() => {
    if (!toolsMenuOpen && !modeMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setToolsMenuOpen(false);
      }
      if (modeMenuRef.current && !modeMenuRef.current.contains(e.target as Node)) {
        setModeMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToolsMenuOpen(false);
        setModeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [toolsMenuOpen, modeMenuOpen]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 210)}px`;
  }, [value]);

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocus]);

  useEffect(() => {
    saveSpeechLang(speechLang);
  }, [speechLang]);

  // Automatically sync & pre-acquire microphone access on app load (or first tap) so mic starts instantly without manual steps
  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    let permStatus: PermissionStatus | null = null;
    let active = true;

    const autoRequestMicOnce = async () => {
      if (autoMicWarmupAttempted || micPermissionStateRef.current === 'granted') return;
      if (!navigator.mediaDevices?.getUserMedia) return;
      autoMicWarmupAttempted = true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
        if (!active) return;
        micPermissionStateRef.current = 'granted';
        saveMicPermissionGranted(true);
      } catch {
        // Silently ignore if browser blocks auto-prompt before user gesture; mic button will trigger synchronously
      }
    };

    const scheduleFirstGestureWarmup = () => {
      const onFirstGesture = () => {
        void autoRequestMicOnce();
      };
      window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
      return () => window.removeEventListener('pointerdown', onFirstGesture);
    };

    let removeGestureListener: (() => void) | null = null;

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((status) => {
          if (!active) return;
          permStatus = status;
          micPermissionStateRef.current = status.state;
          if (status.state === 'granted') {
            saveMicPermissionGranted(true);
            autoMicWarmupAttempted = true;
          } else if (status.state === 'denied') {
            saveMicPermissionGranted(false);
          } else if (status.state === 'prompt') {
            // Automatically acquire mic access immediately, with first-gesture fallback
            void autoRequestMicOnce();
            removeGestureListener = scheduleFirstGestureWarmup();
          }
          status.onchange = () => {
            micPermissionStateRef.current = status.state;
            saveMicPermissionGranted(status.state === 'granted');
          };
        })
        .catch(() => {
          if (!loadMicPermissionGranted()) {
            void autoRequestMicOnce();
            removeGestureListener = scheduleFirstGestureWarmup();
          }
        });
    } else if (!loadMicPermissionGranted()) {
      void autoRequestMicOnce();
      removeGestureListener = scheduleFirstGestureWarmup();
    }

    return () => {
      active = false;
      if (permStatus) permStatus.onchange = null;
      removeGestureListener?.();
    };
  }, []);

  useEffect(() => {
    return () => {
      userWantedListeningRef.current = false;
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = () => {
    userWantedListeningRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    setIsListening(false);
    setInterimTranscript('');
  };

  const getOrCreateRecognition = (Ctor: SpeechRecognitionConstructor): SpeechRecognitionInstance => {
    if (recognitionRef.current) {
      return recognitionRef.current;
    }
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalChunk += transcript;
        } else {
          interimChunk += transcript;
        }
      }

      if (finalChunk.trim()) {
        const current = valueRef.current;
        const separator = current && !/\s$/.test(current) ? ' ' : '';
        onChange(`${current}${separator}${finalChunk.trim()}`);
      }
      setInterimTranscript(interimChunk.trim());
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        userWantedListeningRef.current = false;
        micPermissionStateRef.current = 'denied';
        saveMicPermissionGranted(false);
        setComposerNotice(
          'Microphone permission was denied. Allow microphone access once in your browser settings to use Voice-to-Text.'
        );
        setIsListening(false);
        setInterimTranscript('');
        return;
      }
      if (event.error === 'no-speech' && userWantedListeningRef.current) {
        // Keep listening seamlessly across quiet pauses without closing or re-asking permission
        return;
      }
      if (event.error !== 'aborted') {
        setComposerNotice(`Voice input stopped (${event.error}).`);
      }
      userWantedListeningRef.current = false;
      setIsListening(false);
      setInterimTranscript('');
    };

    recognition.onend = () => {
      // Auto-continue listening on browsers that end recognition after a pause until user taps Stop
      if (userWantedListeningRef.current && recognitionRef.current) {
        try {
          recognitionRef.current.lang = speechLangRef.current;
          recognitionRef.current.start();
          return;
        } catch {
          // Fall through to clean stop if browser refused restart
        }
      }
      setIsListening(false);
      setInterimTranscript('');
    };

    recognitionRef.current = recognition;
    return recognition;
  };

  // Synchronous start preserves the browser's user-gesture token so mic activates instantly with zero extra steps
  const startListening = (langToUse: SpeechLang) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setComposerNotice(
        'Voice-to-Text uses the browser Web Speech API, which is not supported in this browser. Try Chrome or Edge.'
      );
      return;
    }

    setComposerNotice(null);
    const recognition = getOrCreateRecognition(Ctor);
    recognition.lang = langToUse;
    userWantedListeningRef.current = true;

    try {
      setIsListening(true);
      recognition.start();
      micPermissionStateRef.current = 'granted';
      saveMicPermissionGranted(true);
    } catch {
      // If recognition was already active, restart cleanly on the reused instance
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
      window.setTimeout(() => {
        if (!userWantedListeningRef.current) return;
        try {
          recognition.lang = langToUse;
          recognition.start();
        } catch {
          userWantedListeningRef.current = false;
          setComposerNotice('Could not start microphone recording. Please try again.');
          setIsListening(false);
        }
      }, 120);
    }
  };

  const handleToggleVoice = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening(speechLang);
    }
  };

  const handleToggleSpeechLang = () => {
    const nextLang: SpeechLang = speechLang === 'en-US' ? 'bn-BD' : 'en-US';
    setSpeechLang(nextLang);
    speechLangRef.current = nextLang;
    if (isListening) {
      stopListening();
      window.setTimeout(() => startListening(nextLang), 120);
    }
  };

  const processIncomingFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setComposerNotice(null);
    const { attachments: parsed, errors } = await parseUploadedFiles(files);
    if (errors.length > 0) {
      setComposerNotice(errors[0]);
    }
    if (parsed.length > 0) {
      if (mode === 'image') {
        if (selectedModel.capability === 'image') {
          onSelectModel(
            lastTextModelId && lastTextModelId !== 'pollinations-image'
              ? lastTextModelId
              : DEFAULT_MODEL_ID
          );
        }
        onChangeMode('auto');
      }
      onChangeAttachments([...attachments, ...parsed].slice(0, 6));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await processIncomingFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) pastedFiles.push(file);
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault();
      await processIncomingFiles(pastedFiles);
    }
  };

  const handleRemoveAttachment = (id: string) => {
    onChangeAttachments(attachments.filter((a) => a.id !== id));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && canSend) {
        if (isListening) stopListening();
        setPreEnhancePrompt(null);
        onSubmit();
      }
    }
  };

  const handleSendClick = () => {
    if (isListening) stopListening();
    setPreEnhancePrompt(null);
    onSubmit();
  };

  const handleEnhancePrompt = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setPreEnhancePrompt(value);
    onChange(enhanceUserPrompt(trimmed, effectiveMode));
    setToolsMenuOpen(false);
    textareaRef.current?.focus();
  };

  const handleUndoEnhance = () => {
    if (preEnhancePrompt !== null) {
      onChange(preEnhancePrompt);
      setPreEnhancePrompt(null);
      setToolsMenuOpen(false);
      textareaRef.current?.focus();
    }
  };

  const handleSurpriseMe = () => {
    setPreEnhancePrompt(null);
    onChange(pickSurprisePrompt(mode));
    setToolsMenuOpen(false);
    textareaRef.current?.focus();
  };

  const handleSelectMode = (next: WorkspaceMode) => {
    if (next !== 'image' && selectedModel.capability === 'image') {
      onSelectModel(
        lastTextModelId && lastTextModelId !== 'pollinations-image'
          ? lastTextModelId
          : DEFAULT_MODEL_ID
      );
    }
    onChangeMode(next);
    if (next !== 'image') {
      setModeMenuOpen(false);
    }
  };

  const handleAspectChange = (aspectRatio: ImageAspectRatio) => {
    onChangeImageOptions({ ...imageOptions, aspectRatio });
  };

  const handleStyleChange = (style: ImageArtStyle) => {
    const preset = getArtStylePreset(style);
    onChangeImageOptions({
      ...imageOptions,
      style,
      engine: preset.recommendedEngine,
    });
  };

  const handleEngineChange = (engine: ImageEngineModel) => {
    onChangeImageOptions({ ...imageOptions, engine });
  };

  const modeTriggerLabel = useMemo(() => {
    if (mode === 'builder') return 'Build';
    if (mode === 'image') return 'Image';
    if (mode === 'chat') return 'Chat';
    // Auto mode: subtly show detected intent while typing!
    if (value.trim().length >= 3) {
      if (detectedIntent.resolvedMode === 'builder') return 'Auto · Build';
      if (detectedIntent.resolvedMode === 'image') return 'Auto · Image';
    }
    return 'Auto';
  }, [detectedIntent.resolvedMode, mode, value]);

  const placeholder =
    mode === 'image'
      ? 'Describe any 4K image, logo, or artwork to create...'
      : mode === 'builder'
      ? 'Describe a web app, landing page, or tool to build live...'
      : mode === 'chat'
      ? 'Ask Nira AI anything in English or বাংলা...'
      : 'Type anything — build an app, generate a 4K image, or ask a question...';

  return (
    <div className="w-full">
      {composerNotice && (
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/90 px-4 py-2 text-xs text-slate-700 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#111827]/90 dark:text-slate-300">
          <span>{composerNotice}</span>
          <button
            type="button"
            onClick={() => setComposerNotice(null)}
            aria-label="Dismiss notice"
            className="rounded p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Ultra-Clean Minimal Floating Chat Box (Lovable-style, all extra tools hidden inside + and Mode popovers) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          if (e.dataTransfer.files?.length) {
            void processIncomingFiles(e.dataTransfer.files);
          }
        }}
        className={`nira-command-dock relative rounded-[22px] border backdrop-blur-2xl sm:rounded-[28px] ${
          isDragOver
            ? 'border-[#3B82F6] bg-white shadow-xl shadow-[#3B82F6]/15 dark:border-[#06B6D4] dark:bg-[#111827]'
            : 'border-slate-200/90 bg-white/96 dark:border-white/[0.1] dark:bg-[#101829]/92'
        }`}
      >
        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={FILE_ACCEPT_ATTR}
          onChange={handleFileChange}
          className="hidden"
          aria-hidden="true"
        />

        {/* Attached Files & Images Preview Strip (only shown when files attached) */}
        {attachments.length > 0 && (
          <div className="px-4 pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {attachments.map((att) =>
                att.kind === 'image' && att.dataUrl ? (
                  <div
                    key={att.id}
                    className="group relative flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/90 p-1.5 pr-7 dark:border-white/[0.08] dark:bg-[#0B101D]/90"
                  >
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 rounded-xl object-cover"
                    />
                    <div className="min-w-0 max-w-[140px]">
                      <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                        {att.name}
                      </div>
                      <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                        Gemini 4 Vision
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="absolute top-1.5 right-1.5 rounded-md p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-slate-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="relative flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/90 py-1.5 pr-7 pl-2.5 dark:border-white/[0.08] dark:bg-[#0B101D]/90"
                  >
                    {att.kind === 'pdf' ? (
                      <FileText className="h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
                    ) : att.kind === 'document' ? (
                      <FileText className="h-4 w-4 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
                    ) : (
                      <FileCode2 className="h-4 w-4 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
                    )}
                    <div className="min-w-0 max-w-[175px]">
                      <div className="truncate font-mono text-[11.5px] font-medium text-slate-900 dark:text-slate-100">
                        {att.name}
                      </div>
                      <div className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                        {att.metaLabel ? `${att.metaLabel} · ${formatFileSize(att.size)}` : formatFileSize(att.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="absolute top-1.5 right-1.5 rounded-md p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-slate-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {/* Live Voice-to-Text Listening Banner (only visible when recording) */}
        {isListening && (
          <div className="mx-4 mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200/90 bg-red-50/85 px-3.5 py-2 text-xs text-red-900 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200">
            <div className="flex min-w-0 items-center gap-2">
              <Mic className="h-3.5 w-3.5 shrink-0 animate-pulse text-red-600 dark:text-red-400" />
              <span className="font-medium whitespace-nowrap">
                {speechLang === 'bn-BD' ? 'শুনছি (বাংলা)…' : 'Listening (English)…'}
              </span>
              {interimTranscript && (
                <span className="truncate italic text-red-800/80 dark:text-red-200/80">
                  &ldquo;{interimTranscript}&rdquo;
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={stopListening}
              className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-red-700 whitespace-nowrap"
            >
              Stop
            </button>
          </div>
        )}

        {/* Clean Spacious Prompt Input */}
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={placeholder}
          aria-label="Prompt input"
          className="max-h-[210px] min-h-[56px] w-full resize-none bg-transparent px-3.5 pt-3.5 pb-1.5 text-[13.5px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none sm:min-h-[64px] sm:px-5 sm:pt-4 sm:pb-2 sm:text-[15px] dark:text-slate-100 dark:placeholder:text-slate-500"
        />

        {/* Minimal Bottom Rail: ONLY "+" on Left, and "Auto/Build ▾  🎤  ↑" on Right */}
        <div className="flex items-center justify-between gap-1 px-2.5 pb-2.5 pt-0.5 sm:gap-2 sm:px-3.5 sm:pb-3">
          {/* Bottom-Left: Clean "+" Button with Hidden Functions Popover */}
          <div ref={toolsMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setModeMenuOpen(false);
                setToolsMenuOpen((prev) => !prev);
              }}
              aria-label="Tools, uploads and hidden functions"
              aria-expanded={toolsMenuOpen}
              title="Tools, file upload, prompt enhance & image options"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#3B82F6] ${
                toolsMenuOpen
                  ? 'bg-slate-200/90 text-slate-950 dark:bg-white/[0.12] dark:text-white'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white'
              }`}
            >
              <Plus className={`h-5 w-5 transition-transform duration-150 ${toolsMenuOpen ? 'rotate-45' : ''}`} />
            </button>

            {toolsMenuOpen && (
              <div
                role="menu"
                aria-label="Hidden workspace tools"
                className="absolute bottom-full left-0 z-50 mb-2.5 w-72 overflow-hidden rounded-2xl border border-slate-200/95 bg-white/98 p-1.5 shadow-2xl shadow-slate-900/15 backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#10182B]/98 dark:shadow-black/60"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setToolsMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
                >
                  <Paperclip className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />
                  <div className="min-w-0">
                    <div>Upload PDF, DOCX, code or image</div>
                    <div className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                      .pdf, .docx, .pptx, .csv, code or Vision image
                    </div>
                  </div>
                </button>

                {preEnhancePrompt !== null && value.trim().length > 0 ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleUndoEnhance}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
                  >
                    <RotateCcw className="h-4 w-4 text-slate-500" />
                    <span>Undo prompt enhancement</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={value.trim().length < 3}
                    onClick={handleEnhancePrompt}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-45 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
                  >
                    <Wand2 className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />
                    <span>Enhance prompt</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSurpriseMe}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
                >
                  <Sparkles className="h-4 w-4 text-[#06B6D4]" />
                  <span>Surprise me with an idea</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleToggleSpeechLang}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Languages className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                    <span>Voice language</span>
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-white/[0.08] dark:text-slate-200">
                    {speechLang === 'bn-BD' ? 'বাংলা' : 'EN'}
                  </span>
                </button>

                <div className="my-1 border-t border-slate-200/80 dark:border-white/[0.08]" />

                {/* Collapsible 4K Image Studio Controls inside + menu */}
                <button
                  type="button"
                  onClick={() => setShowImageOptionsInMenu((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <SlidersHorizontal className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                    <span>4K Image options</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {imageOptions.aspectRatio} · {getArtStylePreset(imageOptions.style).label}
                  </span>
                </button>

                {showImageOptionsInMenu && (
                  <div className="mt-1 space-y-2 rounded-xl bg-slate-50 p-2.5 dark:bg-[#090F1E]">
                    <div>
                      <div className="mb-1 text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                        Engine
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {IMAGE_ENGINE_MODELS.map((eng) => (
                          <button
                            key={eng.id}
                            type="button"
                            onClick={() => handleEngineChange(eng.id)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                              imageOptions.engine === eng.id
                                ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white'
                                : 'bg-white text-slate-600 hover:text-slate-950 dark:bg-[#131D33] dark:text-slate-300'
                            }`}
                          >
                            {eng.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                        Aspect Ratio
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {IMAGE_ASPECT_RATIOS.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => handleAspectChange(r.id)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                              imageOptions.aspectRatio === r.id
                                ? 'bg-[#3B82F6] text-white'
                                : 'bg-white text-slate-600 hover:text-slate-950 dark:bg-[#131D33] dark:text-slate-300'
                            }`}
                          >
                            {r.shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                        Art Style
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {IMAGE_ART_STYLES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleStyleChange(st.id)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                              imageOptions.style === st.id
                                ? 'bg-[#3B82F6] text-white'
                                : 'bg-white text-slate-600 hover:text-slate-950 dark:bg-[#131D33] dark:text-slate-300'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setToolsMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="mt-0.5 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:hover:text-white"
                >
                  <Settings className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  <span>Workspace settings</span>
                </button>
              </div>
            )}
          </div>

          {/* Bottom-Right: Compact Mode Dropdown ("Auto ▾" / "Build ▾") + Minimal Mic + Send/Stop */}
          <div className="flex shrink-0 items-center gap-1.5">
            <div ref={modeMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setToolsMenuOpen(false);
                  setModeMenuOpen((prev) => !prev);
                }}
                aria-haspopup="menu"
                aria-expanded={modeMenuOpen}
                title="Choose Auto smart-create, App Builder, HD Image, or Chat mode"
                className="inline-flex h-8.5 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:text-slate-200 dark:hover:bg-white/[0.08] dark:hover:text-white whitespace-nowrap"
              >
                <span>{modeTriggerLabel}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
                    modeMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {modeMenuOpen && (
                <div
                  role="menu"
                  aria-label="Select creation mode"
                  className="absolute right-0 bottom-full z-50 mb-2.5 w-64 overflow-hidden rounded-2xl border border-slate-200/95 bg-white/98 p-1.5 shadow-2xl shadow-slate-900/15 backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#10182B]/98 dark:shadow-black/60"
                >
                  {[
                    {
                      id: 'auto' as WorkspaceMode,
                      label: 'Auto (Smart Create)',
                      desc: 'Detects apps, images & chat as you type',
                      icon: <Sparkles className="h-4 w-4 text-[#3B82F6] dark:text-[#38BDF8]" />,
                    },
                    {
                      id: 'builder' as WorkspaceMode,
                      label: 'Build (App Builder)',
                      desc: 'Live responsive HTML/Tailwind/JS app',
                      icon: <Layers className="h-4 w-4 text-indigo-500" />,
                    },
                    {
                      id: 'image' as WorkspaceMode,
                      label: 'Image (Flux 4K)',
                      desc: 'Ultra-HD photorealistic & logo generator',
                      icon: <ImageIcon className="h-4 w-4 text-[#06B6D4]" />,
                    },
                    {
                      id: 'chat' as WorkspaceMode,
                      label: 'Chat & Reasoning',
                      desc: 'Answers, coding & deep analysis',
                      icon: <MessageSquare className="h-4 w-4 text-slate-500 dark:text-slate-400" />,
                    },
                  ].map((opt) => {
                    const active = mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectMode(opt.id)}
                        className={`flex w-full items-start justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
                          active
                            ? 'bg-slate-100 text-slate-950 dark:bg-white/[0.09] dark:text-white'
                            : 'text-slate-700 hover:bg-slate-100/70 dark:text-slate-200 dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 shrink-0">{opt.icon}</span>
                          <div>
                            <div className="text-xs font-semibold">{opt.label}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {opt.desc}
                            </div>
                          </div>
                        </div>
                        {active && (
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B82F6] dark:text-[#38BDF8]" />
                        )}
                      </button>
                    );
                  })}

                  {/* Quick Ratio/Style row inside Mode Popover when Image is selected */}
                  {mode === 'image' && (
                    <div className="mt-1.5 border-t border-slate-200/80 px-2 pt-2 pb-1 dark:border-white/[0.08]">
                      <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                        <span>Ratio &amp; Style</span>
                        <span>{imageOptions.engine === 'flux-realism' ? 'Flux Realism' : 'Flux Schnell'}</span>
                      </div>
                      <div className="mb-1.5 grid grid-cols-3 gap-1">
                        {IMAGE_ASPECT_RATIOS.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => handleAspectChange(r.id)}
                            className={`rounded-lg py-1 text-[11px] font-medium ${
                              imageOptions.aspectRatio === r.id
                                ? 'bg-[#3B82F6] text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300'
                            }`}
                          >
                            {r.shortLabel}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {IMAGE_ART_STYLES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleStyleChange(st.id)}
                            className={`rounded-lg py-1 text-[11px] font-medium ${
                              imageOptions.style === st.id
                                ? 'bg-[#3B82F6] text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Clean Minimal Microphone Button */}
            <button
              type="button"
              onClick={handleToggleVoice}
              aria-label={
                isListening
                  ? 'Stop voice input'
                  : `Voice input (${speechLang === 'bn-BD' ? 'Bengali' : 'English'})`
              }
              title={`Voice-to-Text (${speechLang === 'bn-BD' ? 'বাংলা' : 'EN'}) — switch language in + menu`}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#3B82F6] ${
                isListening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            {/* Stop or Send Arrow (crisp circle, only emphasized when ready to submit) */}
            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                className="inline-flex h-8.5 items-center gap-1.5 rounded-full bg-slate-900 px-3 text-xs font-medium text-white transition-all hover:bg-slate-700 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white whitespace-nowrap"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : canSend ? (
              <button
                type="button"
                onClick={handleSendClick}
                aria-label={
                  isImageMode
                    ? 'Generate 4K HD image'
                    : isBuilderMode
                    ? 'Build live app'
                    : 'Send message'
                }
                className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-md shadow-[#3B82F6]/25 transition-all duration-150 hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
              >
                <ArrowUp className="h-4 w-4 stroke-[2.25]" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
