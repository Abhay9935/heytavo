import React, { useState } from "react";
import type {
  FeatureImplementation,
  FeatureJob,
} from "../../types/featureImplementation";
import { marketTools } from "../../project/toolCatalog";
export function FeatureToolkit({
  plan,
  onChange,
  disabled,
}: {
  plan: FeatureImplementation;
  onChange: (job: FeatureJob, id: string) => void;
  disabled: boolean;
}) {
  const [more, setMore] = useState(false),
    [why, setWhy] = useState("");
  const jobs: Array<[FeatureJob, string, string]> = [
    [
      "coding",
      "Repository implementation",
      `Coordinate ${plan.areas.join(", ")} changes and their verification.`,
    ],
    [
      "design",
      "UI / UX design",
      `Design ${plan.page.path}, ${plan.components.join(", ")} and the feature’s loading/error states.`,
    ],
    [
      "ui",
      "AI UI generation",
      `Explore accessible responsive interfaces; connect to the documented ${plan.endpoints[0]?.path || "client-side action"} later.`,
    ],
  ];
  return (
    <>
      <div className="product-card">
        <span className="product-kicker">RECOMMENDED BUILD TOOL</span>
        <h2>{plan.tools.coding.name}</h2>
        <p>
          {plan.complexity === "High"
            ? `This feature coordinates ${plan.areas.length} build areas, including ${plan.areas.slice(0, 4).join(", ")}.`
            : `The feature is a focused ${plan.page.path} change with clear acceptance checks.`}{" "}
          {plan.tools.coding.responsibility}.
        </p>
        <p className="product-note">
          Review agent permissions and actual test results. The chosen tool
          assists implementation; it does not prove the feature is finished.
        </p>
      </div>
      {jobs.map(([job, title, purpose]) => {
        const selected = plan.tools[job],
          eligible = marketTools.filter((t) =>
            job === "coding"
              ? t.category === "coding"
              : ["design", "prototyping"].includes(t.category),
          ),
          alternatives = eligible
            .filter((t) => t.id !== selected.id)
            .sort((a, b) => a.difficulty.localeCompare(b.difficulty))
            .slice(0, 3);
        return (
          <details key={job}>
            <summary>
              {title} · {selected.name}
            </summary>
            <p>
              <strong>Use it for:</strong> {purpose}
            </p>
            <p>
              <strong>Why selected:</strong> {selected.responsibility} for{" "}
              {plan.name}. {selected.difficulty} setup;{" "}
              {selected.cost.toLowerCase()}. {selected.limitation}
            </p>
            <p>
              <strong>When / output:</strong>{" "}
              {job === "design"
                ? "Before frontend work; approved flow, screens and handoff."
                : job === "ui"
                  ? "After visual direction; an accessible interface prototype with explicit data boundaries."
                  : "After approving one task; a reviewed change with test evidence in the existing repository."}
            </p>
            <a href={selected.website} target="_blank" rel="noreferrer">
              Open {selected.name} ↗
            </a>
            <label className="product-select-label">
              Change {title.toLowerCase()} tool
              <select
                aria-label={`${title} tool`}
                disabled={disabled}
                value={selected.id}
                onChange={(e) => onChange(job, e.target.value)}
              >
                {eligible.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <h3>Alternatives</h3>
            <div className="implementation-grid">
              {alternatives.map((t) => (
                <article className="product-card" key={t.id}>
                  <h3>{t.name}</h3>
                  <p>{t.responsibility}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setWhy(
                        `${t.name} fits ${plan.name} if you prefer ${t.capabilities.join(", ")}. ${selected.name} currently owns ${purpose.toLowerCase()} Its tradeoff: ${selected.limitation} ${t.name} tradeoff: ${t.limitation} These are project-fit judgments; verify current plans and evaluate the output.`,
                      )
                    }
                  >
                    Why not {t.name}?
                  </button>
                </article>
              ))}
            </div>
          </details>
        );
      })}
      {why && (
        <p role="status" className="product-note">
          {why}
        </p>
      )}
      <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>
        {more ? "Show fewer tools" : "See more tools by job"}
      </button>
      {more && (
        <div className="implementation-grid">
          {plan.decisions
            .filter(
              (d) =>
                ![
                  "design",
                  "prototyping",
                  "coding",
                  "management",
                  "analytics",
                ].includes(d.category) &&
                plan.areas.some((a) =>
                  a
                    .toLowerCase()
                    .includes(
                      d.category === "authentication"
                        ? "authentication"
                        : d.category === "testing"
                          ? "testing"
                          : d.category === "deployment"
                            ? "deployment"
                            : d.category,
                    ),
                ),
            )
            .map((d) => (
              <article className="product-card" key={d.category}>
                <span className="product-kicker">{d.category}</span>
                <h3>{d.selected.name}</h3>
                <p>{d.reason}</p>
                <p>{d.selected.responsibility}</p>
                <details>
                  <summary>Alternatives and tradeoffs</summary>
                  {d.alternatives.map((t) => (
                    <p key={t.id}>
                      <strong>{t.name}</strong>: {t.limitation}
                    </p>
                  ))}
                </details>
              </article>
            ))}
          {plan.endpoints.length > 0 && (
            <article className="product-card">
              <h3>Bruno · API testing</h3>
              <p>
                Save a request for {plan.endpoints[0].method}{" "}
                {plan.endpoints[0].path}; assert success, malformed input and
                denied access in isolated test data.
              </p>
              <a
                href="https://www.usebruno.com/"
                target="_blank"
                rel="noreferrer"
              >
                Open Bruno ↗
              </a>
            </article>
          )}
          <article className="product-card">
            <h3>OWASP ZAP · Runtime security</h3>
            <p>
              Test an authorized development/staging environment. Combine
              runtime findings with code/dependency scanning and manual
              permission checks.
            </p>
          </article>
        </div>
      )}
    </>
  );
}
