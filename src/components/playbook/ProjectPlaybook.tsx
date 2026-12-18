import { MasterPrompt } from './MasterPrompt';
import { PromptRefiner } from "../ai/TavoTools";
import { ProjectPulse } from "./ProjectPulse";
import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Circle, LayoutDashboard, ListChecks } from "lucide-react";
import { GuideHeading } from "./GuideHeading";
import type { Project, ScreenId } from "../../types/blueprint";
import type {
  ProductPlan,
  ToolCategory,
} from "../../types/projectRequirements";
import {
  applyProductPlan,
  completeBuildTask,
  getProductPlan,
} from "../../project/productPlan";
import { guidedPrompt } from "../../project/promptBrief";
import { copyTextSafely } from "../../utils/copyText";
import { storage } from "../../utils/browserStorage";
import { userFacingError } from "../../utils/userFacingError";
import { ToolRecommendations } from "./ToolRecommendations";
import { ImplementationGuide } from "./ImplementationGuide";
import { WorkspaceBuild } from "./WorkspaceBuild";
import type { ImplementationArea } from "../../project/implementationGuide";
import "../../styles/playbook.css";
export type UpdateProject = (project: Project) => void | Promise<void>;
const guideAreas: Record<string, ImplementationArea> = {
  "UI/UX": "uiux",
  Frontend: "frontend",
  Backend: "backend",
  Database: "database",
  Authentication: "authentication",
  AI: "ai",
  "APIs & Integrations": "integrations",
  Testing: "testing",
  Security: "security",
  Deployment: "deployment",
};
const sections = [
  "Overview",
  "Problem & Users",
  "User Journey",
  "Pages",
  "Features",
  "UI/UX",
  "Frontend",
  "Backend",
  "Database",
  "Authentication",
  "AI",
  "APIs & Integrations",
  "Security",
  "File Structure",
  "Build Roadmap",
  "Testing",
  "Deployment",
  "Definition of Done",
];
export const Rows = ({
  items,
  ordered = false,
}: {
  items: string[];
  ordered?: boolean;
}) =>
  ordered ? (
    <ol className="product-steps">
      {items.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ol>
  ) : (
    <ul>
      {items.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ul>
  );
const Fold = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <details>
    <summary>{title}</summary>
    {children}
  </details>
);

function GuidedBuild({
  project,
  plan,
  onUpdateProject,
  onNavigate,
}: {
  project: Project;
  plan: ProductPlan;
  onUpdateProject?: UpdateProject;
  onNavigate: (screen: ScreenId) => void;
}) {
  const key = `devmentor_guided_task:${project.ownerId || "local"}:${project.id}`;
  const [taskId, setTaskId] = useState(
    () =>
      plan.tasks.find(t => t.id === new URLSearchParams(location.search).get('item'))?.id ||
      storage.getItem(key) ||
      plan.tasks.find((t) => !t.completed)?.id ||
      plan.tasks[0]?.id,
  );
  const [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [copyStatus, setCopyStatus] = useState(""),
    [showExplain, setShowExplain] = useState(
      plan.requirements.userSkillLevel === "beginner",
    ),
    [example, setExample] = useState(false),
    [buildOpen, setBuildOpen] = useState(() => new URLSearchParams(location.search).get('build') === 'run');
  const index = Math.max(
      0,
      plan.tasks.findIndex((t) => t.id === taskId),
    ),
    task = plan.tasks[index],
    done = plan.tasks.filter((t) => t.completed).length;
  useEffect(() => {
    if (task) storage.setItem(key, task.id);
  }, [key, task?.id]);
  const select = (id: string) => {
    setTaskId(id);
    storage.setItem(key, id);
    setError("");
    setExample(false);
    setBuildOpen(false);
  };
  async function complete() {
    if (!onUpdateProject || pending) return;
    setPending(true);
    setError("");
    try {
      await onUpdateProject(
        completeBuildTask(project, task.id, !task.completed),
      );
    } catch (cause) {
      setError(
        userFacingError(
          cause,
          "Progress could not be saved. Your task is still available; reconnect and retry.",
        ),
      );
    } finally {
      setPending(false);
    }
  }
  function stuck() {
    storage.setItem(
      `devmentor_copilot_prefill:${project.ownerId || "anonymous"}:${project.id}`,
      `Help me with this project build task. Ask for the exact error if needed. Do not assume it is complete.\n\nPROJECT: ${project.title}\nSKILL: ${plan.requirements.userSkillLevel}\nREQUIREMENTS: ${plan.requirements.primaryGoal} — ${plan.requirements.mustHaveFeatures.map(f => f.name).join(", ")}\nSELECTED TOOLS: ${plan.decisions.map((d) => `${d.category}: ${d.selected.name}`).join("; ")}\nCURRENT TASK: ${task.title} — ${task.goal}\nCHECKS\n${task.tests.join("\n")}\nCOMPLETED TASKS (user marked, not independently verified): ${
        plan.tasks
          .filter((t) => t.completed)
          .map((t) => t.title)
          .join("; ") || "None"
      }\nGive a small diagnosis, a safe fix and a verification step.`,
    );
    onNavigate("ai_copilot");
  }
  if (!task) return <p>No build tasks have been planned yet.</p>;
  const prompt = guidedPrompt(project, plan, task);
  return (
    <>
      <div className="product-actions">
        <span className="product-badge">
          {done}/{plan.tasks.length} tasks marked complete
        </span>
        <span className="product-note">
          Completion is your recorded progress; verify the checks before marking
          a task.
        </span>
      </div>
      <div
        className="product-progress"
        role="progressbar"
        aria-label="Build task completion"
        aria-valuenow={Math.round((done / plan.tasks.length) * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${(done / plan.tasks.length) * 100}%` }} />
      </div>
      {project.ownerId && !buildOpen && (
        <button type="button" className="product-primary" onClick={() => setBuildOpen(true)}>Run next task</button>
      )}
      {project.ownerId && buildOpen && (
        <WorkspaceBuild key={task.id} projectId={project.id} ownerId={project.ownerId} onNavigate={onNavigate} task={{ ...task, prompt }}
          onComplete={onUpdateProject ? async () => {
            await onUpdateProject(completeBuildTask(project, task.id, true));
          } : undefined}
        />
      )}
      <div className="product-task-layout">
        <nav className="product-task-list" aria-label="Build tasks">
          {plan.tasks.map((t) => (
            <button
              type="button"
              key={t.id}
              aria-current={t.id === task.id ? "step" : undefined}
              className={t.completed ? "product-task-complete" : ""}
              onClick={() => select(t.id)}
            >
              {t.completed
                ? <CheckCircle2 size={16} aria-label="Completed" />
                : <Circle size={16} aria-hidden="true" />}
              {t.title}
            </button>
          ))}
        </nav>
        <article className="product-card">
          <span className="product-kicker">
            {task.phase} · {plan.requirements.userSkillLevel} guidance
          </span>
          <h2>{task.title}</h2>
          <p>{task.goal}</p>
          {error && (
            <div role="alert" className="product-error">
              {error}
            </div>
          )}
          <div className="product-actions">
            <button
              type="button"
              aria-expanded={showExplain}
              onClick={() => setShowExplain(!showExplain)}
            >
              Explain this step
            </button>
            <button
              type="button"
              aria-expanded={example}
              onClick={() => setExample(!example)}
            >
              Show example
            </button>
            <button
              type="button"
              onClick={async () =>
                setCopyStatus(
                  (await copyTextSafely(prompt))
                    ? "Prompt copied."
                    : "Clipboard unavailable. Open the prompt below and copy it manually.",
                )
              }
            >
              Copy prompt
            </button>
            <button type="button" onClick={stuck}>
              I’m stuck
            </button>
          </div>
          {copyStatus && (
            <p role="status" className="product-status">
              {copyStatus}
            </p>
          )}
          {showExplain && (
            <>
              <h4>Why this matters</h4>
              <p>{task.why}</p>
              <h4>Before you start</h4>
              <Rows items={task.prerequisites} />
              <p className="product-note">
                Files are suggested paths. Reuse existing modules with these
                responsibilities.
              </p>
              <Rows items={task.filesToCreate} />
            </>
          )}
          <h4>Implement</h4>
          <Rows ordered items={task.implementation} />
          {example && (
            <>
              <h4>Example contract / structure</h4>
              <pre className="product-code">{task.example}</pre>
            </>
          )}
          <Fold title="Data flow & expected result">
            <Rows ordered items={task.dataFlow} />
            <Rows items={task.expectedResult} />
          </Fold>
          <Fold title="Coding prompt">
            <pre className="product-code" tabIndex={0}>
              {prompt}
            </pre>
            <PromptRefiner draft={prompt} />
          </Fold>
          <Fold title="Common mistakes & troubleshooting">
            <Rows items={task.commonMistakes} />
            {task.troubleshooting.map((t) => (
              <div key={t.problem}>
                <h4>{t.problem}</h4>
                <p>{t.fix}</p>
              </div>
            ))}
          </Fold>
          <h4>Verify before completing</h4>
          <Rows items={task.tests} />
          <Fold title="Definition of done">
            <Rows items={task.definitionOfDone} />
          </Fold>
          <div className="product-actions">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => select(plan.tasks[index - 1].id)}
            >
              ← Previous step
            </button>
            {onUpdateProject && (
              <button
                type="button"
                className="product-primary"
                disabled={pending}
                onClick={() => void complete()}
              >
                {pending
                  ? "Saving progress…"
                  : task.completed
                    ? "Reopen task"
                    : "Mark complete"}
              </button>
            )}
            <button
              type="button"
              disabled={index === plan.tasks.length - 1}
              onClick={() => select(plan.tasks[index + 1].id)}
            >
              Next step →
            </button>
          </div>
          <p className="product-note">{task.nextStep}</p>
        </article>
      </div>
    </>
  );
}

export function ProjectPlaybook({
  project,
  onNavigate,
  onUpdateProject,
}: {
  project: Project;
  onNavigate: (screen: ScreenId) => void;
  onUpdateProject?: UpdateProject;
}) {
  const plan = useMemo(() => getProductPlan(project), [project]);
  const [active, setActive] = useState(() => {
      const requested = storage.getItem(
        `devmentor_playbook_entry:${project.ownerId || "local"}:${project.id}`,
      );
      return sections.includes(requested || "") ? requested! : "Overview";
    }),
    [mode, setMode] = useState<"playbook" | "guided">(() =>
      plan.tasks.some(t => t.id === new URLSearchParams(location.search).get('item')) ||
      new URLSearchParams(location.search).get('build') === 'run' || storage.getItem(
        `devmentor_build_mode:${project.ownerId || "local"}:${project.id}`,
      ) === "guided"
        ? "guided"
        : "playbook",
    ),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  const r = plan.requirements;
  useEffect(() => {
    storage.removeItem(
      `devmentor_playbook_entry:${project.ownerId || "local"}:${project.id}`,
    );
  }, [project.id, project.ownerId]);
  useEffect(() => {
    storage.setItem(
      `devmentor_build_mode:${project.ownerId || "local"}:${project.id}`,
      mode,
    );
  }, [project.id, project.ownerId, mode]);
  async function change(category: ToolCategory, id: string) {
    if (!onUpdateProject || pending) return;
    setError("");
    setPending(true);
    try {
      await onUpdateProject(
        applyProductPlan(project, r, { ...plan.selections, [category]: id }),
      );
    } catch (cause) {
      setError(
        userFacingError(
          cause,
          "The tool change could not be saved. The previous plan is still active.",
        ),
      );
    } finally {
      setPending(false);
    }
  }
  let content: React.ReactNode;
  switch (active) {
    case "Overview":
      content = (
        <>
          <p>{r.idea}</p>
          <dl className="product-facts">
            <div>
              <dt>Primary goal</dt>
              <dd>{r.primaryGoal}</dd>
            </div>
            <div>
              <dt>Audience</dt>
              <dd>{r.targetUsers.join(", ")}</dd>
            </div>
            <div>
              <dt>Scope / timeline</dt>
              <dd>
                {r.projectContext} · {r.deadline}
              </dd>
            </div>
            <div>
              <dt>Guidance / budget</dt>
              <dd>
                {r.userSkillLevel} · {r.budget}
              </dd>
            </div>
          </dl>
          <h4>First-version essentials</h4>
          <Rows items={r.mustHaveFeatures.map((f) => f.name)} />
          <Fold title="Future scope & unresolved decisions">
            <Rows items={r.futureFeatures.map((f) => f.name)} />
            <Rows
              items={
                r.unanswered.length
                  ? r.unanswered
                  : [
                      "No unanswered discovery areas recorded. Validate these proposed contracts before implementation.",
                    ]
              }
            />
          </Fold>
          <h4>Choose your tools</h4>
          <ToolRecommendations
            requirements={r}
            decisions={plan.decisions}
            onChange={
              onUpdateProject ? (c, id) => void change(c, id) : undefined
            }
            disabled={pending}
          />
        </>
      );
      break;
    case "Problem & Users":
      content = (
        <>
          <h3>{r.problem}</h3>
          <p>Current approach: {r.existingSolution}</p>
          {r.userRoles.map((role) => (
            <article className="product-card" key={role.id}>
              <h4>{role.name}</h4>
              <p>{role.goal}</p>
              <Rows items={role.permissions} />
            </article>
          ))}
          <h4>Practical constraints</h4>
          <Rows
            items={
              r.technicalConstraints.length
                ? r.technicalConstraints
                : ["No specific stack or team constraint recorded."]
            }
          />
        </>
      );
      break;
    case "User Journey":
      content = (
        <>
          <p>Build one complete journey before expanding the scope.</p>
          <Rows
            ordered
            items={r.coreUserJourney.map((s) => `${s.label} — ${s.outcome}`)}
          />
        </>
      );
      break;
    case "Pages":
      content = (
        <>
          {plan.pages.map((page) => (
            <Fold key={page.id} title={`${page.name} · ${page.route}`}>
              <p>{page.purpose}</p>
              <dl className="product-facts">
                <div>
                  <dt>User goal</dt>
                  <dd>{page.userGoal}</dd>
                </div>
                <div>
                  <dt>Role / access</dt>
                  <dd>
                    {page.role} ·{" "}
                    {page.authRequired ? "Sign-in required" : "Public"}
                  </dd>
                </div>
              </dl>
              <h4>Components</h4>
              <Rows items={page.components} />
              <h4>Input fields</h4>
              <Rows
                items={
                  page.fields.length
                    ? page.fields
                    : ["No input fields required."]
                }
              />
              <h4>Buttons & real actions</h4>
              {page.buttons.map((button) => (
                <p key={button.label}>
                  <strong>{button.label}</strong> — {button.action}{" "}
                  {button.result}
                </p>
              ))}
              <h4>Data & services</h4>
              <Rows
                items={[
                  `Reads: ${page.dataRead.join(", ") || "Public content"}`,
                  `Writes: ${page.dataWritten.join(", ") || "None"}`,
                  `Services: ${page.services.join(", ")}`,
                ]}
              />
              <h4>Interaction states</h4>
              {Object.entries(page.states).map(([state, text]) => (
                <p key={state}>
                  <strong>{state}:</strong> {text}
                </p>
              ))}
              <h4>Responsive & accessible</h4>
              <p>{page.responsive}</p>
              <Rows items={page.accessibility} />
              <h4>Acceptance criteria</h4>
              <Rows items={page.acceptanceCriteria} />
            </Fold>
          ))}
        </>
      );
      break;
    case "Features":
      content = (
        <>
          {plan.features.map((f) => (
            <Fold key={f.id} title={f.name}>
              <h4>What / why</h4>
              <p>{f.what}</p>
              <p>{f.why}</p>
              <Rows ordered items={f.userExperience} />
              <h4>Frontend</h4>
              <p>{f.frontend}</p>
              <h4>Backend</h4>
              <p>{f.backend}</p>
              <h4>Database</h4>
              <p>{f.database}</p>
              <h4>Security</h4>
              <p>{f.security}</p>
              <h4>Edge cases</h4>
              <Rows items={f.edgeCases} />
              <h4>Tests</h4>
              <Rows items={f.testing} />
              <h4>Done when</h4>
              <Rows items={f.doneWhen} />
            </Fold>
          ))}
        </>
      );
      break;
    case "UI/UX":
    case "Frontend":
    case "Backend":
    case "Database":
    case "Authentication":
    case "AI":
    case "APIs & Integrations":
    case "Security":
    case "Testing":
    case "Deployment":
      content = (
        <ImplementationGuide
          key={`${project.id}:${active}`}
          embedded
          project={project}
          area={guideAreas[active]}
          onNavigate={onNavigate}
          onUpdateProject={onUpdateProject}
          onStartTask={() => setMode("guided")}
          onOpenArea={(target) => {
            const section = Object.keys(guideAreas).find(
              (s) => guideAreas[s] === target,
            );
            if (section) {
              setActive(section);
              setMode("playbook");
            } else onNavigate("dashboard");
          }}
        />
      );
      break;
    case "File Structure":
      content = (
        <>
          <p>
            Suggested responsibilities; adapt paths to the repository instead of
            duplicating an existing implementation.
          </p>
          <pre className="product-code">
            {[
              "src/app/ — navigation, boundaries and providers",
              "src/features/ — domain-specific pages and actions",
              "src/components/ — shared accessible controls",
              "src/services/ — typed API/auth/data clients",
              "src/types/ — shared contracts",
              "server/services/ — validation and authorized domain operations",
              "server/ai/ — model context and output contracts (if required)",
              "database/ — schema, access policies and migrations (if required)",
              "tests/ — unit, integration and browser journeys",
            ].join("\n")}
          </pre>
          {plan.tasks.map((t) => (
            <Fold key={t.id} title={t.title}>
              <Rows items={t.filesToCreate} />
            </Fold>
          ))}
        </>
      );
      break;
    case "Build Roadmap":
      content = (
        <>
          <p>
            Follow dependencies and verify each result. Suggested effort depends
            on your existing code and skill; this plan does not claim a finished
            integration.
          </p>
          {plan.tasks.map((t) => (
            <Fold key={t.id} title={`${t.completed ? "✓ " : ""}${t.title}`}>
              <p>{t.goal}</p>
              <h4>Prerequisites</h4>
              <Rows items={t.prerequisites} />
              <Rows ordered items={t.implementation} />
              <h4>Definition of done</h4>
              <Rows items={t.definitionOfDone} />
            </Fold>
          ))}
          <button
            type="button"
            className="product-primary"
            onClick={() => setMode("guided")}
          >
            Start Guided Build Mode
          </button>
        </>
      );
      break;
    default:
      content = (
        <>
          <p>
            These are acceptance requirements, not a claim that the product is
            already ready.
          </p>
          <Rows items={r.successCriteria} />
          <h4>Each essential feature</h4>
          {plan.features.map((f) => (
            <Fold key={f.id} title={f.name}>
              <Rows items={f.doneWhen} />
            </Fold>
          ))}
          <h4>Release gate</h4>
          <Rows
            items={[
              "The primary journey works with real configured services after refresh.",
              "Access, failure recovery, mobile and keyboard checks pass.",
              "No privileged credential is shipped to the browser.",
              "Required test/build commands pass and observed evidence is recorded.",
              "Production smoke checks, backup/restore where needed, and rollback are reviewed.",
            ]}
          />
        </>
      );
  }
  return (
    <div className="product-workspace">
      <GuideHeading
        area="playbook"
        label={project.title}
        title="Project Build Playbook"
        aside={
          <dl className="playbook-metrics">
            <div><dt>Sections</dt><dd>{sections.length}</dd></div>
            <div><dt>Build tasks</dt><dd>{plan.tasks.length}</dd></div>
            <div><dt>Tools</dt><dd>{plan.decisions.length}</dd></div>
          </dl>
        }
      >
        <p>{r.primaryGoal}</p>
        <p className="product-note">
          {plan.generatedFrom === "saved-blueprint"
            ? "Based on your saved blueprint. Changes apply when you update tools or progress."
            : "Your approved requirements shape the plan and coding prompts."}
        </p>
      </GuideHeading>
      <MasterPrompt project={project} />
      <ProjectPulse project={project} view="build" />
      <div className="product-mode-tabs">
        <button
          type="button"
          aria-pressed={mode === "playbook"}
          onClick={() => setMode("playbook")}
        >
          <BookOpen size={16} aria-hidden="true" /> Explore the playbook
        </button>
        <button
          type="button"
          aria-pressed={mode === "guided"}
          onClick={() => setMode("guided")}
        >
          <ListChecks size={16} aria-hidden="true" /> Guided Build Mode
        </button>
        <button type="button" onClick={() => onNavigate("dashboard")}>
          <LayoutDashboard size={16} aria-hidden="true" /> Project dashboard
        </button>
      </div>
      {error && (
        <div className="product-error" role="alert">
          {error}
        </div>
      )}
      {pending && <p role="status">Updating the project plan…</p>}
      {mode === "guided" ? (
        <GuidedBuild
          project={project}
          plan={plan}
          onUpdateProject={onUpdateProject}
          onNavigate={onNavigate}
        />
      ) : (
        <div className="product-playbook-layout">
          <nav className="product-nav" aria-label="Playbook sections">
            {sections.map((s, i) => (
              <button
                type="button"
                key={s}
                aria-current={active === s ? "page" : undefined}
                onClick={() => setActive(s)}
              >
                <small>{String(i + 1).padStart(2, "0")}</small>
                {s}
              </button>
            ))}
          </nav>
          <section className="product-card" aria-label={active}>
            <span className="product-kicker">
              Section {String(sections.indexOf(active) + 1).padStart(2, "0")} / {sections.length}
            </span>
            <h2>{active}</h2>
            {content}
          </section>
        </div>
      )}
    </div>
  );
}
