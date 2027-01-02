/** Always the same stars for the same seed, over 1600 by `high`. A few of them are blue or warm. */
export function starField(seed: number, count: number, high: number) {
  let dice = seed;
  const next = () => (dice = (dice * 48271) % 2147483647) / 2147483647;
  next();
  return Array.from({ length: count }, (_, i) => {
    const [x, y] = [Math.round(next() * 1600), Math.round(next() * high)];
    const size = 0.6 + next() ** 6 * 2.6;
    return (
      <circle
        key={i}
        cx={x}
        cy={y}
        r={size.toFixed(2)}
        fill={['#fff', '#fff', '#cfe2ff', '#ffe9cf'][i % 4]}
        opacity={(0.25 + next() * 0.7).toFixed(2)}
      />
    );
  });
}
