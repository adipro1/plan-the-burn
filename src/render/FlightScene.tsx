import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { type RefObject, memo, useEffect, useMemo, useRef } from 'react';
import { Color, type PerspectiveCamera } from 'three';
import type { Trajectory } from '../sim/flight.ts';
import { tick, useFlight } from '../state/flightStore.ts';
import { film, tickFilm, useGame } from '../state/gameStore.ts';
import { Earth } from './Earth.tsx';
import { FlightPaths } from './FlightPaths.tsx';
import { Markers } from './Markers.tsx';
import { Stars } from './Stars.tsx';
import { CameraDriver, FIELD_OF_VIEW } from './camera.ts';
import { LaunchFilm } from './launchFilm.ts';
import { type PlanMotion, createMotion, moveMotion } from './motion.ts';
import { type SampledPath, samplePath } from './samplePath.ts';

const SHARPEST = 2;
const COARSEST = 0.75;
const GROUND = new Color('#0b0c0e');
/** Small screens cannot show the large pictures of Earth, so they do not download them. */
const detailed = Math.max(window.innerWidth, window.innerHeight) > 1000;

/** Never drawn again by React after the start, so the chosen sharpness is kept. */
export const FlightScene = memo(function FlightScene({
  markers,
  onClose,
}: {
  markers: RefObject<HTMLElement | null>;
  /** The planned path has just become an orbit. */
  onClose: () => void;
}) {
  const motion = useMemo(() => createMotion(), []);
  const setReady = useGame((s) => s.setReady);
  const flying = useGame((s) => s.stage !== 'title' && s.stage !== 'launch');
  const flownPath = useRef<SampledPath | null>(null);
  return (
    <Canvas
      camera={{ fov: FIELD_OF_VIEW, near: 0.2, far: 400 }}
      dpr={[1, SHARPEST]}
      scene={{ background: GROUND }}
    >
      <Director motion={motion} flownPath={flownPath} onClose={onClose} />
      <Sharpness />
      <Stars />
      <Earth detailed={detailed} onReady={setReady} />
      <group visible={flying}>
        <FlightPaths motion={motion} flownPath={flownPath} />
      </group>
      <Markers container={markers} motion={motion} />
      <Projector />
    </Canvas>
  );
});

/** Runs first in every frame, so everything drawn afterwards shows the same moment. */
function Director({
  motion,
  flownPath,
  onClose,
}: {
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
    driver.update(camera as PerspectiveCamera, size, motion, flownPath.current, seconds);
  });
  return null;
}

/** Decides what is drawn: the launch film while it runs, and otherwise the flight. */
function Projector() {
  const gl = useThree((s) => s.gl);
  const launch = useMemo(() => new LaunchFilm(), []);
  useEffect(() => {
    // Prepared while the title is showing, so the film starts without a hitch.
    launch.update(0, 1);
    void gl.compileAsync(launch.scene, launch.camera);
    return () => launch.dispose();
  }, [gl, launch]);
  // The number makes this run after everything else, and take over the drawing.
  useFrame(({ scene, camera, size }, delta) => {
    tickFilm(Math.min(delta, 0.1));
    if (useGame.getState().stage === 'launch') {
      launch.update(film.t, size.width / size.height);
      gl.render(launch.scene, launch.camera);
    } else gl.render(scene, camera);
  }, 1);
  return null;
}

/** Draws fewer pixels when the computer cannot keep up. Smooth matters more than sharp here. */
function Sharpness() {
  const setDpr = useThree((s) => s.setDpr);
  const gl = useThree((s) => s.gl);
  const watch = useRef({ frames: 0, seconds: 0 });
  useFrame((_, delta) => {
    const { current } = watch;
    // Leave out hidden tabs and other long breaks.
    if (delta > 0.5) return;
    current.frames++;
    current.seconds += delta;
    if (current.seconds < 0.7) return;
    const perSecond = current.frames / current.seconds;
    const now = gl.getPixelRatio();
    if (perSecond < 45 && now > COARSEST) setDpr(Math.max(COARSEST, now * 0.75));
    current.frames = 0;
    current.seconds = 0;
  });
  return null;
}
