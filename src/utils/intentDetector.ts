import { ImageArtStyle, ImageEngineModel, ImageGenOptions, WorkspaceMode } from '../types/chat';

export interface DetectedIntent {
  resolvedMode: Exclude<WorkspaceMode, 'auto'>;
  label: string;
  suggestedImageOptions?: Partial<ImageGenOptions>;
}

const ASCII_QUESTION_EXCLUSION =
  /^(what|why|how|when|where|who|which|whom|whose|explain|define|compare|difference|is|are|was|were|do|does|did|can you explain|tell me about|translate)\b/i;

const UNICODE_QUESTION_EXCLUSION =
  /^(?:কী|কি|কেন|কিভাবে|কীভাবে|কে|কখন|কোথায়|কোথায়|কোন|কত|বলো|বল|জানাও|ব্যাখ্যা|পার্থক্য|অর্থ|মানে|অনুবাদ|क्या|क्यों|कैसे|कौन|कब|कहाँ|बताओ|সমঝাও|ماذا|لماذا|كيف|أين|متى|من|هل|اشرح|qué|cómo|por qué|cuándo|dónde|quién|pourquoi|comment|quand|où|qui|warum|wie|wann|wo|wer|что|почему|как|когда|где|кто)(?:\s|$|[?؟।!,])/i;

const HOW_TO_QUESTION_PATTERN =
  /^(?:how to|how do i|how can i|কিভাবে|কীভাবে|कैसे|كيف|cómo|comment|wie|как)\b|^(?:কিভাবে|কীভাবে|कैसे|كيف)/i;

const IMAGE_PATTERNS = [
  /^\/imagine\b/i,
  /\b(generate|create|make|draw|paint|render|design|sketch|illustrate)\s+(me\s+)?(an?\s+)?(4k\s+|8k\s+|hd\s+|ultra\s+|realistic\s+|photorealistic\s+|3d\s+|anime\s+|minimalist\s+|modern\s+|cute\s+)?(image|photo|picture|portrait|artwork|art|illustration|wallpaper|poster|banner|thumbnail|icon|logo|emblem|avatar|character|scene|graphic)\b/i,
  /\b(photorealistic|octane render|concept art|cinematic photo|product photography|logo design|4k wallpaper|8k render|anime art)\b/i,
  /(ছবি|ইমেজ|পিকচার|লোগো|আর্ট|ওয়ালপেপার|ওয়ালপেপার|পোস্টার|থাম্বনেইল|ব্যানার).*(বানাও|তৈরি\s*করো|তৈরি\s*কর|দাও|ডিজাইন\s*করো|আঁকো|আকো|জেনারেট)/i,
  /(বানাও|তৈরি\s*করো|আঁকো|আকো|জেনারেট|ডিজাইন\s*করো).*(ছবি|ইমেজ|লোগো|আর্ট|পোস্টার|ওয়ালপেপার|ওয়ালপেপার)/i,
];

const SHORT_DIRECT_IMAGE_PATTERN =
  /\b(logo|wallpaper|portrait|poster|thumbnail|illustration|concept art|3d render|anime character|avatar|emblem)\b|(ছবি|লোগো|পোস্টার|ওয়ালপেপার|ওয়ালপেপার)/i;

const BUILDER_PATTERNS = [
  /\b(build|create|make|develop|generate|code|design|write|craft)\s+(me\s+)?(an?\s+)?(interactive\s+|modern\s+|responsive\s+|full\s+|simple\s+|sleek\s+|dark\s+|light\s+|saas\s+|personal\s+|online\s+|react\s+|html\s+|business\s+|school\s+|ecommerce\s+|e-commerce\s+|food\s+|delivery\s+|travel\s+|news\s+|blog\s+|agency\s+)?(web\s*app|app|apps|application|website|web\s*site|site|landing\s*page|homepage|home\s*page|dashboard|portfolio|calculator|todo|to-do|kanban|tracker|timer|pomodoro|game|quiz|store|shop|ecommerce|e-commerce|blog|form|invoice|converter|tool|clone|ui|page|presentation|slides|deck|calendar|clock|watch|chat\s*ui|music\s*player|weather\s*app|resume|cv|card|navbar|hero|pricing|login|signup|component|widget)\b/i,
  /\b(single[- ]file\s+html|html\/css\/js|interactive\s+web|build\s+a\s+.*site|website\s+for|app\s+for|react\s+app)\b/i,
  /(অ্যাপ|এপ|এপস|এপপ্স|ওয়েবসাইট|ওয়েবসাইট|সাইট|ল্যান্ডিং\s*পেজ|হোম\s*পেজ|ড্যাশবোর্ড|ক্যালকুলেটর|গেম|পোর্টফোলিও|দোকান|স্টোর|শপ|ই-কমার্স|ইনভয়েস|ইনভয়েস|প্রেজেন্টেশন|টুল|ফর্ম|লগইন|সাইনআপ|কুইজ|টুডু|ঘড়ি|ঘড়ি|ক্লক|ব্লগ|রিজিউমি|সিভি|চার্ট|বাটন|কার্ড|পেজ|ডিজাইন).*(বানাও|বানিয়ে|বানিয়ে|তৈরি|করো|করুন|করে\s*দাও|দাও|ডিজাইন|কোড)/i,
  /(বানাও|বানিয়ে\s*দাও|বানিয়ে\s*দাও|তৈরি\s*করো|তৈরি\s*করে\s*দাও|কোড\s*করো|ডিজাইন\s*করো).*(অ্যাপ|এপ|এপস|এপপ্স|ওয়েবসাইট|ওয়েবসাইট|সাইট|ড্যাশবোর্ড|ক্যালকুলেটর|গেম|পেজ|পোর্টফোলিও|টুল|স্টোর|শপ|দোকান|ফর্ম|ঘড়ি|ঘড়ি|ব্লগ)/i,
  /\b(akta|ekta|amar\s+jonno).*(website|app|site|dashboard|portfolio|calculator|game|page|store|shop).*(banao|baniye|toiri|dao|koro)\b/i,
];

const SHORT_DIRECT_BUILDER_PATTERN =
  /\b(landing page|web app|website|dashboard|portfolio|calculator|todo app|to-do app|kanban board|expense tracker|pomodoro timer|snake game|tic tac toe|tetris|quiz app|e-commerce store|ecommerce website|online store|invoice generator|presentation|login page|signup form|weather app|music player|digital clock|stopwatch|resume builder)\b|(অ্যাপ|এপ|এপপ্স|ওয়েবসাইট|ওয়েবসাইট|ল্যান্ডিং\s*পেজ|ড্যাশবোর্ড|ক্যালকুলেটর|পোর্টফোলিও|প্রেজেন্টেশন|ই-কমার্স|অনলাইন\s*শপ)/i;

const FOLLOWUP_EDIT_PATTERN =
  /\b(change|update|modify|edit|add|remove|delete|fix|improve|make\s+it|switch\s+to|turn\s+into|redesign|style|color|colour|theme|dark\s*mode|light\s*mode|font|button|header|footer|section|navbar|sidebar|chart|table|modal|form|responsive|animation|mobile)\b|(পরিবর্তন|বদলাও|বদলে|যোগ\s*করো|অ্যাড\s*করো|এড\s*করো|সরাও|বাদ\s*দাও|ডিলিট|ঠিক\s*করো|সুন্দর\s*করো|রঙ|কালার|ডার্ক|লাইট|বাটন|সেকশন|হেডার|ফুটার|মেনু|লগইন|সার্চ|টেবিল|কার্ড|ডিজাইন)/i;

export function detectFollowUpBuildEdit(prompt: string): boolean {
  const trimmed = prompt.trim();
  if (!trimmed) return false;
  if (/^\/imagine\b/i.test(trimmed)) return false;
  if (ASCII_QUESTION_EXCLUSION.test(trimmed) || UNICODE_QUESTION_EXCLUSION.test(trimmed)) {
    return false;
  }
  if (trimmed.endsWith('?') || trimmed.endsWith('؟')) {
    return false;
  }
  return FOLLOWUP_EDIT_PATTERN.test(trimmed) || BUILDER_PATTERNS.some((re) => re.test(trimmed));
}

function inferImageOptions(trimmed: string): Partial<ImageGenOptions> {
  let style: ImageArtStyle = 'realistic';
  let engine: ImageEngineModel = 'flux-realism';

  if (/\b(logo|emblem|brand mark|icon)\b|লোগো/i.test(trimmed)) {
    style = 'logo-design';
    engine = 'flux';
  } else if (/\b(anime|manga|ghibli)\b|অ্যানিমে/i.test(trimmed)) {
    style = 'anime';
    engine = 'flux';
  } else if (/\b(3d|octane|cgi|isometric|render)\b/i.test(trimmed)) {
    style = '3d-render';
    engine = 'flux';
  }

  return { style, engine };
}

/**
 * Automatically detects whether the user wants to build an interactive app/website,
 * generate an HD image/logo, or have a regular AI conversation — supporting Bengali,
 * Banglish, English, and global languages without misrouting questions.
 */
export function detectPromptIntent(
  prompt: string,
  hasImageAttachment = false
): DetectedIntent {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return { resolvedMode: 'chat', label: 'Auto' };
  }

  const isSlashImagine = /^\/imagine\b/i.test(trimmed);
  const isExplicitQuestion =
    ASCII_QUESTION_EXCLUSION.test(trimmed) ||
    UNICODE_QUESTION_EXCLUSION.test(trimmed) ||
    trimmed.endsWith('?') ||
    trimmed.endsWith('؟');

  const isHowToQuestion = HOW_TO_QUESTION_PATTERN.test(trimmed) || trimmed.endsWith('?') || trimmed.endsWith('؟');

  // 1. Explicit image generation intent (skip if user is asking an explanatory question)
  if (
    !hasImageAttachment &&
    (isSlashImagine || (!isHowToQuestion && IMAGE_PATTERNS.some((re) => re.test(trimmed))))
  ) {
    return {
      resolvedMode: 'image',
      label: 'Image',
      suggestedImageOptions: inferImageOptions(trimmed),
    };
  }

  // 2. Explicit app / website builder intent (skip if user is asking a how-to/explanatory question)
  if (!isHowToQuestion && BUILDER_PATTERNS.some((re) => re.test(trimmed))) {
    return {
      resolvedMode: 'builder',
      label: 'Build',
    };
  }

  // 3. Direct shorthand creation prompts (e.g. "SaaS landing page", "calculator", "minimalist logo", "একটি বাঘের ছবি")
  if (!isExplicitQuestion && trimmed.length <= 120) {
    if (!hasImageAttachment && SHORT_DIRECT_IMAGE_PATTERN.test(trimmed)) {
      return {
        resolvedMode: 'image',
        label: 'Image',
        suggestedImageOptions: inferImageOptions(trimmed),
      };
    }
    if (SHORT_DIRECT_BUILDER_PATTERN.test(trimmed)) {
      return {
        resolvedMode: 'builder',
        label: 'Build',
      };
    }
  }

  return {
    resolvedMode: 'chat',
    label: 'Chat',
  };
}
