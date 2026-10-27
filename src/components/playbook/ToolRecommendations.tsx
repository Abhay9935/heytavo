import React, { useState } from "react";
import type {
  ProjectRequirements,
  ToolCategory,
  ToolDecision,
} from "../../types/projectRequirements";
import {
  categoryLabels,
  marketTools,
  whyNotTool,
} from "../../project/toolCatalog";
import "../../styles/playbook.css";

export function ToolRecommendations({
  requirements,
  decisions,
  onChange,
  disabled = false,
}: {
  requirements: ProjectRequirements;
  decisions: ToolDecision[];
  onChange?: (category: ToolCategory, id: string) => void;
  disabled?: boolean;
}) {
  const [comparison, setComparison] = useState<ToolCategory | null>(null);
  const [why, setWhy] = useState("");
  const [showAll, setShowAll] = useState(false);
  const visibleDecisions = showAll ? decisions : decisions.slice(0, 4);
  return (
    <div className="product-tools">
      <p className="product-note">
        Recommendations for your requirements, skill and budget. Cost labels
        describe the pricing model; check current pricing, regions and limits
        before committing. Compare an alternative or change the selection to
        update the whole plan.
      </p>
      {visibleDecisions.map((decision) => (
        <article className="product-tool" key={decision.category}>
          <div className="product-tool-heading">
            <div>
              <span className="product-kicker">
                {categoryLabels[decision.category]}
              </span>
              <h4>{decision.selected.name}</h4>
            </div>
            <span className="product-badge">
              {decision.selectedBy === "user" ? "Your choice" : "Best fit"}
            </span>
          </div>
          <dl className="product-tool-jobs">
            <div>
              <dt>Use it for</dt>
              <dd>{decision.selected.responsibility}</dd>
            </div>
            <div>
              <dt>When to use</dt>
              <dd>
                {decision.category === "design" ||
                decision.category === "prototyping"
                  ? "Before frontend implementation; review the interaction and handoff."
                  : decision.category === "coding"
                    ? "After approving the task; inspect the repository, implement and verify the change."
                    : `During the ${categoryLabels[decision.category].toLowerCase()} build step and its verification.`}
              </dd>
            </div>
          </dl>
          <p>
            <strong>Why for this project:</strong> {decision.reason}
          </p>
          <p className="product-note">
            <strong>Expected output:</strong>{" "}
            {decision.category === "design" ||
            decision.category === "prototyping"
              ? `Reviewed screens and reusable styles for ${requirements.mustHaveFeatures
                  .slice(0, 2)
                  .map((f) => f.name)
                  .join(", ")}.`
              : `A reviewed ${categoryLabels[decision.category].toLowerCase()} implementation supporting ${requirements.primaryGoal}, with acceptance evidence.`}
          </p>
          <div className="product-tool-meta">
            <span>{decision.selected.difficulty} setup</span>
            <span>{decision.selected.cost}</span>
          </div>
          <p className="product-note">
            Tradeoff: {decision.selected.limitation}
          </p>
          <div className="product-actions">
            <button
              type="button"
              aria-expanded={comparison === decision.category}
              onClick={() => {
                setComparison(
                  comparison === decision.category ? null : decision.category,
                );
                setWhy("");
              }}
            >
              Compare alternatives
            </button>
            <a
              href={decision.selected.website}
              target="_blank"
              rel="noreferrer"
            >
              Official documentation ↗
            </a>
          </div>
          {comparison === decision.category && (
            <div className="product-comparison">
              <div
                className="product-table-scroll"
                tabIndex={0}
                role="region"
                aria-label={`${categoryLabels[decision.category]} comparison`}
              >
                <table>
                  <caption>
                    Fit comparison for {requirements.domain} ·{" "}
                    {requirements.userSkillLevel} · {requirements.budget}
                  </caption>
                  <thead>
                    <tr>
                      <th>Tool</th>
                      <th>Responsibility</th>
                      <th>Setup / cost</th>
                      <th>Tradeoff</th>
                      <th>Decision</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[decision.selected, ...decision.alternatives].map(
                      (tool) => (
                        <tr key={tool.id}>
                          <th scope="row">{tool.name}</th>
                          <td>{tool.responsibility}</td>
                          <td>
                            {tool.difficulty}
                            <br />
                            {tool.cost}
                          </td>
                          <td>{tool.limitation}</td>
                          <td>
                            {tool.id === decision.selected.id ? (
                              "Selected"
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setWhy(
                                      whyNotTool(requirements, decision, tool),
                                    )
                                  }
                                >
                                  Why not this?
                                </button>
                                {onChange && (
                                  <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() =>
                                      onChange(decision.category, tool.id)
                                    }
                                  >
                                    Use {tool.name}
                                  </button>
                                )}
                              </>
                            )}
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
              {why && (
                <p className="product-rationale" role="status">
                  {why}
                </p>
              )}
            </div>
          )}
          {onChange && (
            <details>
              <summary>
                Change {categoryLabels[decision.category].toLowerCase()} tool
              </summary>
              <label className="product-select-label">
                Selected tool
                <select
                  aria-label={`${categoryLabels[decision.category]} tool`}
                  disabled={disabled}
                  value={decision.selected.id}
                  onChange={(event) =>
                    onChange(decision.category, event.target.value)
                  }
                >
                  {marketTools
                    .filter((t) => t.category === decision.category)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} · {t.difficulty} · {t.cost}
                      </option>
                    ))}
                </select>
              </label>
              <p className="product-note">
                Changes regenerate related guidance, contracts, security,
                roadmap and prompts. Infrastructure task completion is reset for
                review.
              </p>
            </details>
          )}
        </article>
      ))}
      {decisions.length > 4 && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
        >
          {showAll
            ? "Show fewer categories"
            : `Show ${decisions.length - 4} more tool categories`}
        </button>
      )}
    </div>
  );
}
