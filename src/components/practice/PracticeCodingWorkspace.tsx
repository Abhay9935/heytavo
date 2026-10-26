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
import { CodeEditor, type CodeEditorHandle } from "./CodeEditor";
import { ProblemsPanel } from "./ProblemsPanel";
import { GitHubPublish } from "./GitHubPublish";
import { CodeforcesPublish } from "./CodeforcesPublish";
import { checkCodeSyntax } from "../../services/syntaxDiagnostics";
import {
  uniqueDiagnostics,
  parseCodeDiagnostics,
  type CodeDiagnostic,
} from "../../utils/codeDiagnostics";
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
import "../../styles/practice-workspace.css";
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
  problemDescription,
  problemExamples,
  problemHints,
  relatedContent,
}: {
  problemDescription?: React.ReactNode;
  problemExamples?: React.ReactNode;
  problemHints?: React.ReactNode;
  relatedContent?: React.ReactNode;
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
    [lastRunCode, setLastRunCode] = useState(""),
    [sampleRunCode, setSampleRunCode] = useState<string>(),
    [localDiagnostics, setLocalDiagnostics] = useState<CodeDiagnostic[]>([]),
    [syntaxPending, setSyntaxPending] = useState(false),
    [selectedPublicTest, setSelectedPublicTest] = useState<number>(),
    [publish, setPublish] = useState<"github" | "codeforces">();
  const resultsRef = useRef<HTMLElement>(null),
    hadPending = useRef(false);
  const editorRef = useRef<CodeEditorHandle>(null);
  const request = useRef<AbortController | null>(null),
    activeScope = useRef(stdinKey),
    busy = useRef(false);
  useEffect(() => {
    activeScope.current = stdinKey;
    hadPending.current = false;
    request.current?.abort();
    setPending(false);
    busy.current = false;
    setResult(null);
    setSelectedPublicTest(undefined);
    setSampleRunCode(undefined);
    setLocalDiagnostics([]);
    setSyntaxPending(false);
    setPublish(undefined);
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
      const scope = stdinKey;
      setLastRunCode(code);
      setSelectedPublicTest(undefined);
      setLocalDiagnostics([]);
      setError("");
      if (language === "javascript" || language === "typescript") {
        busy.current = true;
        setSyntaxPending(true);
        const syntaxRequest = new AbortController();
        request.current = syntaxRequest;
        try {
          const diagnostics = await checkCodeSyntax(
            code,
            language,
            syntaxRequest.signal,
          );
          if (activeScope.current !== scope) return;
          setLocalDiagnostics(diagnostics);
          if (!diagnostics.length) {
            if (language === "javascript") {
              setSampleRunCode(code);
              onRunSamples?.();
            } else
              setError(
                "TypeScript syntax check completed. This deployment supports TypeScript editing and syntax diagnostics; runtime execution is not connected.",
              );
          }
        } catch (cause) {
          if (
            activeScope.current === scope &&
            !syntaxRequest.signal.aborted &&
            language === "javascript"
          ) {
            setSampleRunCode(code);
            onRunSamples?.();
          }
          if (activeScope.current === scope && language !== "javascript")
            setError(
              cause instanceof Error
                ? cause.message
                : "Syntax check unavailable.",
            );
        } finally {
          if (activeScope.current === scope) {
            busy.current = false;
            setSyntaxPending(false);
          }
        }
      } else {
        setSampleRunCode(code);
        onRunSamples?.();
      }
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
    setSelectedPublicTest(undefined);
    setLocalDiagnostics([]);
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
  const diagnostics: CodeDiagnostic[] =
    code === lastRunCode
      ? uniqueDiagnostics([
          ...localDiagnostics,
          ...(result?.status === "completed"
            ? [
                ...(result.compilerOutput
                  ? parseCodeDiagnostics(result.compilerOutput, "compiler")
                  : []),
                ...(result.stderr &&
                (result.exitCode !== 0 || result.verdict === "Runtime Error")
                  ? parseCodeDiagnostics(result.stderr, "runtime")
                  : []),
                ...(!result.compilerOutput &&
                !result.stderr &&
                result.verdict &&
                /Error|Exceeded/.test(result.verdict)
                  ? [
                      {
                        severity: "error" as const,
                        source:
                          result.verdict === "Compilation Error"
                            ? ("compiler" as const)
                            : ("runtime" as const),
                        message: result.verdict,
                      },
                    ]
                  : []),
              ]
            : []),
          ...(language === "javascript" &&
          sampleRunCode === code &&
          !localDiagnostics.length &&
          !syntaxPending &&
          !sampleRunning &&
          sampleError
            ? parseCodeDiagnostics(sampleError, "runtime")
            : []),
          ...(language === "javascript" &&
          sampleRunCode === code &&
          !localDiagnostics.length &&
          !syntaxPending &&
          !sampleRunning
            ? sampleResult?.cases
                .filter((c) => c.error)
                .flatMap((c) => parseCodeDiagnostics(c.error!, "runtime")) || []
            : []),
          ...(result?.publicCases
            ?.filter((t) => !t.passed)
            .map((t) => ({
              severity: "error" as const,
              source: "test" as const,
              code: `PUBLIC_${t.index}`,
              message: `${t.label}: expected ${t.expectedStdout.slice(0, 500)}; your output: ${t.stdout.slice(0, 500)}`,
            })) || []),
          ...(language === "javascript" &&
          sampleRunCode === code &&
          !localDiagnostics.length &&
          !syntaxPending &&
          !sampleRunning
            ? sampleResult?.cases.flatMap((t, i) =>
                !t.passed && !t.error
                  ? [
                      {
                        severity: "error" as const,
                        source: "test" as const,
                        code: `SAMPLE_${i}`,
                        message: `${t.label}: expected ${JSON.stringify(t.expected)?.slice(0, 500)}; your output: ${JSON.stringify(t.actual)?.slice(0, 500)}`,
                      },
                    ]
                  : [],
              ) || []
            : []),
          ...(result?.verdict === "Wrong Answer" &&
          !result.publicCases?.some((t) => !t.passed)
            ? [
                {
                  severity: "error" as const,
                  source: "test" as const,
                  message:
                    "The private suite did not pass. Hidden inputs and expected outputs are not disclosed.",
                },
              ]
            : []),
        ])
      : [];
  function explainDiagnostic(d: CodeDiagnostic) {
    if (d.code?.startsWith("PUBLIC_") || d.code?.startsWith("SAMPLE_"))
      setSelectedPublicTest(Number(d.code.slice(7)));
    setTutor(true);
    setTutorPrompt(
      `Explain this authoritative ${d.source} diagnostic in beginner-friendly language. ${d.line ? `The ${d.source} reports ${d.file || "the source"} at line ${d.line}${d.column ? `, column ${d.column}` : ""}.` : "No source location was supplied; do not invent one."} Message: ${d.message}. Suggest the smallest correction; do not change my code automatically.`,
    );
  }
  const context = {
    language: languageLabel(language),
    diagnostics: diagnostics
      .slice(0, 12)
      .map((d) => ({ ...d, message: d.message.slice(0, 1000) })),
    diagnosticsAreStale: code !== lastRunCode,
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
      (sampleRunCode === code ? sampleError : "") ||
      ""
    ).slice(0, 2000),
    failedTest:
      (() => {
        const test =
          result?.publicCases?.find((t) => t.index === selectedPublicTest) ||
          result?.publicCases?.find((t) => !t.passed);
        return test
          ? {
              index: test.index,
              label: test.label,
              input: nativeProblem?.stdinTests?.[test.index]?.stdin.slice(
                0,
                1500,
              ),
              stdout: test.stdout.slice(0, 1500),
              expectedStdout: test.expectedStdout.slice(0, 1500),
              passed: false,
            }
          : null;
      })() ||
      (sampleRunCode === code
        ? sampleResult?.cases.find((_, i) => i === selectedPublicTest) ||
          sampleResult?.cases.find((r) => !r.passed)
        : null) ||
      (result?.verdict === "Wrong Answer"
        ? { verdict: result.verdict, samples: nativeProblem?.stdinTests }
        : null),
    currentLesson,
    stdin: stdin.slice(0, 1500),
    executionStatus: result?.status || "Not run",
    lastRunCode: code !== lastRunCode ? lastRunCode.slice(0, 3000) : undefined,
    sampleRunCode:
      sampleRunCode !== code ? sampleRunCode?.slice(0, 3000) : undefined,
    runtimeOutput: result?.stdout.slice(0, 2000) || "",
    runtimeError: result?.stderr.slice(0, 2000) || "",
    exitCode: result?.exitCode,
    verdict: result?.verdict,
  };
  useEffect(() => {
    const active = pending || !!sampleRunning || syntaxPending;
    const finished = hadPending.current && !active;
    hadPending.current = active;
    if (!finished) return;
    const timer = requestAnimationFrame(() => {
      const node = resultsRef.current;
      if (!node) return;
      const box = node.getBoundingClientRect();
      const viewport = window.visualViewport?.height || window.innerHeight;
      if (box.top < 80 || box.top > viewport - 100)
        node.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
          block: "start",
        });
    });
    return () => cancelAnimationFrame(timer);
  }, [pending, sampleRunning, syntaxPending]);
  const resultsPanel = (
    <section
      ref={resultsRef}
      className="studio-panel practice-results"
      aria-label="Run results"
      tabIndex={-1}
    >
      <h2>Run Results</h2>
      {(pending || sampleRunning || syntaxPending) && (
        <p role="status" aria-live="polite">
          {native
            ? `Compiling and running ${languageLabel(language)} in the secure runner…`
            : syntaxPending
              ? "Checking source syntax…"
              : "Running visible samples…"}
        </p>
      )}
      {error && (
        <div className="studio-error" role="alert">
          {error}
        </div>
      )}
      {result?.status === "unavailable" && (
        <div className="studio-empty" role="status">
          <h3>Execution Service Unavailable</h3>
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
      {(result?.compilerOutput ||
        result?.stderr ||
        (result?.verdict && result.verdict !== "Accepted")) && (
        <button
          type="button"
          onClick={() => {
            setTutor(true);
            setTutorPrompt(
              `Explain this ${languageLabel(language)} compiler/runtime error using the supplied authoritative diagnostics and their exact locations. Do not invent a location when absent. Explain the smallest fix without changing my code automatically.`,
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
                Input:{" "}
                {nativeProblem?.stdinTests?.[test.index]?.stdin ||
                  "(empty input)"}
                {"\n"}Expected: {test.expectedStdout}
                {"\n"}Your output: {test.stdout}
              </pre>
              {!test.passed && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPublicTest(test.index);
                    setTutor(true);
                    setTutorPrompt(
                      `Explain public test failure ${test.index + 1}. Compare the supplied public input, expected output and actual output. Do not infer or reveal any hidden cases.`,
                    );
                  }}
                >
                  Explain Test Failure
                </button>
              )}
            </details>
          ))}
          {result.mode === "submit" && (
            <p>Hidden case inputs and expected answers remain private.</p>
          )}
        </section>
      )}
      {!native && localDiagnostics.length > 0 && code === lastRunCode && (
        <div className="studio-error">
          <strong>Compilation Error</strong>
          {localDiagnostics.map((d, i) => (
            <p key={i}>
              {d.line ? `Line ${d.line}: ` : ""}
              {d.message}
            </p>
          ))}
        </div>
      )}
      {!native && (
        <>
          {(sampleResult || sampleError) && sampleRunCode !== code && (
            <p className="studio-note">
              These sample results belong to an earlier source snapshot. Run the
              current code for fresh results.
            </p>
          )}
          {sampleError && (
            <p className="studio-error" role="alert">
              {sampleError}
            </p>
          )}
          {sampleResult && (
            <>
              <strong>
                {sampleResult.cases.some((c) => c.error)
                  ? "Runtime Error"
                  : sampleResult.passed === sampleResult.total
                    ? "Passed"
                    : "Wrong Answer"}
              </strong>
              <p>
                Passed {sampleResult.passed} / {sampleResult.total} visible
                samples · not a hidden-test verdict
              </p>
              <section aria-label="Public test results">
                {sampleResult.cases.map((test, index) => (
                  <details key={index}>
                    <summary>
                      {test.label} {test.passed ? "✓ Passed" : "✗ Failed"}
                    </summary>
                    <pre>
                      Input: {JSON.stringify(test.input)}
                      {"\n"}Expected: {JSON.stringify(test.expected)}
                      {"\n"}Received:{" "}
                      {test.error || JSON.stringify(test.actual)}
                    </pre>
                    {!test.passed && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPublicTest(index);
                          setTutor(true);
                          setTutorPrompt(
                            `Explain public test failure ${index + 1} using its supplied input, expected output and actual output. Do not infer any hidden tests.`,
                          );
                        }}
                      >
                        Explain Test Failure
                      </button>
                    )}
                  </details>
                ))}
              </section>
            </>
          )}
        </>
      )}
      {!pending &&
        !sampleRunning &&
        !syntaxPending &&
        !result &&
        !sampleResult &&
        !error &&
        !sampleError &&
        !localDiagnostics.length && (
          <p className="studio-empty">
            No execution has occurred. Run your code to request real output.
          </p>
        )}
      <details open className="practice-visible-tests">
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
  );
  return (
    <div
      className={`practice-coding-workspace ${problemDescription ? "practice-split-workspace" : ""}`}
    >
      {problemDescription && (
        <div className="practice-information" aria-label="Problem information">
          <div className="practice-description">{problemDescription}</div>
          {resultsPanel}
          <div className="practice-examples">{problemExamples}</div>
          <div className="practice-hints">{problemHints}</div>
        </div>
      )}
      <div className="practice-editor-column">
        <section
          className="studio-panel practice-editor-panel"
          aria-label="Coding workspace"
        >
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
                disabled={pending || sampleRunning || syntaxPending}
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
            diagnostics={diagnostics}
            editorRef={editorRef}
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
          <div
            className="studio-actions practice-primary-actions"
            aria-label="Execution actions"
          >
            <button
              type="button"
              disabled={pending || sampleRunning || syntaxPending}
              onClick={() => void run()}
            >
              {syntaxPending
                ? "Checking syntax…"
                : pending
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
          </div>
          <div
            className="studio-actions practice-secondary-actions"
            aria-label="Editor actions"
          >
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
            <details className="practice-publish">
              <summary>Publish solution</summary>
              <div className="studio-actions">
                <button
                  type="button"
                  disabled={pending || syntaxPending || !code.trim()}
                  onClick={() => {
                    onSave();
                    setPublish("github");
                  }}
                >
                  Push to GitHub
                </button>
                <button
                  type="button"
                  disabled={pending || syntaxPending || !code.trim()}
                  onClick={() => {
                    onSave();
                    setPublish("codeforces");
                  }}
                >
                  Submit to Codeforces
                </button>
              </div>
            </details>
          </div>
          <p className="studio-note">
            {native
              ? "C uses gcc (C17); C++ uses g++ (C++17). Code and input are sent to the configured sandbox service. Provider retention rules apply. Runtime limits stop unsafe or endless programs."
              : "JavaScript Run executes visible samples in the existing isolated browser worker. Other languages retain editing support; no hidden judge is claimed."}
          </p>
        </section>
        <ProblemsPanel
          diagnostics={diagnostics}
          source={code}
          language={language}
          onNavigate={(d) => editorRef.current?.goToDiagnostic(d)}
          onExplain={explainDiagnostic}
          onCode={onCode}
        />
        {publish === "github" && (
          <GitHubPublish
            key={stdinKey}
            source={code}
            language={language}
            problem={problem}
            accepted={result?.verdict === "Accepted" && lastRunCode === code}
            onClose={() => setPublish(undefined)}
          />
        )}
        {publish === "codeforces" && (
          <CodeforcesPublish
            key={stdinKey}
            source={code}
            language={language}
            problem={problem}
            onClose={() => setPublish(undefined)}
          />
        )}
        {!problemDescription && resultsPanel}
        {tutor && (
          <ContextualTutor
            scope={`practice:${problem?.id || currentLesson || "playground"}`}
            context={context}
            initialPrompt={tutorPrompt}
            actions={practiceTutorActions}
            onClose={() => setTutor(false)}
          />
        )}
        <div className="practice-related">{relatedContent}</div>
      </div>
    </div>
  );
}
