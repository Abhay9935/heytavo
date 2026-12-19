import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { privacyPolicyMarkdown, termsOfServiceMarkdown } from '../../data/legalContent';

/**
 * Renders the Privacy Policy / Terms of Service markdown from
 * src/data/legalContent.ts. Supports only the constructs those documents
 * use: `#`/`##` headings, `-` lists, `**bold**`, and bare URLs.
 * Text is rendered as React nodes (no innerHTML), so document content
 * can never inject markup.
 */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g).filter(Boolean);
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={key} className="font-semibold text-ui-ink">{part.slice(2, -2)}</strong>;
    }
    if (/^https?:\/\//.test(part)) {
      return (
        <a key={key} href={part} target="_blank" rel="noreferrer" className="text-ui-accent underline underline-offset-2 hover:opacity-80">
          {part}
        </a>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function LegalDocument({ markdown }: { markdown: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = markdown.split('\n');
  let listItems: string[] = [];

  const flushList = () => {
    if (!listItems.length) return;
    const items = listItems;
    listItems = [];
    blocks.push(
      <ul key={`list-${blocks.length}`} className="list-disc space-y-2 pl-6">
        {items.map((item, index) => (
          <li key={index}>{renderInline(item, `li-${blocks.length}-${index}`)}</li>
        ))}
      </ul>,
    );
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      return;
    }
    if (line.startsWith('- ')) {
      listItems.push(line.slice(2));
      return;
    }
    flushList();
    if (line.startsWith('## ')) {
      blocks.push(
        <h2 key={index} className="pt-4 text-xl font-bold text-ui-ink">{renderInline(line.slice(3), `h2-${index}`)}</h2>,
      );
    } else if (line.startsWith('# ')) {
      blocks.push(
        <h1 key={index} className="text-3xl font-bold text-ui-ink">{renderInline(line.slice(2), `h1-${index}`)}</h1>,
      );
    } else {
      blocks.push(<p key={index}>{renderInline(line, `p-${index}`)}</p>);
    }
  });
  flushList();

  return <div className="space-y-4 text-[15px] leading-relaxed text-ui-body">{blocks}</div>;
}

export function LegalScreen({ markdown, onNavigate }: { markdown: string; onNavigate: (screen: ScreenId) => void }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <button
        type="button"
        onClick={() => onNavigate('landing')}
        className="mb-8 flex items-center gap-2 text-sm font-medium text-ui-muted hover:text-ui-accent"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Back to home
      </button>
      <LegalDocument markdown={markdown} />
      <footer className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-ui-line pt-6 text-sm text-ui-muted">
        <a href="/privacy" className="hover:text-ui-accent">Privacy Policy</a>
        <a href="/terms" className="hover:text-ui-accent">Terms of Service</a>
        <button type="button" onClick={() => onNavigate('landing')} className="hover:text-ui-accent">Home</button>
      </footer>
    </div>
  );
}

export function PrivacyPolicyScreen({ onNavigate }: { onNavigate: (screen: ScreenId) => void }) {
  return <LegalScreen markdown={privacyPolicyMarkdown} onNavigate={onNavigate} />;
}

export function TermsOfServiceScreen({ onNavigate }: { onNavigate: (screen: ScreenId) => void }) {
  return <LegalScreen markdown={termsOfServiceMarkdown} onNavigate={onNavigate} />;
}
