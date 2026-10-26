import {
  inferTutorIntent,
  tutorSessionKey,
  parseTutorHistory,
  prepareTutorTurn,
} from "../../utils/tutorPolicy";
import React, { useEffect, useRef, useState } from "react";
import {
  askLearningTutor,
  type LearningTutorMessage,
} from "../../firebase/aiLogicService";
import { useAuth } from "../../firebase/authContext";
import { session } from "../../utils/browserStorage";
import {
  describeAIFailure,
  aiSetupUrl,
  type AIFailure,
} from "../../utils/aiFailure";
import { firebaseConfig } from "../../firebase/config";
import "../../styles/learning-studio.css";
export type TutorAction = {
  label: string;
  prompt: string;
  intent: "hint" | "topic" | "solution" | "debug" | "design" | "question";
};
export const practiceTutorActions: TutorAction[] = [
  ["Explain Topic", "Teach the current topic from basics.", "topic"],
  [
    "Explain Question",
    "Explain what the problem asks and walk through the input/output without solving it.",
    "question",
  ],
  [
    "Give Hint",
    "Give only the next useful hint. Do not reveal a full solution.",
    "hint",
  ],
  [
    "Find My Error",
    "Find the most likely error in my code using the supplied evidence.",
    "debug",
  ],
  [
    "Explain Error",
    "Explain the current compiler/runtime error in beginner-friendly language.",
    "debug",
  ],
  ["Debug My Code", "Help me debug this code step by step.", "debug"],
  [
    "Improve My Code",
    "Suggest a focused improvement and explain its tradeoff.",
    "question",
  ],
  [
    "Explain Test Failure",
    "Explain the failed visible test using its actual input and output.",
    "debug",
  ],
  [
    "Show Approach",
    "Outline the approach without providing complete code.",
    "hint",
  ],
  [
    "Show Pseudocode",
    "Show concise pseudocode and explain the idea; do not give final source code.",
    "question",
  ],
  [
    "Give Full Solution",
    "I explicitly request the full solution: explanation, approach, algorithm, code, complexity and example walkthrough.",
    "solution",
  ],
  [
    "Explain Solution",
    "Explain the solution I wrote, including its invariant and edge cases.",
    "question",
  ],
  [
    "Time Complexity",
    "Analyze the time complexity of my current code and justify it.",
    "question",
  ],
  [
    "Space Complexity",
    "Analyze auxiliary and total space complexity of my code.",
    "question",
  ],
].map(([label, prompt, intent]) => ({
  label,
  prompt,
  intent: intent as TutorAction["intent"],
}));
export function ContextualTutor({
  scope,
  context,
  title = "Ask DevMentor AI",
  actions = practiceTutorActions,
  initialPrompt,
  onClose,
}: {
  scope: string;
  context: unknown;
  title?: string;
  actions?: TutorAction[];
  initialPrompt?: string;
  onClose?: () => void;
}) {
  const { user } = useAuth(),
    key = tutorSessionKey(user?.uid, scope);
  const [messages, setMessages] = useState<LearningTutorMessage[]>([]),
    [input, setInput] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [failure, setFailure] = useState<AIFailure | null>(null);
  const sending = useRef(false);
  const abort = useRef<AbortController | null>(null),
    activeKey = useRef(key),
    lastSent = useRef(0),
    inputRef = useRef<HTMLTextAreaElement>(null),
    failedTurn = useRef<{
      text: string;
      intent: TutorAction["intent"];
      context: unknown;
    } | null>(null);
  useEffect(() => {
    activeKey.current = key;
    abort.current?.abort();
    setPending(false);
    setError("");
    setFailure(null);
    setInput(initialPrompt || "");
    failedTurn.current = null;
    sending.current = false;
    lastSent.current = 0;
    setMessages(parseTutorHistory(session.getItem(key)));
    return () => abort.current?.abort();
  }, [key]);
  useEffect(() => {
    if (initialPrompt) {
      setInput(initialPrompt);
      inputRef.current?.focus();
    }
  }, [initialPrompt]);
  async function send(
    text = input,
    intent: TutorAction["intent"] = inferTutorIntent(text),
    retry?: { context: unknown; refreshAppCheck: boolean },
  ) {
    if (sending.current || pending || !text.trim()) return;
    if (!user) {
      setError("Sign in to use live tutoring. Your code remains available.");
      return;
    }
    if (!retry && Date.now() - lastSent.current < 1500) {
      setError("Wait a moment before sending another request.");
      return;
    }
    sending.current = true;
    lastSent.current = Date.now();
    const requestContext = retry?.context ?? context;
    const requestKey = key,
      controller = new AbortController();
    abort.current = controller;
    setPending(true);
    setError("");
    setFailure(null);
    const { history, next } = prepareTutorTurn(messages, text);
    setMessages(next);
    session.setItem(key, JSON.stringify(next.slice(-20)));
    setInput("");
    const timeout = setTimeout(() => controller.abort(), 45000);
    try {
      const result = await askLearningTutor({
        message: text,
        context: requestContext,
        refreshAppCheck: retry?.refreshAppCheck === true,
        conversation: history,
        intent,
        signal: controller.signal,
      });
      if (activeKey.current !== requestKey || controller.signal.aborted) return;
      const updated = [
        ...next,
        { role: "assistant" as const, text: result.text },
      ];
      failedTurn.current = null;
      setMessages(updated);
      session.setItem(key, JSON.stringify(updated.slice(-20)));
    } catch (cause) {
      if (activeKey.current === requestKey) {
        const detail = describeAIFailure(cause);
        console.warn(`[DevMentor AI] ${detail.diagnostic}`);
        setFailure(detail);
        setError(
          detail.kind === "app-check"
            ? "AI verification failed. Your code and question are safe."
            : "AI is unavailable right now. Your code and question are safe.",
        );
        failedTurn.current = { text, intent, context: requestContext };
        setInput((current) => current || text);
      }
    } finally {
      clearTimeout(timeout);
      if (activeKey.current === requestKey) {
        sending.current = false;
        setPending(false);
      }
    }
  }
  return (
    <section className="learning-tutor" aria-label={title}>
      <header>
        <div>
          <span className="studio-kicker">LIVE CONTEXTUAL TUTOR</span>
          <h2>{title}</h2>
        </div>
        {onClose && (
          <button type="button" aria-label="Close AI panel" onClick={onClose}>
            Close
          </button>
        )}
      </header>
      <p className="studio-note">
        Uses the selected topic, problem/design, your current code and observed
        errors. Hints stay hints; full solutions are available on request.
        Session memory is scoped to your account and this item on this tab.
      </p>
      <div className="tutor-actions">
        {actions.map((action) => (
          <button
            type="button"
            disabled={pending}
            key={action.label}
            onClick={() => void send(action.prompt, action.intent)}
          >
            {action.label}
          </button>
        ))}
        <button type="button" onClick={() => inputRef.current?.focus()}>
          Ask Anything
        </button>
      </div>
      <div
        className="tutor-messages"
        role="log"
        aria-live="polite"
        aria-label="Tutor conversation"
      >
        {messages.length ? (
          messages.map((m, i) => (
            <article key={i} className={`tutor-message tutor-${m.role}`}>
              <strong>{m.role === "user" ? "You" : "DevMentor"}</strong>
              <div>{m.text}</div>
            </article>
          ))
        ) : (
          <p className="studio-empty">
            Choose a tutor action or ask in your own words. Nothing is sent
            until you ask.
          </p>
        )}
        {pending && <p role="status">Thinking about your context…</p>}
      </div>
      {error && (
        <div className="studio-error" role="alert">
          <p>{error}</p>
          {failure && (
            <details>
              <summary>Technical details</summary>
              <p>{failure.message}</p>
              {failure.stage && <p>Failed stage: {failure.stage}</p>}
              <p>
                Support code: <code>{failure.diagnostic}</code>
              </p>
              {aiSetupUrl(failure, firebaseConfig.projectId || "") && (
                <a
                  href={aiSetupUrl(failure, firebaseConfig.projectId || "")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Firebase configuration (project owner)
                </a>
              )}
            </details>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              const failed = failedTurn.current;
              if (failed) {
                void send(failed.text, failed.intent, {
                  context: failed.context,
                  refreshAppCheck: failure?.kind === "app-check",
                });
                return;
              }
              const last = [...messages]
                .reverse()
                .find((m) => m.role === "user");
              if (last) void send(last.text, inferTutorIntent(last.text));
            }}
          >
            Retry last question
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label htmlFor={`tutor-${scope}`}>Ask anything about this topic</label>
        <textarea
          ref={inputRef}
          id={`tutor-${scope}`}
          value={input}
          maxLength={4000}
          rows={3}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <div className="studio-actions">
          <button type="submit" disabled={pending || !input.trim()}>
            Send question
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setMessages([]);
              session.removeItem(key);
              setError("");
              setFailure(null);
              setInput("");
              failedTurn.current = null;
            }}
          >
            Clear this conversation
          </button>
        </div>
      </form>
    </section>
  );
}
