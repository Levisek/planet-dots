import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseShape, buildShapeMesh } from './shapeModel.js';
import { MOONS } from './moons.js';
import { ASTEROIDS } from './asteroids.js';

const BODIES = [...MOONS, ...ASTEROIDS].filter((b) => b.model);
const read = (b) => {
  const f = fs.readFileSync(new URL(`../${b.model}`, import.meta.url));
  return f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength);
};

test('tvary: sedm těles, uzavřená síť, nejdelší poloosa = 1', () => {
  assert.equal(BODIES.length, 7);
  for (const b of BODIES) {
    const { vertices, faces } = parseShape(read(b));
    let max = 0;
    for (let i = 0; i < vertices.length; i += 3) max = Math.max(max, Math.hypot(vertices[i], vertices[i + 1], vertices[i + 2]) / 32767);
    assert.ok(Math.abs(max - 1) < 0.001, `${b.id}: ${max}`);
    // Uzavřená síť: každá hrana právě jednou v každém směru (žádné díry).
    const edges = new Set();
    for (let i = 0; i < faces.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const e = faces[i + k] * 65536 + faces[i + ((k + 1) % 3)];
        assert.ok(!edges.has(e), `${b.id}: hrana dvakrát`);
        edges.add(e);
      }
    }
    for (const e of edges) assert.ok(edges.has((e % 65536) * 65536 + Math.floor(e / 65536)), `${b.id}: díra v síti`);
  }
});

test('tvary: trojúhelníky míří ven a barvy jsou lineární 0..1', () => {
  for (const b of BODIES) {
    const mesh = buildShapeMesh(parseShape(read(b)), 2);
    const p = mesh.geometry.attributes.position.array;
    let vol = 0;
    for (let i = 0; i < p.length; i += 9) {
      vol += (p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7])
        - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6])
        + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6])) / 6;
    }
    assert.ok(vol > 0.3 * (4 / 3) * Math.PI * 8 * 0.5, `${b.id}: objem ${vol}`);
    assert.ok(mesh.geometry.attributes.color.array.every((c) => c >= 0 && c <= 1), b.id);
  }
});

test('parseShape odmítne useknutý i cizí soubor', () => {
  const buf = read(BODIES[0]);
  assert.throws(() => parseShape(buf.slice(0, -5)), /délku/);
  assert.throws(() => parseShape(new TextEncoder().encode('<!DOCTYPE html><html></html>').buffer), /DSH1/);
});
