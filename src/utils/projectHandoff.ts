import type { Project } from '../types/blueprint';
import type { NextActionRecommendation } from './projectIntelligence';

export function projectHandoff(project: Project, next: NextActionRecommendation) {
  const { overview, pages, roadmap } = project.blueprint;
  const stack = Object.entries(overview.recommendedStack).filter(([, value]) => value);
  const tasks = roadmap.flatMap(phase => phase.tasks);
  return [
    `# ${project.title}`,
    project.appIdea || overview.summary,
    overview.targetUser && `Audience — ${overview.targetUser}`,
    stack.length && '## Planned stack',
    ...stack.map(([key, value]) => `- ${key} — ${value}`),
    pages.length && '## Planned screens',
    ...pages.map(page => `- ${page.name} (${page.path}) — ${page.purpose}`),
    tasks.length && `## Roadmap · ${tasks.filter(task => task.completed).length} of ${tasks.length} marked complete`,
    ...tasks.map(task => `- [${task.completed ? 'x' : ' '}] ${task.title}`),
    '## Suggested next step',
    next.title,
    // Keep raw exception text from the error log out of a shareable document.
    next.source !== 'Error Center' && next.why,
    `Done when — ${next.definitionOfDone}`,
    `Verify — ${next.verify}`,
    'Check the current implementation before making changes. Treat the plan and task marks as context, and verify the result.',
  ].filter(Boolean).join('\n');
}

export function downloadMarkdown(content: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
