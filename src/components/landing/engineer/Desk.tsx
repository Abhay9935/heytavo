import { useLayoutEffect, useRef } from 'react';
import { Color, InstancedMesh, Matrix4, Object3D, type CanvasTexture, type Group } from 'three';
import { display } from '../previewLayout';
import { Box, type Surface } from './materials';

export type Point = [number, number, number];
export const deskY = .96;
export const keyboardY = deskY + .104;
export const keyPitch = .099;
export const keyOrigin = display.x - .685;

export function Desk({ surface }: { surface: Surface }) {
  const { wood, graphite, black, cream, brass, lavender, wall, dark } = surface;
  return <>
    <Box at={[0, -.06, 0]} size={[32, .1, 32]} material={dark} receiveShadow />
    <Box at={[0, 2.8, -3.4]} size={[24, 6.4, .15]} material={wall} receiveShadow />
    <Box at={[2.45, 2.25, -3.30]} size={[.025, 4.5, .07]} material={lavender} />
    <Box at={[2.60, 2.25, -3.32]} size={[.14, 4.5, .04]} material={black} />
    <Box at={[-2.33, 1.67, -3.30]} size={[2.2, 3.5, .09]} material={black} />
    <Box at={[-1.85, 1.67, -3.23]} size={[.024, 3.5, .025]} material={lavender} />
    <Box at={[0, deskY - .075, -.07]} size={[4.35, .15, 2.63]} material={wood} castShadow receiveShadow />
    <Box at={[0, deskY - .19, 1.115]} size={[4.2, .084, .12]} material={graphite} />
    {[-1.93, 1.93].map((x) => <group key={x}>
      <Box at={[x, .44, .87]} size={[.13, .88, .15]} material={graphite} />
      <Box at={[x, .44, -.99]} size={[.13, .88, .15]} material={graphite} />
      <Box at={[x, .16, -.06]} size={[.09, .07, 1.85]} material={black} />
    </group>)}
    <Box at={[.37, deskY + .013, .02]} size={[2.2, .023, 1.55]} material={black} receiveShadow />
    <group position={[1.72, deskY, -.84]}>
      <mesh position={[0, .032, 0]} material={graphite} castShadow><cylinderGeometry args={[.223, .25, .064, 28]} /></mesh>
      <mesh position={[0, .39, 0]} material={brass}><cylinderGeometry args={[.024, .032, .69, 16]} /></mesh>
      <mesh position={[0, .742, 0]} material={brass}><cylinderGeometry args={[.18, .263, .17, 32, 1, true]} /></mesh>
      <mesh position={[0, .668, 0]} material={cream}><sphereGeometry args={[.082, 16, 12]} /></mesh>
      <pointLight position={[0, .62, .05]} color="#ffbb7b" intensity={12} distance={2.1} decay={2} />
    </group>
    <group position={[1.62, deskY, .39]} rotation={[0, -.27, 0]}>
      <mesh position={[0, .107, 0]} material={cream} castShadow><cylinderGeometry args={[.137, .111, .216, 28, 1, true]} /></mesh>
      <mesh position={[0, .188, 0]} rotation={[-Math.PI / 2, 0, 0]} material={black}><circleGeometry args={[.13, 28]} /></mesh>
      <mesh position={[0, .214, 0]} rotation={[-Math.PI / 2, 0, 0]} material={cream}><torusGeometry args={[.135, .006, 10, 28]} /></mesh>
      <mesh position={[.133, .117, 0]} material={cream}><torusGeometry args={[.071, .023, 10, 25]} /></mesh>
    </group>
    <group position={[-1.64, deskY, -.63]} rotation={[0, -.24, 0]}>
      <Box at={[0, .035, 0]} size={[.65, .068, .46]} material={cream} castShadow />
      <Box at={[.012, .082, .018]} size={[.58, .045, .40]} material={graphite} />
      <Box at={[.045, .11, .22]} size={[.48, .019, .04]} material={brass} />
    </group>
  </>;
}

export function Laptop({ surface, texture, activeKey }: { surface: Surface; texture: CanvasTexture; activeKey: React.RefObject<Group | null> }) {
  const keys = useRef<InstancedMesh>(null);
  const { metal, graphite, black, rubber, cyan } = surface;
  useLayoutEffect(() => {
    if (!keys.current) return;
    const matrix = new Matrix4();
    const key = new Object3D();
    const shades = [new Color('#3b3d45'), new Color('#42444d'), new Color('#494950')];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 15; col++) {
        const space = row === 4 && col >= 4 && col <= 10;
        key.position.set(keyOrigin + col * keyPitch, keyboardY, -.297 + row * .088);
        key.scale.set(space && col === 7 ? .67 : space ? .0001 : .077, .021, .064);
        key.updateMatrix();
        matrix.copy(key.matrix);
        const index = row * 15 + col;
        keys.current.setMatrixAt(index, matrix);
        keys.current.setColorAt(index, shades[(col * 5 + row) % 3]);
      }
    }
    keys.current.instanceMatrix.needsUpdate = true;
    if (keys.current.instanceColor) keys.current.instanceColor.needsUpdate = true;
  }, []);
  return <>
    <Box at={[display.x, deskY + .045, .035]} size={[1.785, .078, 1.12]} material={metal} castShadow />
    <Box at={[display.x, deskY + .083, -.111]} size={[1.6, .02, .46]} material={black} />
    <instancedMesh ref={keys} args={[surface.rounded, surface.key, 75]} castShadow />
    <group ref={activeKey} visible={false}>
      <Box at={[0, 0, 0]} size={[.075, .025, .064]} material={cyan} />
    </group>
    <Box at={[display.x, deskY + .086, .338]} size={[.58, .009, .31]} material={rubber} />
    <Box at={[display.x, deskY + .091, .338]} size={[.542, .006, .279]} material={graphite} />
    <mesh position={[display.x, display.hingeY, display.hingeZ]} rotation={[0, 0, Math.PI / 2]} material={black}>
      <cylinderGeometry args={[.048, .048, 1.738, 24]} />
    </mesh>
    <group position={[display.x, display.hingeY, display.hingeZ]} rotation={[display.tilt, 0, 0]}>
      <Box at={[0, display.height / 2 + .042, -.023]} size={[1.795, 1.165, .068]} material={metal} castShadow />
      <Box at={[0, display.height / 2 + .042, .015]} size={[1.755, 1.12, .024]} material={black} />
      <mesh position={[0, display.height / 2 + .036, .03]}>
        <planeGeometry args={[display.width, display.height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.09, .029]} material={cyan}><circleGeometry args={[.01, 12]} /></mesh>
    </group>
  </>;
}
