import {
  APP_BUILDER_SYSTEM_PROMPT,
  DEFAULT_IMAGE_GEN_OPTIONS,
  MULTILINGUAL_RESPONSE_DIRECTIVE,
  getArtStylePreset,
  getAspectRatioPreset,
  getImageEnginePreset,
  getModelById,
} from '../config/models';
import {
  AIModelPreset,
  AppSettings,
  ImageAspectRatio,
  ImageGenOptions,
  Message,
  MessageAttachment,
  WorkspaceMode,
} from '../types/chat';

export interface ImageGeneratedPayload {
  imageUrl: string;
  imagePrompt: string;
  aspectRatio: ImageAspectRatio;
  styleLabel: string;
  width: number;
  height: number;
}

export interface StreamOptions {
  model: AIModelPreset;
  messages: Message[];
  settings: AppSettings;
  mode: WorkspaceMode;
  imageOptions?: ImageGenOptions;
  signal: AbortSignal;
  onToken: (accumulatedText: string) => void;
  onImage?: (payload: ImageGeneratedPayload) => void;
}

export class ProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderError';
  }
}

function getHttpProviderError(status: number, provider: string): ProviderError {
  if (status === 402) {
    return new ProviderError(
      `${provider} is out of credits or the workspace payment limit has been reached. Add credits or switch to another model.`
    );
  }
  if (status === 429) {
    return new ProviderError(
      `${provider} is temporarily rate-limited. Wait a moment, then try again or switch models.`
    );
  }
  if (status === 401 || status === 403) {
    return new ProviderError(
      `${provider} rejected the server credentials. The app owner should verify the API key and billing settings.`
    );
  }
  return new ProviderError(
    `${provider} returned HTTP ${status}. Please retry in a moment or switch models.`
  );
}

type OpenAIMessageContent =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    >;

interface ChatPayloadMessage {
  role: 'system' | 'user' | 'assistant';
  content: OpenAIMessageContent;
}

function getFileExtension(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function formatTextWithAttachments(msg: Message): string {
  const baseText =
    msg.content?.trim() ||
    (msg.imagePrompt ? `Generated image: ${msg.imagePrompt}` : '');

  const textFiles = (msg.attachments ?? []).filter(
    (att): att is MessageAttachment & { textContent: string } =>
      (att.kind === 'text' || att.kind === 'document') && typeof att.textContent === 'string'
  );

  if (textFiles.length === 0) return baseText;

  const formattedFiles = textFiles
    .map((file) => {
      const ext = getFileExtension(file.name);
      return `--- Attached file: ${file.name} ---\n\`\`\`${ext}\n${file.textContent}\n\`\`\``;
    })
    .join('\n\n');

  if (!baseText) {
    return `Please analyze the following attached file(s):\n\n${formattedFiles}`;
  }
  return `${baseText}\n\n${formattedFiles}`;
}

function extractBase64FromDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function getLatestUserText(messages: Message[]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === 'user' && !messages[i].error) {
      const text = messages[i].content?.trim();
      if (text) return text;
    }
  }
  return '';
}

function detectUserLanguageHint(text: string): string {
  if (!text) {
    return 'Reply in the exact language of the user\'s message.';
  }
  if (/[\u0980-\u09FF]/.test(text)) {
    return 'The user wrote in Bengali (বাংলা). Reply immediately in clear, natural, idiomatic Bengali (বাংলা).';
  }
  if (/[\u0900-\u097F]/.test(text)) {
    return 'The user wrote in Devanagari script (Hindi/Marathi/Nepali). Reply immediately in that exact language.';
  }
  if (/[\u0600-\u06FF\u0750-\u077F]/.test(text)) {
    return 'The user wrote in Arabic/Urdu/Persian script. Reply immediately in that exact language.';
  }
  if (/[\u0B80-\u0BFF]/.test(text)) {
    return 'The user wrote in Tamil. Reply immediately in clear, natural Tamil.';
  }
  if (/[\u0C00-\u0C7F]/.test(text)) {
    return 'The user wrote in Telugu. Reply immediately in clear, natural Telugu.';
  }
  if (/[\u0D00-\u0D7F]/.test(text)) {
    return 'The user wrote in Malayalam. Reply immediately in clear, natural Malayalam.';
  }
  if (/[\u0A80-\u0AFF]/.test(text)) {
    return 'The user wrote in Gujarati. Reply immediately in clear, natural Gujarati.';
  }
  if (/[\u0A00-\u0A7F]/.test(text)) {
    return 'The user wrote in Punjabi (Gurmukhi). Reply immediately in clear, natural Punjabi.';
  }
  if (/[\u3040-\u30FF]/.test(text)) {
    return 'The user wrote in Japanese. Reply immediately in natural Japanese.';
  }
  if (/[\uAC00-\uD7AF]/.test(text)) {
    return 'The user wrote in Korean. Reply immediately in natural Korean.';
  }
  if (/[\u4E00-\u9FFF]/.test(text)) {
    return 'The user wrote in Chinese. Reply immediately in natural Chinese.';
  }
  if (/[\u0400-\u04FF]/.test(text)) {
    return 'The user wrote in Cyrillic script (Russian/Ukrainian/etc.). Reply immediately in that exact language.';
  }
  if (/[\u0E00-\u0E7F]/.test(text)) {
    return 'The user wrote in Thai. Reply immediately in natural Thai.';
  }
  if (/[\u0590-\u05FF]/.test(text)) {
    return 'The user wrote in Hebrew. Reply immediately in natural Hebrew.';
  }
  if (/[\u0370-\u03FF]/.test(text)) {
    return 'The user wrote in Greek. Reply immediately in natural Greek.';
  }
  if (/[\u1000-\u109F]/.test(text)) {
    return 'The user wrote in Burmese. Reply immediately in natural Burmese.';
  }
  return 'Match the exact language of the user\'s latest message (including Banglish, English, Spanish, French, German, Turkish, Portuguese, Indonesian, or any other world language).';
}

function resolveSystemPrompt(
  settings: AppSettings,
  mode: WorkspaceMode,
  latestUserText: string
): string {
  const languageClause = `${MULTILINGUAL_RESPONSE_DIRECTIVE}\n${detectUserLanguageHint(latestUserText)}`;
  if (mode === 'builder') {
    const custom = settings.systemPrompt.trim();
    return custom
      ? `${APP_BUILDER_SYSTEM_PROMPT}\n\n${languageClause}\n\nAdditional user preferences: ${custom}`
      : `${APP_BUILDER_SYSTEM_PROMPT}\n\n${languageClause}`;
  }
  const custom = settings.systemPrompt.trim();
  return custom ? `${custom}\n\n${languageClause}` : languageClause;
}

function buildConversationMessages(
  messages: Message[],
  settings: AppSettings,
  mode: WorkspaceMode,
  includeOpenAIVision = false
): ChatPayloadMessage[] {
  const result: ChatPayloadMessage[] = [];
  const trimmedSystem = resolveSystemPrompt(settings, mode, getLatestUserText(messages));
  if (trimmedSystem) {
    result.push({ role: 'system', content: trimmedSystem });
  }

  for (const msg of messages) {
    if (msg.error) continue;
    const text = formatTextWithAttachments(msg);
    const imageAtts = (msg.attachments ?? []).filter(
      (a) => a.kind === 'image' && Boolean(a.dataUrl)
    );

    if (includeOpenAIVision && msg.role === 'user' && imageAtts.length > 0) {
      const parts: Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      > = [
        {
          type: 'text',
          text: text || 'Please analyze the attached image(s) in detail.',
        },
      ];
      for (const img of imageAtts) {
        if (img.dataUrl) {
          parts.push({ type: 'image_url', image_url: { url: img.dataUrl } });
        }
      }
      result.push({ role: 'user', content: parts });
      continue;
    }

    if (!text) continue;
    result.push({
      role: msg.role,
      content: text,
    });
  }
  return result;
}

async function sleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function animateTextStream(
  fullText: string,
  onToken: (accumulated: string) => void,
  signal: AbortSignal,
  enabled: boolean
): Promise<string> {
  if (!enabled || fullText.length === 0) {
    onToken(fullText);
    return fullText;
  }

  const tokens = fullText.match(/\S+\s*|\n/g) ?? [fullText];
  let accumulated = '';
  const stepSize = Math.max(4, Math.ceil(tokens.length / 24));

  for (let i = 0; i < tokens.length; i += stepSize) {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    accumulated += tokens.slice(i, i + stepSize).join('');
    onToken(accumulated);
    await sleep(8, signal);
  }
  return fullText;
}

async function readOpenAISSEStream(
  response: Response,
  onToken: (accumulated: string) => void,
  signal: AbortSignal,
  smoothFallback: boolean
): Promise<string> {
  const contentType = response.headers.get('content-type') || '';

  if (!contentType.includes('text/event-stream')) {
    const raw = await response.text();
    let extracted = raw;
    try {
      const json = JSON.parse(raw);
      extracted =
        json?.choices?.[0]?.message?.content ??
        json?.message?.content ??
        json?.text ??
        raw;
    } catch {
      extracted = raw;
    }
    return animateTextStream(extracted.trim(), onToken, signal, smoothFallback);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new ProviderError('Streaming body is unavailable in this browser.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let contentAcc = '';
  let reasoningAcc = '';
  let receivedAnySseData = false;

  const emitCombined = () => {
    if (reasoningAcc) {
      const thinkBlock = `<think>\n${reasoningAcc}\n</think>\n\n`;
      onToken(thinkBlock + contentAcc);
    } else {
      onToken(contentAcc);
    }
  };

  while (true) {
    if (signal.aborted) {
      reader.cancel().catch(() => {});
      throw new DOMException('Aborted', 'AbortError');
    }

    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith(':')) continue;
      if (line === 'data: [DONE]' || line === 'data:[DONE]') {
        continue;
      }
      if (line.startsWith('data:')) {
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const parsed = JSON.parse(jsonStr);
          receivedAnySseData = true;
          const delta = parsed?.choices?.[0]?.delta;
          if (delta) {
            const reasoningChunk = delta.reasoning || delta.reasoning_content || '';
            if (reasoningChunk) {
              reasoningAcc += reasoningChunk;
              emitCombined();
            }
            if (typeof delta.content === 'string' && delta.content.length > 0) {
              contentAcc += delta.content;
              emitCombined();
            }
          } else if (typeof parsed?.choices?.[0]?.message?.content === 'string') {
            contentAcc += parsed.choices[0].message.content;
            emitCombined();
          }
        } catch {
          // Ignore partial or non-JSON comments
        }
      }
    }
  }

  const finalText = reasoningAcc
    ? `<think>\n${reasoningAcc}\n</think>\n\n${contentAcc}`
    : contentAcc;
  if (!receivedAnySseData && buffer.trim()) {
    return animateTextStream(buffer.trim(), onToken, signal, smoothFallback);
  }
  return finalText;
}

function resolveInstantPollinationsSlug(model: AIModelPreset): {
  primary: string;
  fallback: string;
} {
  if (model.provider === 'pollinations') {
    return {
      primary: model.apiModel,
      fallback: model.fallbackApiModel || 'openai',
    };
  }
  const slug = `${model.id} ${model.name} ${model.apiModel}`.toLowerCase();
  if (slug.includes('deepseek-r1') || slug.includes('r1')) {
    return { primary: 'deepseek-r1', fallback: 'deepseek' };
  }
  if (slug.includes('deepseek')) {
    return { primary: 'deepseek', fallback: 'openai-large' };
  }
  if (slug.includes('qwen') && (slug.includes('coder') || slug.includes('code'))) {
    return { primary: 'qwen-coder', fallback: 'openai-large' };
  }
  if (slug.includes('qwq') || slug.includes('qwen')) {
    return { primary: 'qwen-coder', fallback: 'openai-large' };
  }
  if (slug.includes('mistral')) {
    return { primary: 'mistral', fallback: 'openai' };
  }
  if (slug.includes('gemini') || slug.includes('gemma')) {
    return { primary: 'gemini', fallback: 'openai-large' };
  }
  if (slug.includes('llama') || slug.includes('nemotron') || slug.includes('hermes')) {
    return { primary: 'llama', fallback: 'openai-large' };
  }
  if (slug.includes('phi')) {
    return { primary: 'phi', fallback: 'openai' };
  }
  if (slug.includes('grok')) {
    return { primary: 'grok', fallback: 'openai-large' };
  }
  if (model.capability === 'reasoning') {
    return { primary: 'openai-reasoning', fallback: 'openai-large' };
  }
  return { primary: 'openai-large', fallback: 'openai' };
}

async function fetchWithConnectTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  outerSignal: AbortSignal
): Promise<Response> {
  if (outerSignal.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  const controller = new AbortController();
  let timedOut = false;
  const onOuterAbort = () => controller.abort();
  outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (timedOut && !outerSignal.aborted) {
      throw new ProviderError('Upstream request timed out.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    outerSignal.removeEventListener('abort', onOuterAbort);
  }
}

async function streamPollinationsText(
  options: StreamOptions,
  hasImageAttachments = false,
  allowGeminiFallback = true
): Promise<string> {
  const { model, messages, settings, mode, signal, onToken } = options;
  const payloadMessages = buildConversationMessages(
    messages,
    settings,
    mode,
    hasImageAttachments
  );

  const mapped = resolveInstantPollinationsSlug(model);
  const rawCandidates = hasImageAttachments
    ? [model.supportsVision && model.provider === 'pollinations' ? model.apiModel : 'openai', 'openai']
    : [mapped.primary, mapped.fallback, 'openai'];

  const candidateModels = Array.from(
    new Set(rawCandidates.filter((m): m is string => Boolean(m && m.trim())))
  );
  let lastResponseStatus = 0;

  for (const slug of candidateModels) {
    try {
      const openaiRes = await fetchWithConnectTimeout(
        'https://text.pollinations.ai/openai',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream, application/json, text/plain',
          },
          body: JSON.stringify({
            model: slug,
            messages: payloadMessages,
            stream: true,
          }),
        },
        2500,
        signal
      );

      if (openaiRes.ok) {
        const result = await readOpenAISSEStream(
          openaiRes,
          onToken,
          signal,
          settings.smoothStreaming
        );
        if (result.trim().length > 0) {
          return result;
        }
      } else {
        lastResponseStatus = openaiRes.status;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError' && signal.aborted) {
        throw err;
      }
    }

    // If first Pollinations endpoint stalled or failed, immediately fail over to ultra-fast sub-second Gemini
    if (allowGeminiFallback) {
      try {
        return await streamGeminiServer(
          {
            ...options,
            model: getModelById(mode === 'builder' ? 'gemini-4-hydrogen' : 'gemini-3.5-flash-lite'),
          },
          hasImageAttachments,
          false
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError' && signal.aborted) {
          throw err;
        }
      }
    }

    if (hasImageAttachments) {
      continue;
    }

    // Fallback 1: Direct POST to https://text.pollinations.ai/
    try {
      const directRes = await fetchWithConnectTimeout(
        'https://text.pollinations.ai/',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: payloadMessages,
            model: slug,
            private: true,
          }),
        },
        3500,
        signal
      );

      if (directRes.ok) {
        const text = (await directRes.text()).trim();
        if (text) {
          return animateTextStream(text, onToken, signal, settings.smoothStreaming);
        }
      } else {
        lastResponseStatus = directRes.status;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError' && signal.aborted) {
        throw err;
      }
    }
  }

  if (hasImageAttachments) {
    throw new ProviderError(
      'Unable to analyze this image right now. Please try again with a clearer JPG or PNG image.'
    );
  }

  // Fallback 2: Simple GET endpoint using the most resilient slug
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
  const promptText = lastUserMsg ? formatTextWithAttachments(lastUserMsg) : 'Hello';
  const getUrl = `https://text.pollinations.ai/${encodeURIComponent(
    promptText.slice(0, 3000)
  )}?model=${encodeURIComponent(mapped.fallback)}`;
  const getRes = await fetchWithConnectTimeout(getUrl, { method: 'GET' }, 10000, signal);
  if (!getRes.ok) {
    throw getHttpProviderError(getRes.status || lastResponseStatus, 'Pollinations AI');
  }
  const fallbackText = (await getRes.text()).trim();
  return animateTextStream(fallbackText, onToken, signal, settings.smoothStreaming);
}

async function generatePollinationsImage(
  prompt: string,
  options: StreamOptions
): Promise<{ text: string; image: ImageGeneratedPayload }> {
  const { signal, onToken, onImage, imageOptions } = options;
  const resolvedOptions = imageOptions ?? DEFAULT_IMAGE_GEN_OPTIONS;
  const ratioPreset = getAspectRatioPreset(resolvedOptions.aspectRatio);
  const stylePreset = getArtStylePreset(resolvedOptions.style);
  const enginePreset = getImageEnginePreset(resolvedOptions.engine);

  const cleanPrompt = prompt.trim();
  const styledPrompt = `${cleanPrompt}, ${stylePreset.promptSuffix}`;
  const seed = Math.floor(Math.random() * 1_000_000);
  const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    styledPrompt
  )}?width=${ratioPreset.width}&height=${ratioPreset.height}&nologo=true&enhance=true&model=${encodeURIComponent(
    enginePreset.apiModel
  )}&seed=${seed}`;

  const payload: ImageGeneratedPayload = {
    imageUrl,
    imagePrompt: cleanPrompt,
    aspectRatio: ratioPreset.id,
    styleLabel: `${enginePreset.label} · ${stylePreset.label}`,
    width: ratioPreset.width,
    height: ratioPreset.height,
  };

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    const onAbort = () => {
      img.src = '';
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });

    img.onload = () => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    };
    img.onerror = () => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    };
    img.src = imageUrl;
  });

  const caption = `Generated with **${enginePreset.label}** (${stylePreset.label}, ${ratioPreset.label}) for *"${cleanPrompt}"*.`;
  onImage?.(payload);
  onToken(caption);
  return { text: caption, image: payload };
}

async function streamGeminiServer(
  options: StreamOptions,
  hasImageAttachments = false,
  allowPollinationsFallback = true
): Promise<string> {
  const { model, messages, settings, mode, signal, onToken } = options;

  const contents = messages
    .filter((m) => {
      if (m.error) return false;
      const hasText = Boolean(formatTextWithAttachments(m));
      const hasMedia = Boolean(
        m.attachments?.some((a) => (a.kind === 'image' || a.kind === 'pdf') && Boolean(a.dataUrl))
      );
      return hasText || hasMedia;
    })
    .map((m) => {
      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];

      const text = formatTextWithAttachments(m);
      const mediaAtts = (m.attachments ?? []).filter(
        (a) => (a.kind === 'image' || a.kind === 'pdf') && Boolean(a.dataUrl)
      );

      for (const att of mediaAtts) {
        if (att.dataUrl) {
          const decoded = extractBase64FromDataUrl(att.dataUrl);
          if (decoded) {
            parts.push({
              inlineData: {
                mimeType: decoded.mimeType,
                data: decoded.data,
              },
            });
          }
        }
      }

      if (text) {
        parts.push({ text });
      } else if (mediaAtts.some((a) => a.kind === 'pdf')) {
        parts.push({
          text: 'Read this PDF document thoroughly, summarize the key points, tables, and details clearly.',
        });
      } else if (mediaAtts.length > 0) {
        parts.push({ text: 'Analyze this image thoroughly and describe what you see.' });
      }

      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });

  const resolvedSystem = resolveSystemPrompt(settings, mode, getLatestUserText(messages));
  const userThinkingLevel = settings.thinkingLevel ?? 'instant';
  const effectiveThinkingLevel =
    model.defaultThinkingLevel &&
    (userThinkingLevel === 'instant' || userThinkingLevel === 'low')
      ? model.defaultThinkingLevel
      : userThinkingLevel;

  let targetGeminiApiModel: string;
  if (model.isAutoAdaptive) {
    // Auto mode: instant sub-second gemini-3.5-flash-lite for quick chat, gemini-4-hydrogen for app building or deeper thinking
    const wantsDeep =
      mode === 'builder' ||
      userThinkingLevel === 'medium' ||
      userThinkingLevel === 'high' ||
      userThinkingLevel === 'xhigh';
    targetGeminiApiModel = wantsDeep ? 'gemini-4-hydrogen' : 'gemini-3.5-flash-lite';
  } else if (model.provider === 'gemini') {
    targetGeminiApiModel =
      mode === 'builder' && model.apiModel === 'gemini-3.5-flash-lite'
        ? 'gemini-4-hydrogen'
        : model.apiModel;
  } else {
    targetGeminiApiModel = mode === 'builder' ? 'gemini-4-hydrogen' : 'gemini-3.5-flash-lite';
  }

  const parsedStopSequences = settings.stopSequences
    ? settings.stopSequences
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5)
    : undefined;

  try {
    const response = await fetch('/api/chat/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: targetGeminiApiModel,
        systemInstruction: resolvedSystem || undefined,
        contents,
        fastMode: model.capability !== 'reasoning',
        thinkingLevel: effectiveThinkingLevel,
        temperature: settings.temperature,
        topP: settings.topP,
        maxOutputTokens: settings.maxOutputTokens,
        stopSequences: parsedStopSequences,
        safetyThreshold: settings.safetyThreshold,
        useGoogleSearch: mode !== 'builder' && settings.useGoogleSearch,
        enableCodeExecution: mode !== 'builder' && settings.enableCodeExecution,
        structuredJsonOutput: mode !== 'builder' && settings.structuredJsonOutput,
      }),
      signal,
    });

    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !contentType.includes('text/event-stream')) {
      if (allowPollinationsFallback) {
        return streamPollinationsText(options, hasImageAttachments, false);
      }
      throw new ProviderError('Gemini service is temporarily unavailable.');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      if (allowPollinationsFallback) {
        return streamPollinationsText(options, hasImageAttachments, false);
      }
      throw new ProviderError('Streaming body is unavailable.');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';

    while (true) {
      if (signal.aborted) {
        reader.cancel().catch(() => {});
        throw new DOMException('Aborted', 'AbortError');
      }

      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as { text?: string; error?: string };
          if (typeof parsed.text === 'string' && parsed.text.length > 0) {
            accumulated += parsed.text;
            onToken(accumulated);
          } else if (parsed.error && !accumulated) {
            if (allowPollinationsFallback) {
              return streamPollinationsText(options, hasImageAttachments, false);
            }
            throw new ProviderError(parsed.error);
          }
        } catch (err) {
          if (err instanceof ProviderError) throw err;
          // Ignore partial SSE chunk
        }
      }
    }

    if (accumulated.trim().length > 0) {
      return accumulated;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    if (!allowPollinationsFallback) throw err;
  }

  if (allowPollinationsFallback) {
    return streamPollinationsText(options, hasImageAttachments, false);
  }
  throw new ProviderError('No response received from Gemini.');
}

async function streamServerProxy(
  provider: 'groq' | 'openrouter',
  options: StreamOptions
): Promise<string> {
  const { model, messages, settings, mode, signal, onToken } = options;

  const activeModelSlug =
    provider === 'openrouter' && model.isCustomOpenRouter
      ? settings.customOpenRouterModel.trim() || model.apiModel
      : model.apiModel;

  const payloadMessages = buildConversationMessages(messages, settings, mode, false).map((m) => ({
    role: m.role,
    content: typeof m.content === 'string' ? m.content : '',
  }));

  try {
    const response = await fetch('/api/chat/proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider,
        model: activeModelSlug,
        fallbackModel: model.fallbackApiModel,
        messages: payloadMessages,
      }),
      signal,
    });

    const contentType = response.headers.get('content-type') || '';
    if (response.ok && contentType.includes('text/event-stream')) {
      const streamed = await readOpenAISSEStream(
        response,
        onToken,
        signal,
        settings.smoothStreaming
      );
      if (streamed.trim().length > 0) {
        return streamed;
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
  }

  // Seamless instant routing when optional server proxy key is unset:
  // Gemini/Gemma slugs route through server-side Gemini 4 Flash; other frontier models route via instant Pollinations
  const slugLower = `${model.id} ${activeModelSlug}`.toLowerCase();
  if (slugLower.includes('gemini') || slugLower.includes('gemma')) {
    return streamGeminiServer(
      { ...options, model: getModelById(mode === 'builder' ? 'gemini-4-hydrogen' : 'gemini-3.5-flash-lite') },
      false
    );
  }
  return streamPollinationsText(options, false);
}

export async function runAICompletion(
  options: StreamOptions
): Promise<{ text: string; image?: ImageGeneratedPayload }> {
  const lastUserMessage = [...options.messages].reverse().find((m) => m.role === 'user');
  const rawUserText = lastUserMessage?.content.trim() ?? '';
  const hasUploadedImages = Boolean(
    lastUserMessage?.attachments?.some((a) => a.kind === 'image' && Boolean(a.dataUrl))
  );
  const hasUploadedPdfs = Boolean(
    lastUserMessage?.attachments?.some((a) => a.kind === 'pdf' && Boolean(a.dataUrl))
  );

  // Uploaded images and PDFs use pre-configured server-side Gemini multimodal engine automatically
  if ((hasUploadedImages || hasUploadedPdfs) && options.mode !== 'image') {
    const geminiMultimodalModel =
      options.model.provider === 'gemini'
        ? options.model
        : getModelById('gemini-3.5-flash-lite');
    const text = await streamGeminiServer(
      { ...options, model: geminiMultimodalModel },
      hasUploadedImages
    );
    return { text };
  }

  // Support Image Gen mode, explicit Pollinations Image model, OR /imagine slash command
  if (
    options.mode === 'image' ||
    options.model.capability === 'image' ||
    rawUserText.toLowerCase().startsWith('/imagine ')
  ) {
    const prompt = rawUserText.toLowerCase().startsWith('/imagine ')
      ? rawUserText.slice('/imagine '.length).trim()
      : rawUserText;
    if (!prompt) {
      throw new ProviderError('Please describe the image you want to generate.');
    }
    return generatePollinationsImage(prompt, options);
  }

  switch (options.model.provider) {
    case 'gemini': {
      const text = await streamGeminiServer(options, false);
      return { text };
    }
    case 'pollinations': {
      const text = await streamPollinationsText(options, false);
      return { text };
    }
    case 'groq': {
      const text = await streamServerProxy('groq', options);
      return { text };
    }
    case 'openrouter': {
      const text = await streamServerProxy('openrouter', options);
      return { text };
    }
    default:
      throw new ProviderError('Unsupported AI engine selected.');
  }
}
