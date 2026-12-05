import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  CanvasTexture, LinearFilter, PCFShadowMap, PerspectiveCamera, SRGBColorSpace, Vector3, type Group,
} from 'three';
import { display } from '../previewLayout';
import { buildFrame, ease } from './choreography';
import { Desk, keyOrigin, keyPitch, keyboardY, Laptop } from './Desk';
import { BoxGeometryContext, createSurface } from './materials';
import { newArm, Robot, shoulderPositions, type ArmRig } from './Robot';
import { paintScreen, screenViewport } from './screenTexture';

export type SceneDriver = { progress: number; invalidate: (() => void) | null };

type Props = {
  driver: RefObject<SceneDriver>;
  visible: boolean;
  onReady: () => void;
  onFailure: () => void;
};

const up = new Vector3(0, 1, 0);
const displayCenter = new Vector3(
  display.x,
  display.hingeY + (.036 + display.height / 2) * Math.cos(display.tilt) - .03 * Math.sin(display.tilt),
  display.hingeZ + (.036 + display.height / 2) * Math.sin(display.tilt) + .03 * Math.cos(display.tilt),
);
const displayNormal = new Vector3(0, -Math.sin(display.tilt), Math.cos(display.tilt));
const displayUp = new Vector3(0, Math.cos(display.tilt), Math.sin(display.tilt));

function makeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D laptop display unavailable');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  paintScreen(context, 0, 1.6);
  return { texture, context };
}

function Studio({ driver, onFailure, onReady }: Omit<Props, 'visible'>) {
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);
  const { texture, context } = useMemo(makeTexture, []);
  const surface = useMemo(createSurface, []);
  const arms = useMemo<[ArmRig, ArmRig]>(() => [newArm(), newArm()], []);
  const head = useRef<Group>(null);
  const activeKey = useRef<Group>(null);
  const firstFrame = useRef(false);
  const lastPaint = useRef('');
  const positions = useMemo(() => ({
    from: new Vector3(), to: new Vector3(), look: new Vector3(), cameraEnd: new Vector3(),
    shoulder: new Vector3(), wrist: new Vector3(), elbow: new Vector3(), along: new Vector3(),
    preferred: new Vector3(), direction: new Vector3(),
  }), []);

  useEffect(() => {
    driver.current.invalidate = invalidate;
    const lost = () => onFailure();
    gl.domElement.addEventListener('webglcontextlost', lost);
    let active = true;
    Promise.all([
      document.fonts.load('700 24px "Plus Jakarta Sans Variable"'),
      document.fonts.load('500 18px "JetBrains Mono Variable"'),
    ]).then(() => {
      if (active) { lastPaint.current = ''; invalidate(); }
    }).catch(() => {});
    return () => {
      active = false;
      driver.current.invalidate = null;
      gl.domElement.removeEventListener('webglcontextlost', lost);
    };
  }, [driver, gl, invalidate, onFailure]);

  useEffect(() => () => {
    texture.dispose();
    for (const resource of Object.values(surface)) resource.dispose();
  }, [surface, texture]);

  useFrame(({ camera, size }) => {
    if (!(camera instanceof PerspectiveCamera) || !size.width || !size.height) return;
    const p = driver.current.progress;
    const aspect = size.width / size.height;
    const frame = buildFrame(p);
    const { from, to, look, cameraEnd, wrist, shoulder, elbow, along, preferred, direction } = positions;
    const portrait = 1 - ease(aspect, .48, 1.2);
    const approach = ease(p, .08, .59);
    const align = ease(p, .665, .958);
    const fov = (41 + 9 * portrait) - 6 * approach;
    const viewport = screenViewport(aspect);
    const endDistance = viewport.h / (2 * Math.tan(fov * Math.PI / 360)) * .997;

    from.set(2.79 + .36 * portrait, 3.12 - .10 * portrait, 4.66 + 2.48 * portrait);
    to.set(1.32 + .05 * portrait, 2.55 - .07 * portrait, 2.76 + .97 * portrait);
    cameraEnd.copy(displayCenter).addScaledVector(displayNormal, endDistance);
    camera.position.copy(from).lerp(to, approach).lerp(cameraEnd, align);
    look.set(-.12 + .20 * portrait, 1.26, .15).lerp(displayCenter, .84 * approach + .16 * align);
    look.lerp(displayCenter, align);
    camera.up.copy(up).lerp(displayUp, align);
    camera.fov = fov;
    const openingX = (1 - portrait) * .216 + .058 * portrait;
    const offsetX = openingX * (1 - approach * .88) * (1 - align);
    const offsetY = (.065 + .126 * portrait) * (1 - .50 * approach) * (1 - align);
    camera.setViewOffset(size.width, size.height, -offsetX * size.width, -offsetY * size.height, size.width, size.height);
    camera.lookAt(look);

    const rhythm = p * 128;
    const leftDown = Math.pow(Math.max(0, Math.sin(rhythm)), 4);
    const rightDown = Math.pow(Math.max(0, Math.sin(rhythm + 2.3)), 4);
    const typing = ease(p, .102, .12) * (1 - ease(p, .44, .47)) *
      (1 - .77 * ease(p, .247, .29) * (1 - ease(p, .318, .352)));
    const leftX = keyOrigin + keyPitch * (3.0 + .55 * Math.sin(p * 26));
    const rightX = keyOrigin + keyPitch * (10 + .6 * Math.sin(p * 33));
    for (const side of [0, 1] as const) {
      const rig = arms[side];
      if (!rig.palm || !rig.upper || !rig.lower) continue;
      const reach = side ? frame.reach : 0;
      const push = typing * (side ? rightDown : leftDown);
      shoulder.fromArray(shoulderPositions[side]);
      wrist.set(side ? rightX : leftX, keyboardY + .089 - push * .023, (side ? .202 : .102) - .050 * push);
      wrist.lerp(to.set(display.x + .027, keyboardY + .112 - frame.click * .039, .525), reach);
      along.subVectors(wrist, shoulder).normalize();
      preferred.set(side ? .48 : -.58, -.18, .82);
      preferred.addScaledVector(along, -preferred.dot(along)).normalize();
      elbow.copy(shoulder).lerp(wrist, .49).addScaledVector(preferred, side ? .295 : .27);
      const place = (joint: Group, start: Vector3, end: Vector3) => {
        direction.subVectors(end, start);
        joint.position.copy(start);
        joint.scale.y = direction.length() / .55;
        joint.quaternion.setFromUnitVectors(up, direction.normalize());
      };
      place(rig.upper, shoulder, elbow);
      place(rig.lower, elbow, wrist);
      rig.palm.position.copy(wrist);
      rig.palm.rotation.set(-.04 + .21 * reach, side ? -.18 * (1 - reach) : .18, 0);
      rig.fingers.forEach((finger, index) => {
        if (!finger) return;
        const active = Math.floor(p * 35 + side) % 4 === index;
        finger.rotation.x = .19 + (active ? .43 * push : .07 * push) +
          (index === 1 ? .42 * frame.click * reach : -.075 * reach);
      });
    }
    if (head.current) head.current.rotation.set(.08 + .10 * approach - .14 * align, -.98 + .115 * approach + .042 * Math.sin(p * 11), .045);
    if (activeKey.current) {
      const right = rightDown > leftDown;
      activeKey.current.visible = typing * Math.max(leftDown, rightDown) > .34;
      activeKey.current.position.set(
        keyOrigin + Math.round(((right ? rightX : leftX) - keyOrigin) / keyPitch) * keyPitch,
        keyboardY + .005,
        -.121,
      );
    }

    const bucket = frame.blueprint ? `blueprint:${aspect.toFixed(4)}` : String(Math.round(p * 220));
    if (bucket !== lastPaint.current) {
      lastPaint.current = bucket;
      paintScreen(context, p, aspect);
      texture.needsUpdate = true;
    }
    if (!firstFrame.current && gl.info.render.frame > 0) {
      firstFrame.current = true;
      onReady();
    } else if (!firstFrame.current) {
      invalidate();
    }
  });

  return <BoxGeometryContext.Provider value={surface.rounded}>
    <color attach="background" args={['#130f14']} />
    <fog attach="fog" args={['#130f14', 6.0, 15]} />
    <hemisphereLight args={['#d9c4bd', '#563c33', 1.07]} />
    <spotLight position={[1.64, 4.48, 2.55]} color="#ffd9b4" intensity={105} angle={.62} penumbra={.81} decay={2} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-.00045} shadow-normalBias={.025} />
    <directionalLight position={[-.65, 2.45, -3]} color="#b382ff" intensity={2.0} />
    <pointLight position={[.55, 1.82, .25]} color="#d4bbec" intensity={3.8} distance={1.45} decay={2} />
    <pointLight position={[1.95, 1.95, -2.77]} color="#8b49e9" intensity={11} distance={6} decay={2} />
    <pointLight position={[.12, 2.49, -2.62]} color="#9650ff" intensity={8} distance={3} decay={2} />
    <Desk surface={surface} />
    <Robot surface={surface} arms={arms} head={head} />
    <Laptop surface={surface} texture={texture} activeKey={activeKey} />
  </BoxGeometryContext.Provider>;
}

export default function EngineerScene({ driver, visible, onReady, onFailure }: Props) {
  return <Canvas
    aria-hidden="true" dpr={[1, 1.5]} frameloop={visible ? 'demand' : 'never'}
    camera={{ near: .027, far: 35 }}
    gl={{ antialias: true, alpha: false, powerPreference: 'default' }}
    shadows={{ type: PCFShadowMap }}
  >
    <Studio driver={driver} onReady={onReady} onFailure={onFailure} />
  </Canvas>;
}
