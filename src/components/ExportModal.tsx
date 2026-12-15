import { copyTextSafely } from '../utils/copyText';
import React, { useId, useRef, useState } from 'react';
import { X, Copy, Check, FileText, Code2, Download } from 'lucide-react';
import { Project } from '../types/blueprint';
import { useModalFocus } from '../hooks/useModalFocus';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
}

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose, project }) => {
  const [format, setFormat] = useState<'markdown' | 'json'>('markdown');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const titleId = useId();
  useModalFocus(dialog, isOpen, React.useCallback(() => close.current(), []));

  if (!isOpen) return null;

  const generateMarkdown = () => {
    const bp = project.blueprint;
    return `# Development Blueprint: ${project.title}
**Prepared in HeyTavo**
**App Idea**: ${project.appIdea}
**Experience Level**: ${project.experienceLevel}
**Estimated Duration**: ${bp.overview.estimatedDevDays} days
**Created Date**: ${project.createdAt}

---

## 1. Overview & Architecture
- **Tagline**: ${bp.overview.tagline}
- **Target User**: ${bp.overview.targetUser}
- **Complexity**: ${bp.overview.complexityScore}
- **Frontend Stack**: ${bp.overview.recommendedStack.frontend}
- **Backend Stack**: ${bp.overview.recommendedStack.backend}
- **Database Engine**: ${bp.overview.recommendedStack.database}
- **Auth Strategy**: ${bp.overview.recommendedStack.auth}

### Mentor Note for Beginners:
> ${bp.overview.mentorNoteForBeginner}

---

## 2. Required Pages & Routes
${bp.pages
  .map(
    (p) => `### ${p.name} (\`${p.path}\`)
- **Purpose**: ${p.purpose}
- **User Goal**: ${p.userGoal}
- **Key Components**: ${p.keyComponents.join(', ')}
- **Beginner Trap to Avoid**: ${p.beginnerTrap}
`
  )
  .join('\n')}

---

## 3. Database Schema (PostgreSQL)
\`\`\`sql
${bp.database.sqlSchemaPreview}
\`\`\`

---

## 4. API Endpoints
${bp.backend.endpoints
  .map(
    (e) => `### \`${e.method} ${e.path}\`
${e.summary}
- **Auth Required**: ${e.authRequired ? 'Yes' : 'No'}
${e.requestPayload ? `- **Request Payload**:\n\`\`\`json\n${e.requestPayload}\n\`\`\`` : ''}
- **Response**:\n\`\`\`json\n${e.responsePayload}\n\`\`\`
`
  )
  .join('\n')}

---

## 5. Development Roadmap
${bp.roadmap
  .map(
    (phase) => `### Phase ${phase.phaseNumber}: ${phase.phaseName} (~${phase.estimatedHoursTotal} hours)
${phase.summary}
${phase.tasks
  .map(
    (t) => `- [${t.completed ? 'x' : ' '}] **${t.title}** (${t.estimatedHours}h)
  *Deliverable*: ${t.deliverable}
  *Pitfall*: ${t.criticalBeginnerPitfall}`
  )
  .join('\n')}
`
  )
  .join('\n')}

---

## 6. Security & Best Practices
${bp.security
  .map(
    (s) => `### ${s.title} (${s.category})
- **Do This**: ${s.doThis}
- **Never Do This**: ${s.neverDoThis}
- **Why**: ${s.explanation}
`
  )
  .join('\n')}
`;
  };

  const contentToDisplay =
    format === 'markdown' ? generateMarkdown() : JSON.stringify(project, null, 2);

  const handleCopy = async () => {
    setCopyError('');
    const success = await copyTextSafely(contentToDisplay);
    if (!success) { setCopyError('Clipboard unavailable. Select the content below or use Download.'); return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const extension = format === 'markdown' ? 'md' : 'json';
    const mime = format === 'markdown' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8';
    const safeName = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
    const blob = new Blob([contentToDisplay], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${safeName}-blueprint.${extension}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="w-full max-w-3xl bg-ui-panel border border-ui-line rounded-xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ui-line bg-ui-panel">
          <div>
            <h2 id={titleId} className="text-sm font-semibold text-ui-ink">Export Development Blueprint</h2>
            <p className="text-xs text-ui-muted mt-0.5">
              Copy or download your blueprint for HeyTavo, Google AI Studio, or Antigravity IDE
            </p>
          </div>
          <button
            type="button"
            aria-label="Close blueprint export"
            onClick={onClose}
            className="p-1.5 text-ui-muted hover:text-ui-ink rounded-md hover:bg-ui-hover transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Selector Bar */}
        <div className="flex flex-wrap gap-3 items-center justify-between px-4 sm:px-6 py-3 border-b border-ui-line bg-ui-panel">
          <div className="flex items-center gap-1 p-1 bg-ui-panel rounded-lg border border-ui-line text-xs">
            <button
              aria-pressed={format === 'markdown'}
              onClick={() => setFormat('markdown')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded font-medium transition-colors ${
                format === 'markdown'
                  ? 'bg-ui-solid text-ui-ink shadow-sm'
                  : 'text-ui-muted hover:text-ui-body'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Markdown (.md)
            </button>
            <button
              aria-pressed={format === 'json'}
              onClick={() => setFormat('json')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded font-medium transition-colors ${
                format === 'json'
                  ? 'bg-ui-solid text-ui-ink shadow-sm'
                  : 'text-ui-muted hover:text-ui-body'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              JSON (.json)
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ui-body bg-ui-hover hover:bg-ui-hover border border-ui-line rounded-md transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ui-on-solid bg-ui-solid hover:bg-ui-solid-hover rounded-md transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-ui-success" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {copyError && <p role="alert" className="px-4 py-2 text-xs text-ui-warning">{copyError}</p>}
        {/* Content Viewer */}
        <div className="p-6 overflow-y-auto font-mono text-xs text-ui-body bg-ui-panel select-all leading-relaxed whitespace-pre-wrap">
          {contentToDisplay}
        </div>
      </div>
    </div>
  );
};
