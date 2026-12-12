import {
  AIModelPreset,
  AppSettings,
  ImageAspectRatio,
  ImageArtStyle,
  ImageEngineModel,
  ImageGenOptions,
  ProviderId,
} from '../types/chat';

export const MULTILINGUAL_RESPONSE_DIRECTIVE =
  'CRITICAL LANGUAGE RULE: Automatically detect the exact language of the user\'s latest message and reply immediately, naturally, and fluently in that EXACT same language (supporting Bengali/বাংলা, Banglish, English, Hindi, Arabic, Urdu, Spanish, French, German, Portuguese, Russian, Chinese, Japanese, Korean, Turkish, Indonesian, and all 100+ world languages). Never reply in English when the user writes in Bengali or another language unless they explicitly ask for a translation.';

export const DEFAULT_SYSTEM_PROMPT =
  'You are Nira AI, an instant, sharp, and helpful global AI assistant. Always respond immediately and naturally in the exact language of the user\'s message (Bengali, English, Hindi, Arabic, or any world language). Format responses cleanly with Markdown and fenced code blocks with explicit language tags when sharing code. Whenever the user asks to create or design any website, web app, landing page, game, dashboard, tool, form, or visual UI, always output complete, immediately runnable multi-file blocks (```html:index.html, ```css:styles.css, ```js:app.js) using Tailwind CDN so the live right-side Studio Preview renders automatically.';

export const APP_BUILDER_SYSTEM_PROMPT = `You are Nira AI in Multi-File App Builder Mode — an expert frontend engineer and product designer building live, interactive, production-grade web applications.

Rules for every response in App Builder Mode:
1. Structure every web application as a clean multi-file project using explicitly named fenced code blocks:
   - \`\`\`html:index.html (starting with <!DOCTYPE html>, loading Tailwind via <script src="https://cdn.tailwindcss.com"></script>, linking <link rel="stylesheet" href="styles.css" /> and <script src="app.js" defer></script>)
   - \`\`\`css:styles.css (custom animations, typography, glassmorphism, and polish)
   - \`\`\`js:app.js (clean vanilla JavaScript interactive state, filters, forms, calculations, and realistic sample data)
   (You may also add extra files like \`\`\`json:data.json or \`\`\`js:components.js whenever the app benefits from modular structure.)
2. Design with modern typography, generous whitespace, dark/light harmony, responsive mobile + desktop layout, and smooth micro-interactions. Use inline SVG icons instead of external image URLs that might fail to load.
3. Make every button, tab, modal, form, search filter, and interactive state genuinely functional with zero build steps or external broken imports.
4. Keep your explanation concise (1–2 short sentences before or after the code blocks) and write both your explanation and the generated app's visible UI labels in the exact language of the user's request (for example, Bengali if requested in Bengali). When iterating on an existing app, output the updated project files completely so the live preview stays 100% functional.`;

export const DEFAULT_MODEL_ID = 'gemini-auto';

export const DEFAULT_SETTINGS: AppSettings = {
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  customOpenRouterModel: 'meta-llama/llama-3.3-70b-instruct:free',
  smoothStreaming: true,
  thinkingLevel: 'instant',
  temperature: 1.0,
  topP: 0.95,
  maxOutputTokens: 8192,
  stopSequences: '',
  safetyThreshold: 'default',
  useGoogleSearch: false,
  enableCodeExecution: false,
  structuredJsonOutput: false,
  autoOpenPreview: true,
};

export interface SystemInstructionPreset {
  id: string;
  label: string;
  prompt: string;
}

export const SYSTEM_INSTRUCTION_PRESETS: SystemInstructionPreset[] = [
  {
    id: 'default',
    label: 'Default Studio',
    prompt: DEFAULT_SYSTEM_PROMPT,
  },
  {
    id: 'architect',
    label: 'App Engineer',
    prompt:
      'You are a principal full-stack engineer and UI architect. Reply in the user\'s exact language with clean, production-ready code, minimal fluff, strong typography, and complete runnable multi-file web apps whenever building UI.',
  },
  {
    id: 'tutor',
    label: 'Bengali Tutor',
    prompt:
      'তুমি একজন দক্ষ, ধৈর্যশীল ও বন্ধুত্বপূর্ণ শিক্ষক। সহজ বাংলায় ধাপে ধাপে উদাহরণসহ যেকোনো বিষয় বুঝিয়ে বলো এবং প্রয়োজনে পরিষ্কার টেবিল বা কোড দাও।',
  },
  {
    id: 'concise',
    label: 'Ultra Concise',
    prompt:
      'Be direct, accurate, and ultra-concise. Match the user\'s exact language. Use crisp bullet points or runnable code without unnecessary introductions.',
  },
];

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  subtitle: string;
  requiresKey: boolean;
}

export const PROVIDERS: ProviderInfo[] = [
  {
    id: 'gemini',
    name: 'Google Gemini (Free)',
    subtitle: 'Free Gemini 4 Hydrogen, 3.5 Flash Lite & Gemma 3 · Ready instantly',
    requiresKey: false,
  },
  {
    id: 'pollinations',
    name: 'Pollinations Free AI',
    subtitle: '100% Free open-weights models & Flux 4K images · Zero cost',
    requiresKey: false,
  },
  {
    id: 'groq',
    name: 'Groq Free LPU',
    subtitle: 'High-speed free Llama 4, QwQ & DeepSeek R1 · Ready instantly',
    requiresKey: false,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (:free)',
    subtitle: 'Live global directory of verified :free models only · Zero paid models',
    requiresKey: false,
  },
];

export const MODEL_PRESETS: AIModelPreset[] = [
  // =========================================================================
  // Category 1: Flagship & Reasoning (Pre-configured · Instant Free Access)
  // =========================================================================
  {
    id: 'gemini-auto',
    name: 'Auto',
    subtitle: 'Adapts to your needs',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    category: 'flagship',
    apiModel: 'gemini-3.5-flash-lite',
    description: 'Adapts to your needs · Sub-second instant chat + Gemini 4 Hydrogen for apps & coding',
    requiresKey: false,
    capability: 'chat',
    supportsVision: true,
    isAutoAdaptive: true,
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Everyday help',
    subtitle: '4 Hydrogen',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    category: 'flagship',
    apiModel: 'gemini-4-hydrogen',
    description: '4 Hydrogen · Fast everyday help, coding, app builder & multimodal vision',
    requiresKey: false,
    capability: 'chat',
    supportsVision: true,
  },
  {
    id: 'gemini-4-hydrogen-deep',
    name: 'Deeper analysis',
    subtitle: '4 Hydrogen · Deep',
    badgeLabel: 'New',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    category: 'flagship',
    apiModel: 'gemini-4-hydrogen',
    description: '4 Hydrogen Deep Reasoning · Multi-step analysis, STEM & architecture (100% Free)',
    requiresKey: false,
    capability: 'reasoning',
    supportsVision: true,
    defaultThinkingLevel: 'high',
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Google Gemini 3.5 Flash Lite (Instant)',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    category: 'flagship',
    apiModel: 'gemini-3.5-flash-lite',
    description: 'Sub-second ultra-fast global multilingual chat & vision · Instant reply',
    requiresKey: false,
    capability: 'chat',
    supportsVision: true,
  },
  {
    id: 'nira-ultra-r1',
    name: 'DeepSeek R1 Reasoning (Free)',
    provider: 'pollinations',
    providerLabel: 'Pollinations Free AI',
    category: 'flagship',
    apiModel: 'deepseek-r1',
    fallbackApiModel: 'deepseek',
    description: 'Open-weights chain-of-thought reasoning & STEM · 100% Free',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'pollinations-deepseek-v3',
    name: 'DeepSeek V3 Chat (Free)',
    provider: 'pollinations',
    providerLabel: 'Pollinations Free AI',
    category: 'flagship',
    apiModel: 'deepseek',
    fallbackApiModel: 'qwen-coder',
    description: 'Open-weights DeepSeek V3 flagship chat & coding · 100% Free',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'nira-coder-qwen',
    name: 'Qwen 2.5 Coder 32B (Free)',
    provider: 'pollinations',
    providerLabel: 'Pollinations Free AI',
    category: 'flagship',
    apiModel: 'qwen-coder',
    fallbackApiModel: 'deepseek',
    description: 'High-precision open-weights code & App Builder engine · 100% Free',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'nira-vision-fast',
    name: 'Mistral Small 3.1 (Free)',
    provider: 'pollinations',
    providerLabel: 'Pollinations Free AI',
    category: 'flagship',
    apiModel: 'mistral',
    fallbackApiModel: 'llama',
    description: 'Fast open-weights multimodal & chat model · 100% Free',
    requiresKey: false,
    capability: 'chat',
    supportsVision: true,
  },
  {
    id: 'pollinations-llama-instant',
    name: 'Meta Llama 3.3 / 4 (Free)',
    provider: 'pollinations',
    providerLabel: 'Pollinations Free AI',
    category: 'flagship',
    apiModel: 'llama',
    fallbackApiModel: 'mistral',
    description: 'Open-weights Meta Llama general intelligence · 100% Free',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'pollinations-phi-instant',
    name: 'Microsoft Phi-4 (Free)',
    provider: 'pollinations',
    providerLabel: 'Pollinations Free AI',
    category: 'flagship',
    apiModel: 'phi',
    fallbackApiModel: 'llama',
    description: 'Compact open-weights Microsoft reasoning & logic engine · 100% Free',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'pollinations-image',
    name: 'Nira Studio (Flux Realism & Flux Schnell 4K)',
    provider: 'pollinations',
    providerLabel: 'Pollinations Free AI',
    category: 'flagship',
    apiModel: 'flux-realism',
    fallbackApiModel: 'flux',
    description: 'Ultra-HD photorealistic & creative image generator · 100% Free',
    requiresKey: false,
    capability: 'image',
  },

  // =========================================================================
  // Category 2: Global Free & Open-Weights Models (100% Free · No Paid Models)
  // =========================================================================
  {
    id: 'gemma-3-27b',
    name: 'Google Gemma 3 27B (Free)',
    provider: 'gemini',
    providerLabel: 'Google Gemini (Free)',
    category: 'byok',
    apiModel: 'gemma-3-27b-it',
    description: 'Open-weights Google Gemma 3 flagship model · 100% Free',
    requiresKey: false,
    capability: 'chat',
  },

  // High-Speed LPU Models
  {
    id: 'groq-llama-4-maverick',
    name: 'Meta Llama 4 Maverick',
    provider: 'groq',
    providerLabel: 'Groq Engine',
    category: 'byok',
    apiModel: 'meta-llama/llama-4-maverick-17b-128e-instruct',
    fallbackApiModel: 'llama-3.3-70b-versatile',
    description: 'Next-gen Meta Llama 4 MoE · Ready instantly',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'groq-llama-4-scout',
    name: 'Meta Llama 4 Scout',
    provider: 'groq',
    providerLabel: 'Groq Engine',
    category: 'byok',
    apiModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
    fallbackApiModel: 'llama-3.3-70b-versatile',
    description: 'Ultra-fast long-context Llama 4 Scout · Ready instantly',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'groq-deepseek-r1',
    name: 'DeepSeek R1 Distill 70B',
    provider: 'groq',
    providerLabel: 'Groq Engine',
    category: 'byok',
    apiModel: 'deepseek-r1-distill-llama-70b',
    description: 'Step-by-step chain-of-thought reasoning · Ready instantly',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'groq-qwen-qwq',
    name: 'Qwen QwQ 32B Reasoning',
    provider: 'groq',
    providerLabel: 'Groq Engine',
    category: 'byok',
    apiModel: 'qwen-qwq-32b',
    description: 'Alibaba QwQ dedicated reasoning engine · Ready instantly',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'groq-llama-3.3-70b',
    name: 'Llama 3.3 70B Versatile',
    provider: 'groq',
    providerLabel: 'Groq Engine',
    category: 'byok',
    apiModel: 'llama-3.3-70b-versatile',
    description: 'Reliable 70B general-purpose flagship · Ready instantly',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'groq-gemma2-9b',
    name: 'Google Gemma 2 9B',
    provider: 'groq',
    providerLabel: 'Groq Engine',
    category: 'byok',
    apiModel: 'gemma2-9b-it',
    description: 'Instant low-latency Gemma 2 responses · Ready instantly',
    requiresKey: false,
    capability: 'chat',
  },

  // OpenRouter :free Global Frontier Directory (auto-synced live)
  {
    id: 'openrouter-deepseek-r1-0528-free',
    name: 'DeepSeek R1 0528 (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'deepseek/deepseek-r1-0528:free',
    description: 'Upgraded DeepSeek R1 flagship reasoning · Ready instantly',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'openrouter-deepseek-r1-free',
    name: 'DeepSeek R1 (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'deepseek/deepseek-r1:free',
    description: 'Full open-weights frontier reasoning · Ready instantly',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'openrouter-deepseek-v3-free',
    name: 'DeepSeek V3 0324 (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'deepseek/deepseek-chat-v3-0324:free',
    description: 'Flagship DeepSeek V3 coding & chat · Ready instantly',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'openrouter-qwen3-235b-free',
    name: 'Qwen 3 235B A22B (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'qwen/qwen3-235b-a22b:free',
    description: 'Alibaba flagship Qwen 3 MoE reasoning & coding',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'openrouter-gpt-oss-120b-free',
    name: 'OpenAI GPT-OSS 120B (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'openai/gpt-oss-120b:free',
    description: 'OpenAI open-weights 120B frontier reasoning',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'openrouter-gemma-3-27b-free',
    name: 'Google Gemma 3 27B (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'google/gemma-3-27b-it:free',
    description: 'Google Gemma 3 multimodal open model',
    requiresKey: false,
    capability: 'chat',
    supportsVision: true,
  },
  {
    id: 'openrouter-llama-4-free',
    name: 'Meta Llama 4 Maverick (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'meta-llama/llama-4-maverick:free',
    description: 'Meta Llama 4 MoE frontier intelligence',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'openrouter-kimi-k2-free',
    name: 'Moonshot Kimi K2 (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'moonshotai/kimi-k2:free',
    description: 'Moonshot AI 1T MoE agentic & coding specialist',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'openrouter-glm-45-free',
    name: 'Zhipu GLM-4.5 Air (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'z-ai/glm-4.5-air:free',
    description: 'Zhipu AI hybrid reasoning & coding model',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'openrouter-qwen-free',
    name: 'Qwen 2.5 72B (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'qwen/qwen-2.5-72b-instruct:free',
    description: 'Strong multilingual & coding model',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'openrouter-qwen-vl-free',
    name: 'Qwen 2.5 VL 72B Vision (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'qwen/qwen2.5-vl-72b-instruct:free',
    description: 'Multimodal Qwen 2.5 Vision intelligence',
    requiresKey: false,
    capability: 'chat',
    supportsVision: true,
  },
  {
    id: 'openrouter-mistral-free',
    name: 'Mistral Small 3.1 24B (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'mistralai/mistral-small-3.1-24b-instruct:free',
    description: 'Crisp European AI instruction model',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'openrouter-nemotron-free',
    name: 'NVIDIA Nemotron Ultra 253B (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'nvidia/llama-3.1-nemotron-ultra-253b-v1:free',
    description: 'NVIDIA flagship 253B scientific & reasoning model',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'openrouter-phi4-free',
    name: 'Microsoft Phi-4 Reasoning (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'microsoft/phi-4-reasoning:free',
    description: 'Microsoft Phi-4 math & logic reasoning',
    requiresKey: false,
    capability: 'reasoning',
  },
  {
    id: 'openrouter-cohere-free',
    name: 'Cohere Command R+ (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'cohere/command-r-plus-08-2024:free',
    description: 'Enterprise multilingual & RAG specialist',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'openrouter-hermes-free',
    name: 'Nous Hermes 3 405B (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'nousresearch/hermes-3-llama-3.1-405b:free',
    description: 'Frontier 405B open-weights model',
    requiresKey: false,
    capability: 'chat',
  },
  {
    id: 'openrouter-custom-free',
    name: 'Custom OpenRouter (:free)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter (:free)',
    category: 'byok',
    apiModel: 'meta-llama/llama-3.3-70b-instruct:free',
    description: 'Use any :free model slug configured in Settings',
    requiresKey: false,
    capability: 'chat',
    isCustomOpenRouter: true,
  },
];

// Graceful migration map for older or removed paid model IDs saved in LocalStorage
const LEGACY_MODEL_MAP: Record<string, string> = {
  'pollinations-openai': 'gemini-4-hydrogen',
  'nira-pro-openai': 'gemini-4-hydrogen',
  'pollinations-o3-reasoning': 'gemini-4-hydrogen-deep',
  'pollinations-grok-instant': 'pollinations-deepseek-v3',
  'pollinations-searchgpt': 'gemini-4-hydrogen',
  'pollinations-gemini-instant': 'gemini-4-hydrogen',
  'pollinations-deepseek': 'nira-ultra-r1',
  'pollinations-mistral': 'nira-vision-fast',
  'gemini-2.0-flash': 'gemini-4-hydrogen',
  'gemini-2.5-flash': 'gemini-4-hydrogen',
  'gemini-2.5-pro': 'gemini-4-hydrogen-deep',
  'openrouter-gemini-pro-free': 'gemini-4-hydrogen-deep',
};

export function getModelById(id: string, extraModels: AIModelPreset[] = []): AIModelPreset {
  const normalizedId = LEGACY_MODEL_MAP[id] ?? id;
  const fromPresets = MODEL_PRESETS.find((m) => m.id === normalizedId);
  if (fromPresets) return fromPresets;
  const fromExtra = extraModels.find((m) => m.id === normalizedId);
  if (fromExtra) return fromExtra;
  return MODEL_PRESETS.find((m) => m.id === DEFAULT_MODEL_ID) ?? MODEL_PRESETS[0];
}

export function isModelReady(_model: AIModelPreset, _settings?: AppSettings): boolean {
  return true;
}

export interface ModelCapabilityBadge {
  label: string;
  tone: 'reasoning' | 'coding' | 'vision' | 'flagship';
}

export function getModelCapabilityBadge(model: AIModelPreset): ModelCapabilityBadge {
  if (model.capability === 'image') {
    return { label: '4K Vision', tone: 'vision' };
  }
  const haystack = `${model.id} ${model.name} ${model.apiModel}`.toLowerCase();
  if (haystack.includes('coder') || haystack.includes('code') || haystack.includes('qwen')) {
    return { label: 'Coding', tone: 'coding' };
  }
  if (model.capability === 'reasoning' || haystack.includes('r1') || haystack.includes('pro')) {
    return { label: 'Reasoning', tone: 'reasoning' };
  }
  if (model.supportsVision || haystack.includes('vision') || haystack.includes('gemini')) {
    return { label: '4K Vision', tone: 'vision' };
  }
  return { label: 'Flagship', tone: 'flagship' };
}

export type StarterIconKey =
  | 'layout'
  | 'reasoning'
  | 'image'
  | 'code'
  | 'timer'
  | 'kanban'
  | 'chart'
  | 'layers';

export interface StarterPrompt {
  title: string;
  subtitle: string;
  prompt: string;
  icon?: StarterIconKey;
  preferImage?: boolean;
  targetMode?: 'chat' | 'builder' | 'image';
  targetModelId?: string;
}

export const STARTER_PROMPTS: StarterPrompt[] = [
  {
    title: 'Build a SaaS Landing Page',
    subtitle: 'Interactive hero, pricing toggle & live preview',
    prompt:
      'Build a flagship 2026 AI SaaS landing page with a dark midnight-slate hero, glowing electric-blue accents, interactive Monthly/Annual pricing toggle, feature bento grid, and responsive navigation.',
    icon: 'layout',
    targetMode: 'builder',
    targetModelId: 'nira-coder-qwen',
  },
  {
    title: 'Deep Reasoning Solver',
    subtitle: 'Step-by-step logic via Nira Ultra R1',
    prompt:
      'Compare architectural trade-offs for a zero-cost client-first AI SaaS app using LocalStorage, IndexedDB, and static edge hosting. Walk through your reasoning step by step and finish with a crisp comparison table.',
    icon: 'reasoning',
    targetMode: 'chat',
    targetModelId: 'nira-ultra-r1',
  },
  {
    title: 'Generate 4K Product Art',
    subtitle: 'Flux Realism photorealistic studio render',
    prompt:
      'Minimalist matte obsidian and anodized electric-blue spatial headphones resting on honed slate stone, soft studio rim lighting, shallow depth of field, 8k editorial product photography',
    icon: 'image',
    preferImage: true,
    targetMode: 'image',
  },
  {
    title: 'Debug & Optimize Code',
    subtitle: 'Clean TypeScript & SQL performance audit',
    prompt:
      'Explain why a PostgreSQL query joining a 10M-row events table with a users table on a non-indexed timestamp filter is slow, then write the optimized query, composite index definition, and a clean TypeScript repository helper.',
    icon: 'code',
    targetMode: 'chat',
    targetModelId: 'nira-coder-qwen',
  },
];

export const APP_BUILDER_STARTERS: StarterPrompt[] = [
  {
    title: 'Build a SaaS Landing Page',
    subtitle: 'Monthly/annual toggle & comparison grid',
    prompt:
      'Build a high-converting modern SaaS landing & pricing page with a clean hero section, interactive Monthly/Annual billing toggle with live savings math, 3 pricing tiers, feature comparison table, and interactive FAQ accordion.',
    icon: 'layout',
    targetMode: 'builder',
  },
  {
    title: 'Interactive Pomodoro Studio',
    subtitle: 'Focus timer, task queue & session stats',
    prompt:
      'Build a sleek, responsive Pomodoro Focus Studio web app with Focus / Short Break / Long Break modes, animated SVG circular countdown ring, editable task list with completion tracking, and sound chime toggle.',
    icon: 'timer',
    targetMode: 'builder',
  },
  {
    title: 'Kanban Project Board',
    subtitle: 'Add, move & filter tasks across columns',
    prompt:
      'Build an interactive Kanban project board web app with To Do, In Progress, and Done columns, ability to add new tasks with priority tags, move cards across columns, search filter, and summary counters.',
    icon: 'kanban',
    targetMode: 'builder',
  },
  {
    title: 'Personal Expense Tracker',
    subtitle: 'Budget breakdown & interactive category chart',
    prompt:
      'Build a clean Personal Expense Tracker dashboard with add/delete transactions, category filters, live total income/expense/balance cards, and an interactive visual spending breakdown bar chart.',
    icon: 'chart',
    targetMode: 'builder',
  },
];

export interface AspectRatioPreset {
  id: ImageAspectRatio;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
}

export interface ArtStylePreset {
  id: ImageArtStyle;
  label: string;
  promptSuffix: string;
  recommendedEngine: ImageEngineModel;
}

export interface ImageEnginePreset {
  id: ImageEngineModel;
  label: string;
  apiModel: 'flux-realism' | 'flux';
  description: string;
}

export const IMAGE_ENGINE_MODELS: ImageEnginePreset[] = [
  {
    id: 'flux-realism',
    label: 'Flux Realism',
    apiModel: 'flux-realism',
    description: 'Ultra-HD photorealistic camera lighting & textures',
  },
  {
    id: 'flux',
    label: 'Flux Schnell',
    apiModel: 'flux',
    description: 'Crisp artistic, 3D, anime & logo composition · 100% Free',
  },
];

export const IMAGE_ASPECT_RATIOS: AspectRatioPreset[] = [
  { id: '1:1', label: '1:1 Square', shortLabel: '1:1', width: 1024, height: 1024 },
  { id: '16:9', label: '16:9 Landscape', shortLabel: '16:9', width: 1280, height: 720 },
  { id: '9:16', label: '9:16 Portrait', shortLabel: '9:16', width: 720, height: 1280 },
];

export const IMAGE_ART_STYLES: ArtStylePreset[] = [
  {
    id: 'realistic',
    label: 'Realistic',
    promptSuffix:
      'photorealistic, ultra detailed, natural cinematic lighting, sharp focus, 8k editorial photography',
    recommendedEngine: 'flux-realism',
  },
  {
    id: '3d-render',
    label: '3D Render',
    promptSuffix:
      'sleek 3D octane render, tactile studio materials, volumetric soft lighting, ultra-HD CGI',
    recommendedEngine: 'flux',
  },
  {
    id: 'anime',
    label: 'Anime',
    promptSuffix:
      'high-detail anime key visual illustration, crisp linework, vibrant atmospheric lighting, theatrical anime art',
    recommendedEngine: 'flux',
  },
  {
    id: 'logo-design',
    label: 'Logo Design',
    promptSuffix:
      'minimalist modern vector logo design, clean geometric mark, centered on pure solid background, crisp professional branding',
    recommendedEngine: 'flux',
  },
];

export const DEFAULT_IMAGE_GEN_OPTIONS: ImageGenOptions = {
  aspectRatio: '1:1',
  style: 'realistic',
  engine: 'flux-realism',
};

export function getAspectRatioPreset(id: ImageAspectRatio): AspectRatioPreset {
  return IMAGE_ASPECT_RATIOS.find((r) => r.id === id) ?? IMAGE_ASPECT_RATIOS[0];
}

export function getArtStylePreset(id: ImageArtStyle): ArtStylePreset {
  return IMAGE_ART_STYLES.find((s) => s.id === id) ?? IMAGE_ART_STYLES[0];
}

export function getImageEnginePreset(id: ImageEngineModel): ImageEnginePreset {
  return IMAGE_ENGINE_MODELS.find((e) => e.id === id) ?? IMAGE_ENGINE_MODELS[0];
}

export interface ImageStarterPrompt extends StarterPrompt {
  aspectRatio: ImageAspectRatio;
  style: ImageArtStyle;
  engine: ImageEngineModel;
}

export const IMAGE_GEN_STARTERS: ImageStarterPrompt[] = [
  {
    title: 'Nordic Timber Studio',
    subtitle: 'Flux Realism · Realistic · 16:9',
    prompt:
      'Minimalist architectural workspace overlooking misty Nordic mountains at dawn, warm oak desk, ceramic coffee cup, soft window light',
    preferImage: true,
    aspectRatio: '16:9',
    style: 'realistic',
    engine: 'flux-realism',
  },
  {
    title: 'Glass & Ceramic Headphones',
    subtitle: 'Flux Schnell · 3D Render · 1:1',
    prompt:
      'Futuristic minimalist matte white and anodized cobalt wireless headphones floating above a travertine stone pedestal',
    preferImage: true,
    aspectRatio: '1:1',
    style: '3d-render',
    engine: 'flux',
  },
  {
    title: 'Rainy Tokyo Rooftop',
    subtitle: 'Flux Schnell · Anime · 9:16',
    prompt:
      'Quiet rooftop garden overlooking twilight Tokyo skyline after summer rain, glowing train tracks in the distance, drifting clouds',
    preferImage: true,
    aspectRatio: '9:16',
    style: 'anime',
    engine: 'flux',
  },
  {
    title: 'Geometric FinTech Emblem',
    subtitle: 'Flux Schnell · Logo Design · 1:1',
    prompt:
      'Abstract geometric prism arrow emblem in vivid royal blue for a modern technology brand',
    preferImage: true,
    aspectRatio: '1:1',
    style: 'logo-design',
    engine: 'flux',
  },
];
