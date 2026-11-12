import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUp,
  Check,
  ImagePlus,
  LoaderCircle,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type {
  Project,
  ScreenId,
  TechStackPreference,
} from "../../types/blueprint";
import { useAuth } from "../../firebase/authContext";
import { createProjectWithBlueprint } from "../../firebase/firestoreService";
import {
  generateBlueprintWithFirebaseAI,
  askDiscoveryArchitect,
} from "../../firebase/aiLogicService";
import { session } from "../../utils/browserStorage";
import { userFacingError } from "../../utils/userFacingError";
import {
  acknowledgement,
  answerQuestion,
  discover,
  discoveryQuestions,
  isAnswered,
  newDiscovery,
  nextQuestion,
  isResolved,
  questionRecommendation,
  type DiscoveryDraft,
  type DiscoveryQuestion,
} from "../discovery/discoveryEngine";
import {
  ConversationMessage,
  DiscoveryProgress,
  ProjectReview,
  ProjectUnderstanding,
  QuickReplies,
} from "../discovery/DiscoveryPanels";
import {
  clearDiscovery,
  guestDraftKey,
  handoffKey,
  loadDiscovery,
  saveDiscovery,
} from "../discovery/discoveryStorage";
import {
  discoveryRequest,
  projectFromDiscovery,
  validGeneratedBlueprint,
} from "../discovery/discoveryProject";
import {
  discoveryBrief,
} from "../discovery/discoveryEngine";
import "../../styles/discovery.css";

interface CreateProjectScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onProjectCreated: (newProject: Project) => void;
}

/** The sole create_project route. Draft answers are local; the existing atomic
 * Firestore service is called only after explicit confirmation and authentication. */
export const CreateProjectScreen: React.FC<CreateProjectScreenProps> = ({
  onNavigate,
  onProjectCreated,
}) => {
  const { user, loading: authLoading } = useAuth();
  const [draft, setDraft] = useState<DiscoveryDraft>(() =>
    loadDiscovery(user?.uid),
  );
  const [input, setInput] = useState("");
  const [recommendation, setRecommendation] = useState<ReturnType<
    typeof questionRecommendation
  > | null>(null);
  const [alternatives, setAlternatives] = useState(false);
  const [editing, setEditing] = useState<DiscoveryQuestion | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [durable, setDurable] = useState(true);
  const [restartOpen, setRestartOpen] = useState(false);
  const [reference, setReference] = useState<{
    data: string;
    name: string;
  } | null>(null);
  const [referenceBusy, setReferenceBusy] = useState(false);
  const [aiResponses, setAiResponses] = useState<Record<string, string>>({});
  const [aiThinking, setAiThinking] = useState(false);
  const aiAbortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const generating = useRef(false);
  const mounted = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const prepared = useRef<{ signature: string; project: Project } | null>(null);
  const current = editing || nextQuestion(draft);
  const review = !current;
  const questions = discoveryQuestions(draft);
  const d = discover(draft);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
    };
  }, []);
  useEffect(() => {
    setDurable(saveDiscovery(draft, user?.uid));
    if (user?.uid && session.getItem(handoffKey) === "1") {
      session.removeItem(handoffKey);
      session.removeItem(guestDraftKey);
    }
  }, [draft, user?.uid]);
  useEffect(() => {
    if (transcriptRef.current)
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    if (Object.keys(draft.answers).length)
      inputRef.current?.focus({ preventScroll: true });
  }, [current?.id, editing, review]);

  function submit(answer = input, skip = false) {
    if (
      !current ||
      busy ||
      (!skip && !answer.trim()) ||
      (skip && !current.optional)
    )
      return;
    if (
      !skip &&
      /^(?:not sure|i.?m not sure|help me decide|i don.t know)$/i.test(
        answer.trim(),
      )
    ) {
      setRecommendation(questionRecommendation(draft, current));
      setAlternatives(false);
      return;
    }
    setDraft((previous) => ({
      ...answerQuestion(previous, current.id, answer, skip),
      acceptedRecommendations: {
        ...previous.acceptedRecommendations,
        [current.id]: false,
      },
    }));
    setRecommendation(null);
    setAlternatives(false);
    prepared.current = null;
    setEditing(null);
    setInput("");
    setError("");
  }
  function edit(question: DiscoveryQuestion) {
    if (busy) return;
    setEditing(question);
    setRecommendation(null);
    setAlternatives(false);
    setInput(draft.answers[question.id] || d.facts[question.id] || "");
    setError("");
    requestAnimationFrame(() =>
      inputRef.current?.focus({ preventScroll: true }),
    );
  }
  function changeDetails(key: keyof DiscoveryDraft["details"], value: string) {
    prepared.current = null;
    setDraft((previous) => ({
      ...previous,
      details: { ...previous.details, [key]: value },
    }));
  }
  async function attach(file?: File) {
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 2.5 * 1024 * 1024
    ) {
      setError("Choose a PNG, JPG or WebP image smaller than 2.5 MB.");
      return;
    }
    setReferenceBusy(true);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () =>
          reject(
            new Error(
              "The reference image could not be read. Try attaching it again.",
            ),
          );
        reader.readAsDataURL(file);
      });
      if (mounted.current) {
        setReference({ data, name: file.name });
        prepared.current = null;
        setError("");
      }
    } catch (cause) {
      if (mounted.current)
        setError(
          userFacingError(cause, "The reference image could not be read."),
        );
    } finally {
      if (mounted.current) setReferenceBusy(false);
    }
  }

  async function generate() {
    if (generating.current || !review || authLoading || referenceBusy) return;
    if (!user?.uid) {
      saveDiscovery(draft);
      session.setItem(handoffKey, "1");
      session.setItem("devmentor_post_login_screen", "create_project");
      onNavigate("login");
      return;
    }
    generating.current = true;
    setBusy(true);
    setError("");
    setStatus(
      "Reading your discovery and preparing a project-specific blueprint…",
    );
    const signature = JSON.stringify([draft, reference?.data]);
    try {
      let fullProject =
        prepared.current?.signature === signature
          ? prepared.current.project
          : null;
      if (!fullProject) {
        const parameters = discoveryRequest(draft, reference?.data);
        const controller = new AbortController();
        abortRef.current = controller;
        const timeout = window.setTimeout(() => controller.abort(), 35000);
        let raw: Record<string, unknown> | undefined;
        setStatus(
          "Enriching your blueprint with Firebase AI Logic. Your discovery stays safe if AI is unavailable…",
        );
        try {
          const result = await generateBlueprintWithFirebaseAI({
            ...parameters,
            idea: parameters.idea || "",
            signal: controller.signal,
          });
          if (validGeneratedBlueprint(result.blueprint)) raw = result.blueprint;
        } catch {
          // Firebase AI Logic runs independently of a local Express server.
          // A failed or timed-out model call uses the reviewed local proposal.
          if (!mounted.current) return;
        } finally {
          window.clearTimeout(timeout);
        }
        if (!mounted.current) return;
        fullProject = projectFromDiscovery(draft, user.uid, raw);
        prepared.current = { signature, project: fullProject };
        setStatus(
          raw
            ? "Blueprint prepared. Saving it securely to your account…"
            : "AI enrichment is unavailable. Saving a local blueprint built from your actual requirements…",
        );
      } else setStatus("Retrying the save of your prepared blueprint…");
      if (
        new TextEncoder().encode(JSON.stringify(fullProject.blueprint))
          .byteLength > 900_000
      ) {
        throw new Error(
          "This blueprint is too large to save as one project. Shorten a few discovery answers or reduce the first-version scope, then generate again. Your answers are preserved.",
        );
      }
      // Stable draft ID + the existing atomic batch make retries target the same
      // project/blueprint pair, including an ambiguous network acknowledgement.
      let saveTimeout: number | undefined;
      try {
        await Promise.race([
          createProjectWithBlueprint(user.uid, fullProject),
          new Promise<never>((_, reject) => {
            saveTimeout = window.setTimeout(
              () =>
                reject(
                  new Error(
                    "Cloud saving is taking too long. Your discovery is preserved. Reconnect and retry; the same project ID will be reused.",
                  ),
                ),
              25000,
            );
          }),
        ]);
      } finally {
        window.clearTimeout(saveTimeout);
      }
      if (!mounted.current) return;
      clearDiscovery(user.uid);
      session.removeItem(handoffKey);
      if (import.meta.env.DEV)
        void user
          .getIdToken()
          .then((token) =>
            fetch("/api/notifications/project-created", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ projectId: fullProject.id }),
            }),
          )
          .catch(() => {
            /* Optional notification must not block the saved project. */
          });
      onProjectCreated(fullProject);
      onNavigate("build_guide");
    } catch (cause) {
      if (mounted.current)
        setError(
          userFacingError(
            cause,
            "Your blueprint could not be saved. Your discovery is still here. Check your connection and try again.",
          ),
        );
    } finally {
      generating.current = false;
      if (mounted.current) {
        setBusy(false);
        setStatus("");
      }
    }
  }

  const answered = questions.filter((q) => isAnswered(draft, q.id));
  return (
    <div className="project-discovery">
      <header className="discovery-heading">
        <div>
          <div className="discovery-panel-kicker">
            <span className="discovery-signal" /> YOUR IDEA. A CLEAR WAY
            FORWARD.
          </div>
          <h1>
            DevMentor <span>Project Discovery</span>
          </h1>
          <p>Think out loud. We’ll work out what to build, together.</p>
        </div>
        <div className="discovery-session-actions">
          <span>
            {durable
              ? "Draft saved on this browser"
              : "Session only · browser storage unavailable"}
          </span>
          <button
            type="button"
            onClick={() => setRestartOpen(true)}
            disabled={busy}
            className="discovery-quiet"
          >
            <RotateCcw size={14} /> Restart
          </button>
        </div>
      </header>
      {restartOpen && (
        <div className="discovery-restart" role="alert">
          <span>
            Start a new discovery? This replaces the saved conversation on this
            browser.
          </span>
          <button
            type="button"
            className="discovery-secondary"
            onClick={() => {
              setDraft({
                ...newDiscovery(),
                knownSkill:
                  draft.knownSkill ||
                  (draft.answers.experience
                    ? /advanced/i.test(draft.answers.experience)
                      ? "advanced"
                      : /intermediate/i.test(draft.answers.experience)
                        ? "intermediate"
                        : "beginner"
                    : undefined),
              });
              setInput("");
              setEditing(null);
              setReference(null);
              setError("");
              prepared.current = null;
              setRestartOpen(false);
            }}
          >
            Start over
          </button>
          <button
            type="button"
            className="discovery-quiet"
            onClick={() => setRestartOpen(false)}
          >
            Keep discovery
          </button>
        </div>
      )}
      <DiscoveryProgress draft={draft} stage={current?.stage || "Review"} />
      <div className="discovery-layout">
        <section
          className="discovery-conversation"
          aria-label="Project discovery conversation"
          aria-busy={busy}
        >
          <div className="discovery-conversation-bar">
            <span>
              <Sparkles size={14} /> Project architect
            </span>
            <span>Guided discovery · works offline</span>
          </div>
          <div
            className="discovery-transcript"
            ref={transcriptRef}
            role="log"
            aria-label="Discovery messages"
            aria-live="polite"
            aria-relevant="additions"
          >
            {answered
              .filter((q) => q.id !== editing?.id)
              .map((question) => (
                <React.Fragment key={question.id}>
                  <ConversationMessage role="architect">
                    {question.prompt}
                  </ConversationMessage>
                  <ConversationMessage
                    role="user"
                    label={question.label}
                    onEdit={busy ? undefined : () => edit(question)}
                  >
                    {draft.skipped.includes(question.id)
                      ? "Recommend this for me"
                      : draft.answers[question.id]}
                  </ConversationMessage>
                  {acknowledgement(draft, question.id) && (
                    <ConversationMessage role="architect">
                      {acknowledgement(draft, question.id)}
                    </ConversationMessage>
                  )}
                </React.Fragment>
              ))}
            {current && (
              <div
                ref={questionRef}
                key={`${current.id}:${editing ? "edit" : "next"}`}
                className="discovery-current-question"
              >
                <ConversationMessage role="architect">
                  {editing && (
                    <span className="discovery-editing">
                      Editing an earlier answer · other answers stay saved
                    </span>
                  )}
                  {current.prompt}
                </ConversationMessage>
              </div>
            )}
            {review && (
              <ConversationMessage role="architect">
                We have enough to plan {d.title}. I’ve pulled your requirements
                and recommendations together below. You can still edit any
                answer.
              </ConversationMessage>
            )}
          </div>
          {!review && current && (
            <form
              data-discovery-question={current.id}
              className="discovery-composer"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              {recommendation && (
                <div className="discovery-scope-note" role="status">
                  <strong>No problem — here’s a starting point.</strong>
                  <p>{recommendation.answer}</p>
                  <p>{recommendation.reason}</p>
                  <div className="discovery-review-actions">
                    <button
                      type="button"
                      className="discovery-secondary"
                      onClick={() => {
                        const id = current.id;
                        const answer = recommendation.answer;
                        submit(answer);
                        setDraft((previous) => ({
                          ...previous,
                          acceptedRecommendations: {
                            ...previous.acceptedRecommendations,
                            [id]: true,
                          },
                        }));
                      }}
                    >
                      Use this recommendation
                    </button>
                    <button
                      type="button"
                      className="discovery-quiet"
                      onClick={() => setAlternatives(true)}
                    >
                      Show alternatives
                    </button>
                    <button
                      type="button"
                      className="discovery-quiet"
                      onClick={() => {
                        setRecommendation(null);
                        inputRef.current?.focus();
                      }}
                    >
                      Use my own answer
                    </button>
                  </div>
                </div>
              )}
              {(!recommendation || alternatives) && (
                <QuickReplies
                  choices={current.replies}
                  onChoose={(answer) => submit(answer)}
                  disabled={busy}
                />
              )}
              <label htmlFor="discovery-answer">
                {editing
                  ? `Edit ${current.label.toLowerCase()}`
                  : current.id === "idea"
                    ? "Describe your idea"
                    : "Your answer"}
              </label>
              <div className="discovery-input-wrap">
                <textarea
                  ref={inputRef}
                  id="discovery-answer"
                  rows={current.id === "idea" ? 3 : 2}
                  value={input}
                  maxLength={4000}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder={
                    current.id === "idea"
                      ? "Describe your idea…"
                      : "Tell me in your own words…"
                  }
                  disabled={busy}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      submit();
                    }
                  }}
                />
                <button
                  type="submit"
                  aria-label={editing ? "Save answer" : "Send answer"}
                  disabled={busy || !input.trim()}
                >
                  <ArrowUp size={18} />
                </button>
              </div>
              <div className="discovery-composer-footer">
                <span>
                  {current.hint}
                  <small>Enter to send · Shift+Enter for a new line</small>
                </span>
                <div>
                  {editing && (
                    <button
                      type="button"
                      className="discovery-quiet"
                      onClick={() => {
                        setEditing(null);
                        setInput("");
                      }}
                    >
                      Cancel edit
                    </button>
                  )}
                  {current.optional && (
                    <button
                      type="button"
                      className="discovery-quiet"
                      onClick={() => submit("", true)}
                    >
                      Skip for now
                    </button>
                  )}
                </div>
              </div>
            </form>
          )}
          <div className="discovery-conversation-footer">
            {!review &&
              draft.answers.idea &&
              questions.every((q) => q.optional || isResolved(draft, q.id)) && (
                <button
                  type="button"
                  className="discovery-secondary"
                  disabled={busy}
                  onClick={() => {
                    setDraft((previous) => ({
                      ...previous,
                      skipped: [
                        ...new Set([
                          ...previous.skipped,
                          ...questions
                            .filter(
                              (q) => q.optional && !isResolved(previous, q.id),
                            )
                            .map((q) => q.id),
                        ]),
                      ],
                    }));
                    setEditing(null);
                    setRecommendation(null);
                  }}
                >
                  Review my requirements
                </button>
              )}
            {answered.length > 0 && (
              <button
                type="button"
                className="discovery-quiet"
                disabled={busy}
                onClick={() => edit(answered[answered.length - 1])}
              >
                <ArrowLeft size={13} /> Previous answer
              </button>
            )}
            <button
              type="button"
              className="discovery-quiet"
              disabled={busy}
              onClick={() => onNavigate(user ? "projects" : "landing")}
            >
              Continue later
            </button>
          </div>
        </section>
        <ProjectUnderstanding draft={draft} />
        {review && (
          <div className="discovery-review-area">
            <fieldset disabled={busy || referenceBusy}>
              <ProjectReview
                draft={draft}
                onEdit={edit}
                onGenerate={() => void generate()}
                busy={busy || referenceBusy || authLoading}
                signedIn={Boolean(user)}
                onToolChange={(category, id) => {
                  prepared.current = null;
                  setDraft((previous) => ({
                    ...previous,
                    selections: { ...previous.selections, [category]: id },
                  }));
                }}
                onContinue={() => {
                  const question =
                    questions.find((q) => draft.skipped.includes(q.id)) ||
                    questions.find((q) => q.id === "success") ||
                    questions[0];
                  edit(question);
                }}
              />
              <details className="discovery-details">
                <summary>
                  Fine-tune the name, design & technical preferences{" "}
                  <span>Optional</span>
                </summary>
                <div className="discovery-detail-fields">
                  <label>
                    Project name
                    <input
                      maxLength={120}
                      value={draft.details.title}
                      placeholder={d.title}
                      onChange={(e) => changeDetails("title", e.target.value)}
                    />
                  </label>
                  <label>
                    Design style
                    <input
                      maxLength={1000}
                      value={draft.details.designStyle}
                      placeholder="Describe the look and feel"
                      onChange={(e) =>
                        changeDetails("designStyle", e.target.value)
                      }
                    />
                  </label>
                  <label>
                    Colors
                    <input
                      maxLength={1000}
                      value={draft.details.colorPreference}
                      placeholder="Your brand or preferred colors"
                      onChange={(e) =>
                        changeDetails("colorPreference", e.target.value)
                      }
                    />
                  </label>
                  <label>
                    Inspiration
                    <input
                      maxLength={1000}
                      value={draft.details.inspiration}
                      placeholder="Design references or products you like"
                      onChange={(e) =>
                        changeDetails("inspiration", e.target.value)
                      }
                    />
                  </label>
                  <label>
                    Target deadline
                    <input
                      maxLength={200}
                      value={draft.details.deadline}
                      placeholder="No rush, two weeks, a hackathon…"
                      onChange={(e) =>
                        changeDetails("deadline", e.target.value)
                      }
                    />
                  </label>
                  <label>
                    Stack preference
                    <select
                      value={draft.details.techStack}
                      onChange={(e) =>
                        changeDetails(
                          "techStack",
                          e.target.value as TechStackPreference,
                        )
                      }
                    >
                      <option value="">Use the recommendation</option>
                      <option value="react_vite_tailwind">
                        React + Vite + Firebase
                      </option>
                      <option value="nextjs_supabase">
                        Next.js + Supabase
                      </option>
                      <option value="mern_stack">
                        React + Express + MongoDB
                      </option>
                      <option value="python_fastapi_react">
                        React + Python FastAPI
                      </option>
                    </select>
                  </label>
                  {(
                    [
                      "frontendRequirements",
                      "backendRequirements",
                      "databaseRequirements",
                      "securityRequirements",
                    ] as const
                  ).map((key) => (
                    <label key={key}>
                      {key.replace("Requirements", " requirements")}
                      <textarea
                        rows={2}
                        maxLength={4000}
                        value={draft.details[key]}
                        onChange={(e) => changeDetails(key, e.target.value)}
                      />
                    </label>
                  ))}
                  <div className="discovery-reference">
                    <label htmlFor="discovery-reference">
                      UI reference image{" "}
                      <span>(optional, not saved with the draft)</span>
                    </label>
                    <input
                      ref={fileRef}
                      id="discovery-reference"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void attach(e.target.files?.[0])}
                    />
                    {reference ? (
                      <div>
                        <img
                          src={reference.data}
                          alt="Your UI design reference"
                        />
                        <span>{reference.name}</span>
                        <button
                          type="button"
                          className="discovery-quiet"
                          aria-label="Remove reference image"
                          onClick={() => {
                            setReference(null);
                            prepared.current = null;
                            if (fileRef.current) fileRef.current.value = "";
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <p>
                        <ImagePlus size={14} /> PNG, JPG or WebP · up to 2.5 MB.
                        Reattach after refresh or leaving discovery.
                      </p>
                    )}
                  </div>
                </div>
              </details>
            </fieldset>
          </div>
        )}
      </div>
      {busy && (
        <div className="discovery-generation" role="status">
          <LoaderCircle size={19} className="discovery-spinner" />
          <div>
            <strong>Building your project blueprint</strong>
            <p>{status}</p>
          </div>
        </div>
      )}
      {error && (
        <div className="discovery-error" role="alert">
          <AlertCircle size={18} />
          <div>
            <strong>Your discovery is safe</strong>
            <p>{error}</p>
            {review && (
              <button
                type="button"
                className="discovery-secondary"
                disabled={busy}
                onClick={() => void generate()}
              >
                Retry project creation
              </button>
            )}
          </div>
          <button
            type="button"
            className="discovery-quiet"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      <footer className="discovery-bottom-note">
        <Check size={13} /> Your idea stays yours. No project is created until
        you confirm.
      </footer>
    </div>
  );
};
