import type { RefObject } from 'react';
import type { Group } from 'three';
import { Box, type Surface } from './materials';

export type ArmRig = { upper: Group | null; lower: Group | null; palm: Group | null; fingers: (Group | null)[] };
export const newArm = (): ArmRig => ({ upper: null, lower: null, palm: null, fingers: [] });
export const shoulderPositions = [[-1.43, 1.62, .86], [-.41, 1.65, .77]] as const;

const fingers = [
  { x: -.088, z: -.125, length: .138 },
  { x: -.030, z: -.147, length: .162 },
  { x: .030, z: -.147, length: .151 },
  { x: .087, z: -.124, length: .118 },
];

function Arm({ surface, rig, side }: { surface: Surface; rig: ArmRig; side: number }) {
  const { robot, rubber, metal, black, cyan, graphite } = surface;
  return <>
    <group ref={(part) => { rig.upper = part; }}>
      <mesh material={rubber} castShadow><sphereGeometry args={[.165, 24, 16]} /></mesh>
      <Box at={[0, .265, 0]} size={[.237, .44, .234]} material={robot} castShadow />
      <Box at={[0, .22, .115]} size={[.12, .20, .022]} material={black} />
      <Box at={[0, .22, .131]} size={[.048, .11, .019]} material={metal} />
    </group>
    <group ref={(part) => { rig.lower = part; }}>
      <mesh material={black} castShadow><sphereGeometry args={[.117, 22, 14]} /></mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} material={metal}><cylinderGeometry args={[.094, .094, .24, 22]} /></mesh>
      <Box at={[0, .273, 0]} size={[.198, .40, .195]} material={robot} castShadow />
      <Box at={[0, .245, .10]} size={[.074, .23, .015]} material={graphite} />
      <Box at={[0, .194, .109]} size={[.02, .061, .012]} material={cyan} />
    </group>
    <group ref={(part) => { rig.palm = part; }}>
      <mesh position={[0, 0, .071]} material={black}><sphereGeometry args={[.088, 18, 12]} /></mesh>
      <Box at={[0, -.002, -.048]} size={[.227, .088, .221]} material={robot} castShadow />
      <Box at={[0, .044, -.065]} size={[.153, .013, .108]} material={metal} />
      {fingers.map((finger, index) => <group key={finger.x} position={[finger.x * side, -.014, finger.z]} ref={(part) => { rig.fingers[index] = part; }}>
        <mesh material={black}><sphereGeometry args={[.027, 12, 8]} /></mesh>
        <Box at={[0, 0, -finger.length * .26]} size={[.046, .044, finger.length * .50]} material={robot} />
        <group position={[0, -.004, -finger.length * .56]} rotation={[-.25, 0, 0]}>
          <mesh material={rubber}><sphereGeometry args={[.021, 12, 8]} /></mesh>
          <Box at={[0, -.004, -finger.length * .22]} size={[.042, .038, finger.length * .46]} material={robot} />
          <Box at={[0, -.014, -finger.length * .41]} size={[.033, .028, .027]} material={black} />
        </group>
      </group>)}
      <group position={[-.108 * side, -.019, .008]} rotation={[-.08, .72 * side, -.30 * side]}>
        <mesh material={black}><sphereGeometry args={[.03, 12, 8]} /></mesh>
        <Box at={[0, 0, -.049]} size={[.055, .048, .094]} material={robot} />
        <Box at={[0, -.015, -.103]} size={[.047, .041, .062]} material={robot} />
      </group>
    </group>
  </>;
}

export function Robot({ surface, arms, head }: { surface: Surface; arms: [ArmRig, ArmRig]; head: RefObject<Group | null> }) {
  const { robot, rubber, metal, black, cream, graphite, cyan, lavender } = surface;
  return <>
    <group position={[-.89, 0, 1.09]} rotation={[0, -.36, 0]}>
      <mesh position={[0, .29, .20]} material={metal}><cylinderGeometry args={[.055, .07, .53, 24]} /></mesh>
      <mesh position={[0, .055, .20]} material={black}><cylinderGeometry args={[.31, .37, .055, 28]} /></mesh>
      <Box at={[0, .52, .16]} size={[.97, .16, .84]} material={graphite} castShadow />
      <Box at={[0, .96, .54]} size={[.82, .85, .14]} material={black} castShadow />
      <Box at={[0, 1.00, .61]} size={[.62, .67, .068]} material={graphite} />
      {[-.27, .27].map(x => <group key={x}>
        <Box at={[x, .53, -.24]} size={[.32, .25, .66]} material={robot} castShadow />
        <Box at={[x, .31, -.47]} size={[.26, .46, .26]} material={robot} castShadow />
        <Box at={[x, .08, -.58]} size={[.31, .15, .49]} material={cream} castShadow />
      </group>)}
      <Box at={[0, .76, -.03]} size={[.70, .40, .49]} material={graphite} castShadow />
      <Box at={[0, 1.10, -.055]} size={[.65, .38, .45]} material={rubber} castShadow />
      <Box at={[0, 1.44, -.10]} size={[.99, .57, .54]} material={robot} castShadow receiveShadow />
      <Box at={[0, 1.435, .185]} size={[.49, .36, .046]} material={cream} />
      <Box at={[0, 1.433, .213]} size={[.33, .235, .036]} material={graphite} />
      {[-.074, 0, .074].map(x => <Box key={x} at={[x, 1.43, .235]} size={[.030, .121, .016]} material={black} />)}
      <Box at={[0, 1.578, .218]} size={[.135, .017, .02]} material={cyan} />
      <mesh position={[0, 1.79, -.11]} material={metal}><cylinderGeometry args={[.112, .15, .22, 24]} /></mesh>
      {[1.733, 1.785, 1.837].map(y => <mesh key={y} position={[0, y, -.11]} material={rubber}><cylinderGeometry args={[.131, .131, .019, 24]} /></mesh>)}
    </group>
    <group ref={head} position={[-.84, 2.04, .91]}>
      <Box at={[0, .045, 0]} size={[.78, .61, .64]} material={robot} castShadow receiveShadow />
      <Box at={[0, .017, .273]} size={[.62, .455, .13]} material={cream} />
      <Box at={[0, -.008, .346]} size={[.30, .066, .024]} material={graphite} />
      <Box at={[0, -.009, .36]} size={[.14, .017, .01]} material={lavender} />
      <Box at={[0, .021, -.286]} size={[.665, .405, .152]} material={black} />
      <Box at={[0, .018, -.365]} size={[.584, .327, .025]} material={graphite} />
      {[-.154, .154].map(x => <Box key={x} at={[x, .065, -.387]} size={[.105, .06, .016]} material={cyan} />)}
      {[-1, 1].map(side => <group key={side} position={[.405 * side, .018, -.006]} rotation={[0, Math.PI / 2 * side, 0]}>
        <mesh material={metal} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.166, .166, .095, 32]} /></mesh>
        <mesh position={[0, 0, .052]} material={black}><circleGeometry args={[.136, 32]} /></mesh>
        <mesh position={[0, 0, .054]} material={lavender}><torusGeometry args={[.109, .009, 10, 30]} /></mesh>
        <mesh position={[0, 0, .062]} material={metal}><circleGeometry args={[.063, 24]} /></mesh>
      </group>)}
    </group>
    <Arm surface={surface} rig={arms[0]} side={-1} />
    <Arm surface={surface} rig={arms[1]} side={1} />
  </>;
}
