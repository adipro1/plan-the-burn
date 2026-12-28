import { gzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { unzip } from '../../src/render/land/unzip.ts';

const model = new TextEncoder().encode('glTF and then the building');
const asBuffer = (bytes: Uint8Array): ArrayBuffer => new Uint8Array(bytes).buffer;

test('a zipped building is unpacked', async () => {
  expect(new Uint8Array(await unzip(asBuffer(gzipSync(model))))).toEqual(model);
});

test('a building that the server of itch.io already had unpacked stays as it is', async () => {
  expect(new Uint8Array(await unzip(asBuffer(model)))).toEqual(model);
});
