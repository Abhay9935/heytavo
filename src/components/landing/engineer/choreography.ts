export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const range = (n: number, start: number, end: number) => clamp((n - start) / (end - start));
export const smooth = (n: number) => n * n * (3 - 2 * n);
export const ease = (n: number, start: number, end: number) => smooth(range(n, start, end));

export const buildFrame = (progress: number) => ({
  phase: progress < .10 ? 'desk' : progress < .33 ? 'title' : progress < .54 ? 'card' : progress < .95 ? 'blueprint' : 'workspace',
  title: range(progress, .11, .25),
  card: ease(progress, .34, .43),
  blueprint: progress >= .62,
  reach: ease(progress, .54, .60) * (1 - ease(progress, .65, .70)),
  click: ease(progress, .596, .612) * (1 - ease(progress, .62, .64)),
  handoff: ease(progress, .956, .986),
});
