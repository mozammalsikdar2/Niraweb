import { ImageGenOptions, WorkspaceMode } from '../types/chat';

export type TemplateCategory = 'all' | 'web-apps' | 'dashboards' | 'reasoning' | 'visuals';

export type TemplateIconName =
  | 'layout'
  | 'kanban'
  | 'chart'
  | 'timer'
  | 'languages'
  | 'receipt'
  | 'brain'
  | 'camera';

export type TileTone = 'blue' | 'cyan' | 'indigo' | 'emerald' | 'amber' | 'violet';

export interface StudioTemplate {
  id: string;
  title: string;
  description: string;
  category: Exclude<TemplateCategory, 'all'>;
  categoryLabel: string;
  icon: TemplateIconName;
  tone: TileTone;
  targetMode: WorkspaceMode;
  targetModelId?: string;
  imageOptions?: ImageGenOptions;
  prompt: string;
}

export const STUDIO_TEMPLATES: StudioTemplate[] = [
  {
    id: 'tpl-saas-launch',
    title: 'SaaS Product Launch',
    description: 'High-converting hero, live Monthly/Annual pricing toggle, and interactive FAQ.',
    category: 'web-apps',
    categoryLabel: 'Web App',
    icon: 'layout',
    tone: 'blue',
    targetMode: 'builder',
    targetModelId: 'nira-coder-qwen',
    prompt:
      'Build a flagship 2026 AI SaaS product landing page with a refined dark/light aesthetic, interactive Monthly/Annual pricing calculator with live savings math, feature grid, customer proof cards, and responsive navigation.',
  },
  {
    id: 'tpl-kanban-board',
    title: 'Kanban Sprint Studio',
    description: 'Create, filter, prioritize, and move tasks cleanly across sprint columns.',
    category: 'dashboards',
    categoryLabel: 'Dashboard',
    icon: 'kanban',
    tone: 'indigo',
    targetMode: 'builder',
    targetModelId: 'nira-coder-qwen',
    prompt:
      'Build a sleek interactive Kanban sprint workspace web app with Backlog, In Progress, Review, and Done columns, ability to add new tasks with priority tags and assignees, one-click move between columns, live search filter, and progress summary counters.',
  },
  {
    id: 'tpl-expense-analytics',
    title: 'Expense & Cashflow Hub',
    description: 'Track income and expenses with live balance math and visual category bars.',
    category: 'dashboards',
    categoryLabel: 'Dashboard',
    icon: 'chart',
    tone: 'emerald',
    targetMode: 'builder',
    targetModelId: 'nira-coder-qwen',
    prompt:
      'Build a polished Personal Expense & Cashflow Tracker dashboard with realistic starter entries, add/delete transaction form, category filter tabs, live Income/Expense/Net Balance cards with tabular numerals, and an interactive visual category spending breakdown chart.',
  },
  {
    id: 'tpl-bilingual-flashcards',
    title: 'Bangla–English Study Lab',
    description: 'Interactive flip cards with mastery progress, quiz mode, and custom deck builder.',
    category: 'web-apps',
    categoryLabel: 'Web App',
    icon: 'languages',
    tone: 'cyan',
    targetMode: 'builder',
    targetModelId: 'nira-coder-qwen',
    prompt:
      'Build an interactive Bengali and English Vocabulary Flashcard Studio web app with smooth 3D card flip animations, category filters (Everyday, Tech, Business), Mark as Mastered progress bar, shuffle button, and an inline form to add custom flashcards saved in localStorage.',
  },
  {
    id: 'tpl-pomodoro-studio',
    title: 'Deep Focus Pomodoro',
    description: 'Animated SVG ring timer, focus sessions log, and lightweight task queue.',
    category: 'web-apps',
    categoryLabel: 'Web App',
    icon: 'timer',
    tone: 'amber',
    targetMode: 'builder',
    targetModelId: 'nira-coder-qwen',
    prompt:
      'Build a minimalist Pomodoro Deep Focus Studio web app with Focus (25m), Short Break (5m), and Long Break (15m) presets, animated SVG circular progress ring, audio chime via Web Audio API, editable task checklist, and completed session counter.',
  },
  {
    id: 'tpl-invoice-creator',
    title: 'Freelance Invoice Studio',
    description: 'Live line-item math, tax/discount controls, and clean print-ready invoice view.',
    category: 'dashboards',
    categoryLabel: 'Dashboard',
    icon: 'receipt',
    tone: 'violet',
    targetMode: 'builder',
    targetModelId: 'nira-coder-qwen',
    prompt:
      'Build a modern Freelance Invoice Generator web app with editable client/sender details, dynamic add/remove line items, automatic subtotal, tax percentage, and grand total calculations, currency selector (USD, BDT, EUR), and a clean print/save preview layout.',
  },
  {
    id: 'tpl-r1-architecture',
    title: 'System Design Strategist',
    description: 'Deep chain-of-thought architecture trade-offs powered by Nira Ultra R1.',
    category: 'reasoning',
    categoryLabel: 'Reasoning',
    icon: 'brain',
    tone: 'indigo',
    targetMode: 'chat',
    targetModelId: 'nira-ultra-r1',
    prompt:
      'Design a scalable, zero-config architecture for a modern multi-model AI web workspace that supports offline history, instant app previews, and multi-provider server-side AI routing. Compare LocalStorage vs IndexedDB vs edge sync with concrete latency, quota, and security trade-offs.',
  },
  {
    id: 'tpl-flux-product-art',
    title: '4K Editorial Product Studio',
    description: 'Studio-lit photorealistic hardware showcase generated with Flux Realism.',
    category: 'visuals',
    categoryLabel: '4K Visual',
    icon: 'camera',
    tone: 'cyan',
    targetMode: 'image',
    targetModelId: 'pollinations-image',
    imageOptions: {
      engine: 'flux-realism',
      aspectRatio: '16:9',
      style: 'realistic',
    },
    prompt:
      'Anodized obsidian and cobalt-blue spatial audio headphones resting on honed architectural slate, soft sculpted rim light, natural studio shadows, macro texture detail, 8k commercial product photography',
  },
];

const SURPRISE_PROMPTS: Record<Exclude<WorkspaceMode, 'auto'>, string[]> = {
  chat: [
    'Break down how modern reasoning models use test-time compute to solve hard math and coding problems, using a crystal-clear analogy and a summary table.',
    'Design a 30-day roadmap to launch a profitable solo micro-SaaS product from scratch with zero upfront server cost.',
    'Review this concept: What makes developer workspaces like Linear and Lovable feel noticeably faster than traditional web apps? List 6 concrete frontend engineering techniques.',
    'Explain how to build a clean Bengali + English bilingual web application with great typography, RTL/LTR considerations, and accessible contrast.',
  ],
  builder: [
    'Build an interactive Habit & Daily Routine Tracker with a 7-day visual streak heatmap, custom habit creator, completion percentage ring, and localStorage persistence.',
    'Build a sleek Real-Time Currency & Crypto Converter dashboard with clean tabular numerals, quick swap button, favorite pairs, and an interactive 7-day trend SVG chart.',
    'Build a minimalist Markdown Note & Knowledge Studio with live split preview, note search, tag filtering, word count, and one-click export to .md file.',
    'Build a modern Café & Bakery storefront landing page with an interactive menu category filter, live cart drawer with quantity controls, and order summary.',
  ],
  image: [
    'Architectural glass tea pavilion overlooking misty emerald hills at sunrise, warm cedar beams, serene reflection pool, natural dawn mist, 8k editorial photography',
    'Minimalist matte titanium mechanical keyboard with translucent cobalt-blue keycaps on a dark walnut desk, soft diffused studio side light, macro product shot',
    'Cozy futuristic Dhaka skyline at golden twilight with elevated sky gardens, glowing riverfront reflections, atmospheric depth, cinematic wide angle',
    'Clean geometric sapphire and cyan origami crane emblem centered on a crisp matte slate background, minimalist luxury brand mark',
  ],
};

let surpriseCursor = 0;

export function pickSurprisePrompt(mode: WorkspaceMode): string {
  const effective: Exclude<WorkspaceMode, 'auto'> = mode === 'auto' ? 'builder' : mode;
  const list = SURPRISE_PROMPTS[effective];
  const prompt = list[surpriseCursor % list.length];
  surpriseCursor += 1;
  return prompt;
}

/**
 * Instant, zero-cost client-side Prompt Architect ("Enhance" wand in composer).
 * Expands short rough ideas into structured, high-signal instructions tailored to the active mode.
 */
export function enhanceUserPrompt(raw: string, mode: WorkspaceMode): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (mode === 'builder') {
    return `Build a complete, responsive, production-grade web application for: "${trimmed}".\n\nDesign & functional requirements:\n- Crisp modern layout with clear typographic hierarchy, balanced spacing, and full desktop + mobile responsiveness\n- Thoughtful color contrast, subtle hairline borders, and smooth hover/active micro-interactions\n- Realistic starter data and genuinely working interactive controls (filters, state updates, forms, or live calculations)\n- Save user changes in localStorage where helpful and use crisp inline SVG icons`;
  }

  if (mode === 'image') {
    return `${trimmed}, masterfully composed editorial shot, sculpted natural rim lighting, ultra-fine surface textures, subtle atmospheric depth, crisp focus, balanced color grading, 8k high-resolution render`;
  }

  return `${trimmed}\n\nPlease provide a clear, well-structured response with:\n1. A concise direct answer first\n2. Practical step-by-step reasoning or actionable examples\n3. Key trade-offs, edge cases, or best practices to keep in mind`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export const TILE_TONE_CLASSES: Record<
  TileTone,
  { surface: string; iconBg: string; iconText: string }
> = {
  blue: {
    surface:
      'from-blue-500/[0.14] via-sky-500/[0.06] to-transparent dark:from-blue-500/[0.22] dark:via-sky-500/[0.08] dark:to-transparent',
    iconBg: 'bg-[#2563EB] shadow-blue-500/30',
    iconText: 'text-white',
  },
  cyan: {
    surface:
      'from-cyan-500/[0.14] via-sky-400/[0.06] to-transparent dark:from-cyan-500/[0.22] dark:via-sky-500/[0.08] dark:to-transparent',
    iconBg: 'bg-[#0891B2] shadow-cyan-500/30',
    iconText: 'text-white',
  },
  indigo: {
    surface:
      'from-indigo-500/[0.14] via-blue-500/[0.06] to-transparent dark:from-indigo-500/[0.22] dark:via-blue-500/[0.08] dark:to-transparent',
    iconBg: 'bg-[#4F46E5] shadow-indigo-500/30',
    iconText: 'text-white',
  },
  emerald: {
    surface:
      'from-emerald-500/[0.14] via-teal-500/[0.06] to-transparent dark:from-emerald-500/[0.22] dark:via-teal-500/[0.08] dark:to-transparent',
    iconBg: 'bg-[#059669] shadow-emerald-500/30',
    iconText: 'text-white',
  },
  amber: {
    surface:
      'from-amber-500/[0.14] via-orange-400/[0.06] to-transparent dark:from-amber-500/[0.22] dark:via-orange-500/[0.08] dark:to-transparent',
    iconBg: 'bg-[#D97706] shadow-amber-500/30',
    iconText: 'text-white',
  },
  violet: {
    surface:
      'from-violet-500/[0.14] via-indigo-400/[0.06] to-transparent dark:from-violet-500/[0.22] dark:via-indigo-500/[0.08] dark:to-transparent',
    iconBg: 'bg-[#7C3AED] shadow-violet-500/30',
    iconText: 'text-white',
  },
};

export function getToneForString(seed: string): TileTone {
  const tones: TileTone[] = ['blue', 'cyan', 'indigo', 'emerald', 'amber', 'violet'];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return tones[Math.abs(hash) % tones.length];
}
