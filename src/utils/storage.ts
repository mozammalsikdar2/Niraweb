import { DEFAULT_MODEL_ID, DEFAULT_SETTINGS } from '../config/models';
import {
  AppSettings,
  ChatSession,
  GeminiThinkingLevel,
  OpenRouterFreeCache,
  SafetyThresholdLevel,
  SavedAppRecord,
  SpeechLang,
  ThemeMode,
} from '../types/chat';

const STORAGE_KEYS = {
  CHATS: 'nira_chats_v1',
  SAVED_APPS: 'nira_saved_apps_v1',
  SETTINGS: 'nira_settings_v1',
  MODEL: 'nira_selected_model_v1',
  THEME: 'nira_theme',
  SIDEBAR: 'nira_sidebar_open',
  SPEECH_LANG: 'nira_speech_lang_v1',
  MIC_GRANTED: 'nira_mic_granted_v1',
  OPENROUTER_FREE_MODELS: 'nira_openrouter_free_models_v1',
  MODEL_V4_MIGRATED: 'nira_default_model_v4_migrated',
} as const;

export function loadOpenRouterFreeCache(): OpenRouterFreeCache | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.OPENROUTER_FREE_MODELS);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OpenRouterFreeCache;
    if (!Array.isArray(parsed?.models)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveOpenRouterFreeCache(cache: OpenRouterFreeCache): void {
  try {
    localStorage.setItem(STORAGE_KEYS.OPENROUTER_FREE_MODELS, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadChats(): ChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CHATS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveChats(chats: ChatSession[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CHATS, JSON.stringify(chats));
  } catch {
    // Fallback if large image base64 payloads exceed quota: strip heavy image dataUrls so text history always persists
    try {
      const compactChats = chats.map((chat) => ({
        ...chat,
        messages: chat.messages.map((msg) => ({
          ...msg,
          attachments: msg.attachments?.map((att) =>
            att.kind === 'image' || att.kind === 'pdf' ? { ...att, dataUrl: undefined } : att
          ),
        })),
      }));
      localStorage.setItem(STORAGE_KEYS.CHATS, JSON.stringify(compactChats));
    } catch {
      // Ignore if storage is completely unavailable
    }
  }
}

export function loadSavedApps(): SavedAppRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SAVED_APPS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveSavedApps(apps: SavedAppRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SAVED_APPS, JSON.stringify(apps));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

const VALID_THINKING_LEVELS: ReadonlySet<string> = new Set([
  'instant',
  'low',
  'medium',
  'high',
  'xhigh',
]);

const VALID_SAFETY_THRESHOLDS: ReadonlySet<string> = new Set([
  'default',
  'strict',
  'relaxed',
]);

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    const parsedThinking: GeminiThinkingLevel =
      typeof parsed?.thinkingLevel === 'string' && VALID_THINKING_LEVELS.has(parsed.thinkingLevel)
        ? (parsed.thinkingLevel as GeminiThinkingLevel)
        : DEFAULT_SETTINGS.thinkingLevel;
    const parsedSafety: SafetyThresholdLevel =
      typeof parsed?.safetyThreshold === 'string' &&
      VALID_SAFETY_THRESHOLDS.has(parsed.safetyThreshold)
        ? (parsed.safetyThreshold as SafetyThresholdLevel)
        : DEFAULT_SETTINGS.safetyThreshold;

    return {
      systemPrompt:
        typeof parsed?.systemPrompt === 'string'
          ? parsed.systemPrompt
          : DEFAULT_SETTINGS.systemPrompt,
      customOpenRouterModel:
        typeof parsed?.customOpenRouterModel === 'string'
          ? parsed.customOpenRouterModel
          : DEFAULT_SETTINGS.customOpenRouterModel,
      smoothStreaming:
        typeof parsed?.smoothStreaming === 'boolean'
          ? parsed.smoothStreaming
          : DEFAULT_SETTINGS.smoothStreaming,
      thinkingLevel: parsedThinking,
      temperature: clampNumber(parsed?.temperature, 0, 2, DEFAULT_SETTINGS.temperature),
      topP: clampNumber(parsed?.topP, 0, 1, DEFAULT_SETTINGS.topP),
      maxOutputTokens: Math.round(
        clampNumber(parsed?.maxOutputTokens, 512, 65536, DEFAULT_SETTINGS.maxOutputTokens)
      ),
      stopSequences:
        typeof parsed?.stopSequences === 'string'
          ? parsed.stopSequences
          : DEFAULT_SETTINGS.stopSequences,
      safetyThreshold: parsedSafety,
      useGoogleSearch:
        typeof parsed?.useGoogleSearch === 'boolean'
          ? parsed.useGoogleSearch
          : DEFAULT_SETTINGS.useGoogleSearch,
      enableCodeExecution:
        typeof parsed?.enableCodeExecution === 'boolean'
          ? parsed.enableCodeExecution
          : DEFAULT_SETTINGS.enableCodeExecution,
      structuredJsonOutput:
        typeof parsed?.structuredJsonOutput === 'boolean'
          ? parsed.structuredJsonOutput
          : DEFAULT_SETTINGS.structuredJsonOutput,
      autoOpenPreview:
        typeof parsed?.autoOpenPreview === 'boolean'
          ? parsed.autoOpenPreview
          : DEFAULT_SETTINGS.autoOpenPreview,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadSelectedModelId(): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.MODEL);
    const migrated = localStorage.getItem(STORAGE_KEYS.MODEL_V4_MIGRATED);
    if (!migrated) {
      localStorage.setItem(STORAGE_KEYS.MODEL_V4_MIGRATED, '1');
      if (
        !stored ||
        stored === 'nira-pro-openai' ||
        stored === 'pollinations-openai' ||
        stored === 'gemini-4-hydrogen' ||
        stored === 'gemini-3.5-flash-lite'
      ) {
        localStorage.setItem(STORAGE_KEYS.MODEL, DEFAULT_MODEL_ID);
        return DEFAULT_MODEL_ID;
      }
    }
    return stored || DEFAULT_MODEL_ID;
  } catch {
    return DEFAULT_MODEL_ID;
  }
}

export function saveSelectedModelId(modelId: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.MODEL, modelId);
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.THEME);
    if (stored === 'dark' || stored === 'light') return stored;
    return 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // Ignore
  }
}

export function loadSidebarOpen(): boolean {
  // Always open the left 3-line menu sidebar by default whenever anyone opens the page;
  // users can collapse it inside anytime by clicking the 3-line menu button.
  return true;
}

export function saveSidebarOpen(open: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SIDEBAR, String(open));
  } catch {
    // Ignore
  }
}

export function loadSpeechLang(): SpeechLang {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.SPEECH_LANG);
    if (stored === 'bn-BD' || stored === 'en-US') return stored;
    return 'en-US';
  } catch {
    return 'en-US';
  }
}

export function saveSpeechLang(lang: SpeechLang): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SPEECH_LANG, lang);
  } catch {
    // Ignore
  }
}

export function loadMicPermissionGranted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.MIC_GRANTED) === 'true';
  } catch {
    return false;
  }
}

export function saveMicPermissionGranted(granted: boolean): void {
  try {
    if (granted) {
      localStorage.setItem(STORAGE_KEYS.MIC_GRANTED, 'true');
    } else {
      localStorage.removeItem(STORAGE_KEYS.MIC_GRANTED);
    }
  } catch {
    // Ignore
  }
}
