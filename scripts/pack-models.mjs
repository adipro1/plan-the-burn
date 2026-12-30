/**
 * Packs the models of the land: `node scripts/pack-models.mjs in.glb out.model ...`. Blender's files
 * hold more digits than anybody can see, in an order that packs badly. This rounds the places to
 * less than a tenth of a millimetre for a whole building, puts the corners in the order in which
 * they are drawn, and packs them with meshoptimizer, which Three.js unpacks. Then all is zipped.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer';

const EXTENSION = 'EXT_meshopt_compression';
const SIZES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** Steps for each metre, or each whole picture. Normals need fewer. */
const STEPS = { NORMAL: 2 ** 10, TEXCOORD_0: 2 ** 14 };

await MeshoptEncoder.ready;

function open(file) {
  let data = readFileSync(file);
  if (data[0] === 0x1f && data[1] === 0x8b) data = gunzipSync(data);
  const size = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + size).toString());
  if (json.extensionsUsed?.includes(EXTENSION)) throw new Error(`${file} is packed already`);
  return { json, bin: data.subarray(28 + size) };
}

/** The values of an accessor without gaps, one entry after the other. */
function read({ json, bin }, index) {
  const { bufferView, byteOffset = 0, componentType, type, count } = json.accessors[index];
  const view = json.bufferViews[bufferView];
  const bytes = SIZES[componentType] * PARTS[type];
  const stride = view.byteStride ?? bytes;
  const from = (view.byteOffset ?? 0) + byteOffset;
  const out = Buffer.alloc(count * bytes);
  for (let i = 0; i < count; i++)
    bin.copy(out, i * bytes, from + i * stride, from + i * stride + bytes);
  return { data: new Uint8Array(out), bytes, count, componentType };
}

/** So many steps for a metre that the largest place still fits into 17 bits. */
const stepsFor = (name, floats) =>
  STEPS[name] ??
  2 **
    (16 - Math.ceil(Math.log2(floats.reduce((most, one) => Math.max(most, Math.abs(one)), 1e-3))));

function pack(file) {
  const model = open(file);
  const { json } = model;
  const views = [];
  const chunks = [];
  let packed = 0;
  let whole = 0;
  const add = (data, count, stride, mode) => {
    const bytes = MeshoptEncoder.encodeGltfBuffer(data, count, stride, mode, 0);
    const room = Buffer.alloc(Math.ceil(bytes.length / 4) * 4);
    room.set(bytes);
    chunks.push(room);
    views.push({
      buffer: 1,
      byteOffset: whole,
      byteLength: data.length,
      ...(mode === 'ATTRIBUTES' && { byteStride: stride, target: 34962 }),
      ...(mode === 'TRIANGLES' && { target: 34963 }),
      extensions: {
        [EXTENSION]: {
          buffer: 0,
          byteOffset: packed,
          byteLength: bytes.length,
          byteStride: stride,
          mode,
          count,
        },
      },
    });
    packed += room.length;
    whole += Math.ceil(data.length / 4) * 4;
    return views.length - 1;
  };
  const done = new Map();
  for (const { primitives } of json.meshes)
    for (const primitive of primitives) {
      const key = JSON.stringify([primitive.attributes, primitive.indices]);
      if (done.has(key)) continue;
      done.set(key, true);
      if (primitive.indices === undefined || (primitive.mode ?? 4) !== 4)
        throw new Error('Only triangles with a list of corners');
      const list = read(model, primitive.indices);
      const { buffer } = list.data;
      const corners = Uint32Array.from(
        list.bytes === 4 ? new Uint32Array(buffer) : new Uint16Array(buffer),
      );
      const [places, used] = MeshoptEncoder.reorderMesh(corners, true, true);
      for (const [name, index] of Object.entries(primitive.attributes)) {
        const { data, bytes, count, componentType } = read(model, index);
        if (componentType === 5126) {
          const floats = new Float32Array(data.buffer);
          const steps = stepsFor(name, floats);
          for (let i = 0; i < floats.length; i++) floats[i] = Math.round(floats[i] * steps) / steps;
        }
        const stride = Math.ceil(bytes / 4) * 4;
        const out = new Uint8Array(used * stride);
        for (let i = 0; i < count; i++) {
          const to = places[i];
          if (to < used) out.set(data.subarray(i * bytes, (i + 1) * bytes), to * stride);
        }
        const accessor = json.accessors[index];
        delete accessor.byteOffset;
        Object.assign(accessor, { bufferView: add(out, used, stride, 'ATTRIBUTES'), count: used });
        if (name === 'POSITION') {
          const values = read(
            {
              json: {
                accessors: [{ ...accessor, bufferView: 0 }],
                bufferViews: [{ byteStride: stride }],
              },
              bin: Buffer.from(out),
            },
            0,
          );
          const found =
            componentType === 5126
              ? new Float32Array(values.data.buffer)
              : new Int16Array(values.data.buffer);
          for (const [end, best] of [
            ['min', Math.min],
            ['max', Math.max],
          ])
            accessor[end] = [0, 1, 2].map((axis) => {
              let most = found[axis];
              for (let i = axis; i < found.length; i += 3) most = best(most, found[i]);
              return most;
            });
        }
      }
      const wide = used > 65535;
      const accessor = json.accessors[primitive.indices];
      delete accessor.byteOffset;
      accessor.componentType = wide ? 5125 : 5123;
      const stored = new Uint8Array((wide ? corners : Uint16Array.from(corners)).buffer);
      accessor.bufferView = add(stored, corners.length, wide ? 4 : 2, 'TRIANGLES');
    }
  json.bufferViews = views;
  json.buffers = [
    { byteLength: packed },
    { byteLength: whole, extensions: { [EXTENSION]: { fallback: true } } },
  ];
  for (const list of ['extensionsUsed', 'extensionsRequired'])
    json[list] = [...new Set([...(json[list] ?? []), EXTENSION])];
  let text = JSON.stringify(json);
  text += ' '.repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
  const head = Buffer.alloc(20);
  const all = 28 + Buffer.byteLength(text) + packed;
  for (const [i, value] of [0x46546c67, 2, all, Buffer.byteLength(text), 0x4e4f534a].entries())
    head.writeUInt32LE(value, i * 4);
  const middle = Buffer.alloc(8);
  middle.writeUInt32LE(packed, 0);
  middle.writeUInt32LE(0x004e4942, 4);
  return gzipSync(Buffer.concat([head, Buffer.from(text), middle, ...chunks]), { level: 9 });
}

const files = process.argv.slice(2);
for (let i = 0; i < files.length; i += 2) {
  const before = readFileSync(files[i]).length;
  const data = pack(files[i]);
  writeFileSync(files[i + 1], data);
  console.log(
    `${files[i + 1]}: ${(before / 1e3).toFixed(0)} KB, now ${(data.length / 1e3).toFixed(0)} KB`,
  );
}
