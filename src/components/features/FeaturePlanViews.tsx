import React, { useState } from "react";
import type { Project } from "../../types/blueprint";
import type { FeatureImplementation } from "../../types/featureImplementation";
import { GuidePromptCard } from "../playbook/GuidePromptCard";
import {
  featurePrompt,
  featureDebugPrompt,
} from "../../features/planning/featurePrompts";
export const featureViews = [
  "Overview",
  "User Experience",
  "UI",
  "Frontend",
  "Backend",
  "Database",
  "Authentication",
  "AI / APIs",
  "Tools",
  "Build Steps",
  "Testing",
  "Security",
  "Troubleshooting",
  "Definition of Done",
] as const;
export type FeatureView = (typeof featureViews)[number];
export function FeatureList({ items }: { items: string[] }) {
  return (
    <ul className="implementation-list">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}
export function FeaturePlanViews({
  project,
  plan,
  view,
}: {
  project: Project;
  plan: FeatureImplementation;
  view: FeatureView;
}) {
  const [error, setError] = useState(""),
    [implementation, setImplementation] = useState("");
  if (view === "User Experience")
    return (
      <>
        <h2>The user’s experience</h2>
        {plan.flow.map((s, i) => (
          <details key={i}>
            <summary>
              {i + 1}. {s.label}
            </summary>
            <dl className="implementation-facts">
              {Object.entries(s)
                .filter(([k]) => k !== "label")
                .map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
            </dl>
          </details>
        ))}
      </>
    );
  if (view === "UI")
    return (
      <>
        <h2>
          {plan.page.name} · {plan.page.path}
        </h2>
        <p>{plan.page.purpose}</p>
        <p>
          <strong>Navigation:</strong>{" "}
          {project.blueprint.pages.some((p) => p.path === plan.page.path)
            ? "Extend the existing page and navigation; do not create a duplicate route."
            : `Add an entry to the existing navigation for ${plan.page.name}; locate the actual routing module first.`}
        </p>
        <div
          className="feature-wireframe"
          aria-label="Conceptual feature wireframe"
        >
          <header>{plan.page.name}</header>
          <div>{plan.flow[0].label}</div>
          <p>{plan.files[0]?.inputs.join(" · ")}</p>
          <div className="feature-wireframe-result">
            {plan.components.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
          <p>Result contract: {plan.ai?.output || plan.flow.at(-1)?.success}</p>
          <small>
            Conceptual layout, not a running implementation or real result.
          </small>
        </div>
        <GuidePromptCard
          prompt={{
            title: "Design this feature",
            tool: plan.tools.design.name,
            text: featurePrompt(
              project,
              plan,
              "design",
              "feature design and responsive handoff",
            ),
          }}
        />
        <GuidePromptCard
          prompt={{
            title: "Generate the feature UI",
            tool: plan.tools.ui.name,
            text: featurePrompt(
              project,
              plan,
              "ui",
              "UI components and interaction states",
            ),
          }}
        />
      </>
    );
  if (view === "Frontend")
    return (
      <>
        <h2>Frontend file responsibilities</h2>
        <p>
          Proposed paths are suggestions. Scan observations come from the last
          project-scoped report and must be checked against the current branch.
        </p>
        {plan.files.map((f, i) => (
          <details key={i}>
            <summary>
              {f.action} · {f.path}
            </summary>
            <p>
              {f.basis} · {f.why}
            </p>
            <h3>Inputs</h3>
            <FeatureList items={f.inputs} />
            <h3>Actions</h3>
            <FeatureList items={f.actions} />
            <h3>States</h3>
            <FeatureList items={f.states} />
          </details>
        ))}
        <GuidePromptCard
          prompt={{
            title: "Frontend implementation",
            tool: plan.tools.coding.name,
            text: featurePrompt(
              project,
              plan,
              "coding",
              "frontend component and route implementation",
            ),
          }}
        />
      </>
    );
  if (view === "Backend" || view === "AI / APIs")
    return (
      <>
        <h2>
          {view === "Backend"
            ? "Trusted backend operations"
            : "AI and API contracts"}
        </h2>
        {plan.endpoints.length ? (
          plan.endpoints.map((e) => (
            <details key={e.id}>
              <summary>
                {e.method} {e.path}
              </summary>
              <p>{e.summary}</p>
              <p>
                {e.authRequired
                  ? "Verify identity, then authorize this resource."
                  : e.path.includes("webhook")
                    ? "Authenticate the provider signature, not a browser session."
                    : "Public operation with validation and abuse controls."}
              </p>
              <pre className="product-code">{`INPUT\n${e.requestPayload}\n\nOUTPUT\n${e.responsePayload}`}</pre>
              <FeatureList items={e.commonErrors} />
            </details>
          ))
        ) : (
          <p>
            No new backend endpoint is required by this feature. Reuse the
            existing client/content boundaries.
          </p>
        )}
        {plan.ai && (
          <details>
            <summary>{plan.ai.provider} · AI architecture</summary>
            <ol className="implementation-flow">
              {[
                "Authorized input",
                "Extraction/context",
                "Prompt",
                plan.ai.provider,
                "Structured output",
                "Validation",
                "Permitted persistence",
                "Result UI",
              ].map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <dl className="implementation-facts">
              {Object.entries(plan.ai).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
        <h3>Performance and recovery</h3>
        <FeatureList items={plan.performance} />
        <GuidePromptCard
          prompt={{
            title:
              view === "Backend"
                ? "Backend implementation"
                : "AI / API integration",
            tool: plan.tools.coding.name,
            text: featurePrompt(
              project,
              plan,
              "coding",
              view === "Backend"
                ? "backend validation, authorization and domain logic"
                : "AI/provider and API integration contracts",
            ),
          }}
        />
      </>
    );
  if (view === "Database")
    return (
      <>
        <h2>Data changes</h2>
        {plan.tables.length ? (
          plan.tables.map((t) => (
            <details key={t.id}>
              <summary>{t.name}</summary>
              <p>{t.description}</p>
              <FeatureList
                items={t.fields.map(
                  (f) =>
                    `${f.name} · ${f.type} · ${f.isNullable ? "optional" : "required"} — ${f.description}`,
                )}
              />
              <h3>Illustrative record</h3>
              <pre className="product-code">
                {JSON.stringify(t.sampleRow, null, 2)}
              </pre>
            </details>
          ))
        ) : (
          <p>
            No new table/collection is proposed.{" "}
            {plan.kind === "search"
              ? "Query or filter the existing authorized content with the approved fields."
              : "Keep this first version focused; persist additional data only if the brief requires it."}
          </p>
        )}
        {plan.relationships.length > 0 && (
          <FeatureList
            items={plan.relationships.map(
              (r) =>
                `${r.fromTable}.${r.fromField} → ${r.toTable}.${r.toField} (${r.type})`,
            )}
          />
        )}
        <details>
          <summary>Schema / collection setup, indexes and access</summary>
          <pre className="product-code">
            {plan.schema || "No database migration required."}
          </pre>
          <p>
            Review the current engine, existing schema, tenant isolation and
            migration rollback. Validate policies in an isolated environment
            before running them.
          </p>
          <FeatureList
            items={plan.security.filter((s) =>
              /member|ownership|protect|authoriz|Firestore|row-level/i.test(s),
            )}
          />
        </details>
        <GuidePromptCard
          prompt={{
            title: "Database and access policies",
            tool: plan.tools.coding.name,
            text: featurePrompt(
              project,
              plan,
              "coding",
              "schema/collections, indexes, scoped queries and access policies",
            ),
          }}
        />
      </>
    );
  if (view === "Authentication")
    return (
      <>
        <h2>Who can use this feature?</h2>
        <p>{plan.user}</p>
        <p>
          {plan.page.type === "protected"
            ? `${plan.page.path} needs a sign-in UX guard and independent trusted resource authorization.`
            : "Keep the public experience accessible; enforce publishing/mutation permissions at the trusted boundary."}
        </p>
        <h3>Who may read or change data?</h3>
        <FeatureList
          items={plan.security.filter((s) =>
            /owner|member|authoriz|role|session|identity/i.test(s),
          )}
        />
        <details>
          <summary>Explain this · Authentication vs authorization</summary>
          <p>
            Authentication verifies who someone is. Authorization checks whether
            that person may perform this particular action on this particular
            record. Hiding a button does not enforce access.
          </p>
        </details>
        <GuidePromptCard
          prompt={{
            title: "Authentication and permissions",
            tool: plan.tools.coding.name,
            text: featurePrompt(
              project,
              plan,
              "coding",
              "session, role and resource authorization",
            ),
          }}
        />
      </>
    );
  if (view === "Testing")
    return (
      <>
        <h2>Feature-specific test plan</h2>
        {plan.tests.map((t) => (
          <details key={t.id}>
            <summary>
              {t.type} · {t.action}
            </summary>
            <p>
              <strong>Expected:</strong> {t.expected}
            </p>
            <p>
              <strong>Failure:</strong> {t.failure}
            </p>
            <p>
              <strong>Tool:</strong>{" "}
              {t.type.includes("API")
                ? "Bruno + integration assertions"
                : t.type.includes("Browser") ||
                    t.type.includes("E2E") ||
                    t.type.includes("responsive")
                  ? "Playwright"
                  : "The selected unit/integration test runner"}
              ; use isolated data and record actual evidence.
            </p>
          </details>
        ))}
        <h3>Edge cases</h3>
        <FeatureList items={plan.edgeCases} />
        <GuidePromptCard
          prompt={{
            title: "Feature test implementation",
            tool: plan.tools.coding.name,
            text: featurePrompt(
              project,
              plan,
              "coding",
              "feature-specific unit, component, API and browser tests",
            ),
          }}
        />
      </>
    );
  if (view === "Security")
    return (
      <>
        <h2>Security assessment</h2>
        <FeatureList items={plan.security} />
        <p>
          Use the selected static/dependency checks, authorized runtime tests
          and manual business-authorization checks together. No single scanner
          proves this feature safe.
        </p>
        <GuidePromptCard
          prompt={{
            title: "Feature security review",
            tool: plan.tools.coding.name,
            text: featurePrompt(
              project,
              plan,
              "coding",
              "security review with concrete allowed and denied cases",
            ),
          }}
        />
      </>
    );
  if (view === "Troubleshooting")
    return (
      <>
        <h2>If something goes wrong</h2>
        {plan.troubleshooting.map((p) => (
          <details key={p.problem}>
            <summary>{p.problem}</summary>
            <FeatureList items={p.checks} />
          </details>
        ))}
        <label>
          Observed error
          <textarea
            aria-label="Observed feature error"
            value={error}
            onChange={(e) => setError(e.target.value)}
            placeholder="Paste a sanitized error and reproduction. No tokens or keys."
          />
        </label>
        <label>
          Relevant existing implementation
          <textarea
            aria-label="Existing feature implementation"
            value={implementation}
            onChange={(e) => setImplementation(e.target.value)}
            placeholder="Relevant code or implementation notes; no secrets."
          />
        </label>
        <GuidePromptCard
          prompt={{
            title: "Context-aware debugging prompt",
            tool: plan.tools.coding.name,
            text: featureDebugPrompt(project, plan, error, implementation),
          }}
        />
      </>
    );
  if (view === "Definition of Done")
    return (
      <>
        <h2>{plan.name} is complete when</h2>
        <FeatureList items={plan.done} />
        <p>
          These are acceptance criteria, not verified results. Record actual
          test/build and production smoke evidence before marking tasks
          complete.
        </p>
      </>
    );
  return null;
}
