// The carousel only needs a fraction of the mesh density of a close-up view.
// Resample the ten individual capsule grids, preserving seams and the original
// surface normals. Leave the foil, carton, materials and master files intact.
import {readFile, writeFile} from "node:fs/promises";
import assert from "node:assert/strict";

const dir = new URL("../public/care/", import.meta.url);
const source = await readFile(new URL("lycron.bin", dir));
const model = JSON.parse(await readFile(new URL("lycron.json", dir), "utf8"));
const capsules = model.geometries.find(g => g.data.attributes.position.length === 10 * 73 * 121 * 3);
assert.ok(capsules, "Check the capsule grid format before rebuilding");
const grid = capsules.data;
assert.deepEqual(Object.keys(grid.attributes).sort(), ["normal", "position"]);
const stride = 3;
const samples = [], faces = [];
const oldFaces = new Uint32Array(source.buffer, source.byteOffset + grid.index.offset, grid.index.length);
for (let pill = 0; pill < 10; pill++) {
  const start = pill * 73 * 121;
  for (let row = 0; row <= 72; row += stride) {
    for (let col = 0; col <= 120; col += stride) {
      const vertex = start + row * 121 + col;
      const a = samples.length;
      samples.push(vertex);
      if (row === 72 || col === 120) continue;
      const first = ((pill * 72 + row) * 120 + col) * 6;
      assert.deepEqual([...oldFaces.subarray(first, first + 6)],
        [vertex, vertex + 121, vertex + 1, vertex + 121, vertex + 122, vertex + 1]);
      const b = a + 120 / stride + 1;
      faces.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
}
assert.ok(samples.length < 65536);
const chunks = [];
let offset = 0;
for (const {data} of model.geometries) {
  for (const part of [...Object.values(data.attributes), data.index].filter(Boolean)) {
    let values = new globalThis[part.type](source.buffer, source.byteOffset + part.offset, part.length);
    if (part === grid.index) {
      values = new Uint16Array(faces);
    } else if (data === grid) {
      const compact = new Float32Array(samples.length * 3);
      samples.forEach((v, i) => compact.set(values.subarray(v * 3, v * 3 + 3), i * 3));
      values = compact;
    }
    const pad = (4 - offset % 4) % 4;
    chunks.push(Buffer.alloc(pad), Buffer.from(values.buffer, values.byteOffset, values.byteLength));
    Object.assign(part, {offset: offset + pad, length: values.length, type: values.constructor.name});
    offset = part.offset + values.byteLength;
  }
}
await writeFile(new URL("lycron-stage.json", dir), JSON.stringify(model));
await writeFile(new URL("lycron-stage.bin", dir), Buffer.concat(chunks));
console.log(`Lycron carousel geometry: ${source.length} to ${offset} bytes`);
