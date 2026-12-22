import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber';
import { type RefObject, memo, useEffect, useMemo, useRef } from 'react';
import {
  ACESFilmicToneMapping,
  Color,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector2,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Trajectory } from '../sim/flight.ts';
import { tick, useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { CraftView } from './CraftView.ts';
import { Earth } from './Earth.tsx';
import { FlightPaths } from './FlightPaths.tsx';
import { Markers } from './Markers.tsx';
import { Stars } from './Stars.tsx';
import { CameraDriver, FIELD_OF_VIEW, approach } from './camera.ts';
import { type PlanMotion, createMotion, moveMotion } from './motion.ts';
import { type SampledPath, samplePath } from './samplePath.ts';
import { EARTH_RADIUS } from './scale.ts';

const SHARPEST = 2;
const COARSEST = 0.75;
/** Only for computers that would otherwise show less than 20 pictures a second. */
const ROUGH = 0.5;
/** One step down in sharpness. */
const LESS = 0.75;
/** No lines are drawn while the camera is nearer to the craft than this, m. */
const CLOSE_UP = 20000;
const GROUND = new Color(0.0012, 0.0014, 0.0019);
/** Small screens cannot show the large pictures of Earth, so they do not download them. */
const detailed = Math.max(window.innerWidth, window.innerHeight) > 1000;

/** Never drawn again by React after the start, so the chosen sharpness is kept. */
export const FlightScene = memo(function FlightScene({
  markers,
  panel,
  onClose,
}: {
  markers: RefObject<HTMLElement | null>;
  /** Height of the panel over the lower part of the picture, CSS pixels. */
  panel: RefObject<number>;
  /** The planned path has just become an orbit. */
  onClose: () => void;
}) {
  const motion = useMemo(() => createMotion(), []);
  const overlay = useMemo(() => createOverlay(), []);
  const setReady = useGame((s) => s.setReady);
  const flying = useGame((s) => s.stage !== 'title' && s.stage !== 'launch');
  const flownPath = useRef<SampledPath | null>(null);
  return (
    <Canvas
      camera={{ fov: FIELD_OF_VIEW, near: 0.2, far: 400 }}
      dpr={[1, SHARPEST]}
      gl={{ toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.82 }}
      scene={{ background: GROUND }}
    >
      <Director panel={panel} motion={motion} flownPath={flownPath} onClose={onClose} />
      <Sharpness />
      <Stars />
      <Earth detailed={detailed} onReady={setReady} />
      {createPortal(
        <group visible={flying}>
          <FlightPaths motion={motion} flownPath={flownPath} />
        </group>,
        overlay,
      )}
      <Markers container={markers} motion={motion} />
      <Projector overlay={overlay} />
    </Canvas>
  );
});

/** Runs first in every frame, so everything drawn afterwards shows the same moment. */
function Director({
  panel,
  motion,
  flownPath,
  onClose,
}: {
  panel: RefObject<number>;
  motion: PlanMotion;
  flownPath: RefObject<SampledPath | null>;
  onClose: () => void;
}) {
  const driver = useMemo(() => new CameraDriver(), []);
  const sampled = useRef<Trajectory | null>(null);
  useFrame(({ camera, size }, delta) => {
    // A long pause, such as a hidden tab, must not make the flight jump ahead.
    const seconds = Math.min(delta, 0.2);
    tick(seconds);
    if (moveMotion(motion, seconds)) onClose();
    const { flown } = useFlight.getState();
    if (flown !== sampled.current) {
      sampled.current = flown;
      flownPath.current = flown && samplePath(flown);
    }
    driver.update(
      camera as PerspectiveCamera,
      size,
      panel.current,
      motion,
      flownPath.current,
      seconds,
    );
  });
  return null;
}

/** Lines are drawn last and in their exact colours. An invisible planet hides what is behind it. */
function createOverlay(): Scene {
  const scene = new Scene();
  const planet = new Mesh(
    new SphereGeometry(EARTH_RADIUS, 256, 128),
    new MeshBasicMaterial({ colorWrite: false }),
  );
  planet.renderOrder = -1;
  scene.add(planet);
  return scene;
}

/**
 * Draws the picture: the planet, the spacecraft in front of it at its real size, the glow of
 * very bright things, and then the lines on top.
 */
function Projector({ overlay }: { overlay: Scene }) {
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const craft = useMemo(() => new CraftView(), []);
  const drawing = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    const composer = new EffectComposer(gl, target);
    const planet = new RenderPass(scene, camera);
    const ship = new RenderPass(craft.scene, craft.camera);
    ship.clear = false;
    ship.clearDepth = true;
    const glow = new UnrealBloomPass(new Vector2(1, 1), 0.3, 0.25, 5);
    // The last one softens very bright edges, which are still jagged once the light is translated.
    for (const pass of [planet, ship, glow, new OutputPass(), new FXAAPass()])
      composer.addPass(pass);
    return { composer, ship };
  }, [gl, scene, camera, craft]);
  useEffect(() => () => drawing.composer.dispose(), [drawing]);
  useEffect(() => {
    drawing.composer.setPixelRatio(dpr);
    drawing.composer.setSize(size.width, size.height);
  }, [drawing, dpr, size]);
  useEffect(() => {
    // Without its model the craft is still there, as a mark on its path.
    craft.load(gl).catch((error: unknown) => {
      console.warn('The spacecraft could not be loaded.', error);
    });
  }, [craft, gl]);

  // The number makes this run after everything else, and take over the drawing.
  const covered = useRef(0);
  useFrame((_, delta) => {
    // The film hides the scene. It draws its next view a few times and then rests.
    covered.current = useGame.getState().stage === 'launch' ? covered.current + 1 : 0;
    if (covered.current > 3) return;
    craft.update(camera as PerspectiveCamera, Math.min(delta, 0.1));
    drawing.ship.enabled = craft.visible;
    drawing.composer.render();
    // Right beside the craft its path would run through the camera.
    if (craft.away < CLOSE_UP || approach.clear === 0) return;
    gl.autoClear = false;
    gl.clearDepth();
    gl.render(overlay, camera);
    gl.autoClear = true;
  }, 1);
  return null;
}

/**
 * Draws fewer pixels when the computer cannot keep up. Smooth matters more than sharp here.
 * It goes back up when there is room, and stops when fewer pixels do not help, as on a
 * browser that saves power by showing only 30 pictures a second.
 */
function Sharpness() {
  const setDpr = useThree((s) => s.setDpr);
  const gl = useThree((s) => s.gl);
  const watch = useRef({
    frames: 0,
    seconds: 0,
    wait: 2,
    stage: '',
    easy: 0,
    raises: 2,
    slow: 0,
    long: 0,
  });
  useFrame((_, delta) => {
    const { current } = watch;
    // One long break is a hidden tab or a picture being loaded. Several in a row are a slow computer.
    current.long = delta > 0.5 ? current.long + 1 : 0;
    if (current.long === 1) return;
    const { stage } = useGame.getState();
    if (stage !== current.stage)
      Object.assign(current, { stage, wait: 1.2, frames: 0, seconds: 0 });
    // Loading and the first pictures of a new scene say nothing about the computer.
    if ((current.wait -= delta) > 0) return;
    current.frames++;
    current.seconds += delta;
    if (current.seconds < 0.7) return;
    const perSecond = current.frames / current.seconds;
    current.frames = current.seconds = 0;
    const now = gl.getPixelRatio();
    if (current.slow > 0) {
      const helped = perSecond > current.slow * 1.12;
      current.slow = 0;
      if (!helped) {
        setDpr(Math.min(SHARPEST, now / LESS));
        current.wait = Infinity;
        return;
      }
    }
    current.easy = perSecond > 56 ? current.easy + 1 : 0;
    // Far too slow: go down in one step, and further than usual.
    const coarsest = perSecond < 20 ? ROUGH : COARSEST;
    if (perSecond < 45 && now > coarsest) {
      current.slow = perSecond;
      setDpr(Math.max(coarsest, now * Math.min(LESS, Math.sqrt(perSecond / 30))));
    } else if (current.easy >= 5 && current.raises > 0) {
      const sharpest = Math.min(SHARPEST, window.devicePixelRatio);
      if (now >= sharpest) return;
      current.raises--;
      current.easy = 0;
      setDpr(Math.min(sharpest, now / LESS));
    }
  });
  return null;
}
