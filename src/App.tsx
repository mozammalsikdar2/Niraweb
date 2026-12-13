import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Cloud,
  Download,
  FileJson,
  FileText,
  LogIn,
  Moon,
  PanelRightOpen,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import {
  DEFAULT_IMAGE_GEN_OPTIONS,
  DEFAULT_MODEL_ID,
  ImageStarterPrompt,
  StarterPrompt,
  getArtStylePreset,
  getAspectRatioPreset,
  getImageEnginePreset,
  getModelById,
} from './config/models';
import { StudioTemplate } from './config/templates';
import { ArtifactPanel } from './components/ArtifactPanel';
import { AdminPanel } from './components/AdminPanel';
import { ChatMessageList } from './components/ChatMessageList';
import { CommandPalette } from './components/CommandPalette';
import { DashboardView, DocumentationView } from './components/ManageViews';
import { ModelSelector } from './components/ModelSelector';
import { NiraLogo, NiraWordmark } from './components/NiraLogo';
import { PromptComposer } from './components/PromptComposer';
import { PublishedAppViewer } from './components/PublishedAppViewer';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { WorkspaceLibraryView } from './components/WorkspaceLibraryView';
import { auth } from './firebase';
import { checkAdminAccess } from './services/adminApi';
import { ProviderError, runAICompletion } from './services/aiEngine';
import {
  deleteAppFromCloud,
  deleteChatFromCloud,
  ensureUserProfile,
  loadUserAppsFromCloud,
  loadUserChatsFromCloud,
  mapFirebaseUser,
  publishAppLive,
  signInWithGoogle,
  signOutFromCloud,
  syncAppToCloud,
  syncChatToCloud,
} from './services/cloudSync';
import {
  fetchOpenRouterFreeModels,
  openRouterModelsToPresets,
} from './services/openRouterModels';
import {
  AppSettings,
  ArtifactData,
  ChatSession,
  CloudUser,
  ImageGenOptions,
  Message,
  MessageAttachment,
  OpenRouterFreeCache,
  ProjectFile,
  PublishedAppRecord,
  SavedAppRecord,
  ThemeMode,
  WorkspaceMode,
  WorkspaceView,
} from './types/chat';
import { extractArtifactFromMessage } from './utils/artifactExtractor';
import { exportChatAsJson, exportChatAsMarkdown } from './utils/exportChat';
import { detectFollowUpBuildEdit, detectPromptIntent } from './utils/intentDetector';
import {
  loadChats,
  loadOpenRouterFreeCache,
  loadSavedApps,
  loadSelectedModelId,
  loadSettings,
  loadSidebarOpen,
  loadTheme,
  saveChats,
  saveOpenRouterFreeCache,
  saveSavedApps,
  saveSelectedModelId,
  saveSettings,
  saveSidebarOpen,
  saveTheme,
} from './utils/storage';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function deriveChatTitle(firstPrompt: string, attachments?: MessageAttachment[]): string {
  const cleaned = firstPrompt
    .replace(/^\/imagine\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned) {
    return cleaned.length > 46 ? `${cleaned.slice(0, 46).trim()}…` : cleaned;
  }
  if (attachments && attachments.length > 0) {
    return `Analyze ${attachments[0].name}`;
  }
  return 'New conversation';
}

function isImageStarter(
  starter: StarterPrompt | ImageStarterPrompt
): starter is ImageStarterPrompt {
  return 'aspectRatio' in starter && 'style' in starter;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => loadSidebarOpen());
  const [chats, setChats] = useState<ChatSession[]>(() => loadChats());
  const [savedApps, setSavedApps] = useState<SavedAppRecord[]>(() => loadSavedApps());
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string>(() => loadSelectedModelId());
  const [lastTextModelId, setLastTextModelId] = useState<string>(() => {
    const initial = loadSelectedModelId();
    return initial === 'pollinations-image' ? DEFAULT_MODEL_ID : initial;
  });
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(() =>
    loadSelectedModelId() === 'pollinations-image' ? 'image' : 'auto'
  );
  const [activeView, setActiveView] = useState<WorkspaceView>('workspace');
  const [imageOptions, setImageOptions] = useState<ImageGenOptions>(DEFAULT_IMAGE_GEN_OPTIONS);

  const [promptInput, setPromptInput] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<MessageAttachment[]>([]);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  // Live OpenRouter :free models cache
  const [openRouterCache, setOpenRouterCache] = useState<OpenRouterFreeCache | null>(() =>
    loadOpenRouterFreeCache()
  );
  const [isRefreshingOpenRouter, setIsRefreshingOpenRouter] = useState(false);
  const [openRouterRefreshError, setOpenRouterRefreshError] = useState<string | null>(null);

  // Split-screen Artifact Preview state
  const [selectedArtifactMessageId, setSelectedArtifactMessageId] = useState<string | null>(null);
  const [standaloneArtifact, setStandaloneArtifact] = useState<ArtifactData | null>(null);
  const [pendingBuildArtifact, setPendingBuildArtifact] = useState<ArtifactData | null>(null);
  const [artifactPanelOpen, setArtifactPanelOpen] = useState(false);

  // Firebase Auth, Cloud Sync & Live Published App state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedViewSlug, setPublishedViewSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('app');
  });

  const cloudUser = useMemo<CloudUser | null>(
    () => mapFirebaseUser(firebaseUser),
    [firebaseUser]
  );

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef(false);
  const autoOpenedMessageIdsRef = useRef<Set<string>>(new Set());
  const chatsRef = useRef<ChatSession[]>(chats);
  chatsRef.current = chats;
  const savedAppsRef = useRef<SavedAppRecord[]>(savedApps);
  savedAppsRef.current = savedApps;
  const firebaseUserRef = useRef<User | null>(firebaseUser);
  firebaseUserRef.current = firebaseUser;

  const liveOpenRouterPresets = useMemo(
    () => openRouterModelsToPresets(openRouterCache?.models ?? []),
    [openRouterCache]
  );

  const selectedModel = useMemo(
    () => getModelById(selectedModelId, liveOpenRouterPresets),
    [selectedModelId, liveOpenRouterPresets]
  );
  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) ?? null,
    [chats, activeChatId]
  );

  // Close export dropdown on outside click or Escape
  useEffect(() => {
    if (!exportMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [exportMenuOpen]);

  // Extract all live artifacts from the active chat
  const chatArtifacts = useMemo<ArtifactData[]>(() => {
    if (!activeChat) return [];
    const results: ArtifactData[] = [];
    for (let i = 0; i < activeChat.messages.length; i++) {
      const msg = activeChat.messages[i];
      const prevUserPrompt =
        i > 0 && activeChat.messages[i - 1]?.role === 'user'
          ? activeChat.messages[i - 1].content
          : undefined;
      const artifact = extractArtifactFromMessage(msg, prevUserPrompt);
      if (artifact) {
        results.push(artifact);
      }
    }
    return results;
  }, [activeChat]);

  const activeArtifact = useMemo<ArtifactData | null>(() => {
    if (standaloneArtifact) return standaloneArtifact;
    if (
      pendingBuildArtifact &&
      !chatArtifacts.some((a) => a.messageId === pendingBuildArtifact.messageId)
    ) {
      return pendingBuildArtifact;
    }
    if (chatArtifacts.length === 0) return null;
    const picked = selectedArtifactMessageId
      ? chatArtifacts.find((a) => a.messageId === selectedArtifactMessageId) ??
        chatArtifacts[chatArtifacts.length - 1]
      : chatArtifacts[chatArtifacts.length - 1];
    const savedMatch = savedApps.find(
      (a) => a.id === picked.id || a.messageId === picked.messageId
    );
    if (savedMatch) {
      return {
        ...picked,
        html: savedMatch.html || picked.html,
        files: savedMatch.files && savedMatch.files.length > 0 ? savedMatch.files : picked.files,
        publishedSlug: savedMatch.publishedSlug ?? picked.publishedSlug,
      };
    }
    return picked;
  }, [chatArtifacts, pendingBuildArtifact, savedApps, selectedArtifactMessageId, standaloneArtifact]);

  // Automatically open split-screen preview when new code is generated AND persist completed apps
  useEffect(() => {
    if (chatArtifacts.length === 0) {
      if (!standaloneArtifact && !pendingBuildArtifact) {
        setArtifactPanelOpen(false);
        setSelectedArtifactMessageId(null);
      }
      return;
    }

    const latest = chatArtifacts[chatArtifacts.length - 1];
    if (pendingBuildArtifact && latest.messageId === pendingBuildArtifact.messageId) {
      setPendingBuildArtifact(null);
    }

    if (
      settings.autoOpenPreview !== false &&
      !autoOpenedMessageIdsRef.current.has(latest.messageId)
    ) {
      autoOpenedMessageIdsRef.current.add(latest.messageId);
      setStandaloneArtifact(null);
      setSelectedArtifactMessageId(latest.messageId);
      setArtifactPanelOpen(true);

      if (window.innerWidth >= 768 && window.innerWidth < 1380) {
        setSidebarOpen(false);
      }
    }

    // Automatically persist completed generated web apps in LocalStorage + Firestore when signed in
    if (activeChat && latest.isComplete) {
      let syncedRecord: SavedAppRecord | null = null;
      setSavedApps((prev) => {
        const existingIdx = prev.findIndex((a) => a.messageId === latest.messageId);
        const existing = existingIdx !== -1 ? prev[existingIdx] : null;
        const record: SavedAppRecord = {
          id: latest.id,
          chatId: activeChat.id,
          messageId: latest.messageId,
          title: latest.title,
          html: latest.html,
          files: latest.files,
          publishedSlug: existing?.publishedSlug,
          updatedAt: Date.now(),
        };
        if (existing) {
          if (
            existing.html === record.html &&
            existing.title === record.title &&
            (existing.files?.length ?? 0) === (record.files?.length ?? 0)
          ) {
            return prev;
          }
          const copy = [...prev];
          copy[existingIdx] = record;
          syncedRecord = record;
          return copy;
        }
        syncedRecord = record;
        return [record, ...prev].slice(0, 40);
      });

      const currentUser = firebaseUserRef.current;
      if (currentUser && syncedRecord) {
        void syncAppToCloud(currentUser.uid, syncedRecord).catch(() => {});
      }
    }
  }, [activeChat, chatArtifacts, pendingBuildArtifact, standaloneArtifact, settings.autoOpenPreview]);

  // Firebase Auth listener + initial cross-device Cloud Sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setIsAdmin(false);
        setActiveView((current) => (current === 'admin' ? 'workspace' : current));
        return;
      }
      void checkAdminAccess()
        .then((allowed) => {
          setIsAdmin(allowed);
          if (!allowed) {
            setActiveView((current) => (current === 'admin' ? 'workspace' : current));
          }
        })
        .catch(() => {
          setIsAdmin(false);
          setActiveView((current) => (current === 'admin' ? 'workspace' : current));
        });
      setCloudSyncing(true);
      try {
        await ensureUserProfile(user);
        const [remoteChats, remoteApps] = await Promise.all([
          loadUserChatsFromCloud(user.uid),
          loadUserAppsFromCloud(user.uid),
        ]);

        // Merge chats by newest updatedAt
        const mergedChatsMap = new Map<string, ChatSession>();
        for (const c of chatsRef.current) {
          mergedChatsMap.set(c.id, c);
        }
        for (const rc of remoteChats) {
          const existing = mergedChatsMap.get(rc.id);
          if (!existing || rc.updatedAt >= existing.updatedAt) {
            mergedChatsMap.set(rc.id, rc);
          }
        }
        const mergedChats = Array.from(mergedChatsMap.values()).sort(
          (a, b) => b.updatedAt - a.updatedAt
        );
        setChats(mergedChats);

        // Merge saved apps by newest updatedAt
        const mergedAppsMap = new Map<string, SavedAppRecord>();
        for (const a of savedAppsRef.current) {
          mergedAppsMap.set(a.id, a);
        }
        for (const ra of remoteApps) {
          const existing = mergedAppsMap.get(ra.id);
          if (!existing || ra.updatedAt >= existing.updatedAt) {
            mergedAppsMap.set(ra.id, ra);
          }
        }
        const mergedApps = Array.from(mergedAppsMap.values()).sort(
          (a, b) => b.updatedAt - a.updatedAt
        );
        setSavedApps(mergedApps);

        // Upload up to 10 recent local-only chats & apps to cloud
        const remoteChatIds = new Set(remoteChats.map((c) => c.id));
        const localOnlyChats = chatsRef.current
          .filter((c) => !remoteChatIds.has(c.id) && c.messages.length > 0)
          .slice(0, 10);
        for (const localChat of localOnlyChats) {
          await syncChatToCloud(user.uid, localChat);
        }

        const remoteAppIds = new Set(remoteApps.map((a) => a.id));
        const localOnlyApps = savedAppsRef.current
          .filter((a) => !remoteAppIds.has(a.id))
          .slice(0, 10);
        for (const localApp of localOnlyApps) {
          await syncAppToCloud(user.uid, localApp);
        }
      } catch (err) {
        console.error('Cloud sync error:', err);
      } finally {
        setCloudSyncing(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    if (authLoading) return;
    setAuthLoading(true);
    setPublishError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google sign-in cancelled or failed:', err);
    } finally {
      setAuthLoading(false);
    }
  }, [authLoading]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutFromCloud();
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  }, []);

  const handleUpdateArtifactFiles = useCallback(
    (artifactId: string, nextFiles: ProjectFile[], nextBundledHtml: string) => {
      let updatedRecord: SavedAppRecord | null = null;
      setSavedApps((prev) =>
        prev.map((a) => {
          if (a.id !== artifactId) return a;
          const next: SavedAppRecord = {
            ...a,
            files: nextFiles,
            html: nextBundledHtml,
            updatedAt: Date.now(),
          };
          updatedRecord = next;
          return next;
        })
      );
      if (standaloneArtifact && standaloneArtifact.id === artifactId) {
        setStandaloneArtifact((prev) =>
          prev ? { ...prev, files: nextFiles, html: nextBundledHtml } : prev
        );
      }
      const currentUser = firebaseUserRef.current;
      if (currentUser && updatedRecord) {
        void syncAppToCloud(currentUser.uid, updatedRecord).catch(() => {});
      }
    },
    [standaloneArtifact]
  );

  const handlePublishLive = useCallback(
    async (artifactToPublish: ArtifactData): Promise<{ slug: string; liveUrl: string } | null> => {
      setPublishError(null);
      setIsPublishing(true);
      try {
        let activeUser = firebaseUserRef.current;
        if (!activeUser) {
          activeUser = await signInWithGoogle();
        }
        const existingApp = savedAppsRef.current.find(
          (a) => a.id === artifactToPublish.id || a.messageId === artifactToPublish.messageId
        );
        const result = await publishAppLive(
          activeUser,
          artifactToPublish,
          existingApp?.publishedSlug || artifactToPublish.publishedSlug
        );

        const nextRecord: SavedAppRecord = {
          id: existingApp?.id || artifactToPublish.id,
          chatId: existingApp?.chatId || activeChatId || 'published',
          messageId: existingApp?.messageId || artifactToPublish.messageId,
          title: artifactToPublish.title,
          html: artifactToPublish.html,
          files: artifactToPublish.files,
          publishedSlug: result.slug,
          updatedAt: Date.now(),
        };

        setSavedApps((prev) => {
          const idx = prev.findIndex((a) => a.id === nextRecord.id);
          if (idx !== -1) {
            const copy = [...prev];
            copy[idx] = nextRecord;
            return copy;
          }
          return [nextRecord, ...prev].slice(0, 40);
        });

        if (standaloneArtifact && standaloneArtifact.id === artifactToPublish.id) {
          setStandaloneArtifact((prev) =>
            prev ? { ...prev, publishedSlug: result.slug } : prev
          );
        }

        await syncAppToCloud(activeUser.uid, nextRecord);
        return result;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Could not publish app right now. Please sign in and try again.';
        setPublishError(msg.length > 180 ? 'Sign in with Google to publish live links.' : msg);
        return null;
      } finally {
        setIsPublishing(false);
      }
    },
    [activeChatId, standaloneArtifact]
  );

  const handleExitPublishedViewer = useCallback(() => {
    setPublishedViewSlug(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('app');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const handleRemixPublishedApp = useCallback(
    (pubApp: PublishedAppRecord) => {
      handleExitPublishedViewer();
      const remixed: ArtifactData = {
        id: `artifact_remix_${pubApp.id}`,
        messageId: `remix_${pubApp.id}`,
        title: `${pubApp.title} (Remix)`,
        html: pubApp.html,
        files: pubApp.files,
        language: 'html',
        isComplete: true,
      };
      setActiveView('workspace');
      setStandaloneArtifact(remixed);
      setArtifactPanelOpen(true);
    },
    [handleExitPublishedViewer]
  );

  // Sync theme with <html class="dark">
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  // Persist chats only when not actively streaming tokens to keep 60fps instant rendering
  useEffect(() => {
    if (streamingMessageId) return;
    saveChats(chats);
  }, [chats, streamingMessageId]);

  useEffect(() => {
    saveSavedApps(savedApps);
  }, [savedApps]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveSelectedModelId(selectedModelId);
    if (selectedModelId !== 'pollinations-image') {
      setLastTextModelId(selectedModelId);
    }
  }, [selectedModelId]);

  useEffect(() => {
    saveSidebarOpen(sidebarOpen);
  }, [sidebarOpen]);

  // Global keyboard shortcuts: Cmd/Ctrl + K (Command Palette) & Cmd/Ctrl + Shift + O (New Chat)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        abortControllerRef.current?.abort();
        setStreamingMessageId(null);
        setActiveChatId(null);
        setActiveView('workspace');
        setPromptInput('');
        setPendingAttachments([]);
        setStandaloneArtifact(null);
        setArtifactPanelOpen(false);
        setSelectedArtifactMessageId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-scroll smoothly while streaming unless user scrolled up
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || userScrolledUpRef.current) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'auto' });
  }, [activeChat?.messages, streamingMessageId]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    userScrolledUpRef.current = distanceFromBottom > 96;
  };

  const handleSelectModel = useCallback((modelId: string) => {
    setSelectedModelId(modelId);
    if (modelId === 'pollinations-image') {
      setWorkspaceMode('image');
    } else {
      setWorkspaceMode((prev) => (prev === 'image' ? 'auto' : prev));
    }
  }, []);

  const handleChangeWorkspaceMode = useCallback(
    (nextMode: WorkspaceMode) => {
      setWorkspaceMode(nextMode);
      if (nextMode === 'image') return;
      if (selectedModelId === 'pollinations-image') {
        setSelectedModelId(
          lastTextModelId && lastTextModelId !== 'pollinations-image'
            ? lastTextModelId
            : DEFAULT_MODEL_ID
        );
      }
    },
    [lastTextModelId, selectedModelId]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const openSettings = useCallback(() => {
    setSettingsOpen(true);
  }, []);

  const handleRefreshOpenRouterModels = useCallback(async () => {
    setIsRefreshingOpenRouter(true);
    setOpenRouterRefreshError(null);
    try {
      const nextCache = await fetchOpenRouterFreeModels();
      setOpenRouterCache(nextCache);
      saveOpenRouterFreeCache(nextCache);
    } catch (err) {
      setOpenRouterRefreshError(
        err instanceof Error
          ? err.message
          : 'Could not reach OpenRouter models directory. Please try again.'
      );
    } finally {
      setIsRefreshingOpenRouter(false);
    }
  }, []);

  // Automatically sync global OpenRouter :free models in background if cache is empty or > 6 hours old
  useEffect(() => {
    const sixHoursMs = 6 * 60 * 60 * 1000;
    const isStale =
      !openRouterCache ||
      openRouterCache.models.length === 0 ||
      Date.now() - openRouterCache.fetchedAt > sixHoursMs;
    if (!isStale) return;

    const controller = new AbortController();
    fetchOpenRouterFreeModels(controller.signal)
      .then((nextCache) => {
        if (nextCache.models.length > 0) {
          setOpenRouterCache(nextCache);
          saveOpenRouterFreeCache(nextCache);
        }
      })
      .catch(() => {
        // Silent background sync; user can retry manually anytime
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreamingMessageId(null);
  }, []);

  const handleNewChat = useCallback(() => {
    stopGeneration();
    setActiveChatId(null);
    setActiveView('workspace');
    setPromptInput('');
    setPendingAttachments([]);
    setStandaloneArtifact(null);
    setPendingBuildArtifact(null);
    setArtifactPanelOpen(false);
    setSelectedArtifactMessageId(null);
    userScrolledUpRef.current = false;
  }, [stopGeneration]);

  const handleSelectChat = useCallback(
    (chatId: string) => {
      stopGeneration();
      setActiveView('workspace');
      setActiveChatId(chatId);
      setStandaloneArtifact(null);
      setPendingBuildArtifact(null);
      setSelectedArtifactMessageId(null);
      userScrolledUpRef.current = false;
      const found = chats.find((c) => c.id === chatId);
      if (found) {
        if (found.modelId) {
          setSelectedModelId(found.modelId);
        }
        const foundArtifacts: ArtifactData[] = [];
        for (let i = 0; i < found.messages.length; i++) {
          const prevPrompt =
            i > 0 && found.messages[i - 1]?.role === 'user'
              ? found.messages[i - 1].content
              : undefined;
          const art = extractArtifactFromMessage(found.messages[i], prevPrompt);
          if (art) {
            autoOpenedMessageIdsRef.current.add(art.messageId);
            foundArtifacts.push(art);
          }
        }
        if (foundArtifacts.length > 0) {
          setSelectedArtifactMessageId(foundArtifacts[foundArtifacts.length - 1].messageId);
          setArtifactPanelOpen(window.innerWidth >= 768);
        } else {
          setArtifactPanelOpen(false);
        }
      }
    },
    [chats, stopGeneration]
  );

  const handleOpenSavedApp = useCallback(
    (app: SavedAppRecord) => {
      stopGeneration();
      setActiveView('workspace');
      setPendingBuildArtifact(null);
      const parentChat = chats.find((c) => c.id === app.chatId);
      if (parentChat) {
        setActiveChatId(parentChat.id);
        setStandaloneArtifact(null);
        autoOpenedMessageIdsRef.current.add(app.messageId);
        setSelectedArtifactMessageId(app.messageId);
        setArtifactPanelOpen(true);
      } else {
        setStandaloneArtifact({
          id: app.id,
          messageId: app.messageId,
          title: app.title,
          html: app.html,
          files:
            app.files && app.files.length > 0
              ? app.files
              : [{ path: 'index.html', language: 'html', content: app.html }],
          publishedSlug: app.publishedSlug,
          language: 'html',
          isComplete: true,
        });
        setArtifactPanelOpen(true);
      }
      if (window.innerWidth >= 768 && window.innerWidth < 1380) {
        setSidebarOpen(false);
      }
    },
    [chats, stopGeneration]
  );

  const handleDeleteSavedApp = useCallback(
    (appId: string) => {
      setSavedApps((prev) => prev.filter((a) => a.id !== appId));
      if (standaloneArtifact?.id === appId) {
        setStandaloneArtifact(null);
        setArtifactPanelOpen(false);
      }
      const currentUser = firebaseUserRef.current;
      if (currentUser) {
        void deleteAppFromCloud(currentUser.uid, appId).catch(() => {});
      }
    },
    [standaloneArtifact]
  );

  const handleDeleteChat = useCallback(
    (chatId: string) => {
      if (chatId === activeChatId) {
        stopGeneration();
        setActiveChatId(null);
        setStandaloneArtifact(null);
        setPendingBuildArtifact(null);
        setArtifactPanelOpen(false);
        setSelectedArtifactMessageId(null);
      }
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      const currentUser = firebaseUserRef.current;
      if (currentUser) {
        void deleteChatFromCloud(currentUser.uid, chatId).catch(() => {});
      }
    },
    [activeChatId, stopGeneration]
  );

  const handleRenameChat = useCallback((chatId: string, newTitle: string) => {
    let renamed: ChatSession | null = null;
    setChats((prev) =>
      prev.map((c) => {
        if (c.id !== chatId) return c;
        renamed = { ...c, title: newTitle, updatedAt: Date.now() };
        return renamed;
      })
    );
    const currentUser = firebaseUserRef.current;
    if (currentUser && renamed) {
      void syncChatToCloud(currentUser.uid, renamed).catch(() => {});
    }
  }, []);

  const handleClearAllChats = useCallback(() => {
    stopGeneration();
    setChats([]);
    setSavedApps([]);
    setActiveChatId(null);
    setStandaloneArtifact(null);
    setPendingBuildArtifact(null);
    setArtifactPanelOpen(false);
    setSelectedArtifactMessageId(null);
  }, [stopGeneration]);

  const handleOpenArtifact = useCallback((artifact: ArtifactData) => {
    setStandaloneArtifact(null);
    setPendingBuildArtifact(null);
    setSelectedArtifactMessageId(artifact.messageId);
    setArtifactPanelOpen(true);
    if (window.innerWidth >= 768 && window.innerWidth < 1380) {
      setSidebarOpen(false);
    }
  }, []);

  const executeAssistantTurn = useCallback(
    async (
      chatId: string,
      historyMessages: Message[],
      assistantMsgId: string,
      overrideModelId?: string,
      overrideMode?: WorkspaceMode,
      overrideImageOptions?: ImageGenOptions
    ) => {
      const targetModel = getModelById(overrideModelId ?? selectedModelId, liveOpenRouterPresets);
      const activeMode = overrideMode ?? workspaceMode;
      const activeImageOptions = overrideImageOptions ?? imageOptions;
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setStreamingMessageId(assistantMsgId);
      userScrolledUpRef.current = false;

      autoOpenedMessageIdsRef.current.delete(assistantMsgId);

      const updateAssistantMsg = (updater: (msg: Message) => Message) => {
        setChats((prev) =>
          prev.map((chat) => {
            if (chat.id !== chatId) return chat;
            return {
              ...chat,
              updatedAt: Date.now(),
              messages: chat.messages.map((m) => (m.id === assistantMsgId ? updater(m) : m)),
            };
          })
        );
      };

      try {
        const result = await runAICompletion({
          model: targetModel,
          messages: historyMessages,
          settings,
          mode: activeMode,
          imageOptions: activeImageOptions,
          signal: controller.signal,
          onToken: (accumulated) => {
            updateAssistantMsg((m) => ({
              ...m,
              content: accumulated,
              error: undefined,
            }));
          },
          onImage: (payload) => {
            updateAssistantMsg((m) => ({
              ...m,
              imageUrl: payload.imageUrl,
              imagePrompt: payload.imagePrompt,
              imageAspectRatio: payload.aspectRatio,
              imageStyleLabel: payload.styleLabel,
              imageWidth: payload.width,
              imageHeight: payload.height,
              imageLoading: false,
            }));
          },
        });

        updateAssistantMsg((m) => ({
          ...m,
          content: result.text || m.content || 'Done.',
          imageUrl: result.image?.imageUrl ?? m.imageUrl,
          imagePrompt: result.image?.imagePrompt ?? m.imagePrompt,
          imageAspectRatio: result.image?.aspectRatio ?? m.imageAspectRatio,
          imageStyleLabel: result.image?.styleLabel ?? m.imageStyleLabel,
          imageWidth: result.image?.width ?? m.imageWidth,
          imageHeight: result.image?.height ?? m.imageHeight,
          imageLoading: false,
          error: undefined,
        }));
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          updateAssistantMsg((m) => ({
            ...m,
            imageLoading: false,
            content: m.content || 'Generation stopped.',
          }));
        } else if (err instanceof ProviderError) {
          updateAssistantMsg((m) => ({
            ...m,
            imageLoading: false,
            error: err.message,
          }));
        } else {
          const message =
            err instanceof Error
              ? err.message
              : 'Network error while contacting the AI provider. Please try again.';
          updateAssistantMsg((m) => ({
            ...m,
            imageLoading: false,
            error: message,
          }));
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setStreamingMessageId((current) => (current === assistantMsgId ? null : current));
        setPendingBuildArtifact((current) =>
          current?.messageId === assistantMsgId ? null : current
        );
        // Sync completed chat turn to Firestore once streaming finishes (quota-efficient)
        const currentUser = firebaseUserRef.current;
        if (currentUser) {
          window.setTimeout(() => {
            const latestChat = chatsRef.current.find((c) => c.id === chatId);
            if (latestChat) {
              void syncChatToCloud(currentUser.uid, latestChat).catch(() => {});
            }
          }, 250);
        }
      }
    },
    [imageOptions, liveOpenRouterPresets, selectedModelId, settings, workspaceMode]
  );

  const sendMessage = useCallback(
    async (
      rawText: string,
      overrideModelId?: string,
      overrideMode?: WorkspaceMode,
      overrideImageOptions?: ImageGenOptions,
      overrideAttachments?: MessageAttachment[]
    ) => {
      const trimmed = rawText.trim();
      const attachmentsToSend = overrideAttachments ?? pendingAttachments;
      if ((!trimmed && attachmentsToSend.length === 0) || streamingMessageId) return;

      const requestedMode = overrideMode ?? workspaceMode;
      const hasUploadedImage = attachmentsToSend.some((a) => a.kind === 'image');
      const hasUploadedPdf = attachmentsToSend.some((a) => a.kind === 'pdf');
      const hasUploadedDoc = attachmentsToSend.some((a) => a.kind === 'document');
      const requestedModel = getModelById(overrideModelId ?? selectedModelId, liveOpenRouterPresets);

      // Smart Auto-Intent Detection: typing an app, website, or follow-up edit starts building immediately
      const autoIntent =
        requestedMode === 'auto'
          ? detectPromptIntent(trimmed, hasUploadedImage || hasUploadedPdf || hasUploadedDoc)
          : null;

      const isFollowUpBuild =
        requestedMode === 'auto' &&
        chatArtifacts.length > 0 &&
        !hasUploadedImage &&
        !hasUploadedPdf &&
        !hasUploadedDoc &&
        autoIntent?.resolvedMode !== 'image' &&
        detectFollowUpBuildEdit(trimmed);

      const resolvedMode: Exclude<WorkspaceMode, 'auto'> =
        requestedMode === 'auto'
          ? isFollowUpBuild
            ? 'builder'
            : autoIntent?.resolvedMode ?? 'chat'
          : requestedMode;

      const effectiveImageOptions: ImageGenOptions = {
        ...(overrideImageOptions ?? imageOptions),
        ...(autoIntent?.suggestedImageOptions ?? {}),
      };

      const isImageGenTurn =
        !hasUploadedImage &&
        !hasUploadedPdf &&
        !hasUploadedDoc &&
        (resolvedMode === 'image' ||
          requestedModel.capability === 'image' ||
          trimmed.toLowerCase().startsWith('/imagine '));

      const usesGeminiMultimodal = hasUploadedImage || hasUploadedPdf;

      const modelForTurn = isImageGenTurn
        ? getModelById('pollinations-image', liveOpenRouterPresets)
        : usesGeminiMultimodal
        ? requestedModel.provider === 'gemini'
          ? requestedModel
          : getModelById('gemini-4-hydrogen', liveOpenRouterPresets)
        : resolvedMode === 'builder' &&
          requestedMode === 'auto' &&
          requestedModel.id === DEFAULT_MODEL_ID
        ? getModelById('gemini-4-hydrogen', liveOpenRouterPresets)
        : requestedModel;

      const ratioPreset = getAspectRatioPreset(effectiveImageOptions.aspectRatio);
      const stylePreset = getArtStylePreset(effectiveImageOptions.style);
      const enginePreset = getImageEnginePreset(effectiveImageOptions.engine);

      const displayModelName = isImageGenTurn
        ? `Nira Studio (${enginePreset.label})`
        : hasUploadedPdf
        ? `${modelForTurn.name} · PDF Reader`
        : hasUploadedImage
        ? `${modelForTurn.name} Vision`
        : modelForTurn.isCustomOpenRouter && settings.customOpenRouterModel.trim()
        ? settings.customOpenRouterModel.trim()
        : modelForTurn.name;

      const now = Date.now();
      const userMsg: Message = {
        id: createId('msg'),
        role: 'user',
        content: trimmed,
        attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
        createdAt: now,
      };
      const assistantMsgId = createId('msg');
      const assistantPlaceholder: Message = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        imageLoading: isImageGenTurn,
        imageAspectRatio: isImageGenTurn ? ratioPreset.id : undefined,
        imageStyleLabel: isImageGenTurn
          ? `${enginePreset.label} · ${stylePreset.label}`
          : undefined,
        imageWidth: isImageGenTurn ? ratioPreset.width : undefined,
        imageHeight: isImageGenTurn ? ratioPreset.height : undefined,
        modelId: modelForTurn.id,
        modelName: displayModelName,
        providerLabel: modelForTurn.providerLabel,
        createdAt: now + 1,
      };

      let targetChatId = activeChatId;
      let historyForRequest: Message[];

      if (!targetChatId || !activeChat) {
        targetChatId = createId('chat');
        const newSession: ChatSession = {
          id: targetChatId,
          title: deriveChatTitle(trimmed, attachmentsToSend),
          messages: [userMsg, assistantPlaceholder],
          modelId: modelForTurn.id,
          createdAt: now,
          updatedAt: now,
        };
        setChats((prev) => [newSession, ...prev]);
        setActiveChatId(targetChatId);
        historyForRequest = [userMsg];
      } else {
        historyForRequest = [...activeChat.messages, userMsg];
        setChats((prev) =>
          prev.map((chat) =>
            chat.id === targetChatId
              ? {
                  ...chat,
                  modelId: modelForTurn.id,
                  updatedAt: now,
                  messages: [...chat.messages, userMsg, assistantPlaceholder],
                }
              : chat
          )
        );
      }

      setPromptInput('');
      setPendingAttachments([]);

      // Immediately open the right-side Studio Preview pane (like Lovable / Google AI Studio)
      if (!isImageGenTurn && resolvedMode === 'builder' && settings.autoOpenPreview !== false) {
        setStandaloneArtifact(null);
        setPendingBuildArtifact({
          id: `artifact_${assistantMsgId}`,
          messageId: assistantMsgId,
          title: deriveChatTitle(trimmed, attachmentsToSend),
          html: '',
          files: [],
          language: 'html',
          isComplete: false,
        });
        setSelectedArtifactMessageId(assistantMsgId);
        setArtifactPanelOpen(true);
        if (window.innerWidth >= 768 && window.innerWidth < 1380) {
          setSidebarOpen(false);
        }
      }

      await executeAssistantTurn(
        targetChatId,
        historyForRequest,
        assistantMsgId,
        modelForTurn.id,
        isImageGenTurn ? 'image' : resolvedMode,
        effectiveImageOptions
      );
    },
    [
      activeChat,
      activeChatId,
      chatArtifacts.length,
      executeAssistantTurn,
      imageOptions,
      liveOpenRouterPresets,
      pendingAttachments,
      selectedModelId,
      settings.customOpenRouterModel,
      streamingMessageId,
      workspaceMode,
    ]
  );

  const handleSubmit = useCallback(() => {
    void sendMessage(promptInput);
  }, [promptInput, sendMessage]);

  const handlePickStarter = useCallback(
    (starter: StarterPrompt | ImageStarterPrompt) => {
      setActiveView('workspace');
      if (isImageStarter(starter)) {
        const nextImgOpts: ImageGenOptions = {
          aspectRatio: starter.aspectRatio,
          style: starter.style,
          engine: starter.engine,
        };
        setImageOptions(nextImgOpts);
        setWorkspaceMode('image');
        void sendMessage(starter.prompt, 'pollinations-image', 'image', nextImgOpts, []);
      } else if (starter.preferImage || starter.targetMode === 'image') {
        const nextImgOpts: ImageGenOptions = {
          ...imageOptions,
          engine: 'flux-realism',
          style: 'realistic',
        };
        setImageOptions(nextImgOpts);
        setWorkspaceMode('image');
        void sendMessage(starter.prompt, 'pollinations-image', 'image', nextImgOpts, []);
      } else {
        const nextMode = starter.targetMode ?? workspaceMode;
        const nextModelId = starter.targetModelId;
        if (nextMode !== workspaceMode) {
          setWorkspaceMode(nextMode);
        }
        if (nextModelId) {
          setSelectedModelId(nextModelId);
        }
        void sendMessage(starter.prompt, nextModelId, nextMode, undefined, []);
      }
    },
    [imageOptions, sendMessage, workspaceMode]
  );

  const handleLaunchTemplate = useCallback(
    (template: StudioTemplate) => {
      stopGeneration();
      setActiveView('workspace');
      setActiveChatId(null);
      setStandaloneArtifact(null);
      setArtifactPanelOpen(false);
      setSelectedArtifactMessageId(null);
      setWorkspaceMode(template.targetMode);

      if (template.targetMode === 'image') {
        const nextImgOpts = template.imageOptions ?? imageOptions;
        setImageOptions(nextImgOpts);
        void sendMessage(template.prompt, 'pollinations-image', 'image', nextImgOpts, []);
      } else {
        const nextModelId = template.targetModelId ?? selectedModelId;
        if (template.targetModelId) {
          setSelectedModelId(template.targetModelId);
        }
        void sendMessage(template.prompt, nextModelId, template.targetMode, undefined, []);
      }
    },
    [imageOptions, selectedModelId, sendMessage, stopGeneration]
  );

  const handleRegenerate = useCallback(
    (assistantMessageId: string, forceModelId?: string) => {
      if (!activeChat || streamingMessageId) return;
      const idx = activeChat.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx === -1) return;

      const existingMsg = activeChat.messages[idx];
      const historyBefore = activeChat.messages.slice(0, idx);
      const prevUserMsg = [...historyBefore].reverse().find((m) => m.role === 'user');
      const prevHasImages = Boolean(
        prevUserMsg?.attachments?.some((a) => a.kind === 'image')
      );
      const regenDetected =
        workspaceMode === 'auto'
          ? detectPromptIntent(prevUserMsg?.content ?? '', prevHasImages)
          : null;

      const isImageRegen =
        !forceModelId &&
        (Boolean(existingMsg.imageUrl) ||
          existingMsg.modelId === 'pollinations-image' ||
          workspaceMode === 'image' ||
          regenDetected?.resolvedMode === 'image');

      const resolvedRegenMode: WorkspaceMode = isImageRegen
        ? 'image'
        : workspaceMode === 'auto'
        ? regenDetected?.resolvedMode ?? 'chat'
        : workspaceMode;

      const targetModel = isImageRegen
        ? getModelById('pollinations-image', liveOpenRouterPresets)
        : getModelById(forceModelId ?? selectedModelId, liveOpenRouterPresets);

      const ratioPreset = getAspectRatioPreset(imageOptions.aspectRatio);
      const stylePreset = getArtStylePreset(imageOptions.style);
      const enginePreset = getImageEnginePreset(imageOptions.engine);

      const displayModelName = isImageRegen
        ? `Nira Studio (${enginePreset.label})`
        : targetModel.isCustomOpenRouter && settings.customOpenRouterModel.trim()
        ? settings.customOpenRouterModel.trim()
        : targetModel.name;

      if (forceModelId) {
        setSelectedModelId(forceModelId);
      }

      setChats((prev) =>
        prev.map((chat) => {
          if (chat.id !== activeChat.id) return chat;
          return {
            ...chat,
            modelId: targetModel.id,
            updatedAt: Date.now(),
            messages: chat.messages.map((m) =>
              m.id === assistantMessageId
                ? {
                    ...m,
                    content: '',
                    imageUrl: undefined,
                    imagePrompt: undefined,
                    imageLoading: isImageRegen,
                    imageAspectRatio: isImageRegen ? ratioPreset.id : undefined,
                    imageStyleLabel: isImageRegen
                      ? `${enginePreset.label} · ${stylePreset.label}`
                      : undefined,
                    imageWidth: isImageRegen ? ratioPreset.width : undefined,
                    imageHeight: isImageRegen ? ratioPreset.height : undefined,
                    error: undefined,
                    modelId: targetModel.id,
                    modelName: displayModelName,
                    providerLabel: targetModel.providerLabel,
                    createdAt: Date.now(),
                  }
                : m
            ),
          };
        })
      );

      void executeAssistantTurn(
        activeChat.id,
        historyBefore,
        assistantMessageId,
        targetModel.id,
        resolvedRegenMode,
        imageOptions
      );
    },
    [
      activeChat,
      executeAssistantTurn,
      imageOptions,
      liveOpenRouterPresets,
      selectedModelId,
      settings.customOpenRouterModel,
      streamingMessageId,
      workspaceMode,
    ]
  );

  const showSplitPreview = Boolean(
    activeView === 'workspace' && artifactPanelOpen && activeArtifact
  );

  // Dedicated full-screen viewer for live published share links (/?app=<slug>)
  if (publishedViewSlug) {
    return (
      <PublishedAppViewer
        slug={publishedViewSlug}
        onExitToWorkspace={handleExitPublishedViewer}
        onRemixApp={handleRemixPublishedApp}
      />
    );
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#FAFBFD] text-slate-900 dark:bg-[#070B14] dark:text-slate-100">
      {/* Collapsible Desktop Studio Rail / Mobile Bottom-Sheet Drawer */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        chats={chats}
        savedApps={savedApps}
        activeChatId={activeChatId}
        activeView={activeView}
        workspaceMode={workspaceMode}
        onNavigateView={(view) => {
          setActiveView(view);
          if (view !== 'workspace') {
            setArtifactPanelOpen(false);
          }
        }}
        onSwitchWorkspaceMode={(nextMode) => {
          setActiveView('workspace');
          handleChangeWorkspaceMode(nextMode);
        }}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        onRenameChat={handleRenameChat}
        selectedModel={selectedModel}
        settings={settings}
        liveOpenRouterModels={liveOpenRouterPresets}
        isRefreshingOpenRouter={isRefreshingOpenRouter}
        onRefreshOpenRouter={() => void handleRefreshOpenRouterModels()}
        onSelectModel={handleSelectModel}
        onOpenSettings={openSettings}
        theme={theme}
        onToggleTheme={toggleTheme}
        cloudUser={cloudUser}
        cloudSyncing={cloudSyncing}
        authLoading={authLoading || !authReady}
        onSignInGoogle={() => void handleSignInGoogle()}
        onSignOut={() => void handleSignOut()}
        isAdmin={isAdmin}
      />

      {/* Main Content Area + Optional Split-Screen Artifact Studio */}
      <div className="nira-canvas-atmosphere flex min-w-0 flex-1 overflow-hidden">
        {/* Left Workspace Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="relative z-40 flex h-13 shrink-0 items-center justify-between gap-1.5 border-b border-slate-200/75 bg-white/78 px-2 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#070B14]/78 sm:h-14 sm:gap-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
              {/* Top-left 3-line menu button (shown when sidebar is collapsed) */}
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Show navigation menu"
                  title="Show menu"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-[#3B82F6] sm:h-9 sm:w-9 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="h-5 w-5"
                  >
                    <path d="M3 6H12.5" />
                    <path d="M3 12H12.5" />
                    <path d="M3 18H12.5" />
                    <path d="M16 6L21 12L16 18" />
                  </svg>
                </button>
              )}

              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="hidden items-center gap-2 rounded-lg pr-1 sm:inline-flex focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
                  aria-label="Nira AI home"
                >
                  <NiraLogo size={26} variant="rounded" className="shadow-xs" />
                  <NiraWordmark className="text-[15px]" />
                  <span className="inline-flex items-center rounded-md bg-gradient-to-r from-[#3B82F6]/12 to-[#06B6D4]/12 px-1.5 py-0.5 font-display text-[10px] font-semibold tracking-wider text-[#2563EB] ring-1 ring-inset ring-[#3B82F6]/25 dark:from-[#3B82F6]/20 dark:to-[#06B6D4]/20 dark:text-[#67E8F9] dark:ring-[#38BDF8]/30 whitespace-nowrap">
                    FREE
                  </span>
                </button>
              )}

              {/* Top Bar Multi-Model Dropdown */}
              <ModelSelector
                selectedModel={selectedModel}
                settings={settings}
                liveOpenRouterModels={liveOpenRouterPresets}
                isRefreshingOpenRouter={isRefreshingOpenRouter}
                onRefreshOpenRouter={() => void handleRefreshOpenRouterModels()}
                onSelectModel={handleSelectModel}
                onChangeThinkingLevel={(level) =>
                  setSettings((prev) => ({ ...prev, thinkingLevel: level }))
                }
                onOpenSettings={openSettings}
                variant="topbar"
              />
            </div>

            {/* Right Action Controls */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              {activeView === 'workspace' && activeArtifact && !artifactPanelOpen && (
                <button
                  type="button"
                  onClick={() => setArtifactPanelOpen(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-2.5 text-xs font-semibold text-white shadow-sm shadow-[#3B82F6]/25 transition-all hover:brightness-110 focus-visible:outline-2 focus-visible:outline-[#3B82F6] sm:h-9 sm:gap-1.5 sm:px-3 whitespace-nowrap"
                >
                  <PanelRightOpen className="h-3.5 w-3.5" />
                  <span>Preview</span>
                </button>
              )}

              {/* Instant Search / Command Palette Trigger */}
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Open command palette"
                title="Search workspace (⌘K / Ctrl+K)"
                className={`${
                  sidebarOpen ? 'hidden sm:inline-flex' : 'inline-flex'
                } h-9 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-2.5 text-xs text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:border-white/[0.08] dark:bg-[#111827]/75 dark:text-slate-400 dark:hover:border-white/15 dark:hover:text-slate-100`}
              >
                <Search className="h-3.5 w-3.5" />
                <kbd className="hidden font-mono text-[10.5px] opacity-75 sm:inline">⌘K</kbd>
              </button>

              {/* Active Chat Export Menu (Markdown / JSON) */}
              {activeView === 'workspace' && activeChat && activeChat.messages.length > 0 && (
                <div ref={exportMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setExportMenuOpen((prev) => !prev)}
                    aria-label="Export conversation"
                    title="Export chat as Markdown or JSON"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#3B82F6] sm:h-9 sm:w-9 dark:text-slate-400 dark:hover:bg-white/[0.07] dark:hover:text-slate-100"
                  >
                    <Download className="h-4 w-4" />
                  </button>

                  {exportMenuOpen && (
                    <div className="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white/95 p-1 shadow-2xl backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#111827]/95">
                      <button
                        type="button"
                        onClick={() => {
                          exportChatAsMarkdown(activeChat);
                          setExportMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#3B82F6] dark:text-[#38BDF8]" />
                        <span>Export Markdown (.md)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          exportChatAsJson(activeChat);
                          setExportMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                      >
                        <FileJson className="h-3.5 w-3.5 text-[#3B82F6] dark:text-[#38BDF8]" />
                        <span>Export JSON (.json)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  aria-label="New chat"
                  title="New session"
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200/85 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-[#3B82F6] sm:h-9 sm:px-3 dark:border-white/[0.08] dark:bg-[#111827]/85 dark:text-slate-200 dark:hover:bg-[#151F33] dark:hover:text-slate-50 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">New</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className={`${
                  sidebarOpen ? 'hidden sm:inline-flex' : 'inline-flex'
                } h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#3B82F6] dark:text-slate-400 dark:hover:bg-white/[0.07] dark:hover:text-slate-100`}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={openSettings}
                aria-label="Open settings"
                title="Workspace settings"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#3B82F6] sm:h-9 sm:w-9 dark:text-slate-400 dark:hover:bg-white/[0.07] dark:hover:text-slate-100"
              >
                <Settings className="h-4 w-4" />
              </button>

              {cloudUser ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title={`Signed in as ${cloudUser.email} (Cloud Sync active) — Click to sign out`}
                  className="hidden h-9 items-center gap-1.5 rounded-xl border border-slate-200/85 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:inline-flex dark:border-white/[0.1] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-[#162138] whitespace-nowrap"
                >
                  {cloudUser.photoURL ? (
                    <img
                      src={cloudUser.photoURL}
                      alt={cloudUser.displayName}
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 rounded-full object-cover"
                    />
                  ) : (
                    <Cloud className="h-3.5 w-3.5 text-[#3B82F6] dark:text-[#38BDF8]" />
                  )}
                  <span className="max-w-[92px] truncate">{cloudUser.displayName}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignInGoogle()}
                  disabled={authLoading}
                  title="Sign in with Google for Cloud Sync & Live App Publish"
                  className={`${
                    sidebarOpen ? 'hidden sm:inline-flex' : 'inline-flex'
                  } h-9 items-center gap-1.5 rounded-xl border border-slate-200/85 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#3B82F6]/40 hover:text-slate-950 disabled:opacity-60 dark:border-white/[0.1] dark:bg-[#111827] dark:text-slate-200 dark:hover:border-[#38BDF8]/40 dark:hover:text-white whitespace-nowrap`}
                >
                  <LogIn className="h-3.5 w-3.5 text-[#3B82F6] dark:text-[#38BDF8]" />
                  <span className="hidden sm:inline">Sign in</span>
                </button>
              )}
            </div>
          </header>

          {/* Main Viewport: Dashboard / Docs / My Apps / Gallery OR Welcome Screen OR Active Chat */}
          {activeView === 'admin' && isAdmin ? (
            <AdminPanel />
          ) : activeView === 'dashboard' ? (
            <main className="flex-1 overflow-y-auto">
              <DashboardView
                chats={chats}
                savedApps={savedApps}
                openRouterCache={openRouterCache}
                isRefreshingOpenRouter={isRefreshingOpenRouter}
                onRefreshOpenRouter={() => void handleRefreshOpenRouterModels()}
                onOpenSettings={openSettings}
                onOpenSavedApp={handleOpenSavedApp}
                onSelectChat={handleSelectChat}
                onNavigateView={setActiveView}
              />
            </main>
          ) : activeView === 'docs' ? (
            <main className="flex-1 overflow-y-auto">
              <DocumentationView
                onOpenSettings={openSettings}
                onNavigateView={setActiveView}
                onSwitchWorkspaceMode={handleChangeWorkspaceMode}
              />
            </main>
          ) : activeView === 'apps' || activeView === 'gallery' ? (
            <main className="flex-1 overflow-y-auto">
              <WorkspaceLibraryView
                view={activeView}
                onChangeView={setActiveView}
                savedApps={savedApps}
                onOpenSavedApp={handleOpenSavedApp}
                onDeleteSavedApp={handleDeleteSavedApp}
                onLaunchTemplate={handleLaunchTemplate}
                onCreateNewApp={() => {
                  handleNewChat();
                  handleChangeWorkspaceMode('builder');
                }}
              />
            </main>
          ) : !activeChat || activeChat.messages.length === 0 ? (
            <main className="flex flex-1 flex-col overflow-y-auto">
              <WelcomeScreen
                promptValue={promptInput}
                onPromptChange={setPromptInput}
                attachments={pendingAttachments}
                onChangeAttachments={setPendingAttachments}
                onSubmit={handleSubmit}
                onStop={stopGeneration}
                onPickStarter={handlePickStarter}
                onLaunchTemplate={handleLaunchTemplate}
                isStreaming={Boolean(streamingMessageId)}
                selectedModel={selectedModel}
                settings={settings}
                onSaveSettings={setSettings}
                theme={theme}
                onToggleTheme={toggleTheme}
                openRouterCache={openRouterCache}
                isRefreshingOpenRouter={isRefreshingOpenRouter}
                onRefreshOpenRouter={() => void handleRefreshOpenRouterModels()}
                onSelectModel={handleSelectModel}
                onOpenSettings={openSettings}
                lastTextModelId={lastTextModelId}
                mode={workspaceMode}
                onChangeMode={handleChangeWorkspaceMode}
                imageOptions={imageOptions}
                onChangeImageOptions={setImageOptions}
                savedApps={savedApps}
                chats={chats}
                onOpenSavedApp={handleOpenSavedApp}
                onSelectChat={handleSelectChat}
                onBrowseAll={(view) => setActiveView(view)}
                cloudUser={cloudUser}
              />
            </main>
          ) : (
            <main className="flex min-h-0 flex-1 flex-col">
              <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto"
              >
                <ChatMessageList
                  messages={activeChat.messages}
                  streamingMessageId={streamingMessageId}
                  theme={theme}
                  onRegenerate={(msgId) => handleRegenerate(msgId)}
                  onSwitchToPollinations={(msgId) => handleRegenerate(msgId, DEFAULT_MODEL_ID)}
                  activeArtifactMessageId={activeArtifact?.messageId ?? null}
                  isArtifactPanelOpen={artifactPanelOpen}
                  onOpenArtifact={handleOpenArtifact}
                />
              </div>

              <div className="shrink-0 bg-gradient-to-t from-[#FAFBFD] via-[#FAFBFD]/95 to-transparent px-3.5 pt-1.5 pb-4 dark:from-[#070B14] dark:via-[#070B14]/95 dark:to-transparent sm:px-6">
                <div className="mx-auto w-full max-w-3xl">
                  <PromptComposer
                    value={promptInput}
                    onChange={setPromptInput}
                    attachments={pendingAttachments}
                    onChangeAttachments={setPendingAttachments}
                    onSubmit={handleSubmit}
                    onStop={stopGeneration}
                    isStreaming={Boolean(streamingMessageId)}
                    selectedModel={selectedModel}
                    settings={settings}
                    onSelectModel={handleSelectModel}
                    onOpenSettings={openSettings}
                    lastTextModelId={lastTextModelId}
                    mode={workspaceMode}
                    onChangeMode={handleChangeWorkspaceMode}
                    imageOptions={imageOptions}
                    onChangeImageOptions={setImageOptions}
                  />
                  <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
                    Nira AI can make mistakes. Verify important code and facts.
                  </p>
                </div>
              </div>
            </main>
          )}
        </div>

        {/* Right Split-Screen Multi-File App Studio & Live Publish Panel */}
        {showSplitPreview && activeArtifact && (
          <ArtifactPanel
            artifact={activeArtifact}
            isStreaming={streamingMessageId === activeArtifact.messageId}
            theme={theme}
            cloudUser={cloudUser}
            isPublishing={isPublishing}
            publishError={publishError}
            onPublishLive={handlePublishLive}
            onUpdateArtifactFiles={handleUpdateArtifactFiles}
            onClose={() => {
              setArtifactPanelOpen(false);
              setStandaloneArtifact(null);
              setPendingBuildArtifact(null);
            }}
          />
        )}
      </div>

      {/* Instant Cmd/Ctrl + K Command Palette */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        chats={chats}
        savedApps={savedApps}
        liveOpenRouterModels={liveOpenRouterPresets}
        selectedModelId={selectedModelId}
        theme={theme}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onOpenSavedApp={handleOpenSavedApp}
        onLaunchTemplate={handleLaunchTemplate}
        onSelectModel={handleSelectModel}
        onSwitchMode={handleChangeWorkspaceMode}
        onNavigateView={setActiveView}
        onToggleTheme={toggleTheme}
        onOpenSettings={() => openSettings()}
      />

      {/* Google AI Studio-Style Workspace Settings & Live OpenRouter Directory Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaveSettings={setSettings}
        theme={theme}
        onToggleTheme={toggleTheme}
        cloudUser={cloudUser}
        chats={chats}
        savedApps={savedApps}
        onClearAllChats={handleClearAllChats}
        openRouterCache={openRouterCache}
        isRefreshingOpenRouter={isRefreshingOpenRouter}
        openRouterRefreshError={openRouterRefreshError}
        onRefreshOpenRouter={handleRefreshOpenRouterModels}
        onSelectLiveModel={(modelId) => {
          handleSelectModel(modelId);
          setSettingsOpen(false);
        }}
      />
    </div>
  );
}
