import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useLayoutEffect } from 'react';
import { tick } from '../state/flightStore.ts';
import { Earth } from './Earth.tsx';
import { FlightPaths } from './FlightPaths.tsx';
import { Markers } from './Markers.tsx';

const FIELD_OF_VIEW = 30;
/** How much of the view the orbit should fill. */
const FILL = 0.84;
const ORBIT_RADIUS = 6.78;
/**
 * Seen from the side where the craft flies from left to right over the top. The angle is small
 * enough that the whole orbit stays in sight around the edge of the planet.
 */
const VIEW = { sideways: 0.17, upwards: 0.07 };

export function FlightScene({ markers }: { markers: RefObject<HTMLElement | null> }) {
  return (
    <Canvas camera={{ fov: FIELD_OF_VIEW, near: 0.5, far: 400 }} dpr={[1, 2]}>
      <Clock />
      <CameraRig />
      <Earth />
      <FlightPaths />
      <Markers container={markers} />
      <OrbitControls enablePan={false} enableDamping minDistance={14} maxDistance={90} />
    </Canvas>
  );
}

/** Runs first in every frame, so everything drawn afterwards shows the same moment. */
function Clock() {
  // A long pause, such as a hidden tab, must not make the flight jump ahead.
  useFrame((_, delta) => tick(Math.min(delta, 0.1)));
  return null;
}

/** Frames the whole orbit, whatever the shape of the window. */
function CameraRig() {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const share = Math.min(1, size.width / size.height) * FILL;
    const spread = Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180) * share;
    const distance = ORBIT_RADIUS * Math.sqrt(1 + 1 / spread ** 2);
    const { sideways, upwards } = VIEW;
    camera.position.set(
      -Math.sin(sideways) * Math.cos(upwards) * distance,
      Math.sin(upwards) * distance,
      -Math.cos(sideways) * Math.cos(upwards) * distance,
    );
    camera.lookAt(0, 0, 0);
  }, [camera, size]);
  return null;
}
