import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  designConcepts,
  designCategories,
  filterDesigns,
  designPrompt,
} from "../../data/designs/catalog";
import { designLessons, designChallenges } from "../../data/designs/learning";
import type { DesignConcept } from "../../data/designs/types";
import { useDesignWorkspace } from "../../hooks/useDesignWorkspace";
import { designProgress } from "../../firebase/designService";
import { DesignPreview } from "./DesignPreview";
import { ContextualTutor, type TutorAction } from "../learning/ContextualTutor";
import { copyTextSafely } from "../../utils/copyText";
import { storage } from "../../utils/browserStorage";
import { learningResources } from "../../data/academy/resources";
import "../../styles/learning-studio.css";
const PAGE_SIZE = 12;
const aiActions: TutorAction[] = [
  [
    "How can I make this design?",
    "Explain the selected concept as an implementation plan.",
  ],
  [
    "Generate React code",
    "Generate original accessible React components for this concept, adapting to the existing application.",
  ],
  [
    "Explain this layout",
    "Explain its hierarchy, regions and interaction choices.",
  ],
  [
    "Make this futuristic",
    "Propose a focused futuristic visual treatment while retaining readable flat content.",
  ],
  [
    "Convert to dark mode",
    "Create accessible dark-mode tokens and explain contrast checks.",
  ],
  [
    "Make this responsive",
    "Specify and implement phone, tablet and desktop behavior.",
  ],
  [
    "AI Studio prompt",
    "Generate a detailed Google AI Studio prompt for this original concept.",
  ],
  [
    "Codex prompt",
    "Generate a repository-aware Codex implementation prompt for this original concept.",
  ],
].map(([label, prompt]) => ({ label, prompt, intent: "design" }));
export function DesignLibrary({ projectTitle }: { projectTitle?: string }) {
  const params = new URLSearchParams(location.search),
    workspace = useDesignWorkspace(),
    { state, pending, loading, error, update, user } = workspace;
  const [view, setView] = useState<
      "gallery" | "learn" | "challenges" | "saved"
    >("gallery"),
    [query, setQuery] = useState(params.get("dq") || ""),
    [dimension, setDimension] = useState(params.get("dimension") || "All"),
    [category, setCategory] = useState("All"),
    [difficulty, setDifficulty] = useState("All"),
    [technology, setTechnology] = useState("All"),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<DesignConcept | null>(
      () => designConcepts.find((d) => d.id === params.get("design")) || null,
    ),
    [ai, setAI] = useState(false),
    [aiPrompt, setAIPrompt] = useState(""),
    [promptTool, setPromptTool] = useState("Codex"),
    [promptOpen, setPromptOpen] = useState(false),
    [notice, setNotice] = useState(""),
    [collectionName, setCollectionName] = useState(""),
    [collection, setCollection] = useState("All"),
    [activeLesson, setActiveLesson] = useState(
      params.get("designLesson") || "",
    ),
    [activeChallenge, setActiveChallenge] = useState(
      params.get("designChallenge") || "",
    );
  const titleRef = useRef<HTMLHeadingElement>(null),
    progress = designProgress(state);
  useEffect(() => {
    if (activeLesson) setView("learn");
    if (activeChallenge) setView("challenges");
  }, []);
  useEffect(() => {
    const apply = () => {
      const p = new URLSearchParams(location.search),
        target = storage.getItem("devmentor_design_target");
      if (target) storage.removeItem("devmentor_design_target");
      const [kind, id] = (target || "").split(":");
      setSelected(
        designConcepts.find(
          (d) => d.id === (kind === "design" ? id : p.get("design")),
        ) || null,
      );
      if (kind === "lesson" || p.get("designLesson")) {
        setActiveLesson(id || p.get("designLesson") || "");
        setView("learn");
      }
      if (kind === "challenge" || p.get("designChallenge")) {
        setActiveChallenge(id || p.get("designChallenge") || "");
        setView("challenges");
      }
    };
    apply();
    const listener = (e: Event) => {
      if ((e as CustomEvent).detail?.screen === "uiux_planner") apply();
    };
    window.addEventListener("popstate", apply);
    window.addEventListener("devmentor-content-target", listener);
    return () => {
      window.removeEventListener("popstate", apply);
      window.removeEventListener("devmentor-content-target", listener);
    };
  }, []);
  useEffect(() => {
    setPage(1);
  }, [query, dimension, category, difficulty, technology, collection, view]);
  useEffect(() => {
    if (selected) titleRef.current?.focus({ preventScroll: true });
    setNotice("");
  }, [selected?.id]);
  const filtered = useMemo(
    () =>
      filterDesigns(query, dimension, category, difficulty, technology).filter(
        (d) =>
          view !== "saved" ||
          (collection === "All"
            ? state.savedDesigns.includes(d.id) ||
              state.favoriteDesigns.includes(d.id)
            : state.collections
                .find((c) => c.id === collection)
                ?.designIds.includes(d.id)),
      ),
    [
      query,
      dimension,
      category,
      difficulty,
      technology,
      view,
      state,
      collection,
    ],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)),
    safePage = Math.min(page, pages),
    visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  function open(
    d: DesignConcept,
    intent: "detail" | "prompt" | "similar" | "ai" = "detail",
  ) {
    setAI(intent === "similar" || intent === "ai");
    setAIPrompt(
      intent === "similar"
        ? "Generate an original UI inspired by this concept. Explain the implementation and accessibility choices."
        : "",
    );
    setPromptOpen(intent === "prompt");
    setSelected(d);
    const url = new URL(location.href);
    url.searchParams.set("design", d.id);
    history.pushState(history.state, "", url);
  }
  function back() {
    setSelected(null);
    const url = new URL(location.href);
    url.searchParams.delete("design");
    history.replaceState(history.state, "", url);
  }
  const status = (
    <>
      {error && (
        <p className="studio-error" role="alert">
          {error}
        </p>
      )}
      {pending && <p role="status">Saving to your account…</p>}
      {notice && (
        <p className="studio-status" role="status">
          {notice}
        </p>
      )}
    </>
  );
  if (selected) {
    const d = selected;
    return (
      <div className="learning-studio design-library">
        <button type="button" onClick={back}>
          ← Back to design library
        </button>
        <header className="studio-panel">
          <span className="studio-kicker">
            {d.dimension} · {d.category} · {d.difficulty}
          </span>
          <h1 ref={titleRef} tabIndex={-1}>
            {d.title}
          </h1>
          <p>{d.description}</p>
          <p className="studio-note">
            {d.source} {d.license} ·{" "}
            <a href={d.licenseUrl} target="_blank" rel="noreferrer">
              License
            </a>
          </p>
        </header>
        {status}
        <DesignPreview design={d} large />
        <div className="studio-actions">
          <button
            disabled={pending || loading}
            type="button"
            aria-pressed={state.savedDesigns.includes(d.id)}
            onClick={() => void update({ type: "save", id: d.id })}
          >
            {state.savedDesigns.includes(d.id) ? "Saved" : "Save design"}
          </button>
          <button
            type="button"
            disabled={pending || loading}
            aria-pressed={state.favoriteDesigns.includes(d.id)}
            onClick={() => void update({ type: "favorite", id: d.id })}
          >
            {state.favoriteDesigns.includes(d.id) ? "Favorited" : "Favorite"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPromptOpen(true);
              setNotice(
                "The selected concept is ready as a project-aware inspiration prompt below.",
              );
            }}
          >
            Use Inspiration
          </button>
          <button
            type="button"
            onClick={() => {
              setAI(true);
              setAIPrompt(
                "Generate an original UI inspired by this selected structure, without copying any external design. Explain implementation steps for my project.",
              );
            }}
          >
            Generate Similar UI
          </button>
          <button
            type="button"
            onClick={() => {
              setAI(true);
              setAIPrompt("");
            }}
          >
            Ask AI
          </button>
          <button type="button" onClick={() => setPromptOpen(!promptOpen)}>
            Generate Prompt
          </button>
        </div>
        <section className="studio-grid two">
          <article className="studio-panel">
            <h2>Layout & information hierarchy</h2>
            <p>{d.pattern.hierarchy}</p>
            <ol>
              {d.pattern.regions.map((r, i) => (
                <li key={r}>
                  {r} · {d.domain.entities[i % d.domain.entities.length]}
                </li>
              ))}
            </ol>
            <h3>Interaction</h3>
            <p>{d.pattern.interaction}</p>
            <h3>Components & data</h3>
            <ul>
              {d.components.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
            <p>{d.domain.data.join(" · ")}</p>
          </article>
          <article className="studio-panel">
            <h2>Visual system</h2>
            <p>{d.pattern.typography}</p>
            <div className="design-swatches">
              {d.pattern.colors.map((c) => (
                <div key={c}>
                  <i style={{ background: c }} />
                  <code>{c}</code>
                </div>
              ))}
            </div>
            <h3>Spacing</h3>
            <p>{d.pattern.spacing}</p>
            <h3>Motion</h3>
            <p>{d.animationType}</p>
            <p>
              Disable nonessential transforms under prefers-reduced-motion.
              Provide a flat, readable fallback.
            </p>
          </article>
        </section>
        <section className="studio-panel">
          <h2>Responsive behavior & accessibility</h2>
          <p>{d.domain.mobile}</p>
          <ul>
            <li>
              Desktop: separate the main task from relevant context; keep a
              bounded reading width.
            </li>
            <li>
              Tablet: preserve control labels and touch targets before adding
              columns.
            </li>
            <li>
              Mobile: use a single focused workflow; avoid page-wide horizontal
              scrolling.
            </li>
            <li>
              Use semantic buttons, visible focus, associated labels and text
              equivalents for every visual status.
            </li>
            <li>
              Verify contrast; the palette is a proposal, not a contrast
              certification.
            </li>
          </ul>
          <h3>Required states</h3>
          <p>{d.domain.states.join(" · ")}</p>
        </section>
        <section className="studio-panel">
          <h2>Implementation ideas</h2>
          <p>Recommended options: {d.technologies.join(" · ")}.</p>
          <details>
            <summary>HTML/CSS structure</summary>
            <pre>{`<main aria-labelledby="page-title">\n  <header><h1 id="page-title">${d.domain.name}</h1></header>\n${d.pattern.regions.map((r, i) => `  <section aria-labelledby="region-${i}">\n    <h2 id="region-${i}">${r}</h2>\n  </section>`).join("\n")}\n</main>\n\n.workspace { display: grid; gap: clamp(16px, 2vw, 28px); }\n@media (max-width: 767px) { .workspace { grid-template-columns: 1fr; } }`}</pre>
          </details>
          <details>
            <summary>React & Tailwind suggestions</summary>
            <p>
              Split {d.pattern.regions.join(", ")} into components with typed
              data and action callbacks. Reuse existing form, dialog and
              navigation primitives. Start with <code>grid gap-4 md:gap-6</code>
              ; add columns only when the content fits. Use theme tokens rather
              than fixed foreground assumptions.
            </p>
            <p>
              For {d.dimension === "2D" ? "this flat layout" : "depth"}, keep
              important text outside decorative transforms. Load optional WebGL
              only after an explicit interaction and retain a CSS/SVG fallback.
            </p>
          </details>
        </section>
        <section className="studio-panel">
          <h2>Add to a collection</h2>
          {state.collections.length ? (
            <label className="studio-field">
              Collection
              <select
                aria-label="Collection"
                value=""
                disabled={pending}
                onChange={(e) => {
                  if (e.target.value)
                    void update({
                      type: "collect",
                      collectionId: e.target.value,
                      id: d.id,
                    });
                }}
              >
                <option value="">Choose a collection…</option>
                {state.collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.designIds.includes(d.id)
                      ? " · remove from collection"
                      : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>Create a collection in Saved & Collections first.</p>
          )}
        </section>
        {promptOpen && (
          <section className="studio-panel">
            <h2>AI generation prompt</h2>
            <label className="studio-field">
              Target tool
              <select
                aria-label="Target tool"
                value={promptTool}
                onChange={(e) => setPromptTool(e.target.value)}
              >
                {[
                  "Codex",
                  "Gemini",
                  "Google AI Studio",
                  "Cursor",
                  "Claude",
                  "Frontend coding assistant",
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <pre>
              {designPrompt(
                d,
                promptTool,
                projectTitle || "the existing application",
              )}
            </pre>
            <button
              type="button"
              onClick={async () =>
                setNotice(
                  (await copyTextSafely(
                    designPrompt(d, promptTool, projectTitle),
                  ))
                    ? "Design prompt copied."
                    : "Clipboard unavailable. Select the prompt and copy it manually.",
                )
              }
            >
              Copy design prompt
            </button>
          </section>
        )}
        {ai && (
          <ContextualTutor
            scope={`design:${d.id}`}
            title="Design AI assistant"
            actions={aiActions}
            initialPrompt={aiPrompt}
            context={{
              selectedDesign: d,
              projectTitle,
              prompt: designPrompt(d, promptTool, projectTitle),
            }}
            onClose={() => setAI(false)}
          />
        )}
      </div>
    );
  }
  return (
    <div className="learning-studio design-library">
      <header className="studio-panel studio-hero">
        <span className="studio-kicker">
          ORIGINAL IDEAS · PRACTICAL DESIGN LEARNING
        </span>
        <h1>UI/UX Design Library</h1>
        <p>
          Explore {designConcepts.length} original schematic concepts. Learn the
          decisions behind them, practice the workflow, then generate a
          project-aware implementation prompt.
        </p>
        <div className="studio-stats">
          {[
            [
              designConcepts.filter((d) => d.dimension === "2D").length,
              "2D concepts",
            ],
            [
              designConcepts.filter((d) => d.dimension === "3D").length,
              "3D concepts",
            ],
            [
              designConcepts.filter((d) => d.dimension === "Futuristic").length,
              "Futuristic concepts",
            ],
            [progress.savedDesigns, "Saved"],
            [progress.designLevel, "Design level"],
            [progress.designStreak, "Learning streak"],
          ].map(([n, label]) => (
            <div key={label}>
              <strong>{n}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <p className="studio-note">
          Concepts combine 26 distinct domain workflows with 20 layout and
          interaction structures. Previews are lightweight original schematics,
          not screenshots of a finished app or imported premium files.
        </p>
      </header>
      {status}
      <nav className="studio-actions" aria-label="Design library views">
        {(
          [
            ["gallery", "Explore designs"],
            ["learn", "Learn UI/UX"],
            ["challenges", "Design challenges"],
            ["saved", "Saved & Collections"],
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
          >
            {label}
          </button>
        ))}
      </nav>
      {(view === "gallery" || view === "saved") && (
        <>
          {view === "saved" && (
            <section className="studio-panel">
              <h2>Your saved inspiration</h2>
              <form
                className="studio-actions"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (collectionName.trim()) {
                    void update({
                      type: "collection",
                      id: crypto.randomUUID(),
                      name: collectionName,
                    });
                    setCollectionName("");
                  }
                }}
              >
                <label className="studio-field">
                  New collection name
                  <input
                    value={collectionName}
                    onChange={(e) => setCollectionName(e.target.value)}
                    maxLength={80}
                    placeholder="My Landing Pages"
                  />
                </label>
                <button
                  type="submit"
                  disabled={
                    pending ||
                    loading ||
                    !collectionName.trim() ||
                    state.collections.length >= 20
                  }
                >
                  Create collection
                </button>
              </form>
              <label className="studio-field">
                Show collection
                <select
                  aria-label="Show collection"
                  value={collection}
                  onChange={(e) => setCollection(e.target.value)}
                >
                  <option value="All">All saved and favorite designs</option>
                  {state.collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.designIds.length}
                    </option>
                  ))}
                </select>
              </label>
            </section>
          )}
          <section
            className="studio-panel design-filters"
            aria-label="Design filters"
          >
            <label className="studio-field">
              Search designs
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="3D AI dashboard, glassmorphism login…"
              />
            </label>
            <label className="studio-field">
              Dimension
              <select
                aria-label="Dimension"
                value={dimension}
                onChange={(e) => setDimension(e.target.value)}
              >
                {["All", "2D", "3D", "Futuristic"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="studio-field">
              Category / style
              <select
                aria-label="Category / style"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option>All</option>
                {designCategories.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="studio-field">
              Difficulty
              <select
                aria-label="Difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                {["All", "Easy", "Medium", "Hard"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="studio-field">
              Technology
              <select
                aria-label="Technology"
                value={technology}
                onChange={(e) => setTechnology(e.target.value)}
              >
                {[
                  "All",
                  "React",
                  "CSS Grid",
                  "Tailwind CSS",
                  "CSS transforms",
                  "Three.js",
                  "React Three Fiber",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </section>
          <p role="status">
            {filtered.length} concepts · showing at most {PAGE_SIZE} previews
            per page
          </p>
          <div className="studio-grid design-grid">
            {visible.map((d) => (
              <article className="studio-panel design-card" key={d.id}>
                <button
                  type="button"
                  className="design-preview-button"
                  onClick={() => open(d)}
                  aria-label={`Preview ${d.title}`}
                >
                  <DesignPreview design={d} />
                </button>
                <span className="studio-kicker">
                  {d.dimension} · {d.category} · {d.difficulty}
                </span>
                <h2>{d.title}</h2>
                <p>{d.description}</p>
                <p className="studio-note">
                  {d.style} · Responsive · Dark mode supported
                  <br />
                  {d.technologies.join(" · ")}
                </p>
                <details>
                  <summary>Motion & license</summary>
                  <p>{d.animationType}</p>
                  <p>{d.license} · original concept</p>
                </details>
                <div className="studio-actions">
                  <button type="button" onClick={() => open(d)}>
                    View Details
                  </button>
                  <button type="button" onClick={() => open(d, "prompt")}>
                    Use Inspiration
                  </button>
                  <button type="button" onClick={() => open(d, "similar")}>
                    Generate Similar UI
                  </button>
                  <button type="button" onClick={() => open(d, "ai")}>
                    Ask AI
                  </button>
                  <button
                    type="button"
                    disabled={pending || loading}
                    aria-pressed={state.savedDesigns.includes(d.id)}
                    onClick={() => void update({ type: "save", id: d.id })}
                  >
                    {state.savedDesigns.includes(d.id) ? "Saved" : "Save"}
                  </button>
                  <button
                    type="button"
                    disabled={pending || loading}
                    aria-pressed={state.favoriteDesigns.includes(d.id)}
                    onClick={() => void update({ type: "favorite", id: d.id })}
                  >
                    {state.favoriteDesigns.includes(d.id)
                      ? "Favorited"
                      : "Favorite"}
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!visible.length && (
            <p className="studio-empty">
              No concepts match. Clear a filter, or save an original concept to
              start your collection.
            </p>
          )}
          <div className="studio-actions">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous designs
            </button>
            <span>
              Page {safePage} / {pages}
            </span>
            <button
              type="button"
              disabled={safePage >= pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next designs
            </button>
          </div>
        </>
      )}
      {view === "learn" && (
        <div className="studio-grid two">
          {designLessons
            .filter((l) => !activeLesson || l.id === activeLesson)
            .map((l) => (
              <article className="studio-panel" key={l.id}>
                <span className="studio-kicker">DESIGN LESSON</span>
                <h2>{l.title}</h2>
                <p>{l.concept}</p>
                <h3>Why it matters</h3>
                <p>{l.why}</p>
                <h3>Example</h3>
                <p>{l.example}</p>
                <h3>Try it yourself</h3>
                <p>{l.exercise}</p>
                <details>
                  <summary>Acceptance checks</summary>
                  <ul>
                    {l.acceptance.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </details>
                <button
                  type="button"
                  disabled={pending || loading}
                  onClick={() =>
                    void update({
                      type: "lesson",
                      id: l.id,
                      completed: !state.designLessonsCompleted.includes(l.id),
                    })
                  }
                >
                  {state.designLessonsCompleted.includes(l.id)
                    ? "Reopen design lesson"
                    : "Mark design lesson complete"}
                </button>
              </article>
            ))}
          {activeLesson && (
            <button type="button" onClick={() => setActiveLesson("")}>
              Show all design lessons
            </button>
          )}
        </div>
      )}
      {view === "challenges" && (
        <>
          <p className="studio-note">
            Completion is self-reported after the acceptance checks; it is not
            an automated design evaluation.
          </p>
          <div className="studio-grid two">
            {designChallenges
              .filter((c) => !activeChallenge || c.id === activeChallenge)
              .map((c) => (
                <article className="studio-panel" key={c.id}>
                  <span className="studio-kicker">
                    {c.difficulty} · {c.topic}
                  </span>
                  <h2>{c.title}</h2>
                  <p>{c.brief}</p>
                  <h3>Deliverables</h3>
                  <ul>
                    {c.deliverables.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                  <details>
                    <summary>Verify your design</summary>
                    <ul>
                      {c.acceptance.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </details>
                  <button
                    type="button"
                    disabled={pending || loading}
                    onClick={() =>
                      void update({
                        type: "challenge",
                        id: c.id,
                        completed: !state.designChallengesCompleted.includes(
                          c.id,
                        ),
                      })
                    }
                  >
                    {state.designChallengesCompleted.includes(c.id)
                      ? "Reopen challenge"
                      : "Mark challenge complete"}
                  </button>
                </article>
              ))}
          </div>
          {activeChallenge && (
            <button type="button" onClick={() => setActiveChallenge("")}>
              Show all challenges
            </button>
          )}
        </>
      )}
      <details className="studio-panel">
        <summary>Sources & Attribution</summary>
        <p>
          All gallery schematics, descriptions and challenges are original
          DevMentor concepts under CC BY 4.0. No paid templates, copyrighted
          screenshots or PDFs are imported. External resources retain their own
          permissions.
        </p>
        {learningResources
          .filter((r) => r.language === "UI/UX" || r.usage === "original")
          .map((r) => (
            <p key={r.resourceTitle}>
              <a href={r.sourceUrl} rel="noreferrer" target="_blank">
                {r.resourceTitle}
              </a>{" "}
              — {r.author}
              <br />
              <a href={r.licenseUrl} rel="noreferrer" target="_blank">
                {r.license}
              </a>
            </p>
          ))}
      </details>
    </div>
  );
}
