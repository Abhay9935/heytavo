import type {
  BuildTask,
  ProjectRequirements,
  ToolDecision,
  PageSpecification,
  ToolCategory,
} from "../types/projectRequirements";
import type { GuideStep } from "./implementationGuide";
export function designWorkflow(
  r: ProjectRequirements,
  decisions: ToolDecision[],
  pages: PageSpecification[],
): GuideStep[] {
  const tool = (category: ToolCategory, fallback = "Not required") =>
    decisions.find((d) => d.category === category)?.selected.name || fallback;
  const choice = (category: ToolCategory) =>
    decisions.find((d) => d.category === category);
  const primary = pages.find((p) => p.route != "/login") || pages[0];
  const firstAction =
    primary?.buttons[0]?.label || r.coreUserJourney[0]?.label || r.primaryGoal;
  const coding = tool("coding", "A repository-aware coding assistant");
  return [
    {
      title: "Define the visual direction",
      explanation: `Translate ${r.primaryGoal} into ${r.designPreferences.style}, ${r.designPreferences.theme} screens for ${r.targetUsers.join(", ")}.`,
      tool: tool("design"),
      helper: tool(
        "prototyping",
        "The selected design tool’s available AI features",
      ),
      output: "An approved moodboard and a short visual brief.",
      done: [
        "Audience, tone, theme and primary action are explicit.",
        "Check the chosen tool’s current AI plan and export support.",
      ],
    },
    {
      title: "Map the user flow",
      explanation: r.coreUserJourney
        .map((s) => `${s.label}: ${s.outcome}`)
        .join(" → "),
      tool: tool("design"),
      helper: coding,
      output: "A flow showing entry, decisions, recovery and completion.",
      done: [
        `The path to ${firstAction} is visible.`,
        r.authentication.required
          ? "Public and signed-in paths are separated."
          : "Visitors can reach the main action without an account.",
      ],
    },
    {
      title: "Create low-fidelity wireframes",
      explanation: `Place the essential content and primary action on ${pages.map((p) => p.name).join(", ")} before visual polish.`,
      tool: tool("design"),
      helper: tool("prototyping", "manual wireframes"),
      output: `${pages.length} page wireframes with real content hierarchy.`,
      done: [
        "No essential page or action is missing.",
        "Include a first-use empty state.",
      ],
    },
    {
      title: "Create high-fidelity screens",
      explanation: `Apply ${r.designPreferences.style} to ${primary?.name || "the primary screen"} and test whether ${firstAction} is easy to find.`,
      tool: tool("design"),
      helper: tool("prototyping", "the selected coding assistant"),
      output:
        "Approved screen designs with readable content and meaningful CTAs.",
      done: [
        "Review using representative project content.",
        "Error and validation states fit the layout.",
      ],
    },
    {
      title: "Build the design system",
      explanation: `Create reusable ${r.designPreferences.navigation} navigation, controls and states using the saved project palette and fonts.`,
      tool: tool("design"),
      helper: coding,
      output: "Tokens and reusable components with explicit variants.",
      done: [
        "Buttons, inputs, cards and overlays share tokens.",
        "Loading, empty, error and disabled variants exist.",
      ],
    },
    {
      title: "Create responsive variants",
      explanation: r.platform.mobilePriority
        ? "Design the primary journey on phones first, then add useful desktop context."
        : "Preserve the primary action on phones and use desktop width for relevant context.",
      tool: tool("design"),
      helper: tool("prototyping", "the selected coding assistant"),
      output: "Phone, tablet and desktop layouts.",
      done: [
        "Check 360, 390, 430, 768, 1024, 1280, 1366, 1440 and 1920px.",
        "No horizontal page overflow or hidden controls.",
      ],
    },
    {
      title: "Prototype the interactions",
      explanation: `Connect ${firstAction} to its real success, failure and return paths. ${r.realtimeRequirements.length ? "Include " + r.realtimeRequirements.join(", ") + " without inventing live data." : ""}`,
      tool: tool("design"),
      helper: tool("prototyping", "manual clickable prototypes"),
      output: "A clickable primary journey with recovery paths.",
      done: [
        "A reviewer can complete the intended flow.",
        "Keyboard order and reduced motion are documented.",
      ],
    },
    {
      title: "Hand the design to frontend",
      explanation: `Map approved pages to ${tool("frontend")} files and data contracts. ${choice("design")?.selected.id === "framer-design" ? "If publishing the site in Framer, map CMS content and custom integration boundaries before exporting or rebuilding." : "Export tokens and assets; implement behavior in the existing repository."}`,
      tool: tool("design"),
      helper: coding,
      output: "An implementation brief, assets and acceptance checklist.",
      done: [
        "Every CTA names its handler and expected outcome.",
        "Frontend, auth and API assumptions match the approved stack.",
      ],
    },
  ];
}
export function designBuildTask(
  r: ProjectRequirements,
  decisions: ToolDecision[],
  pages: PageSpecification[],
  previous?: BuildTask,
): BuildTask {
  const steps = designWorkflow(r, decisions, pages);
  const files = [
    "docs/design/user-flow.md",
    "docs/design/screens/",
    "docs/design/tokens.json",
    "docs/design/handoff.md",
  ];
  return {
    id: "product_design",
    phase: "frontend",
    title: "Design the primary journey and responsive screens",
    goal: `Approve the experience for ${r.primaryGoal}.`,
    why: `${r.targetUsers.join(", ")} need a clear path through ${pages.map((p) => p.name).join(", ")} before implementation.`,
    prerequisites: ["Approved requirements and selected design direction"],
    whatYouBuild: steps.map((s) => s.output),
    filesToCreate: files,
    filesToModify: ["Reuse any existing design brief and tokens"],
    implementation: steps.map(
      (s) =>
        `${s.title}: ${s.explanation} Use ${s.tool}; AI helper: ${s.helper}. Output: ${s.output}`,
    ),
    dataFlow: r.coreUserJourney.map((s) => s.label),
    expectedResult: [
      "Approved wireframes, responsive screens, reusable tokens and a frontend handoff.",
    ],
    prompt: `Design ${r.idea} for ${r.targetUsers.join(", ")}. Goal: ${r.primaryGoal}. Approved features: ${r.mustHaveFeatures.map((f) => f.name).join(", ")}. Selected tools: ${decisions.map((d) => d.selected.name).join(", ")}. Pages and actions: ${JSON.stringify(pages)}. ${steps.map((s) => s.explanation).join(" ")}. Do not invent production behavior.`,
    tests: steps.flatMap((s) => s.done),
    commonMistakes: [
      "Starting visual polish before the main action and failure paths are clear.",
      "Treating a clickable prototype as a working backend.",
    ],
    troubleshooting: [
      {
        problem: "The design is hard to implement",
        fix: "Map each screen to the selected frontend and existing component responsibilities; review state and data contracts.",
      },
    ],
    definitionOfDone: steps.flatMap((s) => s.done),
    nextStep: "Implement the approved frontend journey.",
    example: pages
      .map(
        (p) => `${p.name} (${p.route}) → ${p.buttons[0]?.label || p.userGoal}`,
      )
      .join("\n"),
    completed: previous?.completed || false,
  };
}
