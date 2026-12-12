import JSZip from 'jszip';
import { ArtifactData, Message, ProjectFile } from '../types/chat';

interface ExtractedBlock {
  lang: string;
  filename?: string;
  code: string;
  closed: boolean;
}

function normalizeLanguage(lang: string, filename?: string): string {
  const clean = lang.toLowerCase().trim();
  if (clean) return clean;
  if (!filename) return 'text';
  const ext = filename.toLowerCase().split('.').pop() || '';
  if (ext === 'htm' || ext === 'html') return 'html';
  if (ext === 'css') return 'css';
  if (ext === 'js' || ext === 'mjs') return 'javascript';
  if (ext === 'jsx') return 'jsx';
  if (ext === 'ts') return 'typescript';
  if (ext === 'tsx') return 'tsx';
  if (ext === 'json') return 'json';
  if (ext === 'svg') return 'svg';
  if (ext === 'md') return 'markdown';
  return ext || 'text';
}

function sanitizeFilePath(raw: string): string {
  return raw
    .trim()
    .replace(/^['"`]|['"`]$/g, '')
    .replace(/^\.?\//, '')
    .replace(/\.\./g, '')
    .replace(/[^a-zA-Z0-9._/-]/g, '')
    .slice(0, 120);
}

function detectFilenameFromHeaderOrBody(
  headerRest: string,
  code: string
): { filename?: string; cleanedCode: string } {
  // 1. Check fence info string: ```html:index.html or ```css file=styles.css or ```js styles.js
  const colonMatch = headerRest.match(/^:([^\s]+)/);
  if (colonMatch) {
    const safe = sanitizeFilePath(colonMatch[1]);
    if (safe) return { filename: safe, cleanedCode: code };
  }

  const attrMatch = headerRest.match(/(?:file|filename|title)=["']?([^\s"']+)["']?/i);
  if (attrMatch) {
    const safe = sanitizeFilePath(attrMatch[1]);
    if (safe) return { filename: safe, cleanedCode: code };
  }

  const barePathMatch = headerRest.trim().match(/^([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]+)$/);
  if (barePathMatch) {
    const safe = sanitizeFilePath(barePathMatch[1]);
    if (safe) return { filename: safe, cleanedCode: code };
  }

  // 2. Check first line comment: <!-- file: index.html --> or // file: app.js or /* file: styles.css */
  const firstLine = code.split('\n')[0] ?? '';
  const commentMatch = firstLine.match(
    /^\s*(?:<!--|\/\/|\/\*|#)\s*(?:file|filename)\s*:\s*([^\s*<>]+)\s*(?:-->|\*\/)?\s*$/i
  );
  if (commentMatch) {
    const safe = sanitizeFilePath(commentMatch[1]);
    if (safe) {
      return { filename: safe, cleanedCode: code };
    }
  }

  return { cleanedCode: code };
}

function parseCodeBlocks(markdown: string): ExtractedBlock[] {
  const blocks: ExtractedBlock[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)([^\r\n]*)\r?\n/g;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(markdown)) !== null) {
    const rawLang = (match[1] || '').toLowerCase();
    const headerRest = match[2] || '';
    const contentStart = match.index + match[0].length;
    const closingIdx = markdown.indexOf('\n```', contentStart);

    if (closingIdx !== -1) {
      const rawCode = markdown.slice(contentStart, closingIdx).trim();
      const { filename, cleanedCode } = detectFilenameFromHeaderOrBody(headerRest, rawCode);
      blocks.push({
        lang: normalizeLanguage(rawLang, filename),
        filename,
        code: cleanedCode,
        closed: true,
      });
      fenceRegex.lastIndex = closingIdx + 4;
    } else {
      const rawCode = markdown.slice(contentStart).trim();
      const { filename, cleanedCode } = detectFilenameFromHeaderOrBody(headerRest, rawCode);
      blocks.push({
        lang: normalizeLanguage(rawLang, filename),
        filename,
        code: cleanedCode,
        closed: false,
      });
      break;
    }
  }

  return blocks;
}

function extractHtmlTitle(html: string, fallbackTitle: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch && titleMatch[1]) {
    const clean = titleMatch[1].replace(/\s+/g, ' ').trim();
    if (clean.length > 0 && clean.length <= 64) {
      return clean;
    }
  }
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1Match && h1Match[1]) {
    const stripped = h1Match[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (stripped.length > 0 && stripped.length <= 56) {
      return stripped;
    }
  }
  return fallbackTitle || 'Nira Web App';
}

export function bundleProjectFiles(
  files: ProjectFile[],
  fallbackTitle = 'Nira Web App'
): string {
  const htmlFile =
    files.find((f) => f.path.toLowerCase() === 'index.html') ||
    files.find((f) => f.language === 'html' || f.path.toLowerCase().endsWith('.html'));

  const cssFiles = files.filter(
    (f) => f.language === 'css' || f.path.toLowerCase().endsWith('.css')
  );
  const jsFiles = files.filter(
    (f) =>
      f.language === 'javascript' ||
      f.language === 'js' ||
      f.path.toLowerCase().endsWith('.js')
  );
  const jsonFiles = files.filter(
    (f) => f.language === 'json' || f.path.toLowerCase().endsWith('.json')
  );

  const combinedCss = cssFiles
    .map((f) => `/* === ${f.path} === */\n${f.content}`)
    .join('\n\n');

  const jsonBootstrap =
    jsonFiles.length > 0
      ? `window.__NIRA_PROJECT_DATA__ = {\n${jsonFiles
          .map((f) => {
            try {
              const parsed = JSON.parse(f.content);
              return `  ${JSON.stringify(f.path)}: ${JSON.stringify(parsed)}`;
            } catch {
              return `  ${JSON.stringify(f.path)}: null`;
            }
          })
          .join(',\n')}\n};`
      : '';

  const combinedJs = [
    jsonBootstrap,
    ...jsFiles.map((f) => `// === ${f.path} ===\n${f.content}`),
  ]
    .filter(Boolean)
    .join('\n\n');

  const rawHtml = htmlFile?.content?.trim() || '';
  const isFullDocument = /<!doctype\s+html/i.test(rawHtml) || /<html[\s>]/i.test(rawHtml);

  if (isFullDocument) {
    let doc = rawHtml;

    // Strip local stylesheet/script link tags that correspond to bundled virtual files so there are no 404s
    for (const cssFile of cssFiles) {
      const escaped = cssFile.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      doc = doc.replace(
        new RegExp(`<link[^>]+href=["'](?:\\.\\/)?${escaped}["'][^>]*>`, 'gi'),
        ''
      );
    }
    for (const jsFile of jsFiles) {
      const escaped = jsFile.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      doc = doc.replace(
        new RegExp(`<script[^>]+src=["'](?:\\.\\/)?${escaped}["'][^>]*>\\s*<\\/script>`, 'gi'),
        ''
      );
    }

    // Ensure Tailwind CDN if utility classes are used without loading Tailwind
    if (
      !/cdn\.tailwindcss\.com/i.test(doc) &&
      !/tailwindcss/i.test(doc) &&
      /class=["'][^"']*(flex|grid|bg-|text-|p-|m-|rounded)/i.test(doc)
    ) {
      if (/<\/head>/i.test(doc)) {
        doc = doc.replace(
          /<\/head>/i,
          '  <script src="https://cdn.tailwindcss.com"></script>\n</head>'
        );
      }
    }

    if (combinedCss && /<\/head>/i.test(doc)) {
      doc = doc.replace(/<\/head>/i, `  <style>\n${combinedCss}\n  </style>\n</head>`);
    }
    if (combinedJs && /<\/body>/i.test(doc)) {
      doc = doc.replace(/<\/body>/i, `  <script>\n${combinedJs}\n  </script>\n</body>`);
    }
    return doc;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${fallbackTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  ${combinedCss ? `<style>\n${combinedCss}\n  </style>` : ''}
</head>
<body class="bg-white text-slate-900 antialiased">
${rawHtml}
${combinedJs ? `<script>\n${combinedJs}\n</script>` : ''}
</body>
</html>`;
}

function transformReactCodeForBrowser(rawCode: string): string {
  let code = rawCode.trim();
  const reactHooks = [
    'useState',
    'useEffect',
    'useMemo',
    'useCallback',
    'useRef',
    'useReducer',
    'useContext',
    'createContext',
    'Fragment',
  ];

  // Replace react imports with global React destructuring
  code = code.replace(
    /^\s*import\s+[\s\S]*?from\s+['"]react(?:-dom(?:\/client)?)?['"]\s*;?\s*$/gm,
    ''
  );
  // Strip other external ESM imports (e.g. lucide-react / css) gracefully so browser Babel never throws
  const importedIcons: string[] = [];
  code = code.replace(
    /^\s*import\s+\{([^}]+)\}\s+from\s+['"]lucide-react['"]\s*;?\s*$/gm,
    (_m, names: string) => {
      names
        .split(',')
        .map((n) => n.trim().split(/\s+as\s+/i).pop()?.trim())
        .filter((n): n is string => Boolean(n && /^[A-Za-z_$][\w$]*$/.test(n)))
        .forEach((n) => importedIcons.push(n));
      return '';
    }
  );
  code = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"]\s*;?\s*$/gm, '');
  code = code.replace(/^\s*import\s+['"][^'"]+['"]\s*;?\s*$/gm, '');

  // Detect exported default component name
  let entryName = 'App';
  const defaultFnMatch = code.match(/export\s+default\s+function\s+([A-Za-z_$][\w$]*)/);
  if (defaultFnMatch) {
    entryName = defaultFnMatch[1];
    code = code.replace(/export\s+default\s+function\s+/, 'function ');
  } else if (/export\s+default\s+function\s*\(/.test(code)) {
    code = code.replace(/export\s+default\s+function\s*\(/, 'function App(');
  } else {
    const defaultIdentMatch = code.match(/export\s+default\s+([A-Za-z_$][\w$]*)\s*;?/);
    if (defaultIdentMatch) {
      entryName = defaultIdentMatch[1];
      code = code.replace(/export\s+default\s+[A-Za-z_$][\w$]*\s*;?/, '');
    } else if (/export\s+default\s+/.test(code)) {
      code = code.replace(/export\s+default\s+/, 'const App = ');
    }
  }
  code = code.replace(/^\s*export\s+(?=(?:const|let|var|function|class)\b)/gm, '');

  const iconFallbacks = importedIcons
    .map(
      (name) =>
        `const ${name} = ({ className = "w-4 h-4", ...props }) => React.createElement("span", { className: "inline-flex items-center justify-center " + className, ...props }, "•");`
    )
    .join('\n');

  return `const { ${reactHooks.join(', ')} } = React;
${iconFallbacks}
${code}
(function () {
  const rootEl = document.getElementById('root');
  const Entry = typeof ${entryName} !== 'undefined' ? ${entryName} : (typeof App !== 'undefined' ? App : null);
  if (rootEl && Entry) {
    ReactDOM.createRoot(rootEl).render(React.createElement(Entry));
  }
})();`;
}

function buildReactPreviewHtml(
  jsxCode: string,
  combinedCss: string,
  fallbackTitle: string
): string {
  const transformed = transformReactCodeForBrowser(jsxCode);
  const safeTitle = fallbackTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  ${combinedCss ? `<style>\n${combinedCss}\n  </style>` : ''}
</head>
<body class="bg-white text-slate-900 antialiased">
  <div id="root"></div>
  <script type="text/babel" data-presets="react,typescript">
${transformed}
  </script>
</body>
</html>`;
}

export function extractArtifactFromContent(
  content: string,
  messageId: string,
  fallbackTitle = 'Generated Web App'
): ArtifactData | null {
  if (!content) return null;

  // Strip reasoning blocks before scanning for code blocks
  const withoutThinking = content.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '');
  const blocks = parseCodeBlocks(withoutThinking);
  if (blocks.length === 0) return null;

  const htmlBlock = blocks.find(
    (b) =>
      b.lang === 'html' ||
      b.lang === 'htm' ||
      b.lang === 'markup' ||
      b.filename?.toLowerCase().endsWith('.html') ||
      b.filename?.toLowerCase().endsWith('.htm') ||
      (/<!doctype\s+html/i.test(b.code) || /<html[\s>]/i.test(b.code))
  );

  if (htmlBlock && htmlBlock.code.length > 20) {
    const projectFiles: ProjectFile[] = [];
    const usedPaths = new Set<string>();

    const registerFile = (path: string, language: string, fileContent: string) => {
      let candidate = path;
      let counter = 2;
      while (usedPaths.has(candidate)) {
        const dotIdx = path.lastIndexOf('.');
        candidate =
          dotIdx > 0
            ? `${path.slice(0, dotIdx)}_${counter}${path.slice(dotIdx)}`
            : `${path}_${counter}`;
        counter++;
      }
      usedPaths.add(candidate);
      projectFiles.push({ path: candidate, language, content: fileContent });
    };

    // Always place index.html first
    registerFile(htmlBlock.filename || 'index.html', 'html', htmlBlock.code);

    // Collect every accompanying CSS / JS / JSON / HTML / SVG project file
    for (const block of blocks) {
      if (block === htmlBlock) continue;
      const isWebAsset =
        block.lang === 'css' ||
        block.lang === 'javascript' ||
        block.lang === 'js' ||
        block.lang === 'json' ||
        block.lang === 'svg' ||
        Boolean(block.filename);

      if (!isWebAsset || block.code.length === 0) continue;

      const defaultName =
        block.lang === 'css'
          ? 'styles.css'
          : block.lang === 'javascript' || block.lang === 'js'
          ? 'app.js'
          : block.lang === 'json'
          ? 'data.json'
          : block.lang === 'svg'
          ? 'graphic.svg'
          : `module.${block.lang || 'txt'}`;

      registerFile(block.filename || defaultName, block.lang, block.code);
    }

    const bundledHtml = bundleProjectFiles(projectFiles, fallbackTitle);
    const allClosed = blocks.every((b) => b.closed);

    return {
      id: `artifact_${messageId}`,
      messageId,
      title: extractHtmlTitle(bundledHtml, fallbackTitle),
      html: bundledHtml,
      files: projectFiles,
      language: 'html',
      isComplete: allClosed && htmlBlock.closed,
    };
  }

  // Handle React / JSX / TSX live component previews seamlessly
  const reactBlock = blocks.find(
    (b) =>
      (b.lang === 'jsx' ||
        b.lang === 'tsx' ||
        b.lang === 'react' ||
        b.filename?.toLowerCase().endsWith('.jsx') ||
        b.filename?.toLowerCase().endsWith('.tsx')) &&
      b.code.length > 30 &&
      (/return\s*\([\s\S]*</.test(b.code) || /<[A-Za-z][A-Za-z0-9]*/.test(b.code))
  );

  if (reactBlock) {
    const cssBlocks = blocks.filter(
      (b) => b.lang === 'css' || b.filename?.toLowerCase().endsWith('.css')
    );
    const combinedCss = cssBlocks.map((b) => b.code).join('\n\n');
    const reactFiles: ProjectFile[] = [
      {
        path: reactBlock.filename || (reactBlock.lang === 'tsx' ? 'App.tsx' : 'App.jsx'),
        language: reactBlock.lang === 'tsx' ? 'typescript' : 'javascript',
        content: reactBlock.code,
      },
      ...cssBlocks.map((b, idx) => ({
        path: b.filename || (idx === 0 ? 'styles.css' : `styles_${idx + 1}.css`),
        language: 'css',
        content: b.code,
      })),
    ];
    const html = buildReactPreviewHtml(reactBlock.code, combinedCss, fallbackTitle);
    const allClosed = blocks.every((b) => b.closed);
    return {
      id: `artifact_${messageId}`,
      messageId,
      title: fallbackTitle || 'React Web App',
      html,
      files: reactFiles,
      language: 'html',
      isComplete: allClosed && reactBlock.closed,
    };
  }

  // Handle pure SVG artifacts cleanly too
  const svgBlock = blocks.find((b) => b.lang === 'svg' && /<svg[\s>]/i.test(b.code));
  if (svgBlock && svgBlock.code.length > 20) {
    const svgFiles: ProjectFile[] = [
      {
        path: svgBlock.filename || 'graphic.svg',
        language: 'svg',
        content: svgBlock.code,
      },
    ];
    const html = bundleProjectFiles(
      [
        {
          path: 'index.html',
          language: 'html',
          content: `<div class="min-h-screen flex items-center justify-center p-8 bg-slate-50">${svgBlock.code}</div>`,
        },
      ],
      fallbackTitle
    );
    return {
      id: `artifact_${messageId}`,
      messageId,
      title: fallbackTitle || 'Interactive Graphic',
      html,
      files: svgFiles,
      language: 'html',
      isComplete: svgBlock.closed,
    };
  }

  return null;
}

export function extractArtifactFromMessage(
  message: Message,
  previousUserPrompt?: string
): ArtifactData | null {
  if (message.role !== 'assistant' || message.error) return null;
  const fallbackTitle = previousUserPrompt
    ? previousUserPrompt.replace(/\s+/g, ' ').trim().slice(0, 48)
    : 'Generated Web App';
  return extractArtifactFromContent(message.content, message.id, fallbackTitle);
}

export async function downloadProjectAsZip(
  title: string,
  files: ProjectFile[],
  bundledHtml: string
): Promise<void> {
  const zip = new JSZip();
  const safeFolder =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'nira-web-app';

  const effectiveFiles =
    files.length > 0
      ? files
      : [{ path: 'index.html', language: 'html', content: bundledHtml }];

  for (const file of effectiveFiles) {
    const cleanPath = sanitizeFilePath(file.path) || 'index.html';
    zip.file(cleanPath, file.content);
  }

  // Include a ready-to-open standalone bundle if multi-file
  if (effectiveFiles.length > 1) {
    zip.file('dist-standalone.html', bundledHtml);
  }

  zip.file(
    'README.md',
    `# ${title}\n\nBuilt with **Nira AI App Studio**.\n\n## Files Included\n${effectiveFiles
      .map((f) => `- \`${f.path}\``)
      .join('\n')}\n\nOpen \`index.html\` (or \`dist-standalone.html\`) directly in any modern browser.\n`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeFolder}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
