import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import {
  ArtifactData,
  ChatSession,
  CloudUser,
  Message,
  MessageAttachment,
  ProjectFile,
  PublishedAppRecord,
  SavedAppRecord,
} from '../types/chat';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function toSafeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  if (cleaned && VALID_ID_RE.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function timestampToMillis(value: unknown, fallback: number): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return fallback;
}

export function mapFirebaseUser(user: User | null): CloudUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: (user.displayName || user.email?.split('@')[0] || 'Nira User').slice(0, 120),
    email: (user.email || '').slice(0, 254),
    photoURL: (user.photoURL || '').slice(0, 1000),
  };
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(credential.user);
  return credential.user;
}

export async function signOutFromCloud(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.uid || !VALID_ID_RE.test(user.uid)) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Nira User').slice(0, 120);
  const email = (user.email || 'user@nira.ai').slice(0, 254);
  const photoURL = (user.photoURL || '').slice(0, 1000);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function sanitizeAttachmentForCloud(att: MessageAttachment): Record<string, unknown> {
  const safe: Record<string, unknown> = {
    id: toSafeId(att.id, 'att'),
    kind: att.kind,
    name: att.name.slice(0, 180),
    size: Number.isFinite(att.size) ? att.size : 0,
    mimeType: (att.mimeType || 'application/octet-stream').slice(0, 120),
  };
  if (att.metaLabel) {
    safe.metaLabel = att.metaLabel.slice(0, 80);
  }
  // Never store large base64 image/PDF blobs inside Firestore documents (1MB limit)
  if (typeof att.textContent === 'string' && att.textContent.length > 0) {
    safe.textContent = att.textContent.slice(0, 10_000);
  }
  return safe;
}

function sanitizeMessagesForCloud(messages: Message[]): Record<string, unknown>[] {
  return messages.slice(-100).map((msg) => {
    const entry: Record<string, unknown> = {
      id: toSafeId(msg.id, 'msg'),
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: (msg.content || '').slice(0, 28_000),
      createdAt: Number.isFinite(msg.createdAt) ? msg.createdAt : Date.now(),
    };
    if (msg.attachments && msg.attachments.length > 0) {
      entry.attachments = msg.attachments.slice(0, 6).map(sanitizeAttachmentForCloud);
    }
    if (msg.imageUrl && msg.imageUrl.length <= 2000) entry.imageUrl = msg.imageUrl;
    if (msg.imagePrompt) entry.imagePrompt = msg.imagePrompt.slice(0, 1000);
    if (msg.imageAspectRatio) entry.imageAspectRatio = msg.imageAspectRatio;
    if (msg.imageStyleLabel) entry.imageStyleLabel = msg.imageStyleLabel.slice(0, 100);
    if (typeof msg.imageWidth === 'number') entry.imageWidth = msg.imageWidth;
    if (typeof msg.imageHeight === 'number') entry.imageHeight = msg.imageHeight;
    if (msg.modelId) entry.modelId = msg.modelId.slice(0, 160);
    if (msg.modelName) entry.modelName = msg.modelName.slice(0, 140);
    if (msg.providerLabel) entry.providerLabel = msg.providerLabel.slice(0, 80);
    if (msg.error) entry.error = msg.error.slice(0, 600);
    return entry;
  });
}

function sanitizeFilesForCloud(files: ProjectFile[], fallbackHtml: string): ProjectFile[] {
  const source =
    files.length > 0
      ? files
      : [{ path: 'index.html', language: 'html', content: fallbackHtml }];

  return source.slice(0, 25).map((f) => ({
    path: (f.path || 'index.html').slice(0, 140),
    language: (f.language || 'text').slice(0, 32),
    content: (f.content || '').slice(0, 120_000),
  }));
}

export async function syncChatToCloud(uid: string, chat: ChatSession): Promise<void> {
  if (!uid || !VALID_ID_RE.test(uid)) return;
  const safeChatId = toSafeId(chat.id, 'chat');
  const path = `users/${uid}/chats/${safeChatId}`;
  const ref = doc(db, 'users', uid, 'chats', safeChatId);

  const safeTitle = (chat.title || 'New conversation').trim().slice(0, 140) || 'New conversation';
  const safeModelId = (chat.modelId || 'gemini-auto').trim().slice(0, 160) || 'gemini-auto';
  const safeMessages = sanitizeMessagesForCloud(chat.messages);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeChatId,
        ownerId: uid,
        title: safeTitle,
        modelId: safeModelId,
        messages: safeMessages,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: safeTitle,
        modelId: safeModelId,
        messages: safeMessages,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteChatFromCloud(uid: string, chatId: string): Promise<void> {
  if (!uid || !VALID_ID_RE.test(uid)) return;
  const safeChatId = toSafeId(chatId, 'chat');
  const path = `users/${uid}/chats/${safeChatId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'chats', safeChatId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserChatsFromCloud(uid: string): Promise<ChatSession[]> {
  if (!uid || !VALID_ID_RE.test(uid)) return [];
  const path = `users/${uid}/chats`;
  try {
    const q = query(
      collection(db, 'users', uid, 'chats'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snapshot = await getDocs(q);
    const chats: ChatSession[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data.title !== 'string') return;
      const now = Date.now();
      chats.push({
        id: typeof data.id === 'string' ? data.id : docSnap.id,
        title: data.title,
        modelId: typeof data.modelId === 'string' ? data.modelId : 'gemini-auto',
        messages: Array.isArray(data.messages) ? (data.messages as Message[]) : [],
        createdAt: timestampToMillis(data.createdAt, now),
        updatedAt: timestampToMillis(data.updatedAt, now),
      });
    });
    return chats.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncAppToCloud(uid: string, app: SavedAppRecord): Promise<void> {
  if (!uid || !VALID_ID_RE.test(uid)) return;
  const safeAppId = toSafeId(app.id, 'app');
  const safeChatId = toSafeId(app.chatId, 'chat');
  const safeMessageId = toSafeId(app.messageId, 'msg');
  const path = `users/${uid}/apps/${safeAppId}`;
  const ref = doc(db, 'users', uid, 'apps', safeAppId);

  const safeTitle = (app.title || 'Nira Web App').trim().slice(0, 140) || 'Nira Web App';
  const safeHtml = (app.html || '<!DOCTYPE html><html><body></body></html>').slice(0, 480_000);
  const safeFiles = sanitizeFilesForCloud(app.files ?? [], safeHtml);
  const safeSlug =
    app.publishedSlug && VALID_ID_RE.test(app.publishedSlug) ? app.publishedSlug : undefined;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        id: safeAppId,
        ownerId: uid,
        chatId: safeChatId,
        messageId: safeMessageId,
        title: safeTitle,
        html: safeHtml,
        files: safeFiles,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safeSlug) payload.publishedSlug = safeSlug;
      await setDoc(ref, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        title: safeTitle,
        html: safeHtml,
        files: safeFiles,
        updatedAt: serverTimestamp(),
      };
      if (safeSlug) updatePayload.publishedSlug = safeSlug;
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAppFromCloud(uid: string, appId: string): Promise<void> {
  if (!uid || !VALID_ID_RE.test(uid)) return;
  const safeAppId = toSafeId(appId, 'app');
  const path = `users/${uid}/apps/${safeAppId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'apps', safeAppId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserAppsFromCloud(uid: string): Promise<SavedAppRecord[]> {
  if (!uid || !VALID_ID_RE.test(uid)) return [];
  const path = `users/${uid}/apps`;
  try {
    const q = query(
      collection(db, 'users', uid, 'apps'),
      where('ownerId', '==', uid),
      limit(40)
    );
    const snapshot = await getDocs(q);
    const apps: SavedAppRecord[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data.html !== 'string') return;
      apps.push({
        id: typeof data.id === 'string' ? data.id : docSnap.id,
        chatId: typeof data.chatId === 'string' ? data.chatId : 'cloud',
        messageId: typeof data.messageId === 'string' ? data.messageId : docSnap.id,
        title: typeof data.title === 'string' ? data.title : 'Nira Web App',
        html: data.html,
        files: Array.isArray(data.files) ? (data.files as ProjectFile[]) : undefined,
        publishedSlug: typeof data.publishedSlug === 'string' ? data.publishedSlug : undefined,
        updatedAt: timestampToMillis(data.updatedAt, Date.now()),
      });
    });
    return apps.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function generatePublishSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${base || 'nira-app'}-${rand}`;
}

export async function publishAppLive(
  user: User,
  artifact: ArtifactData,
  existingSlug?: string,
  description = 'Built and published live with Nira AI'
): Promise<{ slug: string; liveUrl: string }> {
  await ensureUserProfile(user);

  const slug =
    existingSlug && VALID_ID_RE.test(existingSlug)
      ? existingSlug
      : generatePublishSlug(artifact.title);

  const path = `published_apps/${slug}`;
  const ref = doc(db, 'published_apps', slug);

  const safeTitle = (artifact.title || 'Nira Web App').trim().slice(0, 140) || 'Nira Web App';
  const safeAuthor = (user.displayName || user.email?.split('@')[0] || 'Nira Builder')
    .trim()
    .slice(0, 100);
  const safeDesc = description.trim().slice(0, 320);
  const safeHtml = (artifact.html || '<!DOCTYPE html><html><body></body></html>').slice(0, 480_000);
  const safeFiles = sanitizeFilesForCloud(artifact.files ?? [], safeHtml);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: slug,
        ownerId: user.uid,
        authorName: safeAuthor,
        title: safeTitle,
        description: safeDesc,
        html: safeHtml,
        files: safeFiles,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.ownerId === user.uid) {
      await updateDoc(ref, {
        authorName: safeAuthor,
        title: safeTitle,
        description: safeDesc,
        html: safeHtml,
        files: safeFiles,
        updatedAt: serverTimestamp(),
      });
    } else {
      // Slug collision with another creator: mint a fresh slug
      return publishAppLive(user, artifact, generatePublishSlug(artifact.title), description);
    }

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return {
      slug,
      liveUrl: `${origin}/?app=${encodeURIComponent(slug)}`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublishedApp(slug: string): Promise<PublishedAppRecord | null> {
  const trimmed = slug.trim();
  if (!VALID_ID_RE.test(trimmed)) return null;
  const path = `published_apps/${trimmed}`;
  try {
    const snap = await getDoc(doc(db, 'published_apps', trimmed));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!data || typeof data.html !== 'string') return null;
    const now = Date.now();
    return {
      id: typeof data.id === 'string' ? data.id : snap.id,
      ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
      authorName: typeof data.authorName === 'string' ? data.authorName : 'Nira Builder',
      title: typeof data.title === 'string' ? data.title : 'Published Nira App',
      description: typeof data.description === 'string' ? data.description : '',
      html: data.html,
      files: Array.isArray(data.files)
        ? (data.files as ProjectFile[])
        : [{ path: 'index.html', language: 'html', content: data.html }],
      createdAt: timestampToMillis(data.createdAt, now),
      updatedAt: timestampToMillis(data.updatedAt, now),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function unpublishApp(slug: string): Promise<void> {
  if (!VALID_ID_RE.test(slug)) return;
  const path = `published_apps/${slug}`;
  try {
    await deleteDoc(doc(db, 'published_apps', slug));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
