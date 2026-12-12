import { ChatSession, SavedAppRecord } from '../types/chat';

function slugifyFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42) || 'nira-chat'
  );
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function chatToMarkdown(chat: ChatSession): string {
  const created = new Date(chat.createdAt).toLocaleString();
  const lines: string[] = [
    `# ${chat.title}`,
    '',
    `Exported from **Nira AI** · Created ${created}`,
    '',
    '---',
    '',
  ];

  for (const msg of chat.messages) {
    const time = new Date(msg.createdAt).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    const heading =
      msg.role === 'user'
        ? `## User (${time})`
        : `## Nira AI${msg.modelName ? ` · ${msg.modelName}` : ''} (${time})`;

    lines.push(heading, '');

    if (msg.attachments && msg.attachments.length > 0) {
      const names = msg.attachments.map((a) => `\`${a.name}\``).join(', ');
      lines.push(`*Attachments:* ${names}`, '');
    }

    if (msg.content) {
      lines.push(msg.content, '');
    }

    if (msg.imageUrl) {
      lines.push(`![${msg.imagePrompt || 'Generated image'}](${msg.imageUrl})`, '');
    }

    lines.push('---', '');
  }

  return lines.join('\n');
}

export function exportChatAsMarkdown(chat: ChatSession): void {
  const md = chatToMarkdown(chat);
  const filename = `${slugifyFilename(chat.title)}.md`;
  triggerDownload(md, filename, 'text/markdown;charset=utf-8');
}

export function exportChatAsJson(chat: ChatSession): void {
  const payload = {
    exportedBy: 'Nira AI',
    exportedAt: new Date().toISOString(),
    chat,
  };
  const filename = `${slugifyFilename(chat.title)}.json`;
  triggerDownload(JSON.stringify(payload, null, 2), filename, 'application/json;charset=utf-8');
}

export function exportAllAsJson(chats: ChatSession[], savedApps: SavedAppRecord[]): void {
  const payload = {
    exportedBy: 'Nira AI',
    exportedAt: new Date().toISOString(),
    chats,
    savedApps,
  };
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `nira-ai-backup-${dateStamp}.json`,
    'application/json;charset=utf-8'
  );
}

export function exportAllAsMarkdown(chats: ChatSession[]): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const sections = chats.map((chat) => chatToMarkdown(chat)).join('\n\n');
  triggerDownload(
    sections,
    `nira-ai-chats-${dateStamp}.md`,
    'text/markdown;charset=utf-8'
  );
}
