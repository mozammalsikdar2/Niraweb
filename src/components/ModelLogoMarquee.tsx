import React, { useId } from 'react';
import { AIModelPreset } from '../types/chat';

export type BrandKey =
  | 'openai'
  | 'deepseek'
  | 'gemini'
  | 'gemma'
  | 'llama'
  | 'qwen'
  | 'mistral'
  | 'flux'
  | 'microsoft'
  | 'xai'
  | 'kimi'
  | 'glm'
  | 'nvidia'
  | 'cohere'
  | 'nous'
  | 'searchgpt'
  | 'groq'
  | 'openrouter';

export interface MarqueeModelItem {
  id: string;
  label: string;
  brand: BrandKey;
  modelId: string;
  instantFree: boolean;
}

export const MARQUEE_MODELS: MarqueeModelItem[] = [
  { id: 'mq-gemini', label: 'Gemini 4 Hydrogen', brand: 'gemini', modelId: 'gemini-4-hydrogen', instantFree: true },
  { id: 'mq-gemini-lite', label: 'Gemini 3.5 Lite', brand: 'gemini', modelId: 'gemini-3.5-flash-lite', instantFree: true },
  { id: 'mq-deepseek', label: 'DeepSeek R1', brand: 'deepseek', modelId: 'nira-ultra-r1', instantFree: true },
  { id: 'mq-deepseek-v3', label: 'DeepSeek V3', brand: 'deepseek', modelId: 'pollinations-deepseek-v3', instantFree: true },
  { id: 'mq-qwen3', label: 'Qwen 3 235B', brand: 'qwen', modelId: 'openrouter-qwen3-235b-free', instantFree: true },
  { id: 'mq-qwen-coder', label: 'Qwen 2.5 Coder', brand: 'qwen', modelId: 'nira-coder-qwen', instantFree: true },
  { id: 'mq-llama', label: 'Meta Llama 4', brand: 'llama', modelId: 'pollinations-llama-instant', instantFree: true },
  { id: 'mq-mistral', label: 'Mistral Small 3.1', brand: 'mistral', modelId: 'nira-vision-fast', instantFree: true },
  { id: 'mq-flux', label: 'Flux 4K Free', brand: 'flux', modelId: 'pollinations-image', instantFree: true },
  { id: 'mq-phi', label: 'Microsoft Phi-4', brand: 'microsoft', modelId: 'pollinations-phi-instant', instantFree: true },
  { id: 'mq-gpt-oss', label: 'GPT-OSS 120B', brand: 'openai', modelId: 'openrouter-gpt-oss-120b-free', instantFree: true },
  { id: 'mq-gemma', label: 'Google Gemma 3', brand: 'gemma', modelId: 'gemma-3-27b', instantFree: true },
  { id: 'mq-kimi', label: 'Moonshot Kimi K2', brand: 'kimi', modelId: 'openrouter-kimi-k2-free', instantFree: true },
  { id: 'mq-glm', label: 'Zhipu GLM-4.5', brand: 'glm', modelId: 'openrouter-glm-45-free', instantFree: true },
  { id: 'mq-groq', label: 'Groq Llama 4', brand: 'groq', modelId: 'groq-llama-4-maverick', instantFree: true },
  { id: 'mq-nvidia', label: 'NVIDIA Nemotron', brand: 'nvidia', modelId: 'openrouter-nemotron-free', instantFree: true },
  { id: 'mq-cohere', label: 'Cohere Command R+', brand: 'cohere', modelId: 'openrouter-cohere-free', instantFree: true },
  { id: 'mq-nous', label: 'Nous Hermes 3', brand: 'nous', modelId: 'openrouter-hermes-free', instantFree: true },
  { id: 'mq-openrouter', label: 'OpenRouter :free', brand: 'openrouter', modelId: 'openrouter-qwen3-235b-free', instantFree: true },
];

export function inferBrandKey(model: Pick<AIModelPreset, 'id' | 'name' | 'apiModel' | 'provider' | 'capability'>): BrandKey {
  if (model.capability === 'image') return 'flux';
  const hay = `${model.id} ${model.name} ${model.apiModel}`.toLowerCase();
  if (hay.includes('searchgpt')) return 'searchgpt';
  if (hay.includes('deepseek')) return 'deepseek';
  if (hay.includes('gemini')) return 'gemini';
  if (hay.includes('gemma')) return 'gemma';
  if (hay.includes('qwen') || hay.includes('qwq')) return 'qwen';
  if (hay.includes('grok') || hay.includes('x-ai')) return 'xai';
  if (hay.includes('kimi') || hay.includes('moonshot')) return 'kimi';
  if (hay.includes('glm') || hay.includes('z-ai')) return 'glm';
  if (hay.includes('mistral')) return 'mistral';
  if (hay.includes('nemotron') || hay.includes('nvidia')) return 'nvidia';
  if (hay.includes('phi') || hay.includes('microsoft')) return 'microsoft';
  if (hay.includes('cohere') || hay.includes('command-r')) return 'cohere';
  if (hay.includes('hermes') || hay.includes('nous')) return 'nous';
  if (hay.includes('openai') || hay.includes('gpt') || hay.includes('o3')) return 'openai';
  if (hay.includes('llama')) return model.provider === 'groq' ? 'groq' : 'llama';
  if (model.provider === 'groq') return 'groq';
  if (model.provider === 'gemini') return 'gemini';
  return 'openrouter';
}

export const ModelBrandIcon: React.FC<{ brand: BrandKey; className?: string }> = ({
  brand,
  className = 'h-4 w-4 shrink-0',
}) => {
  const uid = useId();
  const geminiGradId = `nira-gem-${uid}`;

  switch (brand) {
    case 'openai':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" stroke="#10A37F" strokeWidth="1.8" />
          <path
            d="M12 6.2v11.6M7 9.1l10 5.8M17 9.1l-10 5.8"
            stroke="#10A37F"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'deepseek':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M4.5 13.5C4.5 9.2 8 6 12.4 6c3.8 0 6.8 2.4 7.1 5.8.2 2.4-1.2 4.9-4.1 5.7-2.6.7-5.6.3-7.6-.8-1.5-.8-3.3-1.6-3.3-3.2Z"
            fill="#4D6BFE"
          />
          <circle cx="14.2" cy="10.8" r="1.3" fill="#FFFFFF" />
        </svg>
      );
    case 'gemini':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={geminiGradId} x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
              <stop stopColor="#4285F4" />
              <stop offset="0.55" stopColor="#8B5CF6" />
              <stop offset="1" stopColor="#06B6D4" />
            </linearGradient>
          </defs>
          <path
            d="M12 2.5c1.3 5.2 4.3 8.2 9.5 9.5-5.2 1.3-8.2 4.3-9.5 9.5-1.3-5.2-4.3-8.2-9.5-9.5 5.2-1.3 8.2-4.3 9.5-9.5Z"
            fill={`url(#${geminiGradId})`}
          />
        </svg>
      );
    case 'gemma':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M12 3 20 9.5 12 21 4 9.5 12 3Z"
            stroke="#3B82F6"
            strokeWidth="1.9"
            fill="#3B82F6"
            fillOpacity="0.16"
            strokeLinejoin="round"
          />
          <path d="M4.5 9.5h15M12 3l-3 6.5L12 21l3-11.5L12 3Z" stroke="#60A5FA" strokeWidth="1.3" />
        </svg>
      );
    case 'llama':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M5.2 14.8c-1.8 0-2.7-1.6-2.2-3.5.6-2.3 2.5-4.3 4.5-4.3 1.7 0 2.9 1.3 4.5 3.8 1.6-2.5 2.8-3.8 4.5-3.8 2 0 3.9 2 4.5 4.3.5 1.9-.4 3.5-2.2 3.5-1.7 0-3-1.4-4.8-4.2-1.8 2.8-3.1 4.2-4.8 4.2-1.5 0-2.5-.6-4 0Z"
            stroke="#0668E1"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'qwen':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <polygon
            points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5"
            stroke="#6366F1"
            strokeWidth="1.9"
            fill="#6366F1"
            fillOpacity="0.16"
          />
          <circle cx="12" cy="12" r="3.2" fill="#6366F1" />
        </svg>
      );
    case 'xai':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M5 19 19 5M7.5 6.5l4.2 5.4M12.5 12.8l4.5 5.2"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="17.5" cy="6.5" r="1.6" fill="#06B6D4" />
        </svg>
      );
    case 'kimi':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M15.8 4.5a7.8 7.8 0 1 0 3.7 13.8A6.5 6.5 0 0 1 15.8 4.5Z"
            fill="#2563EB"
          />
          <circle cx="17.5" cy="7.5" r="1.7" fill="#38BDF8" />
        </svg>
      );
    case 'glm':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="4.5" stroke="#0EA5E9" strokeWidth="1.9" fill="#0EA5E9" fillOpacity="0.12" />
          <path d="M8.5 8.5h7l-7 7h7" stroke="#0EA5E9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'mistral':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="4" y="5" width="4" height="3.5" fill="#F97316" />
          <rect x="16" y="5" width="4" height="3.5" fill="#F97316" />
          <rect x="4" y="9.5" width="7" height="3.5" fill="#FB923C" />
          <rect x="13" y="9.5" width="7" height="3.5" fill="#FB923C" />
          <rect x="4" y="14" width="4" height="5" fill="#EA580C" />
          <rect x="10" y="14" width="4" height="5" fill="#F59E0B" />
          <rect x="16" y="14" width="4" height="5" fill="#EA580C" />
        </svg>
      );
    case 'flux':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M12 3.2 20.5 19H3.5L12 3.2Z"
            stroke="#06B6D4"
            strokeWidth="1.9"
            fill="#06B6D4"
            fillOpacity="0.16"
            strokeLinejoin="round"
          />
          <path d="M12 9.5 16 17H8l4-7.5Z" fill="#06B6D4" />
        </svg>
      );
    case 'microsoft':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="4" y="4" width="7.2" height="7.2" rx="1" fill="#F25022" />
          <rect x="12.8" y="4" width="7.2" height="7.2" rx="1" fill="#7FBA00" />
          <rect x="4" y="12.8" width="7.2" height="7.2" rx="1" fill="#00A4EF" />
          <rect x="12.8" y="12.8" width="7.2" height="7.2" rx="1" fill="#FFB900" />
        </svg>
      );
    case 'nvidia':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M3.5 12c2.2-4 6-6.2 10.5-5.7 3.2.4 5.5 2.3 6.5 5.7-1.6 3.7-4.8 5.8-8.8 5.8-3.8 0-6.6-2-8.2-5.8Z"
            stroke="#76B900"
            strokeWidth="2"
            fill="#76B900"
            fillOpacity="0.16"
          />
          <circle cx="12.5" cy="12" r="2.4" fill="#76B900" />
        </svg>
      );
    case 'cohere':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="9.2" cy="9.5" r="4.2" fill="#39594D" />
          <circle cx="15.8" cy="14.5" r="3.6" fill="#D18EE2" />
          <circle cx="8" cy="16.2" r="2.4" fill="#FF7759" />
        </svg>
      );
    case 'nous':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="#A855F7" strokeWidth="1.9" fill="#A855F7" fillOpacity="0.14" />
          <path d="M8.5 15.5v-7l7 7v-7" stroke="#A855F7" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'searchgpt':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" stroke="#0EA5E9" strokeWidth="2" />
          <path d="M16 16l4 4" stroke="#0EA5E9" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="11" cy="11" r="2.2" fill="#0EA5E9" />
        </svg>
      );
    case 'groq':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M13.5 3.5 5.5 13h6l-1 7.5 8-9.5h-6l1-7.5Z"
            fill="#F55036"
            stroke="#F55036"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'openrouter':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="6.5" cy="12" r="2.3" fill="#8B5CF6" />
          <circle cx="17.5" cy="7" r="2.3" fill="#06B6D4" />
          <circle cx="17.5" cy="17" r="2.3" fill="#3B82F6" />
          <path
            d="M8.7 11.2 15.3 7.8M8.7 12.8l6.6 3.4"
            stroke="#6366F1"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
  }
};

interface ModelLogoMarqueeProps {
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  compact?: boolean;
}

export const ModelLogoMarquee: React.FC<ModelLogoMarqueeProps> = ({
  selectedModelId,
  onSelectModel,
  compact = false,
}) => {
  const doubled = [...MARQUEE_MODELS, ...MARQUEE_MODELS];

  return (
    <div
      className={`nira-marquee-wrap nira-marquee-mask relative w-full overflow-hidden ${
        compact ? 'mb-2 py-0.5' : 'mb-3.5 py-1'
      }`}
      aria-label="Free AI models marquee"
    >
      <div className="nira-marquee-track flex items-center gap-2">
        {doubled.map((item, idx) => {
          const isActive = selectedModelId === item.modelId;
          return (
            <button
              key={`${item.id}-${idx}`}
              type="button"
              onClick={() => onSelectModel(item.modelId)}
              title={`Switch to ${item.label} (Instant Ready)`}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium backdrop-blur-md transition-all duration-150 whitespace-nowrap ${
                compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
              } ${
                isActive
                  ? 'border-[#3B82F6]/65 bg-white text-slate-950 shadow-sm shadow-[#3B82F6]/15 dark:border-[#38BDF8]/55 dark:bg-[#16223A] dark:text-white'
                  : 'border-slate-200/85 bg-white/82 text-slate-700 hover:border-[#3B82F6]/45 hover:bg-white hover:text-slate-950 dark:border-white/[0.09] dark:bg-[#111827]/78 dark:text-slate-300 dark:hover:border-[#38BDF8]/40 dark:hover:bg-[#17233B] dark:hover:text-white'
              }`}
            >
              <ModelBrandIcon
                brand={item.brand}
                className={compact ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
