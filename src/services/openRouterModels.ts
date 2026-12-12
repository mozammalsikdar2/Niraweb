import { AIModelPreset, OpenRouterFreeCache, OpenRouterFreeModel } from '../types/chat';

const OPENROUTER_MODELS_ENDPOINT = 'https://openrouter.ai/api/v1/models';

interface RawOpenRouterModel {
  id?: string;
  name?: string;
  description?: string;
  context_length?: number;
  created?: number;
  pricing?: {
    prompt?: string | number;
    completion?: string | number;
  };
}

function isFreeModel(raw: RawOpenRouterModel): boolean {
  if (!raw.id) return false;
  const promptCost = Number(raw.pricing?.prompt);
  const completionCost = Number(raw.pricing?.completion);
  const hasZeroPricing =
    !Number.isNaN(promptCost) &&
    !Number.isNaN(completionCost) &&
    promptCost === 0 &&
    completionCost === 0;
  return raw.id.toLowerCase().endsWith(':free') && hasZeroPricing;
}

function cleanDisplayName(rawName: string, id: string): string {
  const cleaned = rawName.replace(/\s*\(free\)\s*$/i, '').trim();
  if (cleaned) return `${cleaned} (:free)`;
  return id;
}

export async function fetchOpenRouterFreeModels(
  signal?: AbortSignal
): Promise<OpenRouterFreeCache> {
  const response = await fetch(OPENROUTER_MODELS_ENDPOINT, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`OpenRouter returned HTTP ${response.status} while fetching free models.`);
  }

  const json = (await response.json()) as { data?: RawOpenRouterModel[] };
  const rawList = Array.isArray(json?.data) ? json.data : [];

  const freeModels: OpenRouterFreeModel[] = rawList
    .filter(isFreeModel)
    .map((item) => ({
      id: item.id as string,
      name: cleanDisplayName(item.name || (item.id as string), item.id as string),
      description: item.description ? item.description.slice(0, 120).trim() : undefined,
      contextLength: typeof item.context_length === 'number' ? item.context_length : undefined,
      created: typeof item.created === 'number' ? item.created : 0,
    }))
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0));

  // Deduplicate by id
  const seen = new Set<string>();
  const unique = freeModels.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });

  return {
    models: unique,
    fetchedAt: Date.now(),
  };
}

export function openRouterModelsToPresets(models: OpenRouterFreeModel[]): AIModelPreset[] {
  return models.map((m) => {
    const isReasoning = /(r1|reason|think|qwq|o1|o3)/i.test(m.id + ' ' + m.name);
    const ctxText = m.contextLength
      ? `${Math.round(m.contextLength / 1000)}K ctx · `
      : '';
    return {
      id: `or_live_${m.id}`,
      name: m.name,
      provider: 'openrouter',
      providerLabel: 'OpenRouter (:free)',
      category: 'byok',
      apiModel: m.id,
      description: `${ctxText}${m.id}`,
      requiresKey: false,
      capability: isReasoning ? 'reasoning' : 'chat',
      isLiveOpenRouter: true,
    };
  });
}
