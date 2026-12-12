import JSZip from 'jszip';
import { MessageAttachment } from '../types/chat';

const ALLOWED_TEXT_EXTENSIONS = new Set([
  'txt',
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'html',
  'htm',
  'css',
  'json',
  'md',
  'csv',
  'xml',
  'yaml',
  'yml',
  'sql',
  'sh',
  'env',
  'log',
]);

const MAX_TEXT_BYTES = 1024 * 1024; // 1 MB
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DOCX_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB raw before resize
const MAX_IMAGE_DIMENSION = 1280;

export const FILE_ACCEPT_ATTR =
  '.pdf,.docx,.pptx,.txt,.js,.jsx,.ts,.tsx,.py,.html,.htm,.css,.json,.md,.csv,.sql,.yaml,.yml,image/*';

function createAttachmentId(): string {
  return `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsText(file);
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function extractDocxText(file: File): Promise<{ text: string; paragraphCount: number }> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    throw new Error(`"${file.name}" does not appear to be a valid .docx document.`);
  }
  const xmlText = await docEntry.async('text');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
  const lines: string[] = [];

  for (const p of paragraphs) {
    const textNodes = Array.from(p.getElementsByTagName('w:t'));
    const line = textNodes.map((n) => n.textContent ?? '').join('').trim();
    if (line) {
      lines.push(line);
    }
  }

  const combined = lines.join('\n\n').slice(0, 50_000);
  if (!combined) {
    throw new Error(`No readable text was found inside "${file.name}".`);
  }
  return { text: combined, paragraphCount: lines.length };
}

async function extractPptxText(file: File): Promise<{ text: string; slideCount: number }> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)/i)?.[1] ?? '0', 10);
      const numB = parseInt(b.match(/slide(\d+)/i)?.[1] ?? '0', 10);
      return numA - numB;
    });

  if (slidePaths.length === 0) {
    throw new Error(`"${file.name}" does not contain readable presentation slides.`);
  }

  const parser = new DOMParser();
  const slideSections: string[] = [];

  for (let idx = 0; idx < slidePaths.length; idx++) {
    const xmlText = await zip.files[slidePaths[idx]].async('text');
    const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
    const nodes = Array.from(xmlDoc.getElementsByTagName('a:t'));
    const text = nodes.map((n) => n.textContent ?? '').join(' ').replace(/\s+/g, ' ').trim();
    if (text) {
      slideSections.push(`Slide ${idx + 1}: ${text}`);
    }
  }

  const combined = slideSections.join('\n\n').slice(0, 50_000);
  return {
    text: combined || 'Empty presentation slides.',
    slideCount: slidePaths.length,
  };
}

function readAndOptimizeImage(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read image ${file.name}`));
    reader.onload = () => {
      const originalDataUrl = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () =>
        resolve({ dataUrl: originalDataUrl, mimeType: file.type || 'image/jpeg' });
      img.onload = () => {
        const { width, height } = img;
        const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: originalDataUrl, mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const optimized = canvas.toDataURL(outputMime, 0.86);
        resolve({ dataUrl: optimized, mimeType: outputMime });
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export interface FileParseResult {
  attachments: MessageAttachment[];
  errors: string[];
}

export async function parseUploadedFiles(files: FileList | File[]): Promise<FileParseResult> {
  const list = Array.from(files);
  const attachments: MessageAttachment[] = [];
  const errors: string[] = [];

  for (const file of list) {
    const isImage = file.type.startsWith('image/');
    const ext = getExtension(file.name);
    const isPdf = file.type === 'application/pdf' || ext === 'pdf';
    const isDocx =
      ext === 'docx' ||
      file.type ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const isPptx =
      ext === 'pptx' ||
      file.type ===
        'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    const isText = file.type.startsWith('text/') || ALLOWED_TEXT_EXTENSIONS.has(ext);

    if (isImage) {
      if (file.size > MAX_IMAGE_BYTES) {
        errors.push(`${file.name} is larger than 8 MB.`);
        continue;
      }
      try {
        const { dataUrl, mimeType } = await readAndOptimizeImage(file);
        attachments.push({
          id: createAttachmentId(),
          kind: 'image',
          name: file.name,
          size: file.size,
          mimeType,
          dataUrl,
          metaLabel: 'Gemini 4 Vision',
        });
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Failed to process ${file.name}`);
      }
      continue;
    }

    if (isPdf) {
      if (file.size > MAX_PDF_BYTES) {
        errors.push(`${file.name} exceeds the 10 MB PDF limit.`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        attachments.push({
          id: createAttachmentId(),
          kind: 'pdf',
          name: file.name,
          size: file.size,
          mimeType: 'application/pdf',
          dataUrl,
          metaLabel: 'PDF · Gemini 4 Reader',
        });
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Failed to read PDF ${file.name}`);
      }
      continue;
    }

    if (isDocx) {
      if (file.size > MAX_DOCX_BYTES) {
        errors.push(`${file.name} exceeds the 10 MB Word document limit.`);
        continue;
      }
      try {
        const { text, paragraphCount } = await extractDocxText(file);
        attachments.push({
          id: createAttachmentId(),
          kind: 'document',
          name: file.name,
          size: file.size,
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          textContent: text,
          metaLabel: `Word DOCX · ${paragraphCount} blocks`,
        });
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Failed to parse ${file.name}`);
      }
      continue;
    }

    if (isPptx) {
      if (file.size > MAX_DOCX_BYTES) {
        errors.push(`${file.name} exceeds the 10 MB presentation limit.`);
        continue;
      }
      try {
        const { text, slideCount } = await extractPptxText(file);
        attachments.push({
          id: createAttachmentId(),
          kind: 'document',
          name: file.name,
          size: file.size,
          mimeType:
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          textContent: text,
          metaLabel: `Slides · ${slideCount} pages`,
        });
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Failed to parse ${file.name}`);
      }
      continue;
    }

    if (isText) {
      if (file.size > MAX_TEXT_BYTES) {
        errors.push(`${file.name} exceeds the 1 MB text file limit.`);
        continue;
      }
      try {
        const textContent = await readTextFile(file);
        attachments.push({
          id: createAttachmentId(),
          kind: 'text',
          name: file.name,
          size: file.size,
          mimeType: file.type || 'text/plain',
          textContent,
        });
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Failed to read ${file.name}`);
      }
      continue;
    }

    errors.push(
      `Unsupported file "${file.name}". Upload PDF, Word (.docx), PowerPoint (.pptx), code/CSV/TXT, or images.`
    );
  }

  return { attachments, errors };
}
