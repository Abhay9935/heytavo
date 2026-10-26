import React, { useState } from "react";
import { Modal } from "../ui/Modal";
import {
  diagnosticExplanation,
  diagnosticLocation,
  suggestedCodeFix,
  type CodeDiagnostic,
  type SuggestedCodeFix,
} from "../../utils/codeDiagnostics";
export function ProblemsPanel({
  diagnostics,
  source,
  language,
  onNavigate,
  onExplain,
  onCode,
}: {
  diagnostics: CodeDiagnostic[];
  source: string;
  language: string;
  onNavigate: (d: CodeDiagnostic) => void;
  onExplain: (d: CodeDiagnostic) => void;
  onCode: (code: string) => void;
}) {
  const [fix, setFix] = useState<SuggestedCodeFix>();
  return (
    <section className="studio-panel problems-panel" aria-label="Problems">
      <h2 id="practice-problems-heading">
        Problems{" "}
        <span className="studio-note">
          {diagnostics.length
            ? `${diagnostics.length} reported`
            : "No reported diagnostics"}
        </span>
      </h2>
      {!diagnostics.length && (
        <p className="studio-note">
          Run code to check it. Editing clears markers from an older run; an
          empty list does not mean the code has passed.
        </p>
      )}
      <div aria-live="polite">
        {diagnostics.map((d, i) => {
          const location = diagnosticLocation(d, source, language),
            suggestion = suggestedCodeFix(d, source, language);
          return (
            <article
              key={i}
              className={`problem-diagnostic diagnostic-${d.severity}`}
            >
              <h3>
                {d.severity === "error" ? "● " : "▲ "}
                {d.line
                  ? `${d.file ? `${d.file} · ` : ""}Line ${d.line}${d.column ? `:${d.column}` : ""} · `
                  : ""}
                {d.source === "compiler"
                  ? "Compilation"
                  : d.source === "runtime"
                    ? "Runtime"
                    : d.source === "test"
                      ? "Test"
                      : "Lint"}{" "}
                {d.severity}
                {d.code ? ` (${d.code})` : ""}
              </h3>
              <pre>{d.message}</pre>
              <p>{diagnosticExplanation(d)}</p>
              {!location && d.source === "runtime" && (
                <p className="studio-note">
                  No exact location in this source was supplied by the runtime.
                </p>
              )}
              <div className="studio-actions">
                {location && (
                  <button type="button" onClick={() => onNavigate(d)}>
                    Go to Line {location.line}
                  </button>
                )}
                <button type="button" onClick={() => onExplain(d)}>
                  Explain
                </button>
                {suggestion && (
                  <button type="button" onClick={() => setFix(suggestion)}>
                    Show Suggested Fix
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {fix && (
        <Modal label="Review suggested fix" onClose={() => setFix(undefined)}>
          <h2>Review suggested fix</h2>
          <p>Line {fix.line}. Check this change before applying it.</p>
          <pre className="fix-preview">{`- ${fix.original}\n+ ${fix.replacement}`}</pre>
          {fix.before !== source && (
            <p role="alert">
              The source changed. Cancel and run again before applying a fix.
            </p>
          )}
          <div className="studio-actions">
            <button
              type="button"
              disabled={fix.before !== source}
              onClick={() => {
                if (fix.before === source) onCode(fix.after);
                setFix(undefined);
              }}
            >
              Apply Suggested Fix
            </button>
            <button type="button" onClick={() => setFix(undefined)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
