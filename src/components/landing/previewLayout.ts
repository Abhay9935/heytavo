import { portfolio } from './tourContent';

export const previewColors = {
  backdrop: '#0d0d17', sidebar: '#10101a', panel: '#1a1929',
  line: '#313049', ink: '#f9f9ff', secondary: '#d9d8f3', muted: '#bfbccc',
  blue: '#c3b3ff', blueFill: '#312950', green: '#7dd5c6',
  navInk: '#f2f6ff', navMuted: '#b6b4cd', navActive: '#392f64', navLine: '#28283d',
};

type Rect = { kind: 'box'; x: number; y: number; width: number; height: number; fill: string; radius?: number; stroke?: string };
type Label = { kind: 'text'; x: number; y: number; value: string; size: number; color: string; weight: number; mono: boolean };
type Element = Rect | Label;

export function workspaceLayout(aspect: number) {
  const width = 1000;
  const height = width / aspect;
  const narrow = aspect < 1.08;
  const c = previewColors;
  const elements: Element[] = [];
  const box = (x: number, y: number, w: number, h: number, fill: string, radius = 0, stroke?: string) =>
    elements.push({ kind: 'box', x, y, width: w, height: h, fill, radius, stroke });
  const label = (x: number, y: number, value: string, size: number, color = c.ink, weight = 500, mono = false) =>
    elements.push({ kind: 'text', x, y, value, size, color, weight, mono });

  const top = narrow ? 132 : 61;
  const rail = narrow ? 0 : 214;
  const x = narrow ? 56 : 256;
  const layoutHeight = Math.max(height, narrow ? 1110 : 548);
  const y = narrow ? Math.min(layoutHeight * .19, 410) : Math.min(layoutHeight * .20, 142);
  const wide = width - x - (narrow ? 56 : 42);
  box(0, 0, width, layoutHeight, c.backdrop);
  box(0, 0, width, top, c.sidebar);
  box(0, top - 1, width, 1, c.navLine);
  box(narrow ? 54 : 25, narrow ? 44 : 17, narrow ? 44 : 26, narrow ? 44 : 26, c.blueFill, 7, c.line);
  label(narrow ? 63 : 30, narrow ? 51 : 20, 'T', narrow ? 30 : 16, '#7ca4ff', 800);
  label(narrow ? 119 : 62, narrow ? 45 : 21, 'HeyTavo', narrow ? 34 : 17, c.navInk, 700);
  label(narrow ? 745 : 863, narrow ? 54 : 23, 'DEMO PROJECT', narrow ? 23 : 11, c.navMuted, 600, true);
  if (!narrow) {
    box(0, top, rail, layoutHeight - top, c.sidebar);
    box(rail - 1, top, 1, layoutHeight - top, c.navLine);
    label(25, y, 'WORKSPACE', 10, c.navMuted, 600, true);
    const links = ['Dashboard', 'Workspaces', 'Blueprints', 'HeyTavo', 'Roadmap', 'Deploy'];
    links.forEach((link, i) => {
      const row = y + 23 + i * 37;
      if (i === 2) box(16, row - 7, 178, 33, c.navActive, 6);
      label(26, row, i === 2 ? '◆' : '◇', 12, i === 2 ? c.navInk : c.navMuted);
      label(47, row, link, 13, i === 2 ? c.navInk : c.navMuted, i === 2 ? 700 : 500);
    });
  }
  label(x, y, 'WORKSPACES  /  BLUEPRINTS', narrow ? 24 : 11, c.blue, 600, true);
  label(x, y + (narrow ? 54 : 26), portfolio.name, narrow ? 82 : 49, c.ink, 800);
  label(x, y + (narrow ? 159 : 92), 'Portfolio website  ·  Project blueprint', narrow ? 29 : 15, c.secondary);

  const stepY = y + (narrow ? 248 : 136);
  box(x, stepY, wide, narrow ? 266 : 112, c.panel, narrow ? 28 : 14, c.line);
  box(x + (narrow ? 33 : 20), stepY + (narrow ? 34 : 19), narrow ? 208 : 111, narrow ? 42 : 23, c.blueFill, 6);
  label(x + (narrow ? 46 : 29), stepY + (narrow ? 44 : 24), 'SELECTED STEP', narrow ? 21 : 11, c.blue, 650, true);
  label(x + (narrow ? 33 : 20), stepY + (narrow ? 99 : 50), portfolio.step, narrow ? 49 : 22, c.ink, 750);
  if (narrow) {
    label(x + 33, stepY + 167, 'Publish selected work, case studies,', 28, c.secondary);
    label(x + 33, stepY + 207, 'and a direct way to get in touch.', 28, c.secondary);
  } else {
    label(x + 20, stepY + 83, portfolio.summary, 13, c.secondary);
  }
  const tasksY = stepY + (narrow ? 318 : 137);
  const headings = narrow ? 33 : 15;
  label(x, tasksY, 'Implementation plan', headings, c.ink, 700);
  const step = narrow ? 91 : Math.min(47, Math.max(30, (layoutHeight - tasksY - 30) / 3));
  portfolio.tasks.forEach((task, i) => {
    const row = tasksY + (narrow ? 62 : 28) + i * step;
    box(x, row, wide, step - (narrow ? 12 : 6), c.panel, narrow ? 14 : 7, c.line);
    label(x + (narrow ? 23 : 11), row + (narrow ? 21 : 6), ['✓', '02', '03'][i], narrow ? 29 : 13, i ? c.muted : c.green, 600, true);
    label(x + (narrow ? 87 : 41), row + (narrow ? 18 : 6), task, narrow ? 31 : 13, c.ink, 600);
  });
  const scale = height / layoutHeight;
  if (scale === 1) return { width, height, elements };
  return {
    width, height,
    elements: elements.map((item) => item.kind === 'box' ?
      { ...item, y: item.y * scale, height: item.height * scale } :
      { ...item, y: item.y * scale, size: item.size * scale }),
  };
}
