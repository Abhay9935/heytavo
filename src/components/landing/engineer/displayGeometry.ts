import { Shape, ShapeGeometry } from 'three';
import { display } from './studioLayout';

const halfWidth = display.width / 2;
const halfHeight = display.height / 2;
const centerX = halfWidth - display.cornerX;
const centerY = halfHeight - display.cornerY;

export function createDisplayGeometry() {
  const outline = new Shape();
  const { cornerX, cornerY } = display;
  outline.absellipse(centerX, centerY, cornerX, cornerY, 0, Math.PI / 2);
  outline.absellipse(-centerX, centerY, cornerX, cornerY, Math.PI / 2, Math.PI);
  outline.absellipse(-centerX, -centerY, cornerX, cornerY, Math.PI, 3 * Math.PI / 2);
  outline.absellipse(centerX, -centerY, cornerX, cornerY, 3 * Math.PI / 2, 2 * Math.PI);
  outline.closePath();

  const geometry = new ShapeGeometry(outline, 12);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < position.count; index++) {
    uv.setXY(index, position.getX(index) / display.width + .5, position.getY(index) / display.height + .5);
  }
  return geometry;
}

export function screenViewport(aspect: number) {
  const maxWidth = Math.min(halfWidth, halfHeight * aspect);
  const maxHeight = maxWidth / aspect;
  let low = 0;
  let high = 1;
  // Find the largest centered rectangle whose corners stay inside the curved aperture.
  for (let step = 0; step < 16; step++) {
    const scale = (low + high) / 2;
    const x = Math.max(0, maxWidth * scale - centerX) / display.cornerX;
    const y = Math.max(0, maxHeight * scale - centerY) / display.cornerY;
    if (x * x + y * y <= 1) low = scale;
    else high = scale;
  }
  return { w: maxWidth * low * 2, h: maxHeight * low * 2 };
}
