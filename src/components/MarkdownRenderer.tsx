import React, { useState } from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Check, ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { ThemeMode } from '../types/chat';

interface MarkdownRendererProps {
  content: string;
  theme: ThemeMode;
  isStreaming?: boolean;
}

interface ParsedReasoning {
  reasoning: string | null;
  isThinkingInProgress: boolean;
  answer: string;
}

function splitReasoning(raw: string): ParsedReasoning {
  const openTag = '<think>';
  const closeTag = '</think>';
  const startIdx = raw.indexOf(openTag);
  if (startIdx === -1) {
    return { reasoning: null, isThinkingInProgress: false, answer: raw };
  }

  const endIdx = raw.indexOf(closeTag, startIdx + openTag.length);
  if (endIdx === -1) {
    return {
      reasoning: raw.slice(startIdx + openTag.length).trim(),
      isThinkingInProgress: true,
      answer: raw.slice(0, startIdx).trim(),
    };
  }

  const reasoning = raw.slice(startIdx + openTag.length, endIdx).trim();
  const before = raw.slice(0, startIdx).trim();
  const after = raw.slice(endIdx + closeTag.length).trim();
  const answer = [before, after].filter(Boolean).join('\n\n');

  return { reasoning, isThinkingInProgress: false, answer };
}

interface CodeBlockProps {
  language: string;
  code: string;
  theme: ThemeMode;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ language, code, theme }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via textarea
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const displayLang = language || 'text';

  return (
    <div className="my-4 overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-50 dark:border-white/[0.08] dark:bg-[#0D1322]">
      <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-100/80 px-4 py-2 dark:border-white/[0.07] dark:bg-[#111827]">
        <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-400">
          {displayLang}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-200/80 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 whitespace-nowrap shrink-0"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto">
        <SyntaxHighlighter
          language={language || 'text'}
          style={theme === 'dark' ? oneDark : oneLight}
          customStyle={{
            margin: 0,
            padding: '1rem 1.125rem',
            background: 'transparent',
            fontSize: '0.84rem',
            lineHeight: '1.6',
          }}
          codeTagProps={{
            style: {
              fontFamily: 'var(--font-mono)',
            },
          }}
          PreTag="div"
        >
          {code}
        </SyntaxHighlighter>
      </div>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  theme,
  isStreaming = false,
}) => {
  const { reasoning, isThinkingInProgress, answer } = splitReasoning(content);
  const [showReasoning, setShowReasoning] = useState(false);

  const components: Components = {
    code({ className, children, ...props }) {
      const match = /language-([\w-]+)/.exec(className || '');
      const rawCode = String(children).replace(/\n$/, '');
      const isBlock = Boolean(match) || rawCode.includes('\n');

      if (isBlock) {
        return <CodeBlock language={match ? match[1] : 'text'} code={rawCode} theme={theme} />;
      }

      return (
        <code
          className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.86em] font-medium text-zinc-800 dark:bg-zinc-800/90 dark:text-zinc-200"
          {...props}
        >
          {children}
        </code>
      );
    },
    pre({ children }) {
      return <>{children}</>;
    },
    h1({ children }) {
      return (
        <h1 className="mt-6 mb-3 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 first:mt-0">
          {children}
        </h1>
      );
    },
    h2({ children }) {
      return (
        <h2 className="mt-5 mb-2.5 text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 first:mt-0">
          {children}
        </h2>
      );
    },
    h3({ children }) {
      return (
        <h3 className="mt-4 mb-2 text-base font-semibold text-zinc-900 dark:text-zinc-100 first:mt-0">
          {children}
        </h3>
      );
    },
    p({ children }) {
      return (
        <p className="mb-3.5 text-[15px] leading-[1.7] text-zinc-800 last:mb-0 dark:text-zinc-200">
          {children}
        </p>
      );
    },
    ul({ children }) {
      return (
        <ul className="mb-4 list-disc space-y-1.5 pl-5 text-[15px] leading-[1.68] text-zinc-800 dark:text-zinc-200">
          {children}
        </ul>
      );
    },
    ol({ children }) {
      return (
        <ol className="mb-4 list-decimal space-y-1.5 pl-5 text-[15px] leading-[1.68] text-zinc-800 dark:text-zinc-200">
          {children}
        </ol>
      );
    },
    li({ children }) {
      return <li className="pl-0.5">{children}</li>;
    },
    blockquote({ children }) {
      return (
        <blockquote className="my-4 rounded-xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 text-[14.5px] text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300">
          {children}
        </blockquote>
      );
    },
    table({ children }) {
      return (
        <div className="my-4 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full border-collapse text-left text-sm tabular-nums">{children}</table>
        </div>
      );
    },
    thead({ children }) {
      return (
        <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/70">
          {children}
        </thead>
      );
    },
    th({ children }) {
      return (
        <th className="px-4 py-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          {children}
        </th>
      );
    },
    td({ children }) {
      return (
        <td className="border-t border-zinc-200/70 px-4 py-2.5 text-zinc-700 dark:border-zinc-800/70 dark:text-zinc-300">
          {children}
        </td>
      );
    },
    hr() {
      return <hr className="my-5 border-zinc-200 dark:border-zinc-800" />;
    },
    a({ href, children }) {
      const safeHref =
        href && /^(https?:|mailto:|#)/i.test(href.trim()) ? href.trim() : undefined;
      if (!safeHref) {
        return <span className="font-medium text-zinc-700 dark:text-zinc-300">{children}</span>;
      }
      return (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#2563EB] underline decoration-[#3B82F6]/40 underline-offset-2 transition-colors hover:decoration-[#3B82F6] dark:text-[#38BDF8] dark:decoration-[#38BDF8]/40 dark:hover:decoration-[#38BDF8]"
        >
          {children}
        </a>
      );
    },
    strong({ children }) {
      return <strong className="font-semibold text-slate-900 dark:text-slate-50">{children}</strong>;
    },
  };

  return (
    <div className="min-w-0 break-words">
      {reasoning !== null && (
        <div className="mb-4 rounded-2xl border border-slate-200/90 bg-slate-50/80 dark:border-white/[0.08] dark:bg-[#111827]/85">
          <button
            type="button"
            onClick={() => setShowReasoning((prev) => !prev)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            <span className="inline-flex items-center gap-1.5">
              {showReasoning || isThinkingInProgress ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <span>{isThinkingInProgress && isStreaming ? 'Reasoning in progress...' : 'Thought process'}</span>
            </span>
            <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
              {reasoning.length} chars
            </span>
          </button>
          {(showReasoning || isThinkingInProgress) && (
            <div className="border-t border-zinc-200/80 px-3.5 py-3 text-xs leading-relaxed whitespace-pre-wrap text-zinc-600 dark:border-zinc-800/80 dark:text-zinc-400">
              {reasoning}
              {isThinkingInProgress && isStreaming && <span className="nira-streaming-caret" />}
            </div>
          )}
        </div>
      )}

      {answer ? (
        <div>
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
            {answer}
          </ReactMarkdown>
          {isStreaming && !isThinkingInProgress && (
            <span className="nira-streaming-caret text-[#005CFF] dark:text-[#3D85FF]" />
          )}
        </div>
      ) : isStreaming && !reasoning ? (
        <div className="flex items-center gap-2 py-1 text-sm text-zinc-500 dark:text-zinc-400">
          <span>Generating response</span>
          <span className="nira-streaming-caret text-[#005CFF] dark:text-[#3D85FF]" />
        </div>
      ) : null}
    </div>
  );
};
