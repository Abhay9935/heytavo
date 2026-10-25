import React, { useEffect, useRef, useState } from "react";
import type {
  PracticeLanguage,
  PracticeProblem,
} from "../../data/academy/types";
import {
  ContextualTutor,
  practiceTutorActions,
} from "../learning/ContextualTutor";
import { CodeEditor } from "./CodeEditor";
import {
  executeNative,
  nativeStarters,
  type ExecutionResult,
} from "../../services/codeExecution";
import { useAuth } from "../../firebase/authContext";
import { storage } from "../../utils/browserStorage";
import {
  recordPracticeSubmission,
  savePracticeProgress,
} from "../../firebase/academyService";
import type { BrowserJudgeResult } from "../../utils/browserJudge";
import { userFacingError } from "../../utils/userFacingError";
import "../../styles/learning-studio.css";
const labels: Record<PracticeLanguage, string> = {
  c: "C",
  cpp: "C++",
  javascript: "JavaScript",
  typescript: "TypeScript",
  python: "Python",
  java: "Java",
  sql: "SQL",
};
export function PracticeCodingWorkspace({
  problem,
  code,
  onCode,
  language,
  onLanguage,
  onSave,
  onRunSamples,
  sampleResult,
  sampleError,
  sampleRunning,
  currentLesson,
  initialStdin,
  onJudged,
}: {
  problem?: PracticeProblem;
  code: string;
  onCode: (code: string) => void;
  language: PracticeLanguage;
  onLanguage: (language: PracticeLanguage) => void;
  onSave: () => void;
  onRunSamples?: () => void;
  sampleResult?: BrowserJudgeResult | null;
  sampleError?: string;
  sampleRunning?: boolean;
  currentLesson?: string;
  initialStdin?: string;
  onJudged?: (result: ExecutionResult) => void;
}) {
  const { user } = useAuth(),
    stdinKey = `devmentor_stdin:${user?.uid || "guest"}:${problem?.id || currentLesson || "playground"}:${language}`;
  const [stdin, setStdin] = useState(""),
    [result, setResult] = useState<ExecutionResult | null>(null),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [tutor, setTutor] = useState(false),
    [tutorPrompt, setTutorPrompt] = useState("");
  const request = useRef<AbortController | null>(null),
    activeScope = useRef(stdinKey);
  useEffect(() => {
    activeScope.current = stdinKey;
    request.current?.abort();
    setPending(false);
    setResult(null);
    setError("");
    setStdin(
      storage.getItem(stdinKey) ??
        initialStdin ??
        problem?.stdinTests?.[0]?.stdin ??
        "",
    );
    return () => request.current?.abort();
  }, [stdinKey]);
  const native = language === "c" || language === "cpp";
  async function run(mode: "run" | "submit" = "run") {
    if (pending) return;
    if (!native) {
      onRunSamples?.();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const scope = stdinKey;
    setPending(true);
    setError("");
    setResult(null);
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      storage.setItem(stdinKey, stdin);
      const response = await executeNative(
        {
          language,
          source: code,
          stdin,
          mode,
          ...(mode === "submit" ? { problemId: problem?.id } : {}),
        },
        user,
        controller.signal,
      );
      if (activeScope.current !== scope || controller.signal.aborted) return;
      setResult(response);
      if (response.status === "completed" && user) {
        await recordPracticeSubmission(user.uid, {
          problemId: problem?.id || "lesson-playground",
          language,
          sourceCode: code,
          status: mode === "submit" ? response.verdict! : "Not Judged",
          testsPassed: response.testsPassed || 0,
          testsTotal: response.testsTotal || 0,
          runtimeMs: response.runtimeMs,
        }).catch(() =>
          setError(
            "Execution completed, but saving its history failed. Your result and code are still available.",
          ),
        );
        if (response.verdict === "Accepted" && problem) onJudged?.(response);
      }
    } catch (cause) {
      if (activeScope.current === scope)
        setError(
          userFacingError(
            cause,
            "The execution request failed. No successful result was recorded.",
          ),
        );
    } finally {
      clearTimeout(timeout);
      if (activeScope.current === scope) setPending(false);
    }
  }
  const context = {
    language: labels[language],
    problemTitle: problem?.title || currentLesson || "Lesson playground",
    problemStatement:
      problem?.description || "Explore the current lesson example",
    difficulty: problem?.difficulty || "Lesson example",
    topic: problem?.topics || [currentLesson],
    starterCode: (
      problem?.starterCode[language] ||
      nativeStarters[language as "c" | "cpp"] ||
      ""
    ).slice(0, 4000),
    userCode: code.slice(0, 12000),
    compilerError: (
      result?.compilerOutput ||
      result?.stderr ||
      error ||
      sampleError ||
      ""
    ).slice(0, 4000),
    failedTest:
      sampleResult?.cases.find((r) => !r.passed) ||
      (result?.verdict === "Wrong Answer"
        ? { verdict: result.verdict, samples: problem?.stdinTests }
        : null),
    currentLesson,
    stdin: stdin.slice(0, 1500),
    executionStatus: result?.status || "Not run",
  };
  return (
    <div className="practice-coding-workspace">
      <section className="studio-panel">
        <header className="studio-split-heading">
          <h2>Code Editor</h2>
          <label>
            Language
            <select
              value={language}
              onChange={(e) => onLanguage(e.target.value as PracticeLanguage)}
            >
              {(
                problem?.supportedLanguages ||
                (["c", "cpp"] as PracticeLanguage[])
              ).map((l) => (
                <option value={l} key={l}>
                  {labels[l]}
                </option>
              ))}
            </select>
          </label>
        </header>
        <CodeEditor
          code={code}
          onChange={onCode}
          language={language}
          onRun={() => void run()}
        />
        <label className="studio-field">
          Standard input (stdin)
          <textarea
            aria-label="Standard input (stdin)"
            value={stdin}
            maxLength={16000}
            rows={3}
            onChange={(e) => {
              setStdin(e.target.value);
              storage.setItem(stdinKey, e.target.value);
            }}
            placeholder="Input exactly as specified in the problem…"
          />
        </label>
        <div className="studio-actions">
          <button
            type="button"
            disabled={pending || sampleRunning}
            onClick={() => void run()}
          >
            {pending ? "Running…" : native ? "Run code" : "Run Samples"}
          </button>
          <button
            type="button"
            disabled={pending || !native || !problem?.executionMode}
            title={
              native
                ? "Requires a separately isolated judge with an authoritative suite."
                : "Hidden-test submission needs a connected secure judge."
            }
            onClick={() => void run("submit")}
          >
            Submit
          </button>
          <button
            type="button"
            onClick={() =>
              onCode(
                problem?.starterCode[language] ||
                  nativeStarters[language as "c" | "cpp"] ||
                  "",
              )
            }
          >
            Reset code
          </button>
          <button type="button" onClick={onSave}>
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => {
              setTutor(true);
              setTutorPrompt("");
            }}
          >
            Ask Mentor AI
          </button>
          <button
            type="button"
            onClick={() => {
              setTutor(true);
              setTutorPrompt(
                `Teach me ${problem?.topics[0] || currentLesson || "this topic"} from basics before I solve this problem.`,
              );
            }}
          >
            Learn This Topic
          </button>
        </div>
        <p className="studio-note">
          {native
            ? "C uses gcc -std=c17; C++ uses g++ -std=c++17 in a separately isolated provider. A disconnected runner never returns fabricated output or Accepted."
            : "JavaScript Run executes visible samples in the existing isolated browser worker. Other languages retain editing support; no hidden judge is claimed."}
        </p>
      </section>
      <section className="studio-panel" aria-label="Run results">
        <h2>Run Results</h2>
        {error && (
          <div className="studio-error" role="alert">
            {error}
          </div>
        )}
        {result?.status === "unavailable" && (
          <p className="studio-empty" role="status">
            {result.message}
          </p>
        )}
        {result?.status === "completed" && (
          <>
            <div className="studio-actions">
              <strong>
                {result.verdict || `Program exited ${result.exitCode}`}
              </strong>
              {result.testsTotal !== undefined && (
                <span>
                  Passed {result.testsPassed} / {result.testsTotal}
                </span>
              )}
            </div>
            <h3>stdout</h3>
            <pre>{result.stdout || "(empty stdout)"}</pre>
            {result.compilerOutput && (
              <>
                <h3>Compiler diagnostics</h3>
                <pre>{result.compilerOutput}</pre>
              </>
            )}
            {result.stderr && (
              <>
                <h3>stderr</h3>
                <pre>{result.stderr}</pre>
              </>
            )}
          </>
        )}
        {!native && (
          <>
            {sampleError && (
              <p className="studio-error" role="alert">
                {sampleError}
              </p>
            )}
            {sampleResult && (
              <>
                <p>
                  Passed {sampleResult.passed} / {sampleResult.total} visible
                  samples · not a hidden-test verdict
                </p>
                <pre>{JSON.stringify(sampleResult, null, 2)}</pre>
              </>
            )}
          </>
        )}
        {!result && !sampleResult && !error && !sampleError && (
          <p className="studio-empty">
            No execution has occurred. Run your code to request real output.
          </p>
        )}
        <details>
          <summary>Visible test cases</summary>
          {problem?.stdinTests?.map((test, i) => (
            <div key={i}>
              <h3>{test.label || `Case ${i + 1}`}</h3>
              <pre>
                stdin: {test.stdin || "(empty)"}
                {"\n"}Expected stdout: {test.expectedStdout}
              </pre>
              <button type="button" onClick={() => setStdin(test.stdin)}>
                Use sample input {i + 1}
              </button>
            </div>
          ))}
          {!problem?.stdinTests?.length && (
            <pre>{JSON.stringify(problem?.publicTests || [], null, 2)}</pre>
          )}
        </details>
      </section>
      {tutor && (
        <ContextualTutor
          scope={`practice:${problem?.id || currentLesson || "playground"}`}
          context={context}
          initialPrompt={tutorPrompt}
          actions={practiceTutorActions}
          onClose={() => setTutor(false)}
        />
      )}
    </div>
  );
}
