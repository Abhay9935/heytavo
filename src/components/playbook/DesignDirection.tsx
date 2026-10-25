import React, { useState } from "react";
import type { ProductPlan } from "../../types/projectRequirements";
import type { Blueprint } from "../../types/blueprint";
export function DesignDirection({
  plan,
  uiux,
}: {
  plan: ProductPlan;
  uiux: Blueprint["uiux"];
}) {
  const [depth, setDepth] = useState<"quick" | "explain" | "deep">("quick");
  const r = plan.requirements,
    d = r.designPreferences;
  return (
    <section className="product-design">
      <div
        className="product-actions"
        role="group"
        aria-label="Design detail level"
      >
        {(["quick", "explain", "deep"] as const).map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={depth === value}
            onClick={() => setDepth(value)}
          >
            {value === "quick"
              ? "Quick View"
              : value === "explain"
                ? "Explain"
                : "Deep Dive"}
          </button>
        ))}
      </div>
      <dl className="product-facts">
        <div>
          <dt>Style</dt>
          <dd>{d.style}</dd>
        </div>
        <div>
          <dt>Navigation</dt>
          <dd>
            {d.navigation}; {d.density} density
          </dd>
        </div>
        <div>
          <dt>Theme</dt>
          <dd>{d.theme}</dd>
        </div>
        <div>
          <dt>Primary action</dt>
          <dd>{plan.dashboard.primaryAction.label}</dd>
        </div>
      </dl>
      <p>
        Keep{" "}
        {r.coreUserJourney
          .slice(0, 3)
          .map((s) => s.label)
          .join(" → ")}{" "}
        easy to follow. Use extra width for relevant context; prioritize the
        next action on phones.
      </p>
      {depth !== "quick" && (
        <>
          <h4>Why this direction</h4>
          <p>
            {r.domain === "portfolio"
              ? "Public visitors need a concise story, evidence and a clear way to act. A lightweight navbar keeps the content prominent."
              : `Returning ${r.targetUsers.join(", ")} need continuity and clear context. ${d.navigation === "sidebar" ? "Persistent navigation keeps frequent work areas discoverable." : "A compact navbar keeps the main content easy to find."}`}{" "}
            {r.userSkillLevel === "beginner"
              ? "Explain unfamiliar actions near the control and reveal advanced details on request."
              : "Keep frequent actions concise, with detailed context available on demand."}
          </p>
          <h4>Page-specific experience</h4>
          {plan.pages.map((page) => (
            <details key={page.id}>
              <summary>
                {page.name} · {page.route}
              </summary>
              <p>{page.userGoal}</p>
              <ul>
                {page.components.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
              <p>{page.responsive}</p>
              <p>{page.states.empty}</p>
              <p>{page.states.error}</p>
            </details>
          ))}
        </>
      )}
      {depth === "deep" && (
        <details open>
          <summary>Complete design system</summary>
          <h4>Color tokens</h4>
          <div className="product-swatches">
            {uiux.colorPalette.map((c) => (
              <div key={c.role}>
                <i style={{ background: c.hex }} />
                <strong>{c.role}</strong>
                <code>{c.hex}</code>
                <span>{c.usage}</span>
              </div>
            ))}
          </div>
          <h4>Typography & spacing</h4>
          <p>
            Headings: {uiux.typography.headingFont}. Body:{" "}
            {uiux.typography.bodyFont}. Code: {uiux.typography.codeFont}.{" "}
            {uiux.typography.scaleNotes}
          </p>
          <p>
            Use a 4px spacing rhythm, 16–24px card padding and responsive
            section gaps. Keep body text readable and touch targets at least
            44px where practical.
          </p>
          <h4>Interaction & accessibility</h4>
          <ul>
            {[
              ...d.accessibility,
              ...uiux.accessibilityChecklist,
              "Label pending actions; prevent duplicate saves",
              "Errors preserve input and offer retry",
              "Use semantic headings, landmarks, buttons and associated field labels",
            ].map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
          <h4>Writing & responsive behavior</h4>
          <p>
            Use action verbs on buttons. Empty states explain what is missing
            and the next action. Avoid technical errors in the default view.
            Phone: single column; tablet: adaptive panels; desktop: clear
            navigation with content and relevant context.
          </p>
        </details>
      )}
    </section>
  );
}
