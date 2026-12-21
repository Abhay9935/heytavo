import { StudioFrame } from '../StudioFrame';
import { useState } from 'react';
import type { DraftFile } from '../files';
import { changedFiles, type Approve, type Version } from './model';
import { preview } from './preview';

export function Comparison({ before, after }: { before: DraftFile[]; after: DraftFile[] }) {
  const names = changedFiles(before, after);
  if (!names.length) return <p>These files are identical.</p>;
  return (
    <div>
      {names.map((name) => (
        <details key={name}>
          <summary>Compare {name}</summary>
          <div className="ls-pair">
            {[before, after].map((files, i) => (
              <div key={i}>
                <strong>{i ? 'After' : 'Before'}</strong>
                <pre>{files.find((f) => f.name === name)?.content ?? 'File absent'}</pre>
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

type Props = { versions: Version[]; files: DraftFile[]; approve: Approve; save: (name: string) => void };
export function Versions({ versions, files, approve, save }: Props) {
  const [label, setLabel] = useState('');
  const [id, setId] = useState('');
  const [compare, setCompare] = useState('');
  const [pending, confirm] = useState(false);
  const selected = versions.find((v) => v.id === id) || versions[0];
  const before = versions.find((v) => v.id === compare)?.files || files;
  return (
    <div className="ls-column">
      <h3>Time Travel Studio</h3>
      <p>
        Save a working copy or restore an earlier one. The browser keeps up to 20 recent versions per project,
        fewer for large drafts. Staging checkpoints and inbox records are separate.
      </p>
      <div className="ls-row">
        <label>
          Version name
          <input
            value={label}
            maxLength={80}
            placeholder="Before the new layout"
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <button
          className="ls-primary"
          onClick={() => {
            save(label.trim() || 'Manual checkpoint');
            setLabel('');
            setId('');
            confirm(false);
          }}
        >
          Save local version
        </button>
      </div>
      {selected ? (
        <div className="ls-pair ls-timeline">
          <div>
            <h4>Saved versions</h4>
            <ol>
              {versions.map((v) => (
                <li key={v.id}>
                  <button
                    aria-pressed={selected === v}
                    onClick={() => {
                      setId(v.id);
                      confirm(false);
                    }}
                  >
                    {v.label}
                    <small>{new Date(v.at).toLocaleString()}</small>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="ls-column">
            <h4>{selected.label}</h4>
            <label>
              Compare against
              <select value={compare} onChange={(e) => setCompare(e.target.value)}>
                <option value="">Current draft</option>
                {versions.map((v, i) => (
                  <option key={v.id} value={v.id}>
                    {i + 1} · {v.label}
                  </option>
                ))}
              </select>
            </label>
            <Comparison before={before} after={selected.files} />
            <details key={selected.id + compare}>
              <summary>Run both previews in the sandbox</summary>
              <HistoryPreview before={before} after={selected.files} />
            </details>
            {pending ? (
              <div role="group" aria-label="Confirm version restore" className="ls-column">
                <p>
                  Replace the current local draft with “{selected.label}”? The current files will be
                  checkpointed first.
                </p>
                <div className="ls-row">
                  <button
                    className="ls-primary"
                    onClick={() => {
                      if (
                        approve(
                          selected.files,
                          'Restored · ' + selected.label.slice(0, 70),
                          'Recovered the selected local files. Compare the differences and replay the last scenario.',
                        )
                      ) {
                        setId('');
                        confirm(false);
                      }
                    }}
                  >
                    Confirm restore
                  </button>
                  <button onClick={() => confirm(false)}>Cancel</button>
                </div>
              </div>
            ) : (
              <button disabled={!changedFiles(files, selected.files).length} onClick={() => confirm(true)}>
                Restore this version
              </button>
            )}
          </div>
        </div>
      ) : (
        <p>
          Save your first version here. Approved AI edits and generated features also create versions
          automatically.
        </p>
      )}
    </div>
  );
}

// Mount saved scripts only when the owner explicitly opens the preview.
function HistoryPreview({ before, after }: { before: DraftFile[]; after: DraftFile[] }) {
  const [run, setRun] = useState(false);
  return run ? (
    <div className="ls-pair">
      {[before, after].map((f, i) => (
        <div key={i}>
          <p>{i ? 'Selected version' : 'Comparison'}</p>
          <StudioFrame
            title={'History preview ' + i}
            sandbox="allow-scripts allow-forms"
            srcDoc={preview(f, 'view', 'history' + i)}
          />
        </div>
      ))}
    </div>
  ) : (
    <button onClick={() => setRun(true)}>Start side-by-side previews</button>
  );
}

function challenge(a: string, b: string) {
  const original = new Set(a.split('\n').map((s) => s.trim()));
  const lines = b.split('\n');
  const index = lines.findIndex(
    (line) => line.trim().length > 5 && line.length < 300 && !original.has(line.trim()),
  );
  return { index, lines };
}

export function Learn({ versions }: { versions: Version[] }) {
  const [id, setId] = useState('');
  const start = versions.findIndex((v) => v.id === id);
  const index = start >= 0 ? start : 0;
  const version = versions[index],
    before = versions[index + 1];
  return (
    <div className="ls-column">
      <h3>Teach Me While Building</h3>
      {!before ? (
        <p>
          Approve a change or save two different local versions. Your lesson uses the actual files that
          changed.
        </p>
      ) : (
        <>
          <label>
            Change to explore
            <select value={version.id} onChange={(e) => setId(e.target.value)}>
              {versions.slice(0, -1).map((v, i) => (
                <option key={v.id} value={v.id}>
                  {i + 1} · {v.label}
                </option>
              ))}
            </select>
          </label>
          <h4>What changed?</h4>
          <Comparison before={before.files} after={version.files} />
          <h4>Why this change?</h4>
          <p>
            {version.explanation ||
              'This is a manual checkpoint. Use the source comparison to review the author’s intent.'}
          </p>
          {changedFiles(before.files, version.files).map((name) => (
            <Lesson
              key={version.id + name}
              name={name}
              before={before.files.find((f) => f.name === name)?.content || ''}
              after={version.files.find((f) => f.name === name)?.content || ''}
            />
          ))}
        </>
      )}
    </div>
  );
}
function Lesson({ name, before, after }: { name: string; before: string; after: string }) {
  const { lines, index } = challenge(before, after);
  const [answer, set] = useState('');
  const [feedback, show] = useState('');
  const [reveal, toggle] = useState(false);
  const explanation =
    name === 'index.html'
      ? 'Markup supplies the controls. Inspect a changed element in Code DNA and check its accessible name.'
      : name === 'styles.css'
        ? 'The browser applies matching selectors to elements. Resize the preview and check that the edited rule still fits.'
        : name === 'script.js'
          ? 'The preview executes this file after loading the markup. Run a simulation to verify the handler’s visible effect.'
          : 'This file is outside the preview entry points. Use its own test or staging workflow to verify it.';
  return (
    <section className="ls-result">
      <h4>{name} · How it works</h4>
      <p>{explanation}</p>
      {index >= 0 ? (
        <details>
          <summary>Practice the change · line {index + 1}</summary>
          <p>Recreate the edited line from the comparison. Your answer stays in this exercise.</p>
          <pre>
            {lines.slice(Math.max(0, index - 2), index).join('\n')}
            {'\n'}
            {reveal ? lines[index] : '_____'}
            {'\n'}
            {lines.slice(index + 1, index + 3).join('\n')}
          </pre>
          <label>
            Practice line for {name}
            <input
              autoComplete="off"
              value={answer}
              onChange={(e) => {
                set(e.target.value);
                show('');
              }}
            />
          </label>
          <div className="ls-row">
            <button
              onClick={() =>
                show(
                  answer.trim() === lines[index].trim()
                    ? 'Correct · matches the saved line.'
                    : 'Try again. Compare punctuation, names and values.',
                )
              }
            >
              Check answer
            </button>
            <button onClick={() => toggle(!reveal)}>{reveal ? 'Hide answer' : 'Reveal answer'}</button>
          </div>
          <p role="status">{feedback}</p>
        </details>
      ) : (
        <p>Review deleted or long lines in the comparison above.</p>
      )}
    </section>
  );
}
