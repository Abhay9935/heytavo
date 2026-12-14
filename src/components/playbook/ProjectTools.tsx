import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { GuideHeading } from "./GuideHeading";
import { categoryLabels } from "../../project/toolCatalog";
import type { Project } from "../../types/blueprint";
import type { ToolCategory } from "../../types/projectRequirements";
import { applyProductPlan, getProductPlan } from "../../project/productPlan";
import { userFacingError } from "../../utils/userFacingError";
import type { UpdateProject } from "./ProjectPlaybook";
import { ToolRecommendations } from "./ToolRecommendations";
export function ProjectTools({
  project,
  onUpdateProject,
}: {
  project: Project;
  onUpdateProject?: UpdateProject;
}) {
  const plan = useMemo(() => getProductPlan(project), [project]),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const decisions = plan.decisions.filter(({ category, selected }) =>
    [categoryLabels[category], selected.name].some((value) => value.toLowerCase().includes(query)),
  );
  async function change(category: ToolCategory, id: string) {
    if (!onUpdateProject || pending) return;
    setPending(true);
    setError("");
    try {
      await onUpdateProject(
        applyProductPlan(project, plan.requirements, {
          ...plan.selections,
          [category]: id,
        }),
      );
    } catch (cause) {
      setError(
        userFacingError(
          cause,
          "Could not save the tool change. Your previous plan remains active.",
        ),
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="product-workspace tool-library">
      <GuideHeading
        area="tools"
        title={`Tools for ${project.title}`}
        label="Project tools"
        aside={
          <label className="tool-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              aria-label="Filter tools by name or category"
              placeholder="Find a tool or category"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
          </label>
        }
      >
        <p>Compare your options. Changing a tool updates your architecture, data and access rules, roadmap, prompts and deployment plan.</p>
      </GuideHeading>
      {error && (
        <div className="product-error" role="alert">
          {error}
        </div>
      )}
      {pending && <p role="status">Saving the updated plan…</p>}
      <h2 className="stack-title">
        Your build stack <span aria-live="polite">{decisions.length} {decisions.length === 1 ? "category" : "categories"}</span>
      </h2>
      {!decisions.length ? (
        <div className="product-empty">
          <p role="status">No tools match this search.</p>
          <button type="button" onClick={() => setFilter("")}>Show all tools</button>
        </div>
      ) : (
        <ToolRecommendations
          requirements={plan.requirements}
          decisions={decisions}
          disabled={pending}
          onChange={onUpdateProject ? (c, id) => void change(c, id) : undefined}
        />
      )}
    </section>
  );
}
