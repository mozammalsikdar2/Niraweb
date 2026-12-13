export type ProviderId = 'pollinations' | 'gemini' | 'groq' | 'openrouter';

export type ModelCapability = 'chat' | 'reasoning' | 'image';

export type ModelCategory = 'flagship' | 'byok';

export type GeminiThinkingLevel = 'instant' | 'low' | 'medium' | 'high' | 'xhigh';

export interface AIModelPreset {
  id: string;
  name: string;
  subtitle?: string;
  badgeLabel?: string;
  provider: ProviderId;
  providerLabel: string;
  category: ModelCategory;
  apiModel: string;
  fallbackApiModel?: string;
  description: string;
  requiresKey: boolean;
  capability: ModelCapability;
  supportsVision?: boolean;
  isCustomOpenRouter?: boolean;
  isLiveOpenRouter?: boolean;
  isAutoAdaptive?: boolean;
  defaultThinkingLevel?: GeminiThinkingLevel;
}

export interface OpenRouterFreeModel {
  id: string;
  name: string;
  description?: string;
  contextLength?: number;
  created?: number;
}

export interface OpenRouterFreeCache {
  models: OpenRouterFreeModel[];
  fetchedAt: number;
}

export type SafetyThresholdLevel = 'default' | 'strict' | 'relaxed';

export interface AppSettings {
  systemPrompt: string;
  customOpenRouterModel: string;
  smoothStreaming: boolean;
  thinkingLevel: GeminiThinkingLevel;
  temperature: number;
  topP: number;
  maxOutputTokens: number;
  stopSequences: string;
  safetyThreshold: SafetyThresholdLevel;
  useGoogleSearch: boolean;
  enableCodeExecution: boolean;
  structuredJsonOutput: boolean;
  autoOpenPreview: boolean;
}

export type ImageAspectRatio = '1:1' | '16:9' | '9:16';

export type ImageArtStyle = 'realistic' | '3d-render' | 'anime' | 'logo-design';

export type ImageEngineModel = 'flux-realism' | 'flux';

export interface ImageGenOptions {
  aspectRatio: ImageAspectRatio;
  style: ImageArtStyle;
  engine: ImageEngineModel;
}

export type SpeechLang = 'en-US' | 'bn-BD';

export interface MessageAttachment {
  id: string;
  kind: 'text' | 'image' | 'pdf' | 'document';
  name: string;
  size: number;
  mimeType: string;
  textContent?: string;
  dataUrl?: string;
  metaLabel?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: MessageAttachment[];
  imageUrl?: string;
  imagePrompt?: string;
  imageAspectRatio?: ImageAspectRatio;
  imageStyleLabel?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageLoading?: boolean;
  modelId?: string;
  modelName?: string;
  providerLabel?: string;
  createdAt: number;
  error?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  modelId: string;
  createdAt: number;
  updatedAt: number;
}

export type ThemeMode = 'light' | 'dark';

export type WorkspaceMode = 'auto' | 'chat' | 'builder' | 'image';

export type WorkspaceView = 'workspace' | 'apps' | 'gallery' | 'dashboard' | 'docs' | 'admin';

export interface ProjectFile {
  path: string;
  language: string;
  content: string;
}

export interface ArtifactData {
  id: string;
  messageId: string;
  title: string;
  html: string;
  files: ProjectFile[];
  language: string;
  isComplete: boolean;
  publishedSlug?: string;
}

export interface SavedAppRecord {
  id: string;
  chatId: string;
  messageId: string;
  title: string;
  html: string;
  files?: ProjectFile[];
  publishedSlug?: string;
  updatedAt: number;
}

export interface PublishedAppRecord {
  id: string;
  ownerId: string;
  authorName: string;
  title: string;
  description: string;
  html: string;
  files: ProjectFile[];
  createdAt: number;
  updatedAt: number;
}

export interface CloudUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}
