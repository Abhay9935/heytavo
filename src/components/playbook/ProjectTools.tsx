import React, { useMemo, useState } from "react";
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
    <section className="product-workspace">
      <header className="product-header">
        <span className="product-kicker">
          REQUIREMENT-BASED · VENDOR-NEUTRAL
        </span>
        <h1>Tools for {project.title}</h1>
        <p>
          Each selection has a specific job in your project. Changing it saves
          an updated architecture, data/auth guidance, roadmap, prompts and
          deployment plan.
        </p>
      </header>
      {error && (
        <div className="product-error" role="alert">
          {error}
        </div>
      )}
      {pending && <p role="status">Saving the updated plan…</p>}
      <h2 className="text-xl text-ui-ink mb-4">Your build stack</h2>
      <ToolRecommendations
        requirements={plan.requirements}
        decisions={plan.decisions}
        disabled={pending}
        onChange={onUpdateProject ? (c, id) => void change(c, id) : undefined}
      />
    </section>
  );
}
