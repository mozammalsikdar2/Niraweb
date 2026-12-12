import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ImageStarterPrompt, StarterPrompt } from '../config/models';
import { StudioTemplate } from '../config/templates';
import {
  AIModelPreset,
  AppSettings,
  ChatSession,
  CloudUser,
  ImageGenOptions,
  MessageAttachment,
  OpenRouterFreeCache,
  SavedAppRecord,
  ThemeMode,
  WorkspaceMode,
} from '../types/chat';
import { PromptComposer } from './PromptComposer';
import { DeckTab, WorkspaceDeck } from './WorkspaceDeck';

interface WelcomeScreenProps {
  promptValue: string;
  onPromptChange: (value: string) => void;
  attachments: MessageAttachment[];
  onChangeAttachments: (next: MessageAttachment[]) => void;
  onSubmit: () => void;
  onStop: () => void;
  onPickStarter: (starter: StarterPrompt | ImageStarterPrompt) => void;
  onLaunchTemplate: (template: StudioTemplate) => void;
  isStreaming: boolean;
  selectedModel: AIModelPreset;
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  openRouterCache: OpenRouterFreeCache | null;
  isRefreshingOpenRouter: boolean;
  onRefreshOpenRouter: () => void;
  onSelectModel: (modelId: string) => void;
  onOpenSettings: () => void;
  lastTextModelId: string;
  mode: WorkspaceMode;
  onChangeMode: (mode: WorkspaceMode) => void;
  imageOptions: ImageGenOptions;
  onChangeImageOptions: (options: ImageGenOptions) => void;
  savedApps: SavedAppRecord[];
  chats: ChatSession[];
  onOpenSavedApp: (app: SavedAppRecord) => void;
  onSelectChat: (chatId: string) => void;
  onBrowseAll: (view: 'apps' | 'gallery') => void;
  cloudUser: CloudUser | null;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  promptValue,
  onPromptChange,
  attachments,
  onChangeAttachments,
  onSubmit,
  onStop,
  onLaunchTemplate,
  isStreaming,
  selectedModel,
  settings,
  onSaveSettings,
  theme,
  onToggleTheme,
  openRouterCache,
  isRefreshingOpenRouter,
  onRefreshOpenRouter,
  onSelectModel,
  onOpenSettings,
  lastTextModelId,
  mode,
  onChangeMode,
  imageOptions,
  onChangeImageOptions,
  savedApps,
  chats,
  onOpenSavedApp,
  onSelectChat,
  onBrowseAll,
  cloudUser,
}) => {
  const [deckTab, setDeckTab] = useState<DeckTab>('apps');
  const deckSectionRef = useRef<HTMLElement>(null);

  const greetingName = React.useMemo(() => {
    if (!cloudUser) return 'Nira AI';
    const rawName = (cloudUser.displayName || '').trim();
    if (rawName && rawName.toLowerCase() !== 'user') {
      return rawName.split(/\s+/)[0];
    }
    const emailPrefix = (cloudUser.email || '').split('@')[0]?.trim();
    if (emailPrefix) {
      return emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
    }
    return 'Nira AI';
  }, [cloudUser]);

  const focusComposerWithMode = (nextMode: WorkspaceMode, modelId?: string) => {
    onChangeMode(nextMode);
    if (modelId) {
      onSelectModel(modelId);
    }
    window.setTimeout(() => {
      const textarea = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Prompt input"]');
      textarea?.focus();
    }, 20);
  };

  return (
    <div className="relative flex min-h-full flex-col justify-between overflow-x-clip px-2.5 pt-5 pb-6 sm:px-6 sm:pt-10 sm:pb-8">
      {/* Signature Nira Aurora Horizon Backdrop + Subtle Architectural Grid */}
      <div
        aria-hidden="true"
        className="nira-hero-grid pointer-events-none absolute inset-x-0 top-0 h-[560px]"
      />
      <div
        aria-hidden="true"
        className="nira-aurora-horizon pointer-events-none absolute inset-x-0 top-24 bottom-0"
      />

      {/* Centered Hero + Minimal Chat Box */}
      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center py-3 sm:py-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="mb-4 flex flex-col items-center text-center sm:mb-6"
        >
          <h1
            className="mx-auto max-w-2xl font-display text-[20px] leading-[1.2] font-bold tracking-tight text-slate-900 sm:text-[36px] sm:leading-[1.15] dark:text-slate-50"
            style={{ textWrap: 'balance' }}
          >
            What&apos;s on your mind, {greetingName}?
          </h1>
        </motion.div>

        {/* Focal Anchor: Minimal Lovable-Style Floating Chat Box */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="w-full"
        >
          <PromptComposer
            value={promptValue}
            onChange={onPromptChange}
            attachments={attachments}
            onChangeAttachments={onChangeAttachments}
            onSubmit={onSubmit}
            onStop={onStop}
            isStreaming={isStreaming}
            selectedModel={selectedModel}
            settings={settings}
            onSelectModel={onSelectModel}
            onOpenSettings={onOpenSettings}
            lastTextModelId={lastTextModelId}
            mode={mode}
            onChangeMode={onChangeMode}
            imageOptions={imageOptions}
            onChangeImageOptions={onChangeImageOptions}
            autoFocus
          />
        </motion.div>
      </div>

      {/* Bottom Floating Workspace Showcase Deck (Quick Settings Strip · My Apps · Recent Chats · Gallery · Full Inline Settings) */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full"
      >
        <WorkspaceDeck
          savedApps={savedApps}
          chats={chats}
          settings={settings}
          onSaveSettings={onSaveSettings}
          theme={theme}
          onToggleTheme={onToggleTheme}
          openRouterCache={openRouterCache}
          isRefreshingOpenRouter={isRefreshingOpenRouter}
          onRefreshOpenRouter={onRefreshOpenRouter}
          onOpenSettingsModal={onOpenSettings}
          onOpenSavedApp={onOpenSavedApp}
          onSelectChat={onSelectChat}
          onLaunchTemplate={onLaunchTemplate}
          onStartBuilder={() => focusComposerWithMode('builder', 'gemini-4-hydrogen')}
          onBrowseAll={onBrowseAll}
          activeTab={deckTab}
          onActiveTabChange={setDeckTab}
          sectionRef={deckSectionRef}
        />
      </motion.div>
    </div>
  );
};
