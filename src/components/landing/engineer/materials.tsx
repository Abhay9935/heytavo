import { createContext, useContext } from 'react';
import {
  CanvasTexture, DataTexture, EquirectangularReflectionMapping, FloatType, LinearFilter,
  MeshPhysicalMaterial, MeshStandardMaterial, RGBAFormat, SphereGeometry, SRGBColorSpace,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { roundedBoxCorner } from './studioLayout';
import { createDisplayGeometry } from './displayGeometry';

const standard = (color: string, metalness: number, roughness: number) => new MeshStandardMaterial({ color, metalness, roughness });
const lit = (color: string, intensity: number) => new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: .4 });

// The visor and lacquered shells pick up these studio softboxes without lighting
// the rest of the scene or downloading an environment map.
function createReflections() {
  const width = 128;
  const height = 64;
  const pixels = new Float32Array(width * height * 4);
  const lights = [
    { u: .23, v: .30, width: .062, height: .14, color: [3.4, 2.48, 1.57] },
    { u: .68, v: .23, width: .062, height: .105, color: [1.10, .91, 1.42] },
    { u: .93, v: .43, width: .044, height: .17, color: [.63, .25, 1.51] },
  ];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const floor = y / height < .48 ? .026 : .074;
      pixels.set([floor * 1.20, floor, floor * .82, 1], i);
      for (const light of lights) {
        const dx = Math.abs(x / width - light.u);
        const u = Math.min(dx, 1 - dx) / light.width;
        const v = Math.abs(y / height - light.v) / light.height;
        const brightness = Math.exp(-(u ** 4 + v ** 4));
        light.color.forEach((channel, c) => { pixels[i + c] += channel * brightness; });
      }
    }
  }
  const texture = new DataTexture(pixels, width, height, RGBAFormat, FloatType);
  texture.mapping = EquirectangularReflectionMapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function createWalnut() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#876d53';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let row = 0; row < 290; row++) {
      const variation = Math.sin(row * 21.43) * .5 + .5;
      ctx.lineWidth = .25 + variation * 1.1;
      ctx.strokeStyle = row % 4 === 0 ? `rgba(224,201,159,${.12 + variation * .22})` :
        `rgba(72,49,35,${.08 + variation * .27})`;
      ctx.beginPath();
      const base = row * 1.35;
      for (let x = 0; x <= canvas.width; x += 8) {
        const wave = Math.sin(x * .011 + row * .053) * (3.2 + variation * 2.9);
        const ripple = Math.sin(x * .023 + row * .109) * 1.4;
        if (!x) ctx.moveTo(x, base + wave + ripple);
        else ctx.lineTo(x, base + wave + ripple);
      }
      ctx.stroke();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createSurface() {
  const reflections = createReflections();
  const walnut = createWalnut();
  return {
    rounded: new RoundedBoxGeometry(1, 1, 1, 3, roundedBoxCorner),
    display: createDisplayGeometry(),
    smooth: new SphereGeometry(1, 32, 24),
    reflections,
    walnut,
    robot: new MeshPhysicalMaterial({
      color: '#e3d4be', metalness: .18, roughness: .30, clearcoat: .46, clearcoatRoughness: .23,
      envMap: reflections, envMapIntensity: .83,
    }),
    visor: new MeshPhysicalMaterial({
      color: '#120f1b', metalness: .53, roughness: .16, clearcoat: .90, clearcoatRoughness: .12,
      envMap: reflections, envMapIntensity: .91,
    }),
    alloy: new MeshStandardMaterial({
      color: '#65594f', metalness: .76, roughness: .34, envMap: reflections, envMapIntensity: .74,
    }),
    joint: standard('#2a2524', .42, .38),
    seal: standard('#100e13', .12, .57),
    cream: standard('#ede4ce', .1, .42),
    metal: standard('#666773', .58, .30),
    rubber: standard('#22222a', .05, .54),
    black: standard('#17151b', .15, .57),
    key: standard('#ffffff', .12, .55),
    graphite: standard('#38343a', .34, .37),
    wood: new MeshStandardMaterial({ map: walnut, color: '#aa9078', metalness: .07, roughness: .39 }),
    wall: standard('#271e22', .03, .87),
    dark: standard('#171214', .02, .89),
    brass: standard('#af8458', .58, .31),
    leaf: standard('#3b4627', .06, .59),
    pot: standard('#554236', .04, .82),
    cyan: lit('#82e3e8', .65),
    lavender: lit('#9d70fb', .67),
    violetCore: lit('#944ff7', 1.55),
  };
}
export type Surface = ReturnType<typeof createSurface>;

export const BoxGeometryContext = createContext<RoundedBoxGeometry | null>(null);

export function Box({ at, size, material, castShadow, receiveShadow }: {
  at: [number, number, number];
  size: [number, number, number];
  material: MeshStandardMaterial;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const geometry = useContext(BoxGeometryContext);
  return <mesh geometry={geometry ?? undefined} material={material} position={at} scale={size} castShadow={castShadow} receiveShadow={receiveShadow} />;
}
