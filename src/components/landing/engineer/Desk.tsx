import { useLayoutEffect, useRef } from 'react';
import { Color, InstancedMesh, Object3D, type CanvasTexture, type Group } from 'three';
import { display } from '../previewLayout';
import { Box, type Surface } from './materials';

export type Point = [number, number, number];
export const deskY = .96;
export const deskFrontZ = .655;
const deskDepth = 1.98;
const deskCenterX = .71;
export const keyboardY = deskY + .104;
export const keyPitch = .099;
export const keyOrigin = display.x - .685;

const sprigs = [
  { tilt: .45, turn: .01, height: .65 },
  { tilt: .48, turn: 1.86, height: .57 },
  { tilt: .37, turn: 3.91, height: .74 },
  { tilt: .68, turn: 5.02, height: .48 },
  { tilt: .22, turn: 2.81, height: .80 },
];

function Plant({ surface }: { surface: Surface }) {
  return <group position={[1.38, deskY, -1.10]}>
    <mesh material={surface.pot} position={[0, .139, 0]} castShadow><cylinderGeometry args={[.170, .126, .278, 24]} /></mesh>
    <mesh material={surface.brass} position={[0, .281, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[.161, .008, 8, 28]} /></mesh>
    <mesh material={surface.dark} position={[0, .280, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.160, 28]} /></mesh>
    {sprigs.map(({ tilt, turn, height }) => <group key={turn} position={[0, .276, 0]} rotation={[0, turn, 0]}>
      <group rotation={[tilt, 0, 0]}>
        <mesh material={surface.leaf} position={[0, height * .49, 0]}><cylinderGeometry args={[.005, .010, height, 8]} /></mesh>
        {[.47, .67, .86].map((point, i) => <group key={point} position={[0, height * point, 0]} rotation={[.24, 0, (i % 2 ? 1 : -1) * .88]}>
          <mesh geometry={surface.smooth} material={surface.leaf} position={[0, .105, 0]} scale={[.042, .130 - i * .013, .013]} />
        </group>)}
        <mesh geometry={surface.smooth} material={surface.leaf} position={[0, height + .057, 0]} scale={[.038, .099, .014]} />
      </group>
    </group>)}
  </group>;
}

export function Desk({ surface }: { surface: Surface }) {
  const { wood, graphite, black, cream, brass, lavender, wall, dark } = surface;
  return <>
    <Box at={[0, -.06, 0]} size={[32, .1, 32]} material={dark} receiveShadow />
    <Box at={[0, 2.80, -3.40]} size={[24, 6.4, .17]} material={wall} receiveShadow />
    <Box at={[-2.11, 2.25, -3.27]} size={[2.95, 4.8, .23]} material={black} />
    <Box at={[-.62, 2.25, -3.17]} size={[.041, 4.58, .045]} material={lavender} />
    <Box at={[3.22, 2.25, -3.23]} size={[2.15, 4.80, .18]} material={dark} />
    <Box at={[2.14, 2.25, -3.17]} size={[.031, 4.58, .044]} material={lavender} />
    {[2.38, 2.63, 2.88, 3.13, 3.38].map(x => <Box key={x} at={[x, 2.25, -3.10]} size={[.090, 4.5, .047]} material={graphite} />)}
    <Box at={[deskCenterX, deskY - .075, deskFrontZ - deskDepth / 2]} size={[3.06, .15, deskDepth]} material={wood} castShadow receiveShadow />
    <Box at={[deskCenterX, deskY - .18, deskFrontZ - .075]} size={[2.75, .078, .12]} material={graphite} />
    {[-.53, 1.95].map((x) => <group key={x}>
      <Box at={[x, .44, deskFrontZ - .13]} size={[.111, .88, .135]} material={graphite} />
      <Box at={[x, .44, -.99]} size={[.111, .88, .135]} material={graphite} />
      <Box at={[x, .16, -.20]} size={[.09, .07, 1.58]} material={black} />
    </group>)}
    <Box at={[.38, deskY + .010, -.02]} size={[1.94, .016, 1.29]} material={black} receiveShadow />
    <Plant surface={surface} />
    <group position={[1.99, deskY, -1.08]}>
      <mesh position={[0, .025, 0]} material={graphite}><cylinderGeometry args={[.141, .159, .05, 24]} /></mesh>
      <mesh position={[0, .34, 0]} material={brass}><cylinderGeometry args={[.019, .023, .64, 16]} /></mesh>
      <mesh position={[0, .696, 0]} material={brass}><cylinderGeometry args={[.132, .181, .133, 28, 1, true]} /></mesh>
      <mesh position={[0, .643, 0]} material={cream}><sphereGeometry args={[.057, 16, 12]} /></mesh>
      <pointLight position={[0, .61, .045]} color="#ffb77b" intensity={7} distance={1.8} decay={2} />
    </group>
    <group position={[1.84, deskY, .015]} rotation={[0, -.38, 0]}>
      <mesh position={[0, .107, 0]} material={black} castShadow><cylinderGeometry args={[.130, .107, .216, 28, 1, true]} /></mesh>
      <mesh position={[0, .188, 0]} rotation={[-Math.PI / 2, 0, 0]} material={dark}><circleGeometry args={[.124, 28]} /></mesh>
      <mesh position={[0, .214, 0]} rotation={[-Math.PI / 2, 0, 0]} material={graphite}><torusGeometry args={[.129, .007, 10, 28]} /></mesh>
      <mesh position={[.126, .116, 0]} material={black}><torusGeometry args={[.066, .016, 10, 25]} /></mesh>
    </group>
    <group position={[1.68, deskY, .38]} rotation={[0, -.29, 0]}>
      <Box at={[0, .015, 0]} size={[.505, .030, .34]} material={black} />
      <Box at={[0, .048, .005]} size={[.472, .039, .32]} material={cream} castShadow />
      <Box at={[0, .074, .000]} size={[.505, .017, .34]} material={graphite} />
    </group>
  </>;
}

export function Laptop({ surface, texture, activeKey }: { surface: Surface; texture: CanvasTexture; activeKey: React.RefObject<Group | null> }) {
  const keys = useRef<InstancedMesh>(null);
  const { metal, graphite, black, rubber, cyan } = surface;
  useLayoutEffect(() => {
    if (!keys.current) return;
    const key = new Object3D();
    const shades = [new Color('#3b3d45'), new Color('#42444d'), new Color('#494950')];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 15; col++) {
        const space = row === 4 && col >= 4 && col <= 10;
        key.position.set(keyOrigin + col * keyPitch, keyboardY, -.297 + row * .088);
        key.scale.set(space && col === 7 ? .67 : space ? .0001 : .077, .021, .064);
        key.updateMatrix();
        const index = row * 15 + col;
        keys.current.setMatrixAt(index, key.matrix);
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
