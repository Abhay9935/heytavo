import { Vector3 } from 'three';

export const deskY = .96;
export const deskFrontZ = .655;
export const roundedBoxCorner = .16;
const displayWidth = 1.64;
const displayHeight = 1.025;
export const laptopBezel = { width: 1.755, height: 1.12, depth: .024, y: displayHeight / 2 + .042, z: .015 };
export const display = {
  width: displayWidth,
  height: displayHeight,
  // Inset the outer bezel's rounded outline on both axes.
  cornerX: laptopBezel.width * roundedBoxCorner - (laptopBezel.width - displayWidth) / 2,
  cornerY: laptopBezel.height * roundedBoxCorner - (laptopBezel.height - displayHeight) / 2,
  y: laptopBezel.y,
  z: laptopBezel.z + laptopBezel.depth / 2 + .003,
  tilt: -.18,
  hingeY: .074,
  hingeZ: -.43,
};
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
