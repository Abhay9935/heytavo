import React, { useRef, useState } from "react";
import { copyTextSafely } from "../../utils/copyText";
const tokenPattern =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|^\s*#[^\n]*|\b(?:int|long|short|unsigned|signed|char|double|float|bool|void|const|auto|struct|class|public|private|return|if|else|for|while|do|break|continue|switch|case|default|new|delete|template|typename|try|catch|throw|using|namespace|nullptr|true|false|def|function|let|var|import|from|SELECT|WHERE|FROM)\b|\b\d+(?:\.\d+)?\b)/gm;
export function CodeEditor({
  code,
  onChange,
  onRun,
  language,
}: {
  code: string;
  onChange: (code: string) => void;
  onRun: () => void;
  language: string;
}) {
  const input = useRef<HTMLTextAreaElement>(null),
    highlight = useRef<HTMLPreElement>(null),
    numbers = useRef<HTMLPreElement>(null),
    [fullscreen, setFullscreen] = useState(false),
    [notice, setNotice] = useState(""),
    [bracket, setBracket] = useState(""),
    [indentTab, setIndentTab] = useState(true);
  const parts = code.split(tokenPattern);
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
      <div className="code-surface">
        <pre ref={numbers} className="code-line-numbers" aria-hidden="true">
          {code
            .split("\n")
            .map((_, i) => i + 1)
            .join("\n")}
        </pre>
        <div className="code-layer">
          <pre ref={highlight} className="code-highlight" aria-hidden="true">
            {parts.map((part, i) => (
              <span
                key={i}
                className={
                  /^\/\//.test(part) || /^\/\*/.test(part)
                    ? "token-comment"
                    : /^["']/.test(part)
                      ? "token-string"
                      : /^\s*#/.test(part)
                        ? "token-directive"
                        : /^\d/.test(part)
                          ? "token-number"
                          : /^(int|long|short|unsigned|signed|char|double|float|bool|void|const|auto|struct|class|public|private|return|if|else|for|while|do|break|continue|switch|case|default|new|delete|template|typename|try|catch|throw|using|namespace|nullptr|true|false|def|function|let|var|import|from|SELECT|WHERE|FROM)$/.test(
                                part,
                              )
                            ? "token-keyword"
                            : ""
                }
              >
                {part}
              </span>
            ))}
            {"\n"}
          </pre>
          <textarea
            ref={input}
            id="practice-code"
            value={code}
            maxLength={64000}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            onChange={(e) => onChange(e.target.value)}
            onClick={match}
            onKeyUp={match}
            onScroll={(e) => {
              if (highlight.current) {
                highlight.current.scrollTop = e.currentTarget.scrollTop;
                highlight.current.scrollLeft = e.currentTarget.scrollLeft;
              }
              if (numbers.current)
                numbers.current.scrollTop = e.currentTarget.scrollTop;
            }}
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
