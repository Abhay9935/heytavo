import { Vector3 } from 'three';

export const deskY = .96;
export const deskFrontZ = .655;
export const display = { width: 1.64, height: 1.025, tilt: -.18, hingeY: .074, hingeZ: -.43 };
export const laptop = { x: -.28, z: .09, scale: .80, yaw: -.12 };
export const keyboardY = .104;
export const keyPitch = .099;
export const keyOrigin = -.685;
export const typingRowZ = -.033;
export const trackpadZ = .338;
export const trackpadY = .094;

const up = new Vector3(0, 1, 0);

// The laptop meshes, hand targets and camera all use this local-to-world transform.
export function laptopPoint(point: Vector3) {
  return point.multiplyScalar(laptop.scale).applyAxisAngle(up, laptop.yaw).add(laptopOrigin);
}

const laptopOrigin = new Vector3(laptop.x, deskY, laptop.z);
