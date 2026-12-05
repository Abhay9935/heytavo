import { Vector3 } from 'three';
import { buildFrame, ease } from './choreography';
import { deskFrontZ, keyOrigin, keyPitch, keyboardY, laptop, laptopPoint, trackpadY, trackpadZ } from './studioLayout';

export const seatX = -1.05;
export const seatZ = deskFrontZ + .55;
export const seatYaw = -.48;
export const spinePivot = .84;
export const lean = -.25;
export const upperLength = .58;
export const forearmLength = .53;

const up = new Vector3(0, 1, 0);
const lateral = new Vector3(1, 0, 0);
const seat = new Vector3(seatX, 0, seatZ);

export function upperBodyPoint(x: number, y: number, z: number) {
  const point = new Vector3(x, y - spinePivot, z).applyAxisAngle(lateral, lean);
  point.y += spinePivot;
  return point.applyAxisAngle(up, seatYaw).add(seat);
}

const shoulders = [
  upperBodyPoint(-.445, 1.63, 0),
  upperBodyPoint(.445, 1.665, 0),
] as const;

type Side = 0 | 1;
export function createArmPose(side: Side) {
  return {
    side,
    shoulder: shoulders[side],
    elbow: new Vector3(),
    wrist: new Vector3(),
    target: new Vector3(),
    direction: new Vector3(),
    bend: new Vector3(),
    pad: new Vector3(),
    reach: 0,
    pressure: 0,
    column: 0,
  };
}

export function setArmPose(p: number, frame: ReturnType<typeof buildFrame>, pose: ReturnType<typeof createArmPose>) {
  const { side, shoulder, elbow, wrist, target, direction, bend, pad } = pose;
  const typing = ease(p, .102, .12) * (1 - ease(p, .44, .47)) *
    (1 - .77 * ease(p, .247, .29) * (1 - ease(p, .318, .352)));
  const rhythm = p * 128 + (side ? 2.3 : 0);
  pose.pressure = typing * Math.pow(Math.max(0, Math.sin(rhythm)), 4);
  pose.reach = side ? frame.reach : 0;

  const column = (side ? 8.7 : 3.7) + .47 * Math.sin(p * (side ? 33 : 26));
  pose.column = Math.round(column);
  target.set(keyOrigin + keyPitch * column,
    keyboardY + (.086 - pose.pressure * .023) / laptop.scale,
    (side ? .359 : .340) - pose.pressure * .035);
  pad.set(.014, trackpadY + (.107 - frame.click * .041) / laptop.scale, trackpadZ + .286 / laptop.scale);
  laptopPoint(target.lerp(pad, pose.reach));

  direction.subVectors(target, shoulder);
  const distance = Math.min(direction.length(), upperLength + forearmLength - .001);
  direction.normalize();
  wrist.copy(shoulder).addScaledVector(direction, distance);
  bend.set(side ? .52 : -.65, -.74, .28);
  bend.addScaledVector(direction, -bend.dot(direction)).normalize();
  // Solve the triangle formed by the shoulder, elbow and wrist with rigid upper and lower links.
  const projection = (upperLength ** 2 - forearmLength ** 2 + distance ** 2) / (2 * distance);
  elbow.copy(shoulder).addScaledVector(direction, projection)
    .addScaledVector(bend, Math.sqrt(Math.max(0, upperLength ** 2 - projection ** 2)));
}
