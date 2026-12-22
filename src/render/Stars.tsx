import { useMemo } from 'react';
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { createRandom } from '../sim/rng.ts';

const COUNT = 1400;
const DISTANCE = 220;

/** A quiet, invented sky. It is there so that camera movement can be felt. */
export function Stars() {
  const geometry = useMemo(() => {
    const random = createRandom(7);
    const positions: number[] = [];
    const colors: number[] = [];
    const color = new Color();
    for (let i = 0; i < COUNT; i++) {
      const z = random() * 2 - 1;
      const angle = random() * 2 * Math.PI;
      const flat = Math.sqrt(1 - z * z);
      positions.push(
        flat * Math.cos(angle) * DISTANCE,
        flat * Math.sin(angle) * DISTANCE,
        z * DISTANCE,
      );
      const light = 0.12 + 0.75 * random() ** 6;
      color.setRGB(light, light * 0.98, light * 0.94);
      colors.push(color.r, color.g, color.b);
    }
    const stars = new BufferGeometry();
    stars.setAttribute('position', new Float32BufferAttribute(positions, 3));
    stars.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return stars;
  }, []);
  return (
    <points geometry={geometry}>
      <pointsMaterial size={1.6} sizeAttenuation={false} vertexColors depthWrite={false} />
    </points>
  );
}
