import { designDomains } from "./domains";
import { layoutPatterns } from "./patterns";
import type { DesignConcept } from "./types";
/** 26 domain workflows × 20 different layout/interaction structures = 520
 * independently inspectable original schematic concepts, not imported assets. */
export const designConcepts: DesignConcept[] = designDomains.flatMap((domain) =>
  layoutPatterns.map((pattern) => ({
    id: `${domain.id}--${pattern.id}`,
    title: `${domain.name} · ${pattern.name}`,
    category: domain.category,
    style: pattern.style,
    dimension: pattern.dimension,
    description: `${pattern.hierarchy} For ${domain.audience.toLowerCase()}, the workflow is: ${domain.goal.toLowerCase()}.`,
    difficulty: pattern.difficulty,
    bestFor: domain.goal,
    technologies:
      pattern.dimension === "2D"
        ? ["React", "CSS Grid", "Tailwind CSS"]
        : pattern.id === "canvas" ||
            pattern.id === "product-stage" ||
            pattern.id === "isometric"
          ? [
              "React",
              "CSS transforms",
              "Three.js (optional)",
              "React Three Fiber (optional)",
            ]
          : ["React", "CSS transforms", "Tailwind CSS"],
    tags: [
      domain.category,
      domain.id,
      ...([
        "ai-workspace",
        "research",
        "ide",
        "developer",
        "analytics",
      ].includes(domain.id)
        ? ["Dashboard", "AI"]
        : []),
      ...(["ai-workspace", "pricing", "landing", "projects"].includes(domain.id)
        ? ["SaaS"]
        : []),
      pattern.style,
      pattern.dimension,
      ...domain.entities,
      ...(domain.id === "spatial" ? ["AR/VR Concept"] : []),
      ...(pattern.dimension === "3D"
        ? ["3D UI Designs", "depth", "perspective"]
        : []),
      ...(pattern.dimension === "Futuristic"
        ? ["Futuristic UI", "AI", "holographic"]
        : []),
      "Web App",
      "Mobile App",
      "Desktop App",
      ...(pattern.colors[0].match(/^#[ef]/i) ? ["Light"] : ["Dark"]),
    ],
    responsive: true,
    darkModeSupported: true,
    animationType: pattern.animation,
    domain,
    pattern,
    components: [...pattern.regions, ...domain.entities],
    source:
      "Original DevMentor schematic concept; no third-party design file or image is redistributed.",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  })),
);
export const designCategories = [
  ...new Set(
    designConcepts.flatMap((d) => [
      d.category,
      d.style,
      d.dimension,
      ...d.tags.filter((t) =>
        [
          "Web App",
          "Mobile App",
          "Desktop App",
          "AR/VR Concept",
          "3D UI Designs",
        ].includes(t),
      ),
    ]),
  ),
].sort();
export function filterDesigns(
  query = "",
  dimension = "All",
  category = "All",
  difficulty = "All",
  technology = "All",
) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return designConcepts.filter(
    (d) =>
      words.every((word) =>
        `${d.title} ${d.description} ${d.tags.join(" ")} ${d.technologies.join(" ")}`
          .toLowerCase()
          .includes(word),
      ) &&
      (dimension === "All" || d.dimension === dimension) &&
      (category === "All" ||
        d.category === category ||
        d.style === category ||
        d.tags.includes(category)) &&
      (difficulty === "All" || d.difficulty === difficulty) &&
      (technology === "All" ||
        d.technologies.some((t) => t.includes(technology))),
  );
}
export function designPrompt(
  d: DesignConcept,
  target = "Codex",
  project = "the existing application",
) {
  return `Work in ${target} on ${project}. Inspect its existing components, routes, theme and data services before editing.\n\nORIGINAL INSPIRATION\n${d.title}\nPurpose: ${d.bestFor}\nAudience: ${d.domain.audience}\nStyle: ${d.style}; dimension: ${d.dimension}. This is a schematic concept, not a licensed third-party asset or a complete production template.\n\nLAYOUT & HIERARCHY\n${d.pattern.regions.map((region, i) => `${i + 1}. ${region} — ${d.domain.entities[i % d.domain.entities.length]}`).join("\n")}\n${d.pattern.hierarchy}\nComponents: ${d.components.join(", ")}\nActions: ${d.domain.actions.join("; ")}\nData contracts to confirm: ${d.domain.data.join("; ")}\n\nDESIGN SYSTEM\nColors: ${d.pattern.colors.join(", ")}. Check measured contrast and supply both light and dark theme tokens.\nTypography: ${d.pattern.typography}\nSpacing: ${d.pattern.spacing}\nInteraction: ${d.pattern.interaction}\nMotion: ${d.animationType}\n\nRESPONSIVENESS & ACCESSIBILITY\n${d.domain.mobile}\nUse semantic controls, visible focus, logical headings, keyboard alternatives and 44px touch targets. Respect prefers-reduced-motion; make depth and motion optional. Never put essential text on an unreadable rotated surface.\n\nSTATES & PERFORMANCE\nImplement: ${d.domain.states.join(", ")}. Show honest empty states and real failure recovery. Do not invent live metrics or completed operations. Lazy-load optional media/3D; start with a lightweight CSS/SVG fallback and provide a 2D accessible path. Avoid a heavy dependency solely for decoration.\n\nIMPLEMENTATION\nRecommended options: ${d.technologies.join(", ")}. Reuse existing data/auth boundaries. Build one verified workflow, then report changed files, responsive checks, keyboard tests and remaining limitations. Original concept attribution: DevMentor AI, CC BY 4.0 (${d.licenseUrl}).`;
}
