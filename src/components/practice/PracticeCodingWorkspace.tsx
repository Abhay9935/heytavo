import { nativeProblemForLanguage } from "../../data/academy/native/legacySupport";
import { CEditorHelp } from "./CEditorHelp";
import {
  editorLanguages,
  editorLanguageKey,
  orderedEditorLanguages,
  languageLabel,
} from "../../utils/nativeEditor";
import { Modal } from "../ui/Modal";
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
  onExecuted,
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
  onExecuted?: (result: ExecutionResult) => Promise<void>;
}) {
  const nativeProblem = nativeProblemForLanguage(problem, language);
  const { user } = useAuth(),
    stdinKey = `devmentor_stdin:${user?.uid || "guest"}:${problem?.id || currentLesson || "playground"}:${language}`;
  const [stdin, setStdin] = useState(""),
    [result, setResult] = useState<ExecutionResult | null>(null),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [tutor, setTutor] = useState(false),
    [tutorPrompt, setTutorPrompt] = useState(""),
    [resetOpen, setResetOpen] = useState(false),
    [lastRunCode, setLastRunCode] = useState("");
  const request = useRef<AbortController | null>(null),
    activeScope = useRef(stdinKey),
    busy = useRef(false);
  useEffect(() => {
    activeScope.current = stdinKey;
    request.current?.abort();
    setPending(false);
    busy.current = false;
    setResult(null);
    setError("");
    setStdin(
      storage.getItem(stdinKey) ??
        initialStdin ??
        nativeProblem?.stdinTests?.[0]?.stdin ??
        "",
    );
    return () => request.current?.abort();
  }, [stdinKey]);
  const native = language === "c" || language === "cpp";
  async function run(mode: "run" | "submit" = "run", runPublicTests = false) {
    if (busy.current || pending) return;
    if (!native) {
      onRunSamples?.();
      return;
    }
    if (!code.trim()) {
      setError(
        "Write a C/C++ program before running it. Your draft is unchanged.",
      );
      return;
    }
    busy.current = true;
    setLastRunCode(code);
    const controller = new AbortController();
    request.current = controller;
    const scope = stdinKey;
    setPending(true);
    setError("");
    setResult(null);
    const timeout = setTimeout(() => controller.abort(), 100000);
    try {
      storage.setItem(stdinKey, stdin);
      const response = await executeNative(
        {
          language,
          source: code,
          stdin,
          mode,
          ...(mode === "submit" || runPublicTests
            ? { problemId: problem?.id }
            : {}),
          ...(runPublicTests ? { runPublicTests: true } : {}),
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
          status: response.verdict || "Not Judged",
          testsPassed: response.testsPassed || 0,
          testsTotal: response.testsTotal || 0,
          runtimeMs: response.runtimeMs,
        }).catch(() =>
          setError(
            "Execution completed, but saving its history failed. Your result and code are still available.",
          ),
        );
        if (activeScope.current === scope && !controller.signal.aborted) {
          if (onExecuted)
            await onExecuted(response).catch(() =>
              setError(
                "Execution completed, but progress could not sync. Your code and result are preserved.",
              ),
            );
          else if (response.verdict === "Accepted" && problem)
            onJudged?.(response);
        }
      }
    } catch (cause) {
      if (activeScope.current === scope)
        setError(
          controller.signal.aborted
            ? "Execution request cancelled or timed out. Your code and input are preserved. The sandbox’s automatic limits still apply."
            : userFacingError(
                cause,
                "The execution request failed. No successful result was recorded. Your code and input are preserved.",
              ),
        );
    } finally {
      clearTimeout(timeout);
      if (activeScope.current === scope) {
        setPending(false);
        busy.current = false;
      }
    }
  }
  const context = {
    language: languageLabel(language),
    problemTitle: problem?.title || currentLesson || "Lesson playground",
    problemStatement: (
      problem?.description || "Explore the current lesson example"
    ).slice(0, 1500),
    difficulty: problem?.difficulty || "Lesson example",
    topic: problem?.topics || [currentLesson],
    starterCode: (
      problem?.starterCode[language] ||
      nativeStarters[language as "c" | "cpp"] ||
      ""
    ).slice(0, 2000),
    userCode: code.slice(0, 10000),
    userCodeTruncated: code.length > 10000,
    compilerError: (
      result?.compilerOutput ||
      result?.stderr ||
      error ||
      sampleError ||
      ""
    ).slice(0, 2000),
    failedTest:
      (() => {
        const test = result?.publicCases?.find((t) => !t.passed);
        return test
          ? {
              index: test.index,
              label: test.label,
              stdout: test.stdout.slice(0, 1500),
              expectedStdout: test.expectedStdout.slice(0, 1500),
              passed: false,
            }
          : null;
      })() ||
      sampleResult?.cases.find((r) => !r.passed) ||
      (result?.verdict === "Wrong Answer"
        ? { verdict: result.verdict, samples: nativeProblem?.stdinTests }
        : null),
    currentLesson,
    stdin: stdin.slice(0, 1500),
    executionStatus: result?.status || "Not run",
    lastRunCode: code !== lastRunCode ? lastRunCode.slice(0, 3000) : undefined,
    runtimeOutput: result?.stdout.slice(0, 2000) || "",
    runtimeError: result?.stderr.slice(0, 2000) || "",
    exitCode: result?.exitCode,
    verdict: result?.verdict,
  };
  return (
    <div className="practice-coding-workspace">
      <section className="studio-panel">
        <header className="studio-split-heading">
          <h2>
            Code Editor{" "}
            <span className="studio-note">
              {editorLanguages.find((l) => l.id === language)?.extension}
            </span>
          </h2>
          <label>
            Language
            <select
              aria-label="Language"
              disabled={pending || sampleRunning}
              value={language}
              onChange={(e) => {
                storage.setItem(editorLanguageKey(user?.uid), e.target.value);
                onLanguage(e.target.value as PracticeLanguage);
              }}
            >
              {orderedEditorLanguages(
                problem?.supportedLanguages || ["c", "cpp"],
              ).map((option) => (
                <option value={option.id} key={option.id}>
                  {option.name}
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
        {language === "c" && (
          <CEditorHelp code={code} onCode={onCode} disabled={pending} />
        )}
        <label className="studio-field">
          Program Input (stdin)
          <textarea
            aria-label="Program Input (stdin)"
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
            {pending
              ? "Compiling / running…"
              : native
                ? "Run code"
                : "Run Samples"}
          </button>
          {native && !!nativeProblem?.stdinTests?.length && (
            <button
              type="button"
              disabled={pending}
              onClick={() => void run("run", true)}
            >
              Run Public Tests
            </button>
          )}
          {pending && (
            <button type="button" onClick={() => request.current?.abort()}>
              Cancel request
            </button>
          )}
          <button
            type="button"
            disabled={pending || !nativeProblem}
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
            disabled={pending}
            onClick={() => setResetOpen(true)}
          >
            Reset code
          </button>
          {resetOpen && (
            <Modal
              label="Reset editor code?"
              onClose={() => setResetOpen(false)}
            >
              <h2 className="text-white text-lg font-semibold">
                Reset editor code?
              </h2>
              <p className="text-slate-300 my-4">
                This replaces the current draft with the starter for this
                language. Copy your code first if needed.
              </p>
              <div className="studio-actions">
                <button
                  type="button"
                  onClick={() => {
                    onCode(
                      problem?.starterCode[language] ||
                        nativeStarters[language as "c" | "cpp"] ||
                        "",
                    );
                    setResetOpen(false);
                  }}
                >
                  Reset current code
                </button>
                <button type="button" onClick={() => setResetOpen(false)}>
                  Cancel
                </button>
              </div>
            </Modal>
          )}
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
            ? "C uses gcc (C17); C++ uses g++ (C++17). Code and input are sent to the configured sandbox service. Provider retention rules apply. Runtime limits stop unsafe or endless programs."
            : "JavaScript Run executes visible samples in the existing isolated browser worker. Other languages retain editing support; no hidden judge is claimed."}
        </p>
      </section>
      <section className="studio-panel" aria-label="Run results">
        <h2>Run Results</h2>
        {pending && (
          <p role="status" aria-live="polite">
            Compiling and running {languageLabel(language)} in the secure
            runner…
          </p>
        )}
        {error && (
          <div className="studio-error" role="alert">
            {error}
          </div>
        )}
        {result?.status === "unavailable" && (
          <div className="studio-empty" role="status">
            <p>{result.message}</p>
            <a
              href="https://github.com/Abhay9935/devmentor-ai/blob/main/docs/c-runner-hosting.md"
              target="_blank"
              rel="noopener noreferrer"
            >
              Runner setup guide (project owner)
            </a>
          </div>
        )}
        {result?.status === "completed" && (
          <>
            {lastRunCode !== code && (
              <p className="studio-note">
                These results belong to the code submitted before your latest
                edits.
              </p>
            )}
            <div className="studio-actions">
              <strong>
                {result.verdict ||
                  (result.exitCode === 0
                    ? "Program finished successfully."
                    : "Program exited unexpectedly.")}
              </strong>
              {result.testsTotal !== undefined && (
                <span>
                  Passed {result.testsPassed} / {result.testsTotal}
                </span>
              )}
            </div>
            {result.runtimeMs !== undefined && (
              <p>Execution time: {result.runtimeMs.toFixed(1)} ms</p>
            )}
            {result.testsExecuted !== undefined &&
              result.testsExecuted !== result.testsTotal && (
                <p>
                  {result.testsExecuted} of {result.testsTotal} tests executed;
                  compilation stopped the suite.
                </p>
              )}
            <h3>Program Output (stdout)</h3>
            <pre>{result.stdout || "(empty stdout)"}</pre>
            {result.compilerOutput && (
              <>
                <h3>Compiler Output</h3>
                <pre>{result.compilerOutput}</pre>
              </>
            )}
            {result.stderr && (
              <>
                <h3>Runtime Output (stderr)</h3>
                <pre>{result.stderr}</pre>
              </>
            )}
          </>
        )}
        {(result?.compilerOutput || result?.stderr || result?.verdict) && (
          <button
            type="button"
            onClick={() => {
              setTutor(true);
              setTutorPrompt(
                `Explain this ${languageLabel(language)} compiler/runtime error using the supplied actual diagnostics. Explain the smallest fix without changing my code automatically.`,
              );
            }}
          >
            Explain Error
          </button>
        )}
        {result?.publicCases && (
          <section aria-label="Public test results">
            <h3>Public test results</h3>
            {result.publicCases.map((test) => (
              <details key={test.index}>
                <summary>
                  {test.label} {test.passed ? "✓ Passed" : "✗ Failed"}
                </summary>
                <pre>
                  Expected: {test.expectedStdout}
                  {"\n"}Your output: {test.stdout}
                </pre>
              </details>
            ))}
            {result.mode === "submit" && (
              <p>Hidden case inputs and expected answers remain private.</p>
            )}
          </section>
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
          {nativeProblem?.stdinTests?.map((test, i) => (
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
          {!nativeProblem?.stdinTests?.length && (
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
