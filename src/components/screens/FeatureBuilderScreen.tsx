import React, { useEffect, useMemo, useRef, useState, useId } from "react";
import { Check, Save, ScanText } from "lucide-react";
import { GuideHeading } from "../playbook/GuideHeading";
import type { Project, ScreenId } from "../../types/blueprint";
import type {
  FeatureDraft,
  FeatureJob,
  FeatureRecord,
} from "../../types/featureImplementation";
import { getProductPlan, completeBuildTask } from "../../project/productPlan";
import {
  featureQuestions,
  newFeatureDraft,
  parseFeatureDraft,
  parseFeatureWorkspace,
  answerFeature,
} from "../../features/planning/featureDiscovery";
import { planFeature } from "../../features/planning/featurePlanner";
import {
  approveFeature,
  saveFeatureRecord,
  reconcileApprovedFeatures,
} from "../../features/planning/featureIntegration";
import {
  featurePrompt,
  featureDebugPrompt,
} from "../../features/planning/featurePrompts";
import { useAuth } from "../../firebase/authContext";
import { storage } from "../../utils/browserStorage";
import { readRepositoryReport } from "../../utils/repositoryStorage";
import { userFacingError } from "../../utils/userFacingError";
import { GuidePromptCard } from "../playbook/GuidePromptCard";
import { FeatureToolkit } from "../features/FeatureToolkit";
import {
  FeatureList,
  FeaturePlanViews,
  featureViews,
  type FeatureView,
} from "../features/FeaturePlanViews";
import "../../styles/implementation-guide.css";
import "../../styles/feature-workspace.css";

const featureStages = [
  ["input", "Request"],
  ["discover", "Details"],
  ["summary", "Review"],
  ["plan", "Plan"],
] as const;

export const FeatureBuilderScreen: React.FC<{
  project: Project;
  onUpdateProject: (p: Project) => void | Promise<void>;
  onNavigate: (screen: ScreenId) => void;
}> = ({ project, onUpdateProject, onNavigate }) => {
  const { user } = useAuth(),
    key = `devmentor_feature_draft:${user?.uid || "anonymous"}:${project.id}`,
    uid = useId();
  const [draft, setDraft] = useState<FeatureDraft>(() => {
    const prefillKey = `devmentor_feature_prefill:${user?.uid || "anonymous"}:${project.id}`,
      prefill = storage.getItem(prefillKey);
    if (prefill) {
      storage.removeItem(prefillKey);
      storage.removeItem(key + ":stage");
      return newFeatureDraft(prefill);
    }
    try {
      return (
        parseFeatureDraft(JSON.parse(storage.getItem(key) || "null")) ||
        newFeatureDraft()
      );
    } catch {
      return newFeatureDraft();
    }
  });
  const [stage, setStage] = useState<"input" | "discover" | "summary" | "plan">(
    () => {
      if (
        parseFeatureWorkspace(project.blueprint.featureWorkspace).records.some(
          (r) => r.draft.id === draft.id && r.status === "approved",
        )
      )
        return "plan";
      const saved = storage.getItem(key + ":stage");
      return draft.request.trim() &&
        ["input", "discover", "summary", "plan"].includes(saved || "")
        ? (saved as "input" | "discover" | "summary" | "plan")
        : "input";
    },
  );
  const [view, setView] = useState<FeatureView>("Overview"),
    [answer, setAnswer] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [taskId, setTaskId] = useState(""),
    [observedError, setObservedError] = useState(""),
    [implementation, setImplementation] = useState("");
  const locked = useRef(false),
    active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    storage.setItem(key + ":stage", stage);
  }, [key, stage]);
  useEffect(() => {
    storage.setItem(key, JSON.stringify(draft));
  }, [key, draft]);
  const source = useMemo(() => getProductPlan(project), [project]);
  const questions = useMemo(
    () => featureQuestions(project, draft),
    [project, draft],
  );
  useEffect(() => {
    if (stage === "discover" && !questions.length && draft.request.trim())
      setStage("summary");
  }, [stage, questions.length]);
  const plan = useMemo(
    () =>
      draft.request.trim()
        ? planFeature(
            project,
            draft,
            readRepositoryReport(user?.uid, project.id)?.findings.flatMap(
              (f) => (f.path ? [f.path] : []),
            ) || [],
          )
        : null,
    [project, draft, user?.uid],
  );
  const record = parseFeatureWorkspace(
      project.blueprint.featureWorkspace,
    ).records.find((r) => r.draft.id === draft.id),
    approved = record?.status === "approved";
  const done = plan?.tasks.filter((t) => t.completed).length || 0,
    total = plan?.tasks.length || 0,
    next =
      plan?.tasks.find((t) => t.id === taskId) ||
      plan?.tasks.find((t) => !t.completed) ||
      plan?.tasks[0];
  async function persist(operation: () => Project, message: string) {
    if (locked.current) return false;
    locked.current = true;
    setPending(true);
    setError("");
    setNotice("");
    try {
      await onUpdateProject(operation());
      if (active.current) setNotice(message);
      return true;
    } catch (cause) {
      if (active.current)
        setError(
          userFacingError(
            cause,
            "Could not save. Your previous project remains active and this draft is preserved.",
          ),
        );
      return false;
    } finally {
      locked.current = false;
      if (active.current) setPending(false);
    }
  }
  const analyze = () => {
    if (!draft.request.trim() || draft.request.length > 6000) return;
    setError("");
    setNotice("");
    setStage(questions.length ? "discover" : "summary");
  };
  function reply(value: string) {
    const q = questions[0];
    if (!q || !value.trim()) return;
    const updated = answerFeature(draft, q, value);
    setDraft(updated);
    setAnswer("");
    setNotice(
      /not sure/i.test(value)
        ? "No problem — the plan will use the stated recommendation, which you can review before approval."
        : "",
    );
    if (!featureQuestions(project, updated).length) setStage("summary");
  }
  function fresh(request = "") {
    setDraft(newFeatureDraft(request));
    setStage("input");
    setView("Overview");
    setError("");
    setNotice("");
    setTaskId("");
  }
  function load(saved: FeatureRecord) {
    setDraft(saved.draft);
    setStage(
      saved.status === "approved"
        ? "plan"
        : featureQuestions(project, saved.draft).length
          ? "discover"
          : "plan",
    );
    setView("Overview");
    setError("");
    setTaskId("");
  }
  async function changeTool(job: FeatureJob, id: string) {
    const updated = { ...draft, tools: { ...draft.tools, [job]: id } };
    if (!approved) {
      setDraft(updated);
      return;
    }
    const saved = await persist(
      () =>
        reconcileApprovedFeatures(
          saveFeatureRecord(project, { ...record!, draft: updated }),
        ),
      "Feature instructions updated.",
    );
    if (saved) setDraft(updated);
  }
  function startGuided() {
    if (!plan || !approved) return;
    const task = plan.tasks.find((t) => !t.completed) || plan.tasks[0];
    storage.setItem(
      `devmentor_guided_task:${project.ownerId || "local"}:${project.id}`,
      task.id,
    );
    storage.setItem(
      `devmentor_build_mode:${project.ownerId || "local"}:${project.id}`,
      "guided",
    );
    onNavigate("build_guide");
  }
  async function mark() {
    if (!next || !approved) return;
    const saved = await persist(
      () => completeBuildTask(project, next.id, !next.completed),
      "Task progress saved.",
    );
    if (saved && !next.completed)
      setTaskId(
        plan?.tasks.find((t) => t.id !== next.id && !t.completed)?.id ||
          next.id,
      );
  }
  function stuck() {
    if (!plan) return;
    storage.setItem(
      `devmentor_copilot_prefill:${project.ownerId || "anonymous"}:${project.id}`,
      featureDebugPrompt(
        project,
        plan,
        observedError,
        implementation,
        next?.id,
      ),
    );
    onNavigate("ai_copilot");
  }
  const summary = plan && (
    <>
      <div className="implementation-grid">
        <article className="product-card">
          <span className="product-kicker">FEATURE SUMMARY</span>
          <h2>{plan.name}</h2>
          <p>{plan.purpose}</p>
          <dl className="implementation-facts">
            <div>
              <dt>Primary users</dt>
              <dd>{plan.user}</dd>
            </div>
            <div>
              <dt>Complexity</dt>
              <dd>
                {plan.complexity} · {source.requirements.userSkillLevel}{" "}
                guidance
              </dd>
            </div>
            <div>
              <dt>New infrastructure</dt>
              <dd>
                {plan.newInfrastructure.join(", ") ||
                  "No additional platform proposed"}
              </dd>
            </div>
            <div>
              <dt>Potential cost</dt>
              <dd>
                {plan.ai
                  ? "Model usage plus relevant hosting/storage; verify provider quotas and current pricing."
                  : plan.kind === "subscription"
                    ? "Provider transaction and hosting costs depend on region and plan."
                    : "Use the selected platforms; verify current hosting/storage allowances."}
              </dd>
            </div>
          </dl>
        </article>
        <article className="product-card">
          <span className="product-kicker">RECOMMENDED BUILD TOOL</span>
          <h2>{plan.tools.coding.name}</h2>
          <p>
            {plan.tools.coding.responsibility} for {plan.name}; the feature
            touches {plan.areas.join(", ")}.
          </p>
          <p>
            Design: {plan.tools.design.name} · AI UI: {plan.tools.ui.name}
          </p>
          <p className="product-note">
            Selected project stack:{" "}
            {source.decisions
              .filter((d) =>
                [
                  "frontend",
                  "backend",
                  "database",
                  "authentication",
                  "ai",
                ].includes(d.category),
              )
              .map((d) => d.selected.name)
              .join(" + ")}
          </p>
        </article>
      </div>
      <ol className="implementation-flow" aria-label="Feature data flow">
        {plan.flow.map((s, i) => (
          <li key={s.label}>
            <span>{i + 1}</span>
            {s.label}
          </li>
        ))}
      </ol>
      <details>
        <summary>Recommended MVP and later scope</summary>
        <h3>Build first</h3>
        <FeatureList items={plan.mvp} />
        <h3>Build later</h3>
        <FeatureList items={plan.later} />
      </details>
      <details>
        <summary>Dependencies and architecture impact</summary>
        <FeatureList items={plan.dependencies} />
        <h3>Estimated build areas</h3>
        <FeatureList items={plan.areas} />
        <p>
          File counts cannot be verified without a current repository inventory.
          Paths shown in the plan are explicitly marked as proposed, observed in
          a prior scan, or responsibilities to locate.
        </p>
      </details>
    </>
  );
  return (
    <section
      className="product-workspace implementation-guide feature-workspace"
      aria-label="Feature implementation workspace"
    >
      <GuideHeading
        area="feature"
        title="Feature Implementation Workspace"
        label={project.title}
      >
        <p>Describe one feature to plan its screens, data, build steps and tests using your saved requirements.</p>
        <ol className="feature-stages" aria-label="Feature planning progress">
          {featureStages.map(([id, label], index) => {
            const passed = index < featureStages.findIndex(([key]) => key === stage);
            return (
              <li key={id} aria-current={stage === id ? "step" : undefined} data-passed={passed}>
                <span>{passed ? <Check size={15} aria-label="Completed" /> : index + 1}</span>
                {label}
              </li>
            );
          })}
        </ol>
      </GuideHeading>
      {error && (
        <div className="product-error" role="alert">
          {error}
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {pending && <p role="status">Saving to your project…</p>}
      <details>
        <summary>Saved features and previous plans</summary>
        {parseFeatureWorkspace(project.blueprint.featureWorkspace).records.map(
          (r) => (
            <button
              type="button"
              key={r.draft.id}
              disabled={pending}
              onClick={() => load(r)}
            >
              {r.title} · {r.status}
            </button>
          ),
        )}
        <button type="button" disabled={pending} onClick={() => fresh()}>
          Plan another feature
        </button>
        {project.blueprint.roadmap
          .filter(
            (p) =>
              p.tasks.some((t) => t.source === "User Added Feature") &&
              !parseFeatureWorkspace(
                project.blueprint.featureWorkspace,
              ).records.some((r) => r.draft.id === p.id),
          )
          .map((p) => (
            <details key={p.id}>
              <summary>Previous accepted feature work · {p.phaseName}</summary>
              {p.tasks.map((t) => (
                <p key={t.id}>
                  <strong>{t.title}</strong> · {t.description} · {t.deliverable}
                </p>
              ))}
              <button type="button" onClick={() => onNavigate("roadmap")}>
                Open original roadmap
              </button>
            </details>
          ))}
      </details>
      {stage === "input" && (
        <article className="product-card feature-composer">
          <div>
            <label htmlFor={`${uid}-request`}>Feature request</label>
            <span>{draft.request.length} / 6000</span>
          </div>
          <textarea
            id={`${uid}-request`}
            aria-label="Feature request"
            value={draft.request}
            maxLength={6000}
            onChange={(e) => setDraft({ ...draft, request: e.target.value })}
            placeholder="I want users to upload a résumé and receive feedback on their skills…"
            aria-describedby={`${uid}-hint`}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                analyze();
              }
            }}
          />
          <div className="product-actions">
            <button
              type="button"
              disabled={!draft.request.trim() || pending}
              className="product-primary"
              onClick={analyze}
            >
              <ScanText size={17} aria-hidden="true" /> Analyze Feature
            </button>
            <button
              type="button"
              disabled={!draft.request.trim() || pending}
              onClick={() =>
                persist(
                  () =>
                    saveFeatureRecord(project, {
                      version: 1,
                      draft,
                      title: draft.request.slice(0, 100),
                      status: "draft",
                    }),
                  "Draft saved without changing architecture.",
                )
              }
            >
              <Save size={16} aria-hidden="true" /> Save draft
            </button>
          </div>
          <p className="product-note" id={`${uid}-hint`}>Press Enter to analyze locally. Use Shift + Enter for a new line.</p>
          <details>
            <summary>Examples or an existing project feature</summary>
            {[
              "Users upload a resume, AI analyzes it and suggests improvements",
              "Add real-time project chat",
              "Add monthly payment subscriptions",
              "Add search and filters",
              "Add booking for appointments",
            ].map((example) => (
              <button
                type="button"
                key={example}
                onClick={() => setDraft(newFeatureDraft(example))}
              >
                {example}
              </button>
            ))}
            <label>
              Existing approved requirement
              <select
                aria-label="Existing project feature"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) setDraft(newFeatureDraft(e.target.value));
                }}
              >
                <option value="">Choose a feature…</option>
                {source.requirements.mustHaveFeatures.map((f) => (
                  <option key={f.id} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          </details>
        </article>
      )}
      {stage === "discover" && questions[0] && (
        <article className="product-card" aria-label="Feature discovery">
          <span className="product-kicker">ONE IMPORTANT DETAIL</span>
          <h2>{questions[0].text}</h2>
          <div className="product-actions">
            {questions[0].options.map((option) => (
              <button type="button" key={option} onClick={() => reply(option)}>
                {option}
              </button>
            ))}
          </div>
          <label>
            Your answer
            <textarea
              aria-label="Your feature answer"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  reply(answer);
                }
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => reply(answer)}
            disabled={!answer.trim()}
          >
            Continue
          </button>
          <details>
            <summary>Help me decide</summary>
            <p>{questions[0].recommendation}</p>
          </details>
          <button type="button" onClick={() => setStage("input")}>
            Edit feature request
          </button>
        </article>
      )}
      {stage === "summary" && plan && (
        <>
          {summary}
          <div className="product-actions">
            <button
              type="button"
              className="product-primary"
              onClick={() => setStage("plan")}
            >
              Start Planning
            </button>
            <button type="button" onClick={() => setStage("input")}>
              Edit Feature
            </button>
            <button type="button" onClick={() => fresh()}>
              Cancel
            </button>
          </div>
        </>
      )}
      {stage === "plan" && plan && (
        <>
          <article className="product-card feature-next">
            <div>
              <span className="product-kicker">WHAT SHOULD I DO NOW?</span>
              <h2>{next?.title || "Review the completed feature"}</h2>
              <p>
                Tool:{" "}
                {next === plan.tasks[0]
                  ? plan.tools.design.name
                  : plan.tools.coding.name}{" "}
                · Expected result: {next?.expectedResult[0]}
              </p>
              <p>
                {done} / {total} tasks complete ·{" "}
                {total ? Math.round((done / total) * 100) : 0}%{" "}
                {approved
                  ? "· Progress saved with the project"
                  : "· Approve the plan to track progress"}
              </p>
              <progress
                aria-label="Feature build progress"
                value={done}
                max={Math.max(1, total)}
              />
            </div>
            <div className="product-actions">
              <button
                type="button"
                onClick={() => {
                  setTaskId(next?.id || "");
                  setView("Build Steps");
                }}
              >
                Start Step
              </button>
              <button
                type="button"
                disabled={!approved || pending}
                onClick={startGuided}
              >
                Start Building This Feature
              </button>
            </div>
          </article>
          {!approved ? (
            <article className="product-card">
              <span className="product-kicker">
                FEATURE PLAN READY · APPROVAL REQUIRED
              </span>
              <h2>Review the proposed project changes</h2>
              <p>
                {plan.page.path} · {plan.endpoints.length} proposed API
                contracts · {plan.tables.length} entity contracts to add or
                extend. Existing infrastructure selections are preserved; new
                dependencies are shown above.
              </p>
              <div className="product-actions">
                <button
                  type="button"
                  className="product-primary"
                  disabled={pending}
                  onClick={() =>
                    persist(
                      () => approveFeature(project, draft),
                      "Feature plan approved. Architecture and build tasks saved.",
                    )
                  }
                >
                  Approve Feature Plan
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    persist(
                      () =>
                        saveFeatureRecord(project, {
                          version: 1,
                          draft,
                          title: plan.name,
                          status: "draft",
                        }),
                      "Draft saved without changing architecture.",
                    )
                  }
                >
                  Save plan draft
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setStage("input")}
                >
                  Edit Feature
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => fresh()}
                >
                  Cancel
                </button>
              </div>
            </article>
          ) : (
            <p role="status">
              Approved feature · Shared page, data, API, security and roadmap
              guidance is updated. Implementation is still subject to its
              acceptance checks.
            </p>
          )}
          <nav
            className="implementation-tabs"
            role="tablist"
            aria-label="Feature plan sections"
          >
            {featureViews.map((label, index) => (
              <button
                type="button"
                role="tab"
                id={`${uid}-tab-${index}`}
                aria-controls={`${uid}-panel`}
                tabIndex={view === label ? 0 : -1}
                aria-selected={view === label}
                key={label}
                onClick={() => setView(label)}
                onKeyDown={(e) => {
                  const i = index;
                  let next = i;
                  if (e.key === "ArrowRight")
                    next = (i + 1) % featureViews.length;
                  else if (e.key === "ArrowLeft")
                    next = (i - 1 + featureViews.length) % featureViews.length;
                  else if (e.key === "Home") next = 0;
                  else if (e.key === "End") next = featureViews.length - 1;
                  else return;
                  e.preventDefault();
                  setView(featureViews[next]);
                  document.getElementById(`${uid}-tab-${next}`)?.focus();
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <div
            role="tabpanel"
            tabIndex={0}
            id={`${uid}-panel`}
            aria-labelledby={`${uid}-tab-${featureViews.indexOf(view)}`}
          >
            {view === "Overview" ? (
              summary
            ) : view === "Tools" ? (
              <FeatureToolkit
                plan={plan}
                onChange={(job, id) => void changeTool(job, id)}
                disabled={pending}
              />
            ) : view === "Build Steps" ? (
              <>
                <h2>Small tasks in build order</h2>
                <label>
                  Current task
                  <select
                    aria-label="Feature build task"
                    value={next?.id || ""}
                    onChange={(e) => setTaskId(e.target.value)}
                  >
                    {plan.tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.completed ? "✓ " : ""}
                        {t.title}
                      </option>
                    ))}
                  </select>
                </label>
                {next && (
                  <article className="product-card">
                    <h3>{next.title}</h3>
                    <p>
                      <strong>Goal:</strong> {next.goal}
                    </p>
                    <details>
                      <summary>Why, files and implementation steps</summary>
                      <p>{next.why}</p>
                      <FeatureList
                        items={[...next.filesToCreate, ...next.filesToModify]}
                      />
                      <FeatureList items={next.implementation} />
                    </details>
                    <details>
                      <summary>
                        Expected result, tests and done criteria
                      </summary>
                      <FeatureList items={next.expectedResult} />
                      <FeatureList items={next.tests} />
                      <FeatureList items={next.definitionOfDone} />
                    </details>
                    <GuidePromptCard
                      prompt={{
                        title: "Current task prompt",
                        tool:
                          next === plan.tasks[0]
                            ? plan.tools.design.name
                            : plan.tools.coding.name,
                        text: featurePrompt(
                          project,
                          plan,
                          next === plan.tasks[0] ? "design" : "coding",
                          next.title,
                        ),
                      }}
                    />
                    <div className="product-actions">
                      <button
                        type="button"
                        disabled={!approved || pending}
                        onClick={async () => {
                          await mark();
                        }}
                      >
                        {" "}
                        {next.completed ? "Reopen task" : "Mark Complete"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setTaskId(
                            plan.tasks[
                              (plan.tasks.indexOf(next) + 1) % plan.tasks.length
                            ].id,
                          )
                        }
                      >
                        Next task
                      </button>
                    </div>
                    <label>
                      Observed error
                      <textarea
                        aria-label="Current feature task error"
                        value={observedError}
                        onChange={(e) => setObservedError(e.target.value)}
                      />
                    </label>
                    <label>
                      Relevant implementation
                      <textarea
                        aria-label="Current feature task implementation"
                        value={implementation}
                        onChange={(e) => setImplementation(e.target.value)}
                      />
                    </label>
                    <button type="button" onClick={stuck}>
                      I’m Stuck
                    </button>
                    <details>
                      <summary>Explain this · Build terms</summary>
                      <p>
                        An API endpoint is an address your frontend calls to
                        request a trusted action. A schema defines allowed data
                        fields. A migration changes that structure in a reviewed
                        version. Authorization checks access to this exact
                        resource.
                      </p>
                    </details>
                  </article>
                )}
              </>
            ) : (
              <FeaturePlanViews
                key={`${plan.id}:${view}`}
                project={project}
                plan={plan}
                view={view}
              />
            )}
          </div>
        </>
      )}
    </section>
  );
};
