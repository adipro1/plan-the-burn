import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber';
import { type RefObject, memo, useEffect, useMemo, useRef } from 'react';
import {
  ACESFilmicToneMapping,
  Color,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  Scene,
  SphereGeometry,
} from 'three';
import type { Trajectory } from '../sim/flight.ts';
import { tick, useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { CraftView } from './CraftView.ts';
import { Earth } from './Earth.tsx';
import { Goals } from './Goals.tsx';
import { Fleet } from './Fleet.tsx';
import { FlightPaths } from './FlightPaths.tsx';
import { Markers } from './Markers.tsx';
import { Picture } from './Picture.ts';
import { Stars } from './Stars.tsx';
import { workshop } from './WorkshopView.ts';
import { CameraDriver, FIELD_OF_VIEW, approach } from './camera.ts';
import { type PlanMotion, createMotion, moveMotion } from './motion.ts';
import { type SampledPath, samplePath } from './samplePath.ts';
import { EARTH_RADIUS } from './scale.ts';

const SHARPEST = 2;
/** Real pixels that the picture has at most. More cannot be told apart. */
const MOST_PIXELS = 3.7e6;
/** The planet starts with this many, and gets more when the computer has time left. */
const FIRST_PIXELS = 1.3e6;
/**
 * From sharp to coarse: the share of the pixels in each direction that the planet gets, and the
 * craft. That stays sharp until the planet alone does not help enough, and the lines always do.
 */
const LEVELS = [
  [1, 1],
  [0.85, 1],
  [0.7, 1],
  [0.58, 1],
  [0.48, 1],
  [0.4, 0.75],
  [0.34, 0.6],
] as const;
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
  const flying = useGame((s) => ['flight', 'naming', 'founded'].includes(s.stage));
  const atHome = useGame((s) => s.stage === 'headquarters');
  const flownPath = useRef<SampledPath | null>(null);
  return (
    <Canvas
      camera={{ fov: FIELD_OF_VIEW, near: 0.2, far: 400 }}
      dpr={sharpest()}
      gl={{ toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.82 }}
      scene={{ background: GROUND }}
    >
      <Director panel={panel} motion={motion} flownPath={flownPath} onClose={onClose} />
      <Stars />
      <Earth detailed={detailed} onReady={setReady} />
      {createPortal(
        <group visible={flying}>
          <FlightPaths motion={motion} flownPath={flownPath} />
          <Goals visible={flying} />
        </group>,
        overlay,
      )}
      {createPortal(<Fleet visible={atHome} />, overlay)}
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
    new SphereGeometry(EARTH_RADIUS, 128, 64),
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
  const craft = useMemo(() => new CraftView(), []);
  const picture = useMemo(() => new Picture(), []);
  useEffect(() => () => picture.dispose(), [picture]);
  const sharpness = useSharpness();
  useEffect(() => {
    // Without its model the craft is still there, as a mark on its path.
    craft.load(gl).catch((error: unknown) => {
      console.warn('The spacecraft could not be loaded.', error);
    });
  }, [craft, gl]);

  // The number makes this run after everything else, and take over the drawing.
  const covered = useRef(0);
  const rested = useRef(0);
  useFrame((_, delta) => {
    // The film hides the scene. It draws its next view a few times and then rests.
    const { stage } = useGame.getState();
    covered.current = stage === 'launch' ? covered.current + 1 : 0;
    if (covered.current > 3) return;
    // From headquarters the way leads to the workshop, so it is made ready there.
    if (stage === 'headquarters' || stage === 'workshop') workshop.start(gl);
    if (stage === 'workshop') {
      const changed = workshop.update(size.width, size.height, Math.min(delta, 0.1));
      // A craft that nobody turns or changes stays on the screen without drawing it again.
      rested.current = changed ? 0 : rested.current + 1;
      if (!workshop.ready) gl.clear();
      if (!workshop.ready || rested.current > 3) return;
      sharpness.watch(delta);
      const [planet, ship] = sharpness.shares;
      const share = Math.min(ship, planet < 0.5 ? 0.75 : 1);
      picture.setSize(size.width, size.height, gl.getPixelRatio(), 0.1, share);
      picture.render(gl, null, workshop);
      return;
    }
    rested.current = 0;
    craft.update(camera as PerspectiveCamera, Math.min(delta, 0.1));
    sharpness.watch(delta);
    const [planet, ship] = sharpness.shares;
    picture.setSize(size.width, size.height, gl.getPixelRatio(), planet, ship);
    picture.render(
      gl,
      { scene, camera: camera as PerspectiveCamera },
      craft.visible && stage !== 'headquarters' ? craft : null,
    );
    // Right beside the craft its path would run through the camera.
    if (stage !== 'headquarters' && (craft.away < CLOSE_UP || approach.clear === 0)) return;
    gl.autoClear = false;
    gl.clearDepth();
    gl.render(overlay, camera);
    gl.autoClear = true;
  }, 1);
  return null;
}

/** Real pixels for each CSS pixel, as many as the screen has but no senseless number. */
function sharpest(): number {
  const most = Math.sqrt(MOST_PIXELS / (window.innerWidth * window.innerHeight));
  return Math.min(SHARPEST, window.devicePixelRatio, Math.max(1, most));
}

/**
 * Draws fewer pixels when the computer cannot keep up. Smooth matters more than sharp here.
 * It goes back up when there is room, and stops when fewer pixels do not help, as on a
 * browser that saves power by showing only 30 pictures a second.
 */
function useSharpness() {
  return useMemo(() => {
    const pixels = window.innerWidth * window.innerHeight * sharpest() ** 2;
    const first = LEVELS.findIndex(([share]) => pixels * share ** 2 <= FIRST_PIXELS);
    let level = first < 0 ? 4 : Math.min(4, first);
    let [frames, seconds, easy, raises, slow, long] = [0, 0, 0, 4, 0, 0];
    let before = level;
    let wait = 1;
    let shown = '';
    const choose = (next: number) => {
      before = level;
      level = next;
    };
    return {
      get shares() {
        return LEVELS[level] ?? LEVELS[0];
      },
      watch(delta: number) {
        // One long break is a hidden tab or a picture being loaded. Several in a row are a slow computer.
        long = delta > 0.5 ? long + 1 : 0;
        if (long === 1) return;
        const { stage } = useGame.getState();
        if (stage !== shown)
          [shown, wait, frames, seconds, slow] = [stage, Math.max(wait, 0.6), 0, 0, 0];
        // Loading and the first pictures of a new scene say nothing about the computer.
        if ((wait -= delta) > 0) return;
        frames++;
        seconds += delta;
        if (seconds < 0.5 || (frames < 6 && seconds < 2)) return;
        const perSecond = frames / seconds;
        frames = seconds = 0;
        if (slow > 0) {
          const helped = perSecond > slow * 1.08;
          slow = 0;
          // Below 25 it is not a power saver, and every bit counts.
          if (!helped && perSecond > 25) {
            choose(before);
            wait = Infinity;
            return;
          }
        }
        easy = perSecond > 56 ? easy + 1 : 0;
        if (perSecond < 50 && level < LEVELS.length - 1) {
          slow = perSecond;
          // Far too slow: several steps at once.
          choose(
            Math.min(LEVELS.length - 1, level + (perSecond < 15 ? 6 : perSecond < 30 ? 2 : 1)),
          );
        } else if (easy >= 4 && raises > 0 && level > 0) {
          raises--;
          easy = 0;
          choose(level - 1);
        }
      },
    };
  }, []);
}
