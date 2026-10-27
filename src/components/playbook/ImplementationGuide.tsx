import React, { useId, useMemo, useRef, useState } from "react";
import type { Project, ScreenId } from "../../types/blueprint";
import type { ToolCategory } from "../../types/projectRequirements";
import { applyProductPlan, getProductPlan } from "../../project/productPlan";
import {
  areaInfo,
  implementationGuide,
  type ImplementationArea,
} from "../../project/implementationGuide";
import { GuidePromptCard } from "./GuidePromptCard";
import { SupportingTools } from "./SupportingTools";
import { storage } from "../../utils/browserStorage";
import { userFacingError } from "../../utils/userFacingError";
import type { UpdateProject } from "./ProjectPlaybook";
import { ToolRecommendations } from "./ToolRecommendations";
import { DesignDirection } from "./DesignDirection";
import "../../styles/implementation-guide.css";

const tabs = [
  "Overview",
  "Build Steps",
  "Tools",
  "Architecture",
  "Files",
  "AI Prompt",
  "Testing",
  "Troubleshooting",
] as const;
type Tab = (typeof tabs)[number] | "Workspace";
const workspaceLabels: Record<ImplementationArea, string> = {
  uiux: "Design library & visual workspace",
  frontend: "Component & route explorer",
  backend: "API & service explorer",
  database: "Schema explorer",
  authentication: "Access matrix",
  ai: "AI experiments",
  integrations: "API & service explorer",
  testing: "QA execution workspace",
  security: "Security controls workspace",
  deployment: "Release checklist workspace",
};
function List({ items }: { items: string[] }) {
  return (
    <ul className="implementation-list">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}
export function ImplementationGuide({
  project,
  area,
  onNavigate,
  onUpdateProject,
  embedded = false,
  children,
  onStartTask,
  onOpenArea,
}: {
  project: Project;
  area: ImplementationArea;
  onNavigate: (screen: ScreenId) => void;
  onUpdateProject?: UpdateProject;
  embedded?: boolean;
  children?: React.ReactNode;
  onStartTask?: () => void;
  onOpenArea?: (area: ImplementationArea) => void;
}) {
  const plan = useMemo(() => getProductPlan(project), [project]);
  const guide = useMemo(
    () => implementationGuide(project, area, plan),
    [project, area, plan],
  );
  const [tab, setTab] = useState<Tab>(() => {
      const params =
        typeof window === "undefined"
          ? null
          : new URLSearchParams(window.location.search);
      return children &&
        area === "uiux" &&
        ["design", "designLesson", "designChallenge", "dq", "dimension"].some(
          (key) => params?.has(key),
        )
        ? "Workspace"
        : "Overview";
    }),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const saveLock = useRef(false),
    id = useId();
  const activeTask = guide.tasks.find((t) => !t.completed) || guide.tasks[0];
  const completed = guide.tasks.filter((t) => t.completed).length;
  const percent = guide.tasks.length
    ? Math.round((completed / guide.tasks.length) * 100)
    : 0;
  async function change(category: ToolCategory, toolId: string) {
    if (!onUpdateProject || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError("");
    try {
      await onUpdateProject(
        applyProductPlan(project, plan.requirements, {
          ...plan.selections,
          [category]: toolId,
        }),
      );
    } catch (cause) {
      setError(
        userFacingError(
          cause,
          "The tool change could not be saved. Your previous guide remains active.",
        ),
      );
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }
  function startTask() {
    if (activeTask)
      storage.setItem(
        `devmentor_guided_task:${project.ownerId || "local"}:${project.id}`,
        activeTask.id,
      );
    storage.setItem(
      `devmentor_build_mode:${project.ownerId || "local"}:${project.id}`,
      "guided",
    );
    if (onStartTask) onStartTask();
    else onNavigate("build_guide");
  }
  function openArea(target: ImplementationArea) {
    if (onOpenArea) {
      onOpenArea(target);
      return;
    }
    if (target === "integrations") {
      storage.setItem(
        `devmentor_playbook_entry:${project.ownerId || "local"}:${project.id}`,
        "APIs & Integrations",
      );
      storage.setItem(
        `devmentor_build_mode:${project.ownerId || "local"}:${project.id}`,
        "playbook",
      );
    }
    onNavigate(areaInfo[target].screen);
  }
  const HeaderTag = embedded ? "h3" : "h1";
  const allTabs: Tab[] = children ? [...tabs, "Workspace"] : [...tabs];
  return (
    <section
      className={`product-workspace implementation-guide${embedded ? " implementation-embedded" : ""}`}
      data-implementation-area={area}
      aria-label={`${guide.title} implementation guide`}
    >
      <header className="product-header">
        <span className="product-kicker">
          PROJECT IMPLEMENTATION GUIDE · {plan.requirements.userSkillLevel}
        </span>
        <HeaderTag>{guide.title} implementation guide</HeaderTag>
        <p>
          {project.title} · {guide.what}
        </p>
        <dl className="implementation-quick">
          <div>
            <dt>Selected approach</dt>
            <dd>{guide.selected}</dd>
          </div>
          <div>
            <dt>Recommended AI helper</dt>
            <dd>{guide.facts.find(([k]) => k === "AI helper")?.[1]}</dd>
          </div>
        </dl>
        <p className="product-note">
          {guide.inScope
            ? "Proposed build guidance from your approved requirements. Progress records what you mark complete; it is not automatic verification."
            : "Outside the approved first-version scope. Keep this simple unless the requirements change."}
        </p>
        <div className="implementation-next">
          <div>
            <span className="product-kicker">WHAT SHOULD I DO NOW?</span>
            <strong>
              {activeTask
                ? activeTask.title
                : guide.inScope
                  ? "Review the approved contract before implementing."
                  : "Continue building the primary user journey."}
            </strong>
            {activeTask && (
              <p>
                {completed}/{guide.tasks.length} section tasks marked complete ·{" "}
                {percent}%
              </p>
            )}
          </div>
          <button type="button" className="product-primary" onClick={startTask}>
            {activeTask ? "Start task in Guided Build" : "Open Guided Build"}
          </button>
        </div>
      </header>
      {error && (
        <div className="product-error" role="alert">
          {error}
        </div>
      )}
      {saving && (
        <p role="status">
          Saving the tool change and updating related guidance…
        </p>
      )}
      <div
        className="implementation-tabs"
        role="tablist"
        aria-label={`${guide.title} guide views`}
      >
        {allTabs.map((label, index) => (
          <button
            key={label}
            type="button"
            role="tab"
            id={`${id}-tab-${index}`}
            aria-selected={tab === label}
            aria-controls={`${id}-panel`}
            tabIndex={tab === label ? 0 : -1}
            onClick={() => setTab(label)}
            onKeyDown={(e) => {
              let next = index;
              if (e.key === "ArrowRight") next = (index + 1) % allTabs.length;
              else if (e.key === "ArrowLeft")
                next = (index - 1 + allTabs.length) % allTabs.length;
              else if (e.key === "Home") next = 0;
              else if (e.key === "End") next = allTabs.length - 1;
              else return;
              e.preventDefault();
              setTab(allTabs[next]);
              document.getElementById(`${id}-tab-${next}`)?.focus();
            }}
          >
            {label === "Workspace" ? workspaceLabels[area] : label}
          </button>
        ))}
      </div>
      <div
        className="implementation-panel"
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${allTabs.indexOf(tab)}`}
        tabIndex={0}
      >
        {tab === "Overview" && (
          <>
            <div className="implementation-grid">
              <article className="product-card">
                <h2>Understand this part</h2>
                <p>{guide.what}</p>
                <h3>Why this project needs it</h3>
                <p>{guide.why}</p>
                <details>
                  <summary>Why this approach?</summary>
                  <p>{guide.rationale}</p>
                </details>
              </article>
              <article className="product-card">
                <h2>Quick overview</h2>
                <dl className="implementation-facts">
                  {guide.facts
                    .filter(
                      ([k]) => !["Selected approach", "AI helper"].includes(k),
                    )
                    .map(([key, value]) => (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                </dl>
              </article>
            </div>
            <article className="product-card">
              <h2>Your next actions</h2>
              <ol className="implementation-steps">
                {guide.inScope ? (
                  <>
                    <li>
                      Open{" "}
                      {guide.decisions[0]?.selected.name ||
                        "the existing repository"}{" "}
                      and review the first build step.
                    </li>
                    <li>
                      {guide.steps[0]?.explanation ||
                        guide.tasks[0]?.goal ||
                        "Review the scope and relevant contracts."}
                    </li>
                    <li>
                      Use the project-specific AI prompt, then inspect the
                      output.
                    </li>
                    <li>
                      Run the acceptance checks before marking the task complete
                      in Guided Build.
                    </li>
                  </>
                ) : (
                  <li>{guide.why}</li>
                )}
              </ol>
              <div className="product-actions">
                <button type="button" onClick={() => setTab("Build Steps")}>
                  Explore build steps
                </button>
                <button type="button" onClick={() => setTab("AI Prompt")}>
                  Get a project prompt
                </button>
                {children && (
                  <button type="button" onClick={() => setTab("Workspace")}>
                    {workspaceLabels[area]}
                  </button>
                )}
              </div>
            </article>
            <details>
              <summary>
                {plan.requirements.userSkillLevel === "beginner"
                  ? "Technical words, explained"
                  : "Architecture review depth"}
              </summary>
              <dl className="implementation-facts">
                {guide.glossary.map(([term, meaning]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{meaning}</dd>
                  </div>
                ))}
              </dl>
            </details>
            <details>
              <summary>Definition of done</summary>
              <List items={guide.done} />
            </details>
            {area === "uiux" && (
              <details>
                <summary>Saved visual direction</summary>
                <DesignDirection plan={plan} uiux={project.blueprint.uiux} />
              </details>
            )}
          </>
        )}
        {tab === "Build Steps" && (
          <>
            <h2>Build {guide.title.toLowerCase()}, step by step</h2>
            <p className="product-note">
              Suggested paths and deliverables describe the product you are
              building. Reuse equivalent files and workflows already in your
              repository.
            </p>
            {guide.steps.length ? (
              guide.steps.map((step, i) => (
                <details key={i} className="implementation-step">
                  <summary>
                    <span>{String(i + 1).padStart(2, "0")}</span> {step.title}
                  </summary>
                  <p>{step.explanation}</p>
                  <dl className="implementation-facts">
                    <div>
                      <dt>Tool</dt>
                      <dd>{step.tool}</dd>
                    </div>
                    <div>
                      <dt>AI helper</dt>
                      <dd>{step.helper}</dd>
                    </div>
                    <div>
                      <dt>Expected output</dt>
                      <dd>{step.output}</dd>
                    </div>
                  </dl>
                  <h3>Done when</h3>
                  <List items={step.done} />
                </details>
              ))
            ) : (
              <p>{guide.why}</p>
            )}
            <button type="button" onClick={startTask}>
              Continue in Guided Build
            </button>
          </>
        )}
        {tab === "Tools" && (
          <>
            <h2>Tools for this part of {project.title}</h2>
            <p className="product-note">
              Selections describe your product, independently of DevMentor’s own
              Firebase hosting. A saved change regenerates related architecture,
              auth/data contracts, prompts and deployment guidance.
            </p>
            <ToolRecommendations
              requirements={plan.requirements}
              decisions={guide.decisions}
              disabled={saving}
              onChange={
                onUpdateProject
                  ? (c, toolId) => void change(c, toolId)
                  : undefined
              }
            />
            <details>
              <summary>Supporting tools and their jobs</summary>
              <SupportingTools
                area={area}
                frontend={
                  plan.decisions.find((d) => d.category === "frontend")
                    ?.selected.id
                }
                backend={
                  plan.decisions.find((d) => d.category === "backend")?.selected
                    .id
                }
                database={
                  plan.decisions.find((d) => d.category === "database")
                    ?.selected.id
                }
              />
            </details>
          </>
        )}
        {tab === "Architecture" && (
          <>
            <h2>How the pieces connect</h2>
            <ol
              className="implementation-flow"
              aria-label={`${guide.title} data flow`}
            >
              {guide.flow.map((node, i) => (
                <li key={i}>
                  <span>{i + 1}</span>
                  {node}
                </li>
              ))}
            </ol>
            <div className="product-actions">
              {(
                [
                  "uiux",
                  "frontend",
                  "backend",
                  "database",
                  "authentication",
                  "ai",
                ] as ImplementationArea[]
              )
                .filter((a) => a !== area)
                .map((a) => (
                  <button type="button" key={a} onClick={() => openArea(a)}>
                    {areaInfo[a].title} ↗
                  </button>
                ))}
            </div>
            {guide.details.map((detail, i) => (
              <details key={i}>
                <summary>{detail.title}</summary>
                {detail.description && <p>{detail.description}</p>}
                {detail.facts && (
                  <dl className="implementation-facts">
                    {detail.facts.map(([key, value]) => (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {detail.items && <List items={detail.items} />}{" "}
                {detail.code && (
                  <pre className="product-code" tabIndex={0}>
                    {detail.code}
                  </pre>
                )}
              </details>
            ))}
            {!guide.inScope && <p>{guide.why}</p>}
          </>
        )}
        {tab === "Files" && (
          <>
            <h2>Suggested file responsibilities</h2>
            <p>
              Inspect the existing repository first. These are implementation
              suggestions for {project.title}, not claims that those files
              already exist.
            </p>
            <div className="implementation-grid">
              {guide.files.map((file) => (
                <article className="product-card" key={file.path}>
                  <h3>
                    <code>{file.path}</code>
                  </h3>
                  <p>{file.purpose}</p>
                </article>
              ))}
            </div>
            {!guide.files.length && (
              <p>
                No new files or dependencies are needed for this excluded
                capability.
              </p>
            )}
          </>
        )}
        {tab === "AI Prompt" && (
          <>
            <h2>Ready-to-copy project prompts</h2>
            <p>
              Each brief includes this project’s requirements, current stack,
              scope, contracts and verification criteria.
            </p>
            {guide.prompts.map((prompt) => (
              <GuidePromptCard key={prompt.title} prompt={prompt} />
            ))}
          </>
        )}
        {tab === "Testing" && (
          <>
            <h2>Test actions and expected results</h2>
            <p className="product-note">
              These are checks to perform, not results already observed. Use the
              existing QA workspace to record execution evidence.
            </p>
            {guide.tests.map((test, i) => (
              <details key={i}>
                <summary>
                  {test.type} · {test.action}
                </summary>
                <dl className="implementation-facts">
                  <div>
                    <dt>Action</dt>
                    <dd>{test.action}</dd>
                  </div>
                  <div>
                    <dt>Expected</dt>
                    <dd>{test.expected}</dd>
                  </div>
                  <div>
                    <dt>Failure / recovery</dt>
                    <dd>{test.failure}</dd>
                  </div>
                </dl>
              </details>
            ))}
            <h3>Definition of done</h3>
            <List items={guide.done} />
            {children && (
              <button type="button" onClick={() => setTab("Workspace")}>
                {workspaceLabels[area]}
              </button>
            )}
          </>
        )}
        {tab === "Troubleshooting" && (
          <>
            <h2>Common problems</h2>
            {guide.troubleshooting.map((issue) => (
              <details key={issue.problem}>
                <summary>{issue.problem}</summary>
                <p>{issue.check}</p>
                <GuidePromptCard
                  prompt={{
                    title: "Debugging prompt",
                    tool:
                      guide.facts.find(([k]) => k === "AI helper")?.[1] ||
                      "Your coding assistant",
                    text: issue.prompt,
                  }}
                />
              </details>
            ))}
            <h3>Common mistakes</h3>
            <List
              items={[...new Set(guide.tasks.flatMap((t) => t.commonMistakes))]}
            />
          </>
        )}
        {tab === "Workspace" && children}
      </div>
      <footer className="implementation-footer">
        <p>
          Next section: {areaInfo[guide.nextArea].title}. Keep its contracts
          consistent with the current stack.
        </p>
        <button type="button" onClick={() => openArea(guide.nextArea)}>
          Open {areaInfo[guide.nextArea].title} →
        </button>
      </footer>
    </section>
  );
}
