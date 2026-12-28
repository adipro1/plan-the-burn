/** A number from 0 to 1 that looks like chance and is always the same. */
const scatter = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};
/** Places in percent of the sky. Its lower part stays empty. */
export const STARS = Array.from({ length: 54 }, (_, i) => ({
  x: scatter(i) * 100,
  y: scatter(i + 99) ** 1.3 * 60,
  r: 0.45 + 0.75 * scatter(i + 222) ** 3,
}));
