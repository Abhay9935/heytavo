import { useMemo, useState } from "react";
import type { Project, ScreenId } from "../../types/blueprint";
import { getProductPlan } from "../../project/productPlan";
import "../../styles/playbook.css";
export function ProductDashboard({
  project,
  onNavigate,
}: {
  project: Project;
  onNavigate: (screen: ScreenId) => void;
}) {
  const plan = useMemo(() => getProductPlan(project), [project]),
    r = plan.requirements,
    c = plan.dashboard;
  const [role, setRole] = useState(r.userRoles[0]?.name || "Primary user");
  const done = plan.tasks.filter((t) => t.completed).length;
  return (
    <div className="product-workspace" data-dashboard-layout={c.layout}>
      <header className="product-header">
        <span className="product-kicker">{r.domain} · PROJECT WORKSPACE</span>
        <h2>{project.title}</h2>
        <p>{c.primaryGoal}</p>
        <div className="product-actions">
          <button
            type="button"
            className="product-primary"
            onClick={() => onNavigate(c.primaryAction.screen)}
          >
            {c.primaryAction.label} →
          </button>
          <button type="button" onClick={() => onNavigate("ai_tools")}>
            Review project tools
          </button>
        </div>
        <p className="product-note">
          Build progress: {done}/{plan.tasks.length} tasks complete. The workflow below describes the planned application.
        </p>
        <label className="product-role-label">
          View workflow for
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {r.userRoles.map((u) => (
              <option key={u.id}>{u.name}</option>
            ))}
          </select>
        </label>
        <p className="product-note">
          {r.userRoles.find((u) => u.name === role)?.permissions.join(" · ")}
        </p>
      </header>
      <div className="product-dashboard-grid">
        {c.widgets
          .filter((w) => w.roles.includes(role))
          .map((w) => (
            <section
              className="product-card"
              key={w.id}
              data-widget-kind={w.kind}
            >
              <span className="product-kicker">
                {w.kind === "kanban"
                  ? "Workflow design"
                  : w.kind === "data"
                    ? "Data contract"
                    : w.kind === "ai"
                      ? "AI behavior"
                      : "Product plan"}
              </span>
              <h2>{w.title}</h2>
              <p>{w.purpose}</p>
              {w.kind === "kanban" ? (
                <div className="product-board">
                  {w.items.map((s) => (
                    <div key={s} className="product-board-column">
                      <strong>{s}</strong>
                    </div>
                  ))}
                </div>
              ) : w.kind === "journey" ? (
                <ol className="product-steps">
                  {w.items.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              ) : w.kind === "content" ? (
                <div>
                  {w.items.map((s, i) => (
                    <details key={i}>
                      <summary>{s}</summary>
                      <p className="product-note">
                        Draft the content and link its call to action to the
                        intended visitor journey.
                      </p>
                    </details>
                  ))}
                </div>
              ) : (
                <ul>
                  {w.items.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              )}
              <button type="button" onClick={() => onNavigate(w.action.screen)}>
                {w.action.label} →
              </button>
            </section>
          ))}
      </div>
    </div>
  );
}
