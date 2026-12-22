/** Prints the reference results as a table, plus how long a Moon prediction takes. */
import { predict } from '../src/sim/predict.ts';
import { MOON_FLIGHT, MOON_NODE, REFERENCE, moonPass } from '../tests/reference/cases.ts';

const rows = REFERENCE.map(({ test, value, expected, tolerance, unit, digits, actual }) => {
  const result = actual();
  return {
    Test: test,
    Value: value,
    Expected: `${expected} ${unit}`,
    Result: `${result.toFixed(digits)} ${unit}`,
    'Allowed difference': `${Number(tolerance.toPrecision(2))} ${unit}`,
    OK: Math.abs(result - expected) <= tolerance ? 'yes' : 'NO',
  };
});
console.table(rows);

console.log(
  `1 m/s more: closest approach ${moonPass(3111).toFixed(0)} km instead of ${moonPass().toFixed(0)}`,
);
console.log(`1 s later: closest approach ${moonPass(3110, MOON_NODE.time + 1).toFixed(0)} km`);

const runs = 200;
const start = performance.now();
for (let i = 0; i < runs; i++) predict(MOON_FLIGHT, [{ ...MOON_NODE, deltaV: 3110 + i / 100 }], 0);
console.log(`One Moon prediction takes ${((performance.now() - start) / runs).toFixed(2)} ms`);
if (rows.some((row) => row.OK === 'NO')) process.exitCode = 1;
