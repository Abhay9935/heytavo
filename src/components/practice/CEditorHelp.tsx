import React, { useState } from "react";
import { Modal } from "../ui/Modal";
import { cTemplates } from "../../utils/nativeEditor";
export function CEditorHelp({
  code,
  onCode,
  disabled = false,
}: {
  code: string;
  onCode: (value: string) => void;
  disabled?: boolean;
}) {
  const [template, setTemplate] = useState(""),
    [confirm, setConfirm] = useState(false);
  const selected = cTemplates.find((t) => t.id === template);
  return (
    <details className="c-quick-help">
      <summary>C Quick Help & templates</summary>
      <dl className="studio-grid two">
        {[
          ["Input", 'scanf("%d", &n); — check the return value.'],
          ["Read a line", "fgets(buffer, sizeof buffer, stdin);"],
          ["Output", 'printf("%d\\n", n);'],
          ["Loops", "for / while / do-while"],
          ["Array", "int values[10] = {0};"],
          ["Function", "int add(int a, int b)"],
          ["Pointer", "int *ptr = &value; — check before dereferencing."],
          [
            "Memory",
            "malloc / calloc / realloc / free — check allocation and free once.",
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <code>{value}</code>
            </dd>
          </div>
        ))}
      </dl>
      <p>
        Programs run as C17 with gcc, warnings enabled. Use Program Input for
        scanf, fgets and getchar. Each run starts in a fresh sandbox; files do
        not persist across runs.
      </p>
      <label className="studio-field">
        Optional C template
        <select
          aria-label="Optional C template"
          value={template}
          disabled={disabled}
          onChange={(e) => setTemplate(e.target.value)}
        >
          <option value="">Choose a template…</option>
          {cTemplates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <>
          <pre aria-label="Template preview">{selected.code}</pre>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (code.trim()) setConfirm(true);
              else onCode(selected.code);
            }}
          >
            Use this template
          </button>
        </>
      )}
      {confirm && selected && (
        <Modal
          label="Replace current C code?"
          onClose={() => setConfirm(false)}
        >
          <h2 className="text-white text-lg font-semibold">
            Replace current C code?
          </h2>
          <p className="text-slate-300 my-4">
            This replaces the current editor draft with {selected.name}. Copy
            your current code first if you want to keep it.
          </p>
          <div className="studio-actions">
            <button
              type="button"
              onClick={() => {
                onCode(selected.code);
                setConfirm(false);
              }}
            >
              Replace current code
            </button>
            <button type="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </details>
  );
}
