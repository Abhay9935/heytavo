import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Pencil,
  Sparkles,
} from "lucide-react";
import { discoveryArchitecture } from "./discoveryArchitecture";
import { requirementsFromDiscovery } from "../../project/requirements";
import { createProductPlan, productTables } from "../../project/productPlan";
import { ToolRecommendations } from "../playbook/ToolRecommendations";
import type { ToolCategory } from "../../types/projectRequirements";
import { DevMentorLogoIcon } from "../brand/DevMentorLogo";
import {
  discover,
  discoveryProgress,
  discoveryQuestions,
  isResolved,
  stages,
  type DiscoveryDraft,
  type DiscoveryQuestion,
  type DiscoveryStage,
} from "./discoveryEngine";

export function ConversationMessage({
  role,
  children,
  onEdit,
  label,
}: {
  role: "architect" | "user";
  children: React.ReactNode;
  onEdit?: () => void;
  label?: string;
}) {
  return (
    <div className={`discovery-message discovery-message-${role}`}>
      <div className="discovery-avatar" aria-hidden="true">
        {role === "architect" ? <DevMentorLogoIcon /> : "You"}
      </div>
      <div className="discovery-message-body">
        <div className="discovery-message-label">
          {role === "architect"
            ? "DevMentor · Project architect"
            : label || "You"}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${label || "answer"}`}
            >
              <Pencil size={12} /> Edit
            </button>
          )}
        </div>
        <div className="discovery-message-text">{children}</div>
      </div>
    </div>
  );
}
export function QuickReplies({
  choices,
  onChoose,
  disabled,
}: {
  choices: string[];
  onChoose: (choice: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="discovery-quick-replies" aria-label="Suggested answers">
      {choices.map((choice) => (
        <button
          type="button"
          key={choice}
          disabled={disabled}
          onClick={() => onChoose(choice)}
        >
          {choice}
          <ArrowUpRight size={12} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
export function DiscoveryProgress({
  draft,
  stage,
}: {
  draft: DiscoveryDraft;
  stage: DiscoveryStage;
}) {
  const progress = discoveryProgress(draft);
  const questions = discoveryQuestions(draft);
  return (
    <div className="discovery-progress">
      <div className="discovery-progress-heading">
        <span>Project understanding</span>
        <strong>{progress}%</strong>
      </div>
      <div
        role="progressbar"
        aria-label="Project understanding"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="discovery-progress-track"
      >
        <span style={{ width: `${progress}%` }} />
      </div>
      <ol>
        {stages.map((item) => {
          const related = questions.filter((q) => q.stage === item);
          const done =
            item === "Review"
              ? stage === "Review"
              : related.length > 0 &&
                related.every((q) => isResolved(draft, q.id));
          return (
            <li
              key={item}
              className={`${done ? "is-complete" : ""} ${item === stage ? "is-current" : ""}`}
              aria-current={item === stage ? "step" : undefined}
            >
              <span>{done ? <Check size={10} /> : <i />}</span>
              {item}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
export function understandingRows(draft: DiscoveryDraft) {
  const d = discover(draft),
    a = draft.answers;
  const requirements = requirementsFromDiscovery(draft);
  const decisions = createProductPlan(requirements, draft.selections).decisions;
  const selected = (category: ToolCategory) =>
    decisions.find((item) => item.category === category)?.selected.name;
  return [
    ["Project", a.idea ? d.title : "Your next idea"],
    ["Purpose", a.goal || a.idea || "Tell me what you are thinking"],
    ["People", d.users],
    ["Platform", d.platformText],
    [
      "Authentication",
      d.needsLogin
        ? `${d.authMethods.join(", ")}${a.accounts ? "" : d.facts.accounts ? " · from your brief" : " · suggested"}`
        : "No login",
    ],
    [
      "AI",
      d.aiRequired ? d.aiCapabilities.join(", ") : "No AI in the first version",
    ],
    [
      "Database",
      selected("database")
        ? `${selected("database")} · ${draft.selections?.database ? "your choice" : "recommended"}`
        : "No application database",
    ],
    ...(d.needsRealtime
      ? [["Live updates", d.realtime || d.workflow || "Live updates requested"]]
      : []),
    ...(d.needsPayments
      ? [["Payments", d.payments || "Payment flow requested"]]
      : []),
    ...(d.uploads
      ? [["Uploads", "Private files with type, size and retention limits"]]
      : []),
    ...(d.notifications
      ? [["Notifications", "Workflow updates with user preferences"]]
      : []),
    [
      "Deployment",
      `${selected("deployment") || "Not selected"} · ${draft.selections?.deployment ? "your choice" : "recommended"}`,
    ],
  ];
}
export function ProjectUnderstanding({ draft }: { draft: DiscoveryDraft }) {
  const d = discover(draft);
  const [expanded, setExpanded] = useState(
    () => window.matchMedia("(min-width: 961px)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(min-width: 961px)");
    const change = () => setExpanded(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return (
    <aside className="discovery-understanding">
      <details
        open={expanded}
        onToggle={(event) => setExpanded(event.currentTarget.open)}
      >
        <summary>
          <span>
            <Sparkles size={16} /> Project Understanding
          </span>
          <ChevronDown size={15} />
        </summary>
        <div className="discovery-understanding-content">
          <div className="discovery-panel-kicker">THE PICTURE SO FAR</div>
          <h2>
            From idea to
            <br />
            <span>something buildable.</span>
          </h2>
          <p>
            Decisions take shape as we talk. Suggestions are yours to change.
          </p>
          <dl>
            {understandingRows(draft)
              .filter(
                ([key]) =>
                  draft.answers.idea || ["Project", "Purpose"].includes(key),
              )
              .map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd key={`${key}:${value}`}>{value}</dd>
                </div>
              ))}
          </dl>
          {!!d.features.length && (
            <div className="discovery-feature-list">
              <span className="discovery-panel-kicker">FIRST VERSION</span>
              {d.features.map((f, i) => (
                <div key={`${f}:${i}`}>
                  <Check size={12} />
                  {f}
                </div>
              ))}
            </div>
          )}
          <div className="discovery-panel-note">
            <span /> Discovery stays on this browser. A project is saved to your
            account only after you confirm.
          </div>
        </div>
      </details>
    </aside>
  );
}
export function ProjectReview({
  draft,
  onEdit,
  onGenerate,
  busy,
  signedIn,
  onToolChange,
  onContinue,
}: {
  draft: DiscoveryDraft;
  onEdit: (question: DiscoveryQuestion) => void;
  onGenerate: () => void;
  busy: boolean;
  signedIn: boolean;
  onToolChange: (category: ToolCategory, id: string) => void;
  onContinue: () => void;
}) {
  const d = discover(draft);
  const questions = discoveryQuestions(draft);
  const requirements = requirementsFromDiscovery(draft);
  const productPlan = createProductPlan(requirements, draft.selections);
  const plan = {
    tables: productTables(requirements),
    buildOrder: productPlan.tasks.map((task) => task.title),
  };
  const decisions = questions.filter(
    (question) => draft.answers[question.id] || d.facts[question.id],
  );
  const excluded = [
    !d.needsLogin && "User accounts",
    !d.aiRequired && "AI integration",
    !d.needsPayments && "Payments",
    !d.needsRealtime && "Realtime infrastructure",
    !d.savesData && "Application database",
  ].filter(Boolean);
  const suggested = questions.filter(
    (q) =>
      draft.skipped.includes(q.id) ||
      /not sure|help me decide/i.test(draft.answers[q.id] || ""),
  );
  return (
    <section
      className="discovery-review"
      aria-labelledby="discovery-review-title"
    >
      <span className="discovery-review-check">
        <Check size={22} />
      </span>
      <div className="discovery-panel-kicker">
        READY TO SHAPE YOUR BLUEPRINT
      </div>
      <h2 id="discovery-review-title">Here’s what I understand</h2>
      <p>
        A focused first version of <strong>{d.title}</strong>. Review the
        choices before we create your workspace.
      </p>
      <dl>
        {understandingRows(draft).map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>Core features</h3>
      <ul>
        {d.features.map((f, i) => (
          <li key={`${f}:${i}`}>{f}</li>
        ))}
      </ul>
      <h3>Requirements for your first version</h3>
      <dl>
        <div>
          <dt>Current problem</dt>
          <dd>{requirements.problem}</dd>
        </div>
        <div>
          <dt>Current solution</dt>
          <dd>{requirements.existingSolution}</dd>
        </div>
        <div>
          <dt>Roles & permissions</dt>
          <dd>
            {requirements.userRoles
              .map((role) => `${role.name}: ${role.permissions.join("; ")}`)
              .join(" · ")}
          </dd>
        </div>
        <div>
          <dt>User journey</dt>
          <dd>
            {requirements.coreUserJourney.map((step) => step.label).join(" → ")}
          </dd>
        </div>
        <div>
          <dt>Future scope</dt>
          <dd>
            {requirements.futureFeatures
              .map((feature) => feature.name)
              .join(", ") || "Nothing else specified"}
          </dd>
        </div>
        <div>
          <dt>Data & ownership</dt>
          <dd>
            {requirements.dataRequirements
              .map((data) => `${data.name} (${data.owner})`)
              .join(", ") || "No application database required"}
          </dd>
        </div>
        <div>
          <dt>Constraints</dt>
          <dd>
            {requirements.projectContext} · {requirements.budget} ·{" "}
            {requirements.deadline}
          </dd>
        </div>
        <div>
          <dt>Success means</dt>
          <dd>{requirements.successCriteria.join("; ")}</dd>
        </div>
      </dl>
      <p className="discovery-proposal-note">
        Your answers are requirements. Best-fit tools and implementation
        contracts are recommendations; compare or change them before accepting
        the plan.
      </p>
      <details>
        <summary>Recommended tools · compare or change</summary>
        <ToolRecommendations
          requirements={requirements}
          decisions={productPlan.decisions}
          onChange={onToolChange}
          disabled={busy}
        />
      </details>
      <h3>Your decisions · change anything before creating</h3>
      <div className="discovery-decision-list">
        {decisions
          .filter((q) => q.id !== "idea")
          .map((question) => (
            <div key={question.id}>
              <div>
                <span>
                  {question.label}{" "}
                  <small>
                    {draft.acceptedRecommendations?.[question.id]
                      ? "Recommendation you accepted"
                      : draft.answers[question.id]
                        ? "Your answer"
                        : "From your brief"}
                  </small>
                </span>
                <p>{draft.answers[question.id] || d.facts[question.id]}</p>
              </div>
              <button
                type="button"
                className="discovery-quiet"
                disabled={busy}
                aria-label={`Change ${question.label}`}
                onClick={() => onEdit(question)}
              >
                <Pencil size={13} /> Change
              </button>
            </div>
          ))}
      </div>
      {!!excluded.length && (
        <div className="discovery-scope-note">
          <strong>Outside this first version</strong>
          <p>{excluded.join(" · ")}</p>
          <span>Change an answer above to include a capability.</span>
        </div>
      )}
      <h3>Your proposed blueprint</h3>
      <p className="discovery-proposal-note">
        These are proposed contracts based on your requirements. They are not
        existing tables or completed implementation.
      </p>
      {plan.tables.length > 0 && (
        <div className="discovery-schema-preview">
          {plan.tables.map((table) => (
            <details key={table.id}>
              <summary>
                <strong>{table.name}</strong>
                <span>{table.fields.length} fields</span>
              </summary>
              <p>{table.description}</p>
              <dl>
                {table.fields.map((field) => (
                  <div key={field.name}>
                    <dt>
                      {field.name} <small>{field.type}</small>
                    </dt>
                    <dd>{field.description}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </div>
      )}
      <ol className="discovery-build-preview">
        {plan.buildOrder.map((step, index) => (
          <li key={`${step}:${index}`}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            {step}
          </li>
        ))}
      </ol>
      {!!suggested.length && (
        <p className="discovery-assumptions">
          I’ll recommend defaults for:{" "}
          {suggested.map((q) => q.label).join(", ")}. These are recommendations
          to review, not confirmed requirements.
        </p>
      )}
      <div className="discovery-review-actions">
        <button
          type="button"
          className="discovery-secondary"
          disabled={busy}
          onClick={onContinue}
        >
          Continue Discovery
        </button>
        <button
          type="button"
          className="discovery-secondary"
          disabled={busy}
          onClick={() => onEdit(questions[0])}
        >
          <Pencil size={14} /> Edit answers
        </button>
        <button
          type="button"
          className="discovery-primary"
          disabled={busy}
          onClick={onGenerate}
        >
          <Sparkles size={16} />
          {busy
            ? "Creating your blueprint…"
            : signedIn
              ? "Looks Good — Build My Project"
              : "Sign in & generate blueprint"}
        </button>
      </div>
      <p className="discovery-review-footnote">
        Your blueprint includes architecture, roadmap, tools, and tailored
        prompts for frontend, backend, data, authentication, AI, testing,
        security, and deployment.
      </p>
    </section>
  );
}
