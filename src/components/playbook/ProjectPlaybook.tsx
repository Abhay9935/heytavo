import React, { useEffect, useMemo, useState } from "react";
import type { Project, ScreenId } from "../../types/blueprint";
import type {
  BuildTask,
  ProductPlan,
  ToolCategory,
} from "../../types/projectRequirements";
import {
  applyProductPlan,
  completeBuildTask,
  getProductPlan,
  productEnvironment,
} from "../../project/productPlan";
import { copyTextSafely } from "../../utils/copyText";
import { storage } from "../../utils/browserStorage";
import { userFacingError } from "../../utils/userFacingError";
import { ToolRecommendations } from "./ToolRecommendations";
import { DesignDirection } from "./DesignDirection";
import "../../styles/playbook.css";
export type UpdateProject = (project: Project) => void | Promise<void>;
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
    [example, setExample] = useState(false);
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
      `Help me with this project build task. Ask for the exact error if needed. Do not assume it is complete.\n\nPROJECT: ${project.title}\nSKILL: ${plan.requirements.userSkillLevel}\nREQUIREMENTS: ${JSON.stringify(plan.requirements)}\nSELECTED TOOLS: ${plan.decisions.map((d) => `${d.category}: ${d.selected.name}`).join("; ")}\nCURRENT TASK: ${JSON.stringify(task)}\nCOMPLETED TASKS (user marked, not independently verified): ${
        plan.tasks
          .filter((t) => t.completed)
          .map((t) => t.title)
          .join("; ") || "None"
      }\nGive a small diagnosis, a safe fix and a verification step.`,
    );
    onNavigate("ai_copilot");
  }
  if (!task) return <p>No build tasks have been planned yet.</p>;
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
              {t.completed ? "✓ " : ""}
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
                  (await copyTextSafely(task.prompt))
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
              {task.prompt}
            </pre>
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
  const [active, setActive] = useState("Overview"),
    [mode, setMode] = useState<"playbook" | "guided">("playbook"),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  const r = plan.requirements,
    b = project.blueprint;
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
  const taskFor = (phase: BuildTask["phase"]) =>
    plan.tasks.find((t) => t.phase === phase);
  const taskDetails = (phase: BuildTask["phase"]) => {
    const t = taskFor(phase);
    return t ? (
      <>
        <p>{t.goal}</p>
        <Rows ordered items={t.implementation} />
        <Fold title="Files, verification & coding prompt">
          <Rows items={t.filesToCreate} />
          <Rows items={t.tests} />
          <pre className="product-code">{t.prompt}</pre>
        </Fold>
      </>
    ) : (
      <p className="product-empty">
        This capability is outside the approved first-version scope. Add it
        through requirements discovery if the user journey needs it.
      </p>
    );
  };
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
      content = <DesignDirection plan={plan} uiux={b.uiux} />;
      break;
    case "Frontend":
      content = taskDetails("frontend");
      break;
    case "Backend":
      content = taskDetails("backend");
      break;
    case "Database":
      content = (
        <>
          {taskDetails("database")}
          {b.database.tables.map((table) => (
            <Fold key={table.id} title={table.name}>
              <p>{table.description}</p>
              <div className="product-table-scroll" tabIndex={0}>
                <table>
                  <caption>
                    Proposed {b.database.databaseEngine} contract
                  </caption>
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Type</th>
                      <th>Validation / ownership</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.fields.map((f) => (
                      <tr key={f.name}>
                        <th scope="row">{f.name}</th>
                        <td>{f.type}</td>
                        <td>{f.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Fold>
          ))}
          {b.database.tables.length > 0 && (
            <Fold title="Schema / collection draft">
              <pre className="product-code">{b.database.sqlSchemaPreview}</pre>
              <p className="product-note">
                Proposed contract. Review foreign keys, unique constraints,
                index queries and access policies before running migrations.
              </p>
            </Fold>
          )}
        </>
      );
      break;
    case "Authentication":
      content = taskDetails("authentication");
      break;
    case "AI":
      content = (
        <>
          {taskDetails("ai")}
          {r.aiRequirements.map((a) => (
            <Fold key={a.id} title={a.capability}>
              <h4>Permitted context</h4>
              <Rows items={a.context} />
              <h4>Output contract</h4>
              <p>{a.output}</p>
              <p>{a.validation}</p>
              <h4>Failure behavior</h4>
              <p>{a.fallback}</p>
            </Fold>
          ))}
        </>
      );
      break;
    case "APIs & Integrations":
      content = (
        <>
          {taskDetails("integration")}
          {b.backend.endpoints.map((e) => (
            <Fold key={e.id} title={`${e.method} ${e.path}`}>
              <p>{e.summary}</p>
              <p>
                {e.authRequired
                  ? "Verified identity and record-level authorization required."
                  : "Public operation with validation and abuse limits."}
              </p>
              <h4>Request / response</h4>
              <pre className="product-code">
                {e.requestPayload}\n→ {e.responsePayload}
              </pre>
              <Rows items={e.commonErrors} />
            </Fold>
          ))}
          <h4>Optional services in scope</h4>
          <Rows
            items={plan.decisions
              .filter((d) =>
                [
                  "storage",
                  "payments",
                  "notifications",
                  "email",
                  "vector",
                ].includes(d.category),
              )
              .map((d) => `${d.selected.name}: ${d.selected.responsibility}`)}
          />
        </>
      );
      break;
    case "Security":
      content = taskDetails("security");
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
    case "Testing":
      content = (
        <>
          {taskDetails("testing")}
          <h4>Feature test plan</h4>
          {plan.features.map((f) => (
            <Fold key={f.id} title={f.name}>
              <Rows items={f.testing} />
              <Rows items={f.edgeCases} />
            </Fold>
          ))}
        </>
      );
      break;
    case "Deployment":
      content = (
        <>
          {taskDetails("deployment")}
          <Fold title="Environment variable scopes">
            <p className="product-note">
              Names describe configuration responsibilities. Use the selected
              framework’s browser prefix only for public identifiers; never
              prefix a server secret for browser exposure.
            </p>
            {productEnvironment(plan).map((v) => (
              <p key={v.name}>
                <code>{v.name}</code> · {v.scope}
                <br />
                {v.purpose}
              </p>
            ))}
          </Fold>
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
      <header className="product-header">
        <span className="product-kicker">
          FROM REQUIREMENTS TO VERIFIED SOFTWARE
        </span>
        <h1>Project Build Playbook</h1>
        <p>
          {project.title} · {r.primaryGoal}
        </p>
        <p className="product-note">
          {plan.generatedFrom === "saved-blueprint"
            ? "Derived from your saved blueprint. Existing project data stays unchanged until you explicitly save a tool or progress update."
            : "Your approved discovery drives this plan, the workspace contracts and every coding prompt."}
        </p>
      </header>
      <div className="product-mode-tabs">
        <button
          type="button"
          aria-pressed={mode === "playbook"}
          onClick={() => setMode("playbook")}
        >
          Explore the playbook
        </button>
        <button
          type="button"
          aria-pressed={mode === "guided"}
          onClick={() => setMode("guided")}
        >
          Guided Build Mode
        </button>
        <button type="button" onClick={() => onNavigate("dashboard")}>
          Project dashboard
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
              {String(sections.indexOf(active) + 1).padStart(2, "0")} / 18
            </span>
            <h2>{active}</h2>
            {content}
          </section>
        </div>
      )}
    </div>
  );
}
