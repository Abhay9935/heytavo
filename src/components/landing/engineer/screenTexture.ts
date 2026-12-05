import { previewColors, workspaceLayout } from '../previewLayout';
import { display } from './studioLayout';
import { portfolio } from '../tourContent';
import { buildFrame } from './choreography';

export function screenViewport(aspect: number) {
  const w = Math.min(display.width, display.height * aspect);
  return { w, h: w / aspect };
}

export function paintScreen(context: CanvasRenderingContext2D, progress: number, aspect: number) {
  const frame = buildFrame(progress);
  const { width, height } = context.canvas;
  context.clearRect(0, 0, width, height);
  context.save();
  if (frame.blueprint) {
    // The camera flies into this exact rectangle of the physical display.
    // Its aspect matches the viewport, which lets the live HTML take its place.
    const rect = screenViewport(aspect);
    const w = width * rect.w / display.width;
    const h = height * rect.h / display.height;
    context.fillStyle = previewColors.backdrop;
    context.fillRect(0, 0, width, height);
    context.translate((width - w) / 2, (height - h) / 2);
    const layout = workspaceLayout(aspect);
    context.scale(w / layout.width, h / layout.height);
    for (const item of layout.elements) {
      if (item.kind === 'box') {
        context.beginPath();
        context.roundRect(item.x, item.y, item.width, item.height, item.radius ?? 0);
        context.fillStyle = item.fill;
        context.fill();
        if (item.stroke) {
          context.strokeStyle = item.stroke;
          context.lineWidth = 1;
          context.stroke();
        }
      } else {
        context.font = `${item.weight} ${item.size}px "${item.mono ? 'JetBrains Mono Variable' : 'Plus Jakarta Sans Variable'}", ${item.mono ? 'monospace' : 'sans-serif'}`;
        context.textBaseline = 'alphabetic';
        const metrics = context.measureText(item.value);
        const baseline = (item.size * 1.2 + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
        context.fillStyle = item.color;
        context.fillText(item.value, item.x, item.y + baseline);
      }
    }
  } else {
    const scale = width / 1280;
    context.scale(scale, scale);
    const rect = (x: number, y: number, w: number, h: number, color: string, radius = 0) => {
      context.fillStyle = color;
      context.beginPath();
      context.roundRect(x, y, w, h, radius);
      context.fill();
    };
    const label = (value: string, x: number, y: number, size: number, color: string, weight = 500) => {
      context.fillStyle = color;
      context.font = `${weight} ${size}px "Plus Jakarta Sans Variable", sans-serif`;
      context.textBaseline = 'top';
      context.fillText(value, x, y);
    };
    rect(0, 0, 1280, 800, '#181726');
    rect(25, 96, 1230, 672, '#f0e9d9', 16);
    rect(25, 20, 1230, 56, '#2e2a40', 9);
    rect(45, 43, 10, 10, '#eaa59c', 5);
    rect(64, 43, 10, 10, '#dfba86', 5);
    rect(83, 43, 10, 10, '#a8dabb', 5);
    label('studio-north / index.html', 126, 36, 22, '#ddd5f5', 650);
    label('PORTFOLIO PREVIEW', 898, 36, 20, '#c2addb', 700);
    label(portfolio.name.toUpperCase(), 82, 144, 31, '#322b24', 800);
    label('WORK     ABOUT     CONTACT', 808, 151, 22, '#474035', 700);
    rect(81, 202, 1119, 2, '#bcb19f');
    const typed = portfolio.headline.slice(0, Math.floor(portfolio.headline.length * frame.title));
    label(typed || 'Untitled page', 81, 255, 89, typed ? '#26201c' : '#60564e', 800);
    if (frame.title < 1) {
      rect(88 + context.measureText(typed || 'Untitled page').width, 266, 5, 84, '#65568e');
    }
    label('Selected work', 86, 433, 31, '#3a342e', 700);
    if (!frame.card) {
      context.setLineDash([10, 11]);
      context.strokeStyle = '#b2a696';
      context.lineWidth = 3;
      context.strokeRect(86, 495, 1104, 200);
      context.setLineDash([]);
      label('Add a project', 126, 577, 28, '#62594d');
    } else {
      context.globalAlpha = frame.card;
      const offset = (1 - frame.card) * 44;
      rect(86, 489 + offset, 1104, 204, '#ded7c4', 13);
      rect(113, 511 + offset, 255, 160, '#394d40', 8);
      for (let i = 0; i < 5; i++) {
        context.beginPath();
        context.ellipse(236, 591 + offset, 56 + i * 12, 21 + i * 6, -.33, 0, Math.PI * 2);
        context.strokeStyle = '#9eaf89';
        context.lineWidth = 2;
        context.stroke();
      }
      label(portfolio.project, 415, 536 + offset, 45, '#282c26', 800);
      label(portfolio.description, 415, 600 + offset, 26, '#4e5148');
      context.globalAlpha = 1;
    }
  }
  context.restore();
}
