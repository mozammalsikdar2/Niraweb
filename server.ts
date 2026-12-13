import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, HarmBlockThreshold, HarmCategory, ThinkingLevel } from '@google/genai';
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import type { DecodedIdToken } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const FIRESTORE_DATABASE_ID =
  process.env.FIREBASE_DATABASE_ID || 'ai-studio-niraai-420959b2-c7a1-415f-aaec-26f0f424a19f';

const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemma-3-27b-it',
]);

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const ALLOWED_INLINE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const SAFE_MODEL_SLUG_RE = /^[a-zA-Z0-9._:/-]{1,120}$/;
const SAFE_ADMIN_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

const PROXY_ENDPOINTS: Record<'groq' | 'openrouter', string> = {
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
};

interface AdminRequest extends Request {
  adminIdentity?: DecodedIdToken;
}

function getAdminServices() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  const existingApp = getApps().find((candidate) => candidate.name === 'nira-admin');
  if (existingApp) {
    return {
      auth: getAdminAuth(existingApp),
      db: getAdminFirestore(existingApp, FIRESTORE_DATABASE_ID),
    };
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    'fabled-tokenizer-mc9s2';
  let credential;
  if (serviceAccountJson) {
    const serviceAccount = JSON.parse(serviceAccountJson) as {
      project_id?: string;
      private_key?: string;
      client_email?: string;
    };
    if (!serviceAccount.project_id || !serviceAccount.private_key || !serviceAccount.client_email) {
      throw new Error('Firebase service account is missing required fields.');
    }
    credential = cert({
      projectId: serviceAccount.project_id,
      privateKey: serviceAccount.private_key.replace(/\\n/g, '\n'),
      clientEmail: serviceAccount.client_email,
    });
  } else {
    credential = applicationDefault();
  }

  const app = initializeApp({ credential, projectId }, 'nira-admin');
  return {
    auth: getAdminAuth(app),
    db: getAdminFirestore(app, FIRESTORE_DATABASE_ID),
  };
}

function getAdminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

function timestampToMillis(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null;
  const timestamp = value as { toMillis?: () => number };
  return typeof timestamp.toMillis === 'function' ? timestamp.toMillis() : null;
}

interface SanitizedGeminiPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

interface SanitizedGeminiContent {
  role: 'user' | 'model';
  parts: SanitizedGeminiPart[];
}

function sanitizeGeminiContents(raw: unknown): SanitizedGeminiContent[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 60) {
    return null;
  }

  const sanitized: SanitizedGeminiContent[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as { role?: unknown; parts?: unknown };
    const role = record.role === 'model' ? 'model' : record.role === 'user' ? 'user' : null;
    if (!role || !Array.isArray(record.parts) || record.parts.length === 0) continue;

    const parts: SanitizedGeminiPart[] = [];
    for (const part of record.parts.slice(0, 12)) {
      if (!part || typeof part !== 'object') continue;
      const p = part as {
        text?: unknown;
        inlineData?: { mimeType?: unknown; data?: unknown };
      };
      if (typeof p.text === 'string' && p.text.trim().length > 0) {
        parts.push({ text: p.text.slice(0, 60_000) });
      } else if (
        p.inlineData &&
        typeof p.inlineData.mimeType === 'string' &&
        typeof p.inlineData.data === 'string' &&
        ALLOWED_INLINE_MIME_TYPES.has(p.inlineData.mimeType.toLowerCase()) &&
        p.inlineData.data.length > 0 &&
        p.inlineData.data.length <= 14_000_000
      ) {
        parts.push({
          inlineData: {
            mimeType: p.inlineData.mimeType.toLowerCase(),
            data: p.inlineData.data,
          },
        });
      }
    }

    if (parts.length > 0) {
      sanitized.push({ role, parts });
    }
  }

  return sanitized.length > 0 ? sanitized : null;
}

interface SanitizedProxyMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function sanitizeProxyMessages(raw: unknown): SanitizedProxyMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 60) {
    return null;
  }

  const result: SanitizedProxyMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const msg = item as { role?: unknown; content?: unknown };
    if (msg.role !== 'system' && msg.role !== 'user' && msg.role !== 'assistant') {
      continue;
    }
    if (typeof msg.content !== 'string') continue;
    const trimmed = msg.content.trim();
    if (!trimmed) continue;
    result.push({
      role: msg.role,
      content: trimmed.slice(0, 60_000),
    });
  }

  return result.length > 0 ? result : null;
}

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (cachedGeminiClient && cachedGeminiKey === apiKey) {
    return cachedGeminiClient;
  }
  cachedGeminiKey = apiKey;
  cachedGeminiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedGeminiClient;
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20mb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Health & engine readiness metadata (never exposes any secret values)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      engines: {
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        groq: Boolean(process.env.GROQ_API_KEY?.trim()),
        openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
        pollinations: true,
      },
    });
  });

  app.use('/api/admin', async (req: AdminRequest, res: Response, next) => {
    const allowedEmails = getAdminEmails();
    if (allowedEmails.size === 0) {
      res.status(503).json({ error: 'Admin access is not configured on this deployment.' });
      return;
    }

    const authorization = req.header('authorization') || '';
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      res.status(401).json({ error: 'Sign in with an administrator account.' });
      return;
    }

    try {
      const { auth: adminAuth } = getAdminServices();
      const identity = await adminAuth.verifyIdToken(match[1], true);
      const email = identity.email?.trim().toLowerCase();
      if (!email || identity.email_verified !== true || !allowedEmails.has(email)) {
        res.status(403).json({ error: 'This account is not authorized to use the admin console.' });
        return;
      }
      req.adminIdentity = identity;
      next();
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        typeof error.code === 'string' &&
        error.code.startsWith('auth/')
      ) {
        res.status(401).json({ error: 'Your sign-in has expired. Sign in again.' });
        return;
      }
      console.error('Admin authentication is unavailable:', error);
      res.status(503).json({ error: 'Admin authentication is not configured correctly.' });
    }
  });

  app.get('/api/admin/session', (req: AdminRequest, res: Response) => {
    res.json({ email: req.adminIdentity?.email });
  });

  app.get('/api/admin/summary', async (_req: AdminRequest, res: Response) => {
    try {
      const { db } = getAdminServices();
      const [users, conversations, savedApps, publishedApps] = await Promise.all([
        db.collection('users').count().get(),
        db.collectionGroup('chats').count().get(),
        db.collectionGroup('apps').count().get(),
        db.collection('published_apps').count().get(),
      ]);
      res.json({
        users: users.data().count,
        conversations: conversations.data().count,
        savedApps: savedApps.data().count,
        publishedApps: publishedApps.data().count,
        providers: {
          gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
          groq: Boolean(process.env.GROQ_API_KEY?.trim()),
          openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
          pollinations: true,
        },
        adminAllowlistConfigured: getAdminEmails().size > 0,
        firebaseAdminConfigured: Boolean(
          process.env.FIREBASE_SERVICE_ACCOUNT?.trim() ||
            process.env.GOOGLE_APPLICATION_CREDENTIALS ||
            process.env.K_SERVICE
        ),
        projectId:
          process.env.FIREBASE_PROJECT_ID ||
          process.env.GOOGLE_CLOUD_PROJECT ||
          'fabled-tokenizer-mc9s2',
      });
    } catch (error) {
      console.error('Failed to load admin summary:', error);
      res.status(500).json({ error: 'Could not load platform usage summary.' });
    }
  });

  app.get('/api/admin/users', async (_req: AdminRequest, res: Response) => {
    try {
      const { auth: adminAuth } = getAdminServices();
      const result = await adminAuth.listUsers(100);
      res.json({
        users: result.users.map((user) => ({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || '',
          disabled: user.disabled,
          createdAt: user.metadata.creationTime || null,
          lastSignInAt: user.metadata.lastSignInTime || null,
        })),
      });
    } catch (error) {
      console.error('Failed to load admin users:', error);
      res.status(500).json({ error: 'Could not load user accounts.' });
    }
  });

  app.post('/api/admin/users/:uid/status', async (req: AdminRequest, res: Response) => {
    const { uid } = req.params;
    if (!SAFE_ADMIN_ID_RE.test(uid) || typeof req.body?.disabled !== 'boolean') {
      res.status(400).json({ error: 'A valid account ID and disabled status are required.' });
      return;
    }
    if (uid === req.adminIdentity?.uid) {
      res.status(400).json({ error: 'You cannot disable your own administrator account.' });
      return;
    }
    try {
      const { auth: adminAuth } = getAdminServices();
      await adminAuth.updateUser(uid, { disabled: req.body.disabled });
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to update admin user status:', error);
      res.status(500).json({ error: 'Could not update this account.' });
    }
  });

  app.get('/api/admin/apps', async (_req: AdminRequest, res: Response) => {
    try {
      const { db } = getAdminServices();
      const [savedSnapshot, publishedSnapshot] = await Promise.all([
        db.collectionGroup('apps').orderBy('updatedAt', 'desc').limit(100).get(),
        db.collection('published_apps').orderBy('updatedAt', 'desc').limit(100).get(),
      ]);
      res.json({
        apps: savedSnapshot.docs.map((snapshot) => {
          const data = snapshot.data();
          return {
            id: snapshot.id,
            ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
            title: typeof data.title === 'string' ? data.title : 'Untitled app',
            publishedSlug:
              typeof data.publishedSlug === 'string' ? data.publishedSlug : null,
            updatedAt: timestampToMillis(data.updatedAt),
          };
        }),
        publishedApps: publishedSnapshot.docs.map((snapshot) => {
          const data = snapshot.data();
          return {
            id: snapshot.id,
            ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
            authorName: typeof data.authorName === 'string' ? data.authorName : 'Nira Builder',
            title: typeof data.title === 'string' ? data.title : 'Untitled app',
            description: typeof data.description === 'string' ? data.description : '',
            updatedAt: timestampToMillis(data.updatedAt),
          };
        }),
      });
    } catch (error) {
      console.error('Failed to load admin apps:', error);
      res.status(500).json({ error: 'Could not load app records.' });
    }
  });

  app.delete('/api/admin/published-apps/:id', async (req: AdminRequest, res: Response) => {
    const { id } = req.params;
    if (!SAFE_ADMIN_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid published app ID.' });
      return;
    }
    try {
      const { db } = getAdminServices();
      const appRef = db.collection('published_apps').doc(id);
      const appSnapshot = await appRef.get();
      if (!appSnapshot.exists) {
        res.status(404).json({ error: 'Published app was not found.' });
        return;
      }
      await appRef.delete();
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to unpublish admin app:', error);
      res.status(500).json({ error: 'Could not unpublish this app.' });
    }
  });

  // Server-side Google Gemini streaming endpoint (Chat + Vision)
  app.post('/api/chat/gemini', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ fallback: true, error: 'Gemini server key is not configured.' });
      return;
    }

    const body = req.body as {
      model?: unknown;
      systemInstruction?: unknown;
      contents?: unknown;
      fastMode?: unknown;
      thinkingLevel?: unknown;
      temperature?: unknown;
      topP?: unknown;
      maxOutputTokens?: unknown;
      stopSequences?: unknown;
      safetyThreshold?: unknown;
      useGoogleSearch?: unknown;
      enableCodeExecution?: unknown;
      structuredJsonOutput?: unknown;
    };

    const requestedModel =
      typeof body?.model === 'string' && ALLOWED_GEMINI_MODELS.has(body.model.trim())
        ? body.model.trim()
        : DEFAULT_GEMINI_MODEL;

    const fastMode = body?.fastMode !== false;
    const requestedThinking =
      typeof body?.thinkingLevel === 'string' ? body.thinkingLevel.trim().toLowerCase() : '';

    const temperature =
      typeof body?.temperature === 'number' && Number.isFinite(body.temperature)
        ? Math.min(2, Math.max(0, body.temperature))
        : undefined;
    const topP =
      typeof body?.topP === 'number' && Number.isFinite(body.topP)
        ? Math.min(1, Math.max(0, body.topP))
        : undefined;
    const maxOutputTokens =
      typeof body?.maxOutputTokens === 'number' && Number.isFinite(body.maxOutputTokens)
        ? Math.round(Math.min(65536, Math.max(256, body.maxOutputTokens)))
        : undefined;
    const stopSequences = Array.isArray(body?.stopSequences)
      ? body.stopSequences
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.slice(0, 64))
          .slice(0, 5)
      : undefined;
    const safetyThreshold =
      body?.safetyThreshold === 'strict' || body?.safetyThreshold === 'relaxed'
        ? body.safetyThreshold
        : 'default';
    const useGoogleSearch = body?.useGoogleSearch === true;
    const enableCodeExecution = body?.enableCodeExecution === true;
    const structuredJsonOutput = body?.structuredJsonOutput === true;

    const contents = sanitizeGeminiContents(body?.contents);
    if (!contents) {
      res.status(400).json({ error: 'Invalid or empty conversation payload.' });
      return;
    }

    const systemInstruction =
      typeof body?.systemInstruction === 'string' && body.systemInstruction.trim().length > 0
        ? body.systemInstruction.trim().slice(0, 12_000)
        : undefined;

    const candidateModels = Array.from(
      new Set([requestedModel, 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'])
    );

    const resolveHydrogenThinkingLevel = (): ThinkingLevel | undefined => {
      switch (requestedThinking) {
        case 'instant':
        case 'low':
          return ThinkingLevel.LOW;
        case 'medium':
          return ThinkingLevel.MEDIUM;
        case 'high':
          return ThinkingLevel.HIGH;
        case 'xhigh':
          return ThinkingLevel.XHIGH;
        default:
          return fastMode ? ThinkingLevel.LOW : undefined;
      }
    };

    const resolveSafetySettings = () => {
      if (safetyThreshold === 'default') return undefined;
      const threshold =
        safetyThreshold === 'strict'
          ? HarmBlockThreshold.BLOCK_LOW_AND_ABOVE
          : HarmBlockThreshold.BLOCK_ONLY_HIGH;
      return [
        { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold },
        { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold },
        { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold },
        { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold },
      ];
    };

    let streamIterator: AsyncIterable<{ text?: string }> | null = null;
    let lastErrMessage = 'Gemini request failed.';
    let lastErrStatus = 502;

    for (const modelName of candidateModels) {
      try {
        const config: Record<string, unknown> = {};
        if (systemInstruction && modelName !== 'gemma-3-27b-it') {
          config.systemInstruction = systemInstruction;
        }
        if (temperature !== undefined && modelName !== 'gemini-4-hydrogen') {
          config.temperature = temperature;
        }
        if (topP !== undefined && modelName !== 'gemini-4-hydrogen') {
          config.topP = topP;
        }
        if (maxOutputTokens !== undefined) {
          config.maxOutputTokens = maxOutputTokens;
        }
        if (stopSequences && stopSequences.length > 0) {
          config.stopSequences = stopSequences;
        }
        const safetySettings = resolveSafetySettings();
        if (safetySettings && modelName !== 'gemma-3-27b-it') {
          config.safetySettings = safetySettings;
        }
        if (modelName !== 'gemma-3-27b-it') {
          const tools: Array<Record<string, unknown>> = [];
          if (useGoogleSearch) tools.push({ googleSearch: {} });
          if (enableCodeExecution) tools.push({ codeExecution: {} });
          if (tools.length > 0) {
            config.tools = tools;
          }
          if (structuredJsonOutput && tools.length === 0) {
            config.responseMimeType = 'application/json';
          }
        }
        if (modelName === 'gemini-4-hydrogen') {
          const level = resolveHydrogenThinkingLevel();
          if (level) {
            config.thinkingConfig = { thinkingLevel: level };
          }
        }

        streamIterator = await ai.models.generateContentStream({
          model: modelName,
          contents,
          config: Object.keys(config).length > 0 ? config : undefined,
        });
        break;
      } catch (err) {
        lastErrMessage = err instanceof Error ? err.message : 'Gemini request failed.';
        if (err && typeof err === 'object') {
          const statusLike = err as {
            status?: unknown;
            statusCode?: unknown;
            response?: { status?: unknown };
          };
          const candidateStatus =
            typeof statusLike.status === 'number'
              ? statusLike.status
              : typeof statusLike.statusCode === 'number'
                ? statusLike.statusCode
                : typeof statusLike.response?.status === 'number'
                  ? statusLike.response.status
                  : null;
          if (candidateStatus && candidateStatus >= 400 && candidateStatus <= 599) {
            lastErrStatus = candidateStatus;
          }
        }
      }
    }

    if (!streamIterator) {
      res.status(lastErrStatus).json({ fallback: true, error: lastErrMessage });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.socket?.setNoDelay?.(true);
    res.flushHeaders?.();

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    try {
      for await (const chunk of streamIterator) {
        if (clientClosed) break;
        const text = chunk.text;
        if (typeof text === 'string' && text.length > 0) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }
      if (!clientClosed) {
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } catch (err) {
      if (!clientClosed) {
        const message = err instanceof Error ? err.message : 'Streaming interrupted.';
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  // Server-side proxy for Groq & OpenRouter (uses server secrets if set, otherwise signals instant fallback)
  app.post('/api/chat/proxy', async (req: Request, res: Response) => {
    const body = req.body as {
      provider?: unknown;
      model?: unknown;
      fallbackModel?: unknown;
      messages?: unknown;
    };

    const provider =
      body?.provider === 'groq' || body?.provider === 'openrouter' ? body.provider : null;
    if (!provider) {
      res.status(400).json({ error: 'Unsupported provider.' });
      return;
    }

    const apiKey =
      provider === 'groq'
        ? process.env.GROQ_API_KEY?.trim()
        : process.env.OPENROUTER_API_KEY?.trim();

    if (!apiKey) {
      res.status(200).json({ fallback: true });
      return;
    }

    const modelSlug =
      typeof body?.model === 'string' && SAFE_MODEL_SLUG_RE.test(body.model.trim())
        ? body.model.trim()
        : null;
    if (!modelSlug) {
      res.status(400).json({ error: 'Invalid model identifier.' });
      return;
    }
    if (provider === 'openrouter' && !modelSlug.toLowerCase().endsWith(':free')) {
      res.status(403).json({ error: 'Only 100% :free OpenRouter models are allowed.' });
      return;
    }

    const fallbackSlug =
      typeof body?.fallbackModel === 'string' &&
      SAFE_MODEL_SLUG_RE.test(body.fallbackModel.trim())
        ? body.fallbackModel.trim()
        : null;

    const messages = sanitizeProxyMessages(body?.messages);
    if (!messages) {
      res.status(400).json({ error: 'Invalid or empty messages payload.' });
      return;
    }

    const endpoint = PROXY_ENDPOINTS[provider];
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };

    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = process.env.APP_URL?.trim() || 'https://nira-ai.app';
      headers['X-Title'] = 'Nira AI';
    }

    const slugsToTry = Array.from(
      new Set([modelSlug, fallbackSlug].filter((s): s is string => Boolean(s)))
    );

    const abortController = new AbortController();
    req.on('close', () => abortController.abort());

    let upstreamRes: globalThis.Response | null = null;
    for (const slug of slugsToTry) {
      try {
        const candidate = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: slug,
            messages,
            stream: true,
          }),
          signal: abortController.signal,
        });
        if (candidate.ok && candidate.body) {
          upstreamRes = candidate;
          break;
        }
      } catch {
        // Try next slug or fallback seamlessly
      }
    }

    if (!upstreamRes || !upstreamRes.body) {
      res.status(200).json({ fallback: true });
      return;
    }

    res.setHeader(
      'Content-Type',
      upstreamRes.headers.get('content-type') || 'text/event-stream; charset=utf-8'
    );
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const reader = upstreamRes.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          res.write(Buffer.from(value));
        }
      }
      res.end();
    } catch {
      res.end();
    } finally {
      reader.releaseLock();
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nira AI server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Nira AI server:', err);
  process.exit(1);
});
