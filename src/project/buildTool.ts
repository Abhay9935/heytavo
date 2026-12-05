export const buildTools = ['Cursor', 'Claude Code', 'Codex', 'Lovable', 'Bolt', 'ChatGPT'] as const;
export type BuildToolName = typeof buildTools[number];
export type BuildContext = 'existing' | 'new' | 'unknown';
export interface BuildTool {
  name: string;
  context: BuildContext;
}

export function isBuildTool(value: unknown): value is BuildTool {
  if (!value || typeof value !== 'object') return false;
  const tool = value as BuildTool;
  return typeof tool.name === 'string' && Boolean(tool.name.trim()) && tool.name.length <= 60
    && ['existing', 'new', 'unknown'].includes(tool.context);
}

export function mentionedTool(text: string): BuildToolName | undefined {
  const name = text.match(/\b(?:I(?:'ll| will| plan to| want to| use)|we(?:'ll| will| plan to| use)|build(?:ing)?|using|tool:)\s+(?:(?:use|using|with|in|this with)\s+)?(Claude Code|ChatGPT|Cursor|Codex|Lovable|Bolt)\b/i)?.[1];
  return buildTools.find((tool) => tool.toLowerCase() === name?.toLowerCase());
}

export function inferredBuildContext(text: string): BuildContext {
  if (/\b(?:no (?:code|repo(?:sitory)?|codebase)|new (?:repo(?:sitory)?|codebase)|from scratch|start fresh)\b/i.test(text)) return 'new';
  if (/\b(?:existing|current|already have (?:an? )?|our|my)\s*(?:repo(?:sitory)?|codebase|source code)\b/i.test(text)) return 'existing';
  return 'unknown';
}

export function recommendBuildTool(goal: string, experience: string, context: BuildContext) {
  const beginner = /beginner|non.coder|never coded|no.cod|little code/i.test(experience);
  if (context === 'existing') {
    return beginner
      ? { name: 'Cursor', reason: 'You have code to keep and want guidance while you edit. Cursor shows the changes beside your project files.' }
      : { name: 'Codex', reason: 'You have an existing codebase. Codex can inspect it, work in the right files, and run its checks.' };
  }
  if (beginner && /\b(?:app|website|site|portal|dashboard|store|booking|book a demo|schedule|portfolio)\b/i.test(goal)) {
    return { name: 'Lovable', reason: 'Your project has screens to work through and you’re getting started. Lovable lets you try those screens visually before wiring up integrations.' };
  }
  if (/\b(?:api|command.line|data pipeline|script|backend)\b/i.test(goal)) {
    return { name: 'Codex', reason: 'Your project needs code and runnable checks. Codex can create the files and run those checks as it builds.' };
  }
  return { name: 'ChatGPT', reason: 'You can work through the first feature with a small example, ask questions about it, and bring in your files when you’re ready.' };
}

export function toolInstructions({ name, context }: BuildTool): string {
  if (['Cursor', 'Claude Code', 'Codex'].includes(name)) {
    const workflow = context === 'existing'
      ? 'Inspect the existing repository, identify the relevant entry points, reuse its components and data contracts, and run its documented checks.'
      : context === 'new'
        ? 'Create a small runnable project with the agreed stack. Add the first workflow and its checks before building the remaining features.'
        : 'Inspect the working directory first. Reuse the existing stack and components if there is a repository. If it is empty, scaffold the first runnable workflow.';
    return `${workflow} ${name === 'Cursor' ? 'Work in Agent mode and summarize the changes for review in the editor.' : name === 'Claude Code' ? 'Read repository instructions such as CLAUDE.md and explain the implementation plan before editing.' : 'Read repository instructions such as AGENTS.md and report the exact checks you ran.'}`;
  }
  if (name === 'Lovable' || name === 'Bolt') {
    return `Build the workflow in ${name} from the screens and user actions below. Wire the navigation and demonstrate empty, loading, success, and error states. Identify each step that requires a real provider, saved data, or credentials. Label any sample data clearly and keep credentials out of the browser.`;
  }
  if (name === 'ChatGPT') return 'Start by outlining the first working feature and showing a small example. Ask for the relevant entry file, package manifest, or sample data if needed, then provide the complete changes and steps the client can run to verify them.';
  return 'Use this plain-text specification to plan and implement the first workflow. Ask for the relevant files or missing details before assuming an integration. Report the deliverable and how the client can check it.';
}
