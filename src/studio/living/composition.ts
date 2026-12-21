import type { DraftFile } from '../files';
import { source } from './trace';

export const parts = ['index.html', 'styles.css', 'script.js'];
export const names = ['Minimal', 'Premium', 'Experimental'];
const themes = [
  ['#ffffff', '#14243b', '#234cc4', '8px', '1px solid #cad3e2'],
  ['#172438', '#f9f2e7', '#995015', '18px', '1px solid #b79f7f'],
  ['#e1ff55', '#16161d', '#5426a0', '0', '3px solid #16161d'],
];

export function generate(feature: string, kind: string, i: number): string[] {
  const title = feature.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const [background, ink, accent, radius, border] = themes[i];
  const layout = ['left', 'center', 'right'][i];
  const html = `<section class="studio-feature" aria-label="Interactive feature">
  ${i === 1 ? '<small>YOUR SPACE</small>' : ''}
  <h2>${title}</h2>
  <p role="status" aria-live="polite">Ready to try</p>
  <button type="button">${kind === 'Vote' ? 'Vote' : kind === 'Save' ? 'Save' : 'Complete task'}</button>
</section>`;
  const css = `.studio-feature { box-sizing:border-box; margin:1.5rem auto; padding:1.5rem; width:min(100%,30rem); font:16px/1.5 system-ui; text-align:${layout}; color:${ink}; background:${background}; border:${border}; border-radius:${radius}; }
.studio-feature h2 {color:inherit; font-size:${[22, 26, 30][i]}px; letter-spacing:-.03em; margin:0}
.studio-feature p {color:inherit}
.studio-feature button {padding:12px 18px; color:white; background:${accent}; border:0; border-radius:${radius}; cursor:pointer; font:600 15px system-ui}
.studio-feature button:focus-visible {outline:3px solid currentColor; outline-offset:-5px}`;
  const done = kind === 'Vote' ? 'Vote recorded' : kind === 'Save' ? 'Saved' : 'Task complete';
  const js = `(() => {
  const card = document.querySelector('.studio-feature');
  const control = card.querySelector('button');
  const output = card.querySelector('[role=status]');
  const original = control.textContent;
  let active = false;
  control.addEventListener('click', () => {
    active = !active;
    output.textContent = active ? '${done}' : 'Ready to try';
    control.setAttribute('aria-pressed', String(active));
    ${["control.textContent = active ? 'Undo' : original;", "control.textContent = active ? '✓ Undo' : original;\n    card.style.boxShadow = active ? '0 0 0 4px #d79642' : '';", "control.textContent = active ? '↩ Start over' : original;\n    card.querySelector('h2').style.textDecoration = active ? 'underline' : '';"][i]}
  });
})();`;
  return [html, css, js];
}

export function parseVariants(answer: string): string[][] {
  const items = JSON.parse(
    answer
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, ''),
  );
  if (
    !Array.isArray(items) ||
    items.length !== 3 ||
    !items.every(
      (item) =>
        Array.isArray(item) &&
        item.length === 3 &&
        item.every((s) => typeof s === 'string' && s.trim() && s.length <= 12000) &&
        !/<script\b/i.test(item[0]),
    ) ||
    new Set(items.map((x) => JSON.stringify(x))).size !== 3
  )
    throw Error('Invalid variants');
  return items;
}
export function compose(files: DraftFile[], variants: string[][], picks: number[], append: boolean) {
  const next = [...files];
  parts.forEach((name, i) => {
    const pos = next.findIndex((f) => f.name === name);
    const content = variants[picks[i]][i];
    const prior = source(files, name);
    const merged =
      append && prior
        ? i === 0 && /<\/body>/i.test(prior)
          ? prior.replace(/<\/body>/i, () => content + '\n</body>')
          : prior + '\n' + (i === 2 ? ';' : '') + content
        : content;
    next[pos === -1 ? next.length : pos] = {
      name,
      language: ['html', 'css', 'javascript'][i],
      content: merged,
    };
  });
  return next;
}
