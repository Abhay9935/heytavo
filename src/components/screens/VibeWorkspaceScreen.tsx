import '../../styles/workspace-tools.css';
import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useMemo, useState } from 'react';
import { FileCode2, Monitor, Play, Smartphone, Sparkles, Tablet, WandSparkles } from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { useAuth } from '../../firebase/authContext';
import { recordActivity } from '../../utils/activityStore';
import { askFirebaseMentor } from '../../firebase/aiLogicService';

type DraftFile = { name: string; language: string; content: string };
type Device = 'desktop' | 'tablet' | 'mobile';

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );

const starterFiles = (project: Project): DraftFile[] => [
  {
    name: 'index.html',
    language: 'html',
    content: `<main class="app-shell">\n  <section class="hero">\n    <p class="eyebrow">LOCAL DRAFT</p>\n    <h1>${escapeHtml(project.title)}</h1>\n    <p>${escapeHtml(project.appIdea)}</p>\n    <button id="primary-action">Try primary action</button>\n    <p id="status" class="status">Ready.</p>\n  </section>\n</main>`,
  },
  {
    name: 'styles.css',
    language: 'css',
    content: `* { box-sizing: border-box; }\nbody { margin: 0; min-height: 100vh; font-family: Inter, system-ui, sans-serif; background: #070b16; color: #e5e7eb; }\n.app-shell { min-height: 100vh; display: grid; place-items: center; padding: 32px; }\n.hero { width: min(720px, 100%); padding: 32px; border: 1px solid rgba(255,255,255,.1); border-radius: 24px; background: rgba(15,23,42,.78); }\n.eyebrow { font-size: 11px; letter-spacing: .18em; color: #67e8f9; }\nh1 { margin: 10px 0; font-size: clamp(32px, 8vw, 64px); }\np { color: #94a3b8; line-height: 1.65; }\nbutton { border: 0; border-radius: 12px; padding: 12px 16px; background: #7c3aed; color: white; font-weight: 700; cursor: pointer; }\n.status { margin-top: 14px; font-size: 12px; }`,
  },
  {
    name: 'script.js',
    language: 'javascript',
    content: `const button = document.querySelector('#primary-action');\nconst status = document.querySelector('#status');\nbutton?.addEventListener('click', () => {\n  status.textContent = 'Interaction works in this local preview.';\n});`,
  },
];

const extractCode = (text: string) =>
  text.match(/```(?:html|css|javascript|js|tsx|jsx|ts)?\s*\n([\s\S]*?)```/i)?.[1]?.trim() || '';

export const VibeWorkspaceScreen: React.FC<{ project: Project }> = ({ project }) => {
  const { user } = useAuth();
  const storageKey = `devmentor_vibe_workspace:${user?.uid || 'anonymous'}:${project.id}`;
  const [files, setFiles] = useState<DraftFile[]>(() => {
    try {
      const saved = JSON.parse(storage.getItem(storageKey) || 'null');
      return Array.isArray(saved) &&
        saved.length &&
        saved.every(
          (file: unknown) =>
            file &&
            typeof file === 'object' &&
            'name' in file &&
            typeof file.name === 'string' &&
            'content' in file &&
            typeof file.content === 'string' &&
            'language' in file &&
            typeof file.language === 'string',
        )
        ? saved
        : starterFiles(project);
    } catch {
      return starterFiles(project);
    }
  });
  const [activeName, setActiveName] = useState('index.html');
  const [device, setDevice] = useState<Device>('desktop');
  const [assistant, setAssistant] = useState('');
  const [loading, setLoading] = useState(false);
  const [storageError, setStorageError] = useState('');
  const active = files.find((file) => file.name === activeName) || files[0];
  const html = files.find((file) => file.name === 'index.html')?.content || '';
  const css = files.find((file) => file.name === 'styles.css')?.content || '';
  const js = files.find((file) => file.name === 'script.js')?.content || '';
  const nonce = document.querySelector<HTMLMetaElement>('meta[name="devmentor-csp-nonce"]')?.content || '';
  const srcDoc = useMemo(
    () =>
      `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body>${html}<script nonce="${nonce}">${js.replace(/<\/script/gi, '<\\/script')}<\/script></body></html>`,
    [html, css, js, nonce],
  );
  const width = device === 'desktop' ? '100%' : device === 'tablet' ? '768px' : '390px';

  const updateFile = (content: string) => {
    const next = files.map((file) => (file.name === active.name ? { ...file, content } : file));
    setFiles(next);
    if (!storage.setItem(storageKey, JSON.stringify(next)))
      setStorageError(
        'Draft updated in memory. Browser storage is unavailable; copy your work before closing this session.',
      );
  };
  const ask = async (action: string) => {
    setLoading(true);
    setAssistant('');
    try {
      const data = await askFirebaseMentor({
        project,
        copilotMode: 'guided',
        contextPage: 'Workspace · Local Draft',
        conversation: [],
        message: `${action} this browser-local draft. This is NOT the real repository, so do not claim to edit repository files or deploy anything.\n\nFile: ${active.name}\nLanguage: ${active.language}\n\n${active.content.slice(0, 14000)}\n\nIf you propose replacement code, return one fenced code block for this file and then short verification steps.`,
      });
      setAssistant(data.answer || 'No result returned.');
      if (user?.uid)
        recordActivity(user.uid, {
          type: 'ai',
          title: `Local draft: ${action}`,
          detail: active.name,
          projectId: project.id,
          screen: 'vibe_workspace',
          severity: 'info',
        });
    } catch (e: any) {
      setAssistant(userFacingError(e, 'HeyTavo request failed.'));
    } finally {
      setLoading(false);
    }
  };
  const returnedCode = extractCode(assistant);

  const [layout, setLayout] = useState<'Editor' | 'Split' | 'Preview'>('Split');
  return (
    <div className="workspace-tool">
      <header className="tool-heading">
        <div>
          <span className="tool-tag">
            <FileCode2 size={17} />
            Browser sandbox
          </span>
          <h1>Local Draft Files</h1>
          <p>
            Experiment with HTML, CSS and JavaScript. Changes stay in this browser and leave your repository
            and live site untouched.
          </p>
        </div>
        <div className="tool-options" role="group" aria-label="Editor layout">
          {(['Editor', 'Split', 'Preview'] as const).map((mode) => (
            <button key={mode} onClick={() => setLayout(mode)} aria-pressed={layout === mode}>
              {mode}
            </button>
          ))}
        </div>
      </header>
      {storageError && (
        <p role="alert" className="text-sm text-ui-warning">
          {storageError}
        </p>
      )}
      <div className={`grid gap-4 ${layout === 'Split' ? 'xl:grid-cols-2' : ''}`}>
        {layout !== 'Preview' && (
          <section className="tool-card flex flex-col overflow-hidden">
            <div className="flex flex-wrap gap-1 border-b border-ui-line mb-3">
              {files.map((file) => (
                <button
                  key={file.name}
                  onClick={() => {
                    if (active.name !== file.name) {
                      setActiveName(file.name);
                      setAssistant('');
                    }
                  }}
                  disabled={loading}
                  aria-pressed={file === active}
                  className={`text-xs font-mono p-2.5 border-b-2 ${active.name === file.name ? 'border-ui-accent text-ui-accent' : 'border-transparent text-ui-muted hover:text-ui-body'}`}
                >
                  {file.name}
                </button>
              ))}
            </div>
            <textarea
              aria-label={'Edit ' + active.name}
              value={active.content}
              onChange={(event) => updateFile(event.target.value)}
              spellCheck={false}
              className="flex-1 w-full min-h-72 xl:min-h-[26rem] resize-y font-mono text-[13px] leading-6 p-3 rounded-xl bg-ui-inset"
            />
            <div className="flex gap-3 items-center justify-between mt-3 text-xs text-ui-muted">
              <span>
                {active.content.split('\n').length} lines · {active.language}
              </span>
              <span>{storageError ? 'Unsaved changes' : 'Autosave in this browser'}</span>
            </div>
          </section>
        )}
        {layout !== 'Editor' && (
          <section className="tool-card flex flex-col">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="flex gap-2 items-center text-sm font-semibold">
                <Play size={16} className="text-ui-success" /> Live local preview
              </h2>
              <div className="tool-options" role="group" aria-label="Preview size">
                {(
                  [
                    ['desktop', Monitor],
                    ['tablet', Tablet],
                    ['mobile', Smartphone],
                  ] as const
                ).map(([id, Icon]) => (
                  <button
                    key={id}
                    onClick={() => setDevice(id)}
                    aria-pressed={device === id}
                    aria-label={id + ' preview'}
                    title={id}
                  >
                    <Icon size={16} />
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 bg-ui-inset rounded-xl flex-1 overflow-auto">
              <iframe
                title="Local Vibe Workspace preview"
                sandbox="allow-scripts"
                srcDoc={srcDoc}
                style={{
                  width,
                  height: '100%',
                  minHeight: '26rem',
                  margin: '0 auto',
                  display: 'block',
                  border: '0',
                  background: 'white',
                }}
              />
            </div>
          </section>
        )}
      </div>
      <aside className="tool-card">
        <h2 className="flex gap-2 items-center font-bold">
          <DevMentorLogoIcon className="size-5" /> HeyTavo for {active.name}
        </h2>
        <p className="text-sm text-ui-muted mt-2">
          HeyTavo receives the selected file and project context. Review suggestions before applying them.
        </p>
        <div className="tool-actions mt-4">
          {[
            ['Explain', 'Explain'],
            ['Debug', 'Debug'],
            ['Improve', 'Improve'],
            ['Generate tests', 'Generate tests for'],
            ['Review UI source', 'Review UI structure and hierarchy based only on the supplied source of'],
            ['Check accessibility', 'Check the accessibility of'],
            ['Check responsiveness', 'Check the responsive layout of'],
          ].map(([label, action]) => (
            <button className="tool-button" key={label} onClick={() => ask(action)} disabled={loading}>
              <Sparkles size={15} className="text-ui-accent" />
              {label}
            </button>
          ))}
        </div>
        {(loading || assistant) && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-ui-line bg-ui-inset p-4 whitespace-pre-wrap text-sm leading-6 text-ui-body overflow-auto"
          >
            {loading ? 'HeyTavo is reviewing this local draft…' : assistant}
          </div>
        )}
        {returnedCode && (
          <button onClick={() => updateFile(returnedCode)} className="tool-button mt-3">
            <WandSparkles size={16} />
            Use returned code in local draft
          </button>
        )}
      </aside>
    </div>
  );
};
