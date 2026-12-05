import { createContext, useContext } from 'react';
import { MeshStandardMaterial } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const standard = (color: string, metalness: number, roughness: number) => new MeshStandardMaterial({ color, metalness, roughness });
const lit = (color: string, intensity: number) => new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: .4 });

export function createSurface() {
  return {
    rounded: new RoundedBoxGeometry(1, 1, 1, 3, .16),
    robot: standard('#e9e3d5', .22, .31),
    cream: standard('#ede4ce', .1, .42),
    metal: standard('#666773', .58, .30),
    rubber: standard('#22222a', .05, .54),
    black: standard('#15151c', .15, .57),
    key: standard('#ffffff', .12, .55),
    graphite: standard('#36343e', .34, .37),
    wood: standard('#333139', .15, .49),
    wall: standard('#211a32', .12, .85),
    dark: standard('#15131c', .02, .89),
    brass: standard('#af8458', .58, .31),
    cyan: lit('#82e3e8', .65),
    lavender: lit('#9d70fb', .7),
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
