import { useEffect, useMemo, type RefObject } from 'react';
import { SphereGeometry, type Group, type MeshStandardMaterial } from 'three';
import { Box, type Surface } from './materials';
import { deskFrontZ } from './Desk';

type XYZ = [number, number, number];
export type ArmRig = { upper: Group | null; lower: Group | null; palm: Group | null; fingers: (Group | null)[] };
export const newArm = (): ArmRig => ({ upper: null, lower: null, palm: null, fingers: [] });

const torsoX = -1.05;
// Leave room for the pelvis and waist outside the desktop. The seated thighs
// extend beneath it and the hand targets remain fixed to the laptop.
const torsoZ = deskFrontZ + .55;
const torsoYaw = -.48;
export const shoulderPositions = [-1, 1].map((side, i) => [
  torsoX + side * .50 * Math.cos(torsoYaw),
  i ? 1.665 : 1.63,
  torsoZ - side * .50 * Math.sin(torsoYaw),
]);

const fingers = [
  { x: -.086, z: -.122, length: .141 },
  { x: -.029, z: -.145, length: .162 },
  { x: .029, z: -.145, length: .151 },
  { x: .085, z: -.122, length: .122 },
];

function Hull({ surface, at, radius, material = surface.robot, turn, shadow = true }: {
  surface: Surface; at: XYZ; radius: XYZ; turn?: XYZ; material?: MeshStandardMaterial; shadow?: boolean;
}) {
  return <mesh geometry={surface.smooth} position={at} scale={radius} rotation={turn} material={material} castShadow={shadow} />;
}

function Chevron({ side, surface }: { side: number; surface: Surface }) {
  return <group position={[side * .069, 0, 0]}>
    <group rotation={[0, 0, -side * .75]}><Box at={[0, .030, 0]} size={[.074, .014, .010]} material={surface.violetCore} /></group>
    <group rotation={[0, 0, side * .75]}><Box at={[0, -.030, 0]} size={[.074, .014, .010]} material={surface.violetCore} /></group>
  </group>;
}

function Joint({ surface, radius, width }: { surface: Surface; radius: number; width: number }) {
  return <group rotation={[0, 0, Math.PI / 2]}>
    <mesh material={surface.joint} castShadow><cylinderGeometry args={[radius, radius, width, 28]} /></mesh>
    {[-1, 1].map(side => <group key={side} position={[0, side * width / 2, 0]}>
      <mesh material={surface.alloy}><cylinderGeometry args={[radius * .82, radius * .86, .015, 28]} /></mesh>
      <mesh material={surface.seal} position={[0, side * .010, 0]}><cylinderGeometry args={[radius * .55, radius * .55, .014, 18]} /></mesh>
      <mesh material={surface.alloy} position={[0, side * .020, 0]}><cylinderGeometry args={[radius * .25, radius * .25, .013, 16]} /></mesh>
    </group>)}
  </group>;
}

function Arm({ surface, rig, side }: { surface: Surface; rig: ArmRig; side: number }) {
  const { robot, alloy, joint, seal } = surface;
  return <>
    <group ref={(part) => { rig.upper = part; }}>
      <Hull surface={surface} at={[0, .036, 0]} radius={[.153, .164, .146]} material={joint} />
      <Hull surface={surface} at={[side * .036, .066, .011]} radius={[.148, .129, .143]} />
      <mesh material={alloy} position={[0, .25, 0]}><cylinderGeometry args={[.065, .087, .42, 16]} /></mesh>
      <Hull surface={surface} at={[side * .018, .319, .015]} radius={[.106, .137, .112]} />
      <Box at={[side * .028, .346, .118]} size={[.037, .10, .009]} material={alloy} />
      <mesh material={joint} position={[side * .058, .457, -.039]}><cylinderGeometry args={[.028, .028, .123, 14]} /></mesh>
    </group>
    <group ref={(part) => { rig.lower = part; }}>
      <Joint surface={surface} radius={.101} width={.207} />
      <mesh material={alloy} position={[0, .265, 0]}><cylinderGeometry args={[.051, .074, .45, 16]} /></mesh>
      <Hull surface={surface} at={[0, .258, .012]} radius={[.103, .211, .094]} />
      <Box at={[0, .233, .102]} size={[.046, .123, .013]} material={joint} />
      <Box at={[0, .208, .113]} size={[.018, .039, .007]} material={surface.lavender} />
      <mesh material={alloy} position={[0, .489, 0]}><cylinderGeometry args={[.062, .056, .037, 20]} /></mesh>
    </group>
    <group ref={(part) => { rig.palm = part; }}>
      <Hull surface={surface} at={[0, -.008, .060]} radius={[.071, .056, .076]} material={joint} />
      <Hull surface={surface} at={[0, -.012, -.055]} radius={[.113, .040, .108]} material={seal} />
      <Hull surface={surface} at={[0, .017, -.056]} radius={[.106, .038, .109]} />
      {fingers.map((finger, index) => <group key={finger.x} position={[finger.x * side, -.014, finger.z]} ref={(part) => { rig.fingers[index] = part; }}>
        <Hull surface={surface} at={[0, 0, 0]} radius={[.023, .022, .024]} material={joint} shadow={false} />
        <Hull surface={surface} at={[0, .006, -finger.length * .27]} radius={[.021, .021, finger.length * .28]} shadow={false} />
        <group position={[0, -.004, -finger.length * .56]} rotation={[-.25, 0, 0]}>
          <Hull surface={surface} at={[0, 0, 0]} radius={[.019, .018, .021]} material={joint} shadow={false} />
          <Hull surface={surface} at={[0, .002, -finger.length * .23]} radius={[.019, .017, finger.length * .24]} shadow={false} />
          <Hull surface={surface} at={[0, -.012, -finger.length * .41]} radius={[.013, .010, .008]} material={seal} shadow={false} />
        </group>
      </group>)}
      <group position={[-.110 * side, -.019, .008]} rotation={[-.08, .72 * side, -.30 * side]}>
        <Hull surface={surface} at={[0, 0, 0]} radius={[.030, .026, .033]} material={joint} shadow={false} />
        <Hull surface={surface} at={[0, 0, -.046]} radius={[.027, .025, .049]} />
        <Hull surface={surface} at={[0, -.014, -.101]} radius={[.024, .022, .033]} material={robot} />
      </group>
    </group>
  </>;
}

const headRadii: XYZ = [.344, .348, .351];
const frontHem = 1.24;
const rearHem = 1.60;

function sculptPanel(phi: number, sweep: number, polar: number, length: number, radius = 1) {
  const geometry = new SphereGeometry(radius, 46, 28, phi, sweep, polar, length);
  const vertices = geometry.attributes.position;
  for (let index = 0; index < vertices.count; index++) {
    const x = vertices.getX(index), y = vertices.getY(index), z = vertices.getZ(index);
    const chin = Math.max(0, -y);
    const front = Math.max(0, -z);
    vertices.setXYZ(index, x * (1 - .29 * chin), y + .11 * front * (1 - y * y), z * (1 - .15 * chin) - .065 * chin);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function Head({ surface, head }: { surface: Surface; head: RefObject<Group | null> }) {
  const { robot, seal, alloy, joint, visor, violetCore, lavender } = surface;
  const panels = useMemo(() => [
    sculptPanel(0, Math.PI * 2, 0, Math.PI, .977),
    sculptPanel(Math.PI + .015, Math.PI - .030, 0, frontHem),
    sculptPanel(.014, Math.PI - .028, 0, rearHem),
    sculptPanel(.013, Math.PI / 2 - .027, rearHem + .016, 1.025),
    sculptPanel(Math.PI / 2 + .014, Math.PI / 2 - .027, rearHem + .016, 1.025),
    sculptPanel(Math.PI - .039, Math.PI + .078, frontHem + .018, 1.10, 1.001),
    sculptPanel(Math.PI + .015, Math.PI - .030, 2.375, .55),
  ], []);
  useEffect(() => () => panels.forEach((panel) => panel.dispose()), [panels]);
  return <group ref={head} position={[torsoX + .03, 2.195, torsoZ + .048]}>
    <group position={[0, .019, 0]} scale={headRadii}>
      {/* The recessed inner shell shows through the seams between armor panels. */}
      {panels.map((geometry, index) => <mesh key={geometry.uuid} geometry={geometry}
        material={index === 0 ? seal : index === 5 ? visor : robot} castShadow />)}
    </group>
    {[-1, 1].map(side => <group key={side}>
      <group position={[side * .089, .017, -.343]} rotation={[.045, -side * .24, -side * .09]}>
        <Box at={[0, 0, 0]} material={lavender} size={[.028, .068, .009]} />
        <Box at={[0, .004, -.006]} material={violetCore} size={[.014, .046, .006]} />
      </group>
      <group position={[.312 * side, -.041, .016]} rotation={[0, Math.PI / 2 * side, 0]}>
        <mesh material={seal} scale={[1.06, 1.04, .87]}><sphereGeometry args={[.165, 24, 12]} /></mesh>
        <mesh material={alloy} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, .101]}>
          <cylinderGeometry args={[.151, .145, .062, 36]} />
        </mesh>
        <mesh position={[0, 0, .134]} material={joint}><circleGeometry args={[.135, 36]} /></mesh>
        <mesh position={[0, 0, .140]} material={alloy}><torusGeometry args={[.117, .014, 10, 48]} /></mesh>
        <mesh position={[0, 0, .153]} material={violetCore}><torusGeometry args={[.108, .007, 10, 48]} /></mesh>
        <mesh position={[0, 0, .135]} material={seal}><circleGeometry args={[.089, 36]} /></mesh>
        <mesh position={[0, 0, .139]} material={joint}><circleGeometry args={[.065, 32]} /></mesh>
      </group>
    </group>)}
  </group>;
}

function Body({ surface }: { surface: Surface }) {
  const { alloy, robot, seal, joint, graphite } = surface;
  return <group position={[torsoX, 0, torsoZ]} rotation={[0, torsoYaw, 0]}>
    <mesh position={[0, .273, .17]} material={alloy}><cylinderGeometry args={[.050, .070, .46, 22]} /></mesh>
    <mesh position={[0, .060, .17]} material={seal}><cylinderGeometry args={[.28, .34, .066, 26]} /></mesh>
    <Hull surface={surface} at={[0, .482, .118]} radius={[.505, .106, .460]} material={graphite} />
    <Hull surface={surface} at={[0, .689, .466]} radius={[.454, .221, .112]} material={seal} />
    {[-1, 1].map(side => <group key={side} position={[side * .241, .0, 0]}>
      <Hull surface={surface} at={[0, .606, -.195]} radius={[.185, .139, .357]} turn={[-.025, side * .07, 0]} />
      <group position={[0, .542, -.436]}><Joint surface={surface} radius={.111} width={.238} /></group>
      <Hull surface={surface} at={[0, .303, -.445]} radius={[.133, .224, .136]} />
      <Hull surface={surface} at={[0, .104, -.537]} radius={[.159, .094, .231]} />
    </group>)}
    <Hull surface={surface} at={[0, .758, -.021]} radius={[.33, .213, .294]} material={joint} />
    <Hull surface={surface} at={[0, .768, .071]} radius={[.340, .146, .246]} />
    <mesh material={seal} position={[0, 1.03, -.005]}><cylinderGeometry args={[.216, .176, .412, 20]} /></mesh>
    {[-.140, 0, .140].map(x => <group key={x} position={[x, .989, .157]}>
      <mesh material={alloy}><cylinderGeometry args={[.019, .022, .302, 12]} /></mesh>
      <mesh material={joint} position={[0, -.055, 0]}><cylinderGeometry args={[.029, .027, .129, 16]} /></mesh>
    </group>)}
    <Hull surface={surface} at={[0, 1.419, -.048]} radius={[.485, .355, .279]} material={joint} />
    <Hull surface={surface} at={[0, 1.449, .054]} radius={[.460, .333, .260]} />
    <Hull surface={surface} at={[0, 1.440, -.169]} radius={[.393, .280, .169]} />
    <Hull surface={surface} at={[0, 1.350, .226]} radius={[.245, .171, .108]} material={robot} />
    <group position={[0, 1.501, .326]}>{[-1, 1].map(side => <Chevron key={side} side={side} surface={surface} />)}</group>
    <mesh material={seal} position={[0, 1.838, .043]}><cylinderGeometry args={[.090, .114, .333, 24]} /></mesh>
    {[1.744, 1.801, 1.854, 1.905, 1.969].map(y => <mesh key={y} material={y === 1.969 ? alloy : joint} position={[0, y, .043]}>
      <cylinderGeometry args={[.100, .100, .021, 22]} />
    </mesh>)}
    {[-.086, .086].map(x => <mesh key={x} material={alloy} position={[x, 1.858, .095]} rotation={[.12, 0, -.15 * Math.sign(x)]}>
      <cylinderGeometry args={[.014, .015, .324, 14]} />
    </mesh>)}
  </group>;
}

export function Robot({ surface, arms, head }: { surface: Surface; arms: [ArmRig, ArmRig]; head: RefObject<Group | null> }) {
  return <>
    <Body surface={surface} />
    <Head surface={surface} head={head} />
    <Arm surface={surface} rig={arms[0]} side={-1} />
    <Arm surface={surface} rig={arms[1]} side={1} />
  </>;
}
