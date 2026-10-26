import { tokenizeCode } from "../../utils/codeTokens";
import React, { useImperativeHandle, useRef, useState } from "react";
import {
  diagnosticLocation,
  type CodeDiagnostic,
} from "../../utils/codeDiagnostics";
export interface CodeEditorHandle {
  goToDiagnostic: (diagnostic: CodeDiagnostic) => void;
}
import { copyTextSafely } from "../../utils/copyText";
export function CodeEditor({
  code,
  onChange,
  onRun,
  language,
  diagnostics = [],
  editorRef,
}: {
  code: string;
  onChange: (code: string) => void;
  onRun: () => void;
  language: string;
  diagnostics?: CodeDiagnostic[];
  editorRef?: React.Ref<CodeEditorHandle>;
}) {
  const input = useRef<HTMLTextAreaElement>(null),
    highlight = useRef<HTMLPreElement>(null),
    numbers = useRef<HTMLPreElement>(null),
    markers = useRef<HTMLDivElement>(null),
    [fullscreen, setFullscreen] = useState(false),
    [notice, setNotice] = useState(""),
    [bracket, setBracket] = useState(""),
    [indentTab, setIndentTab] = useState(true);
  const parts = tokenizeCode(code);
  function syncScroll() {
    const node = input.current;
    if (!node) return;
    if (highlight.current) {
      highlight.current.scrollTop = node.scrollTop;
      highlight.current.scrollLeft = node.scrollLeft;
    }
    if (numbers.current) numbers.current.scrollTop = node.scrollTop;
    if (markers.current)
      markers.current.style.transform = `translate(${-node.scrollLeft}px, ${-node.scrollTop}px)`;
  }
  function goToDiagnostic(d: CodeDiagnostic) {
    const node = input.current,
      location = diagnosticLocation(d, code, language);
    if (!node || !location) return;
    const offset =
      code
        .split("\n")
        .slice(0, location.line - 1)
        .reduce((n, l) => n + l.length + 1, 0) +
      location.column -
      1;
    node.focus();
    node.setSelectionRange(offset, Math.min(offset + 1, code.length));
    const metrics = getComputedStyle(node),
      padding = parseFloat(metrics.paddingTop) || 16,
      lineHeight = parseFloat(metrics.lineHeight) || 24;
    node.scrollTop = Math.max(
      0,
      padding + (location.line - 1) * lineHeight - node.clientHeight / 2,
    );
    node.scrollLeft = Math.max(
      0,
      (location.column - 1) * 8 - node.clientWidth / 2,
    );
    syncScroll();
    setNotice(
      `Focused line ${location.line}, column ${location.column}: ${d.message}`,
    );
  }
  useImperativeHandle(editorRef, () => ({ goToDiagnostic }));
  const located = diagnostics
    .map((d) => ({ d, location: diagnosticLocation(d, code, language) }))
    .filter((item) => item.location);
  function insert(value: string, selectionOffset = value.length) {
    const node = input.current;
    if (!node) return;
    const start = node.selectionStart,
      end = node.selectionEnd;
    onChange(code.slice(0, start) + value + code.slice(end));
    requestAnimationFrame(() => {
      node.focus();
      node.setSelectionRange(start + selectionOffset, start + selectionOffset);
    });
  }
  function match() {
    const node = input.current;
    if (!node) return;
    const index = node.selectionStart - 1,
      char = code[index],
      pairs: Record<string, string> = {
        "(": ")",
        "[": "]",
        "{": "}",
        ")": "(",
        "]": "[",
        "}": "{",
      };
    if (!pairs[char]) {
      setBracket("");
      return;
    }
    const direction = "([{".includes(char) ? 1 : -1;
    let depth = 0;
    for (let i = index; i >= 0 && i < code.length; i += direction) {
      if (code[i] === char) depth++;
      if (code[i] === pairs[char]) depth--;
      if (depth === 0) {
        setBracket(
          `Matching bracket at line ${code.slice(0, i).split("\n").length}`,
        );
        return;
      }
    }
    setBracket("No matching bracket found.");
  }
  return (
    <div
      className={`code-workbench ${fullscreen ? "code-fullscreen" : ""}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setFullscreen(false);
          setIndentTab(false);
        }
      }}
    >
      <div className="studio-actions code-toolbar">
        <span>{language.toUpperCase()} · syntax colors · line numbers</span>
        <button
          type="button"
          onClick={async () =>
            setNotice(
              (await copyTextSafely(code))
                ? "Code copied."
                : "Clipboard unavailable; select the code and copy it manually.",
            )
          }
        >
          Copy code
        </button>
        <button
          type="button"
          aria-pressed={fullscreen}
          onClick={() => {
            setFullscreen(!fullscreen);
            requestAnimationFrame(() => input.current?.focus());
          }}
        >
          {fullscreen ? "Exit fullscreen" : "Fullscreen editor"}
        </button>
      </div>
      <label className="studio-sr-only" htmlFor="practice-code">
        Code editor
      </label>
      <div
        className="code-surface"
        style={{
          gridTemplateColumns: `${Math.max(48, (String(code.split("\n").length).length + 1) * 8 + 12)}px minmax(0,1fr)`,
        }}
      >
        <pre ref={numbers} className="code-line-numbers" aria-hidden="true">
          {code.split("\n").map((_, i) => {
            const issues = located.filter(
              (item) => item.location!.line === i + 1,
            );
            return (
              <React.Fragment key={i}>
                <span
                  className={issues.length ? "code-gutter-error" : undefined}
                  title={issues.map((item) => item.d.message).join("\n")}
                  onClick={() => issues[0] && goToDiagnostic(issues[0].d)}
                >
                  {issues.length ? "●" : ""}
                  {i + 1}
                </span>
                {"\n"}
              </React.Fragment>
            );
          })}
        </pre>
        <div className="code-layer">
          <pre ref={highlight} className="code-highlight" aria-hidden="true">
            {parts.map((part, i) => (
              <span key={i} className={part.className}>
                {part.text}
              </span>
            ))}
            {"\n"}
          </pre>
          <div
            className="code-diagnostic-markers"
            aria-hidden="true"
            ref={markers}
          >
            {located.map(({ d, location }, i) => (
              <span
                key={i}
                className={`code-diagnostic-underline diagnostic-${d.severity}`}
                style={{
                  top: `calc(var(--code-padding,16px) + ${(location!.line - 1) * 24}px)`,
                  left: `calc(var(--code-padding,16px) + ${location!.column - 1}ch)`,
                }}
                title={d.message}
              />
            ))}
          </div>
          <textarea
            ref={input}
            id="practice-code"
            value={code}
            maxLength={64000}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            aria-invalid={
              located.some((item) => item.d.severity === "error") || undefined
            }
            aria-describedby={
              diagnostics.length ? "practice-problems-heading" : undefined
            }
            onChange={(e) => onChange(e.target.value)}
            onClick={match}
            onKeyUp={match}
            onScroll={syncScroll}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                onRun();
              } else if (
                (e.ctrlKey || e.metaKey) &&
                e.key.toLowerCase() === "m"
              ) {
                e.preventDefault();
                setIndentTab(!indentTab);
              } else if (e.key === "Tab" && indentTab) {
                e.preventDefault();
                insert("    ");
              } else if (e.key === "Enter") {
                e.preventDefault();
                const node = e.currentTarget,
                  previous = code.slice(0, node.selectionStart),
                  line = previous.split("\n").at(-1) || "",
                  indent = line.match(/^\s*/)?.[0] || "";
                insert(
                  "\n" + indent + (line.trimEnd().endsWith("{") ? "    " : ""),
                );
              } else if (["(", "[", "{"].includes(e.key)) {
                e.preventDefault();
                const pairs: Record<string, string> = {
                  "(": ")",
                  "[": "]",
                  "{": "}",
                };
                insert(e.key + pairs[e.key], 1);
              }
            }}
          />
        </div>
      </div>
      <div className="code-status" role="status">
        {notice ||
          bracket ||
          "Ctrl/⌘+M toggles Tab indentation · Ctrl/⌘+Enter runs · Escape releases Tab and exits fullscreen"}
      </div>
    </div>
  );
}
