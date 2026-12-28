/**
 * Packs what `land/ground.py` and `land/trees.py` wrote: `node scripts/pack-ground.mjs`, once after
 * them. Of each height only the difference to its neighbours is kept, which is nearly always the
 * same small number, so the file gets fifteen times smaller. `src/render/land/grid.ts` undoes it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

/** Steps for each metre of height. */
const STEPS = 128;
const PLACE = 'public/land/';

function ground() {
  const file = readFileSync(`${PLACE}ground.bin`);
  if (file[0] === 0x1f && file[1] === 0x8b) throw new Error('The ground is packed already');
  const { buffer } = new Uint8Array(file);
  const [n] = new Uint32Array(buffer, 0, 1);
  const at = new Float32Array(buffer, 4, n * n * 3);
  const normals = new Int8Array(buffer, 4 + n * n * 12, n * n * 4);
  const lines = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) {
    lines[i] = at[i * 3];
    lines[n + i] = at[i * n * 3 + 2];
  }
  const heights = Int32Array.from({ length: n * n }, (_, i) => Math.round(at[i * 3 + 1] * STEPS));
  const count = n * n;
  // First all low bytes, then all high ones, then the slopes to the east, up and to the north.
  const bytes = new Uint8Array(count * 5);
  const near = (i, j) => (i < 0 || j < 0 ? 0 : heights[j * n + i]);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const step = heights[k] - near(i - 1, j) - near(i, j - 1) + near(i - 1, j - 1);
      if (step < -32768 || step > 32767) throw new Error('Too steep');
      bytes[k] = step & 255;
      bytes[count + k] = (step >> 8) & 255;
      for (let axis = 0; axis < 3; axis++)
        bytes[count * (2 + axis) + k] =
          (normals[k * 4 + axis] - (i > 0 ? normals[k * 4 - 4 + axis] : 0)) & 255;
    }
  return Buffer.concat([
    Buffer.from(new Uint32Array([n, STEPS]).buffer),
    Buffer.from(lines.buffer),
    bytes,
  ]);
}

const packed = gzipSync(ground(), { level: 9 });
const plants = readFileSync(`${PLACE}trees.bin`);
writeFileSync(`${PLACE}ground.bin`, packed);
if (plants[0] !== 0x1f || plants[1] !== 0x8b)
  writeFileSync(`${PLACE}trees.bin`, gzipSync(plants, { level: 9 }));
console.log(`ground.bin: ${(packed.length / 1e3).toFixed(0)} KB`);
