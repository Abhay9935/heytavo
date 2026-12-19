import { ProjectPulse } from "./ProjectPulse";
import React, { useId, useMemo, useRef, useState } from "react";
import {
  ArrowRight, Copy, Boxes, ClipboardList, Layers, PanelsTopLeft, Sparkles,
} from "lucide-react";
import { GuideHeading } from "./GuideHeading";
import type { Project, ScreenId } from "../../types/blueprint";
import type { ToolCategory } from "../../types/projectRequirements";
import { applyProductPlan, completeBuildTask, getProductPlan } from "../../project/productPlan";
import {
  areaInfo,
  implementationGuide,
  type ImplementationArea,
} from "../../project/implementationGuide";
import { guidedPrompt } from "../../project/promptBrief";
import { PromptRefiner } from "../ai/TavoTools";
import { copyTextSafely } from "../../utils/copyText";
import { SupportingTools } from "./SupportingTools";
import { storage } from "../../utils/browserStorage";
import { userFacingError } from "../../utils/userFacingError";
import type { UpdateProject } from "./ProjectPlaybook";
import { ToolRecommendations } from "./ToolRecommendations";
import { DesignDirection } from "./DesignDirection";
import { WorkspaceBuild } from "./WorkspaceBuild";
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
      if (children && (area === "testing" || area === "deployment") && params?.has("item")) return "Workspace";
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
  const [copyStatus, setCopyStatus] = useState('');
  const [prompt] = guide.prompts;
  const buildKey = `devmentor_verified_build:${project.ownerId || "local"}:${project.id}:${area}`;
  const [buildOpen, setBuildOpen] = useState(() => storage.getItem(buildKey) === "open");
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
    setCopyStatus("");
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
  const helper = guide.facts.find(([key]) => key === "AI helper")?.[1];
  const finished = guide.tasks.length > 0 && guide.tasks.length === completed;
  const allTabs: Tab[] = ["Overview", "Build Steps", "Files", ...(children ? ["Workspace" as const] : []),
    ...tabs.filter(t => t !== "Overview" && t !== "Build Steps" && t !== "Files")];
  function showView(view: Tab) {
    setTab(view);
    const button = document.getElementById(`${id}-tab-${allTabs.indexOf(view)}`);
    if (!button?.offsetWidth) {
      document.getElementById(id + "-picker")?.focus();
      return;
    }
    button.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "nearest" });
  }
  return (
    <section
      className={`product-workspace implementation-guide${embedded ? " implementation-embedded" : ""}`}
      data-implementation-area={area}
      aria-label={`${guide.title} implementation guide`}
    >
      <GuideHeading
        area={area}
        embedded={embedded}
        title={`${guide.title} implementation guide`}
        label={`${project.title} · ${plan.requirements.userSkillLevel}`}
        aside={
          <div className="implementation-next">
            <span className="product-kicker">
              {finished ? "Ready for review" : activeTask ? "Next task" : "Next step"}
            </span>
            <strong>
              {activeTask?.title ?? (guide.inScope
                ? "Review the approved contract before implementing."
                : "Continue building the primary user journey.")}
            </strong>
            {activeTask && (
              <>
                <div className="product-progress" aria-hidden="true">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <p>{completed}/{guide.tasks.length} section tasks marked complete · {percent}%</p>
              </>
            )}
            {project.ownerId && activeTask && !buildOpen && (
              <button type="button" className="product-primary" onClick={() => {
                storage.setItem(buildKey, "open");
                setBuildOpen(true);
              }}>
                Run next task
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="product-secondary" onClick={startTask}>
              {finished ? "Review in Guided Build" : activeTask ? "Start task in Guided Build" : "Open Guided Build"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        }
      >
        <p>{guide.what}</p>
        <div className="product-actions">
          <button type="button" className="product-primary" onClick={async () => {
            const copied = await copyTextSafely(prompt.text);
            setCopyStatus(copied ? 'Prompt copied.' : 'Select the prompt text below and copy it manually.');
            if (!copied) showView('AI Prompt');
          }}>
            <Copy size={16} aria-hidden="true" /> Copy {guide.title} {guide.inScope ? 'prompt' : 'scope review'}
          </button>
          {tab !== 'AI Prompt' && <button type="button" onClick={() => showView('AI Prompt')}>Preview</button>}
          <span role="status">{copyStatus}</span>
        </div>
        <dl className="implementation-quick">
          <div>
            <dt><Layers size={15} aria-hidden="true" />Stack</dt>
            <dd>{guide.selected}</dd>
          </div>
          {helper && (
            <div>
              <dt><Sparkles size={15} aria-hidden="true" />AI helper</dt>
              <dd>{helper}</dd>
            </div>
          )}
        </dl>
        {!guide.inScope && (
          <p className="product-note">Outside the approved first version. Revisit this if the requirements change.</p>
        )}
      </GuideHeading>
      {!embedded && area === "deployment" && tab === "Overview" && <ProjectPulse project={project} view="launch" />}
      {buildOpen && activeTask && project.ownerId && (
        <WorkspaceBuild
          showTaskPrompt={false}
          key={activeTask.id}
          projectId={project.id}
          ownerId={project.ownerId}
          onNavigate={onNavigate}
          task={{ ...activeTask, prompt: guidedPrompt(project, plan, activeTask) }}
          onComplete={onUpdateProject ? async () => {
            await onUpdateProject(completeBuildTask(project, activeTask.id, true));
          } : undefined}
        />
      )}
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
      <label className="guide-picker">Guide view
        <select id={id + "-picker"} value={tab} onChange={event => setTab(event.target.value as Tab)}>
          {allTabs.map(label => <option key={label} value={label}>{label === "Workspace" ? workspaceLabels[area] : label}</option>)}
        </select>
      </label>
      <div
        className="implementation-tabs guide-tabs"
        role="tablist"
        aria-label={`${guide.title} guide views`}
      >
        {allTabs.map((label, index) => {

          return (
            <button
              data-secondary={tabs.includes(label as typeof tabs[number]) && !["Overview","Build Steps","Files"].includes(label)}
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
                const target = document.getElementById(`${id}-tab-${next}`);
                if (!target?.offsetWidth) next = e.key === "ArrowRight" ? 0 : children ? 3 : 2;
                setTab(allTabs[next]);
                document.getElementById(`${id}-tab-${next}`)?.focus();
              }}
            >

              {label === "Workspace" ? workspaceLabels[area] : label}
            </button>
          );
        })}
      </div>
      <label className="guide-more">More
        <select value={tab} onChange={event => setTab(event.target.value as Tab)}>
          {allTabs.map(label => <option key={label} value={label}>{label === "Workspace" ? workspaceLabels[area] : label}</option>)}
        </select>
      </label>
      <div
        className="implementation-panel"
        data-guide-view={tab}
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${allTabs.indexOf(tab)}`}
        tabIndex={0}
      >
        {tab === "Overview" && (
          <>
            <div className="implementation-grid">
              <article className="product-card">
                <h2><Boxes size={20} aria-hidden="true" />Why this matters</h2>
                <p>{guide.why}</p>
                {children && (
                  <button className="guide-open" type="button" onClick={() => showView("Workspace")}>
                    <PanelsTopLeft size={16} aria-hidden="true" />
                    {workspaceLabels[area]}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                )}
                <details>
                  <summary>Why this approach?</summary>
                  <p>{guide.rationale}</p>
                </details>
              </article>
              <article className="product-card">
                <h2><ClipboardList size={20} aria-hidden="true" />Project details</h2>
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
                <button type="button" onClick={() => showView("Build Steps")}>
                  Explore build steps
                </button>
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
                <details key={step.taskId ?? i} open={step.taskId ? step.taskId === activeTask?.id : i === 0} className="implementation-step">
                  <summary>
                    <span>{String(i + 1).padStart(2, "0")}</span> {step.title}
                  </summary>
                  {step.instructions?.length ? <ol className="list-decimal pl-6 space-y-2">
                    {step.instructions.map((instruction, index) => <li key={index}>{instruction}</li>)}
                  </ol> : <p>{step.explanation}</p>}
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
                  {!!step.files?.length && <>
                    <h3>Suggested files</h3>
                    <ul>{step.files.map(path => <li key={path}><code>{path}</code></li>)}</ul>
                  </>}
                  <h3>Done when</h3>
                  <List items={step.done} />
                  {step.prompt && <details>
                    <summary>Task prompt</summary>
                    <pre className="product-code whitespace-pre-wrap">{step.prompt}</pre>
                  </details>}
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
              Selections describe your product, independently of HeyTavo’s own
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
            <h2>{prompt.title}</h2>
            <p>Paste the complete prompt into {prompt.tool}. Review proposed paths and remove private values before sharing.</p>
            <div className="implementation-prompt">
              <pre className="product-code" tabIndex={0}>{prompt.text}</pre>
              <PromptRefiner key={prompt.text} draft={prompt.text} />
            </div>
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
              <button type="button" onClick={() => showView("Workspace")}>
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
          Continue to {areaInfo[guide.nextArea].title} to review how it fits your stack.
        </p>
        <button type="button" onClick={() => openArea(guide.nextArea)}>
          Open {areaInfo[guide.nextArea].title} →
        </button>
      </footer>
    </section>
  );
}
