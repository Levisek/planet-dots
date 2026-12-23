import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { migrationRatio, applyMigration, GIANTS, MIGRATION_START, MIGRATION_END } from './filmMigration.js';
import { orbitalPosition } from './planetOrbits.js';
import { PLANET_BY_ID } from './planets.js';
import { sceneStart } from './animation.js';

test('stěhování: Neptun, Uran a Saturn ven, Jupiter kousek dovnitř, na konci dnešní dráhy', () => {
  for (const id of ['saturn', 'uranus', 'neptune']) assert.ok(migrationRatio(id, 0) < 0.9, id);
  assert.ok(migrationRatio('jupiter', 0) > 1);
  for (const id of GIANTS) assert.equal(migrationRatio(id, MIGRATION_END), 1);
  assert.equal(migrationRatio('earth', 0), 1);
  assert.ok(MIGRATION_START > sceneStart('migration') && MIGRATION_END < sceneStart('theia'));
});

test('stěhování: obři se nikdy nepředbíhají a pohyb nemá skok', () => {
  const au = { jupiter: 5.2, saturn: 9.55, uranus: 19.2, neptune: 30.07 };
  let prev = null;
  for (let t = MIGRATION_START - 1; t <= MIGRATION_END + 1; t += 1 / 30) {
    const r = GIANTS.map((id) => au[id] * migrationRatio(id, t));
    for (let i = 1; i < r.length; i++) assert.ok(r[i] > r[i - 1] * 1.3, `t=${t}`);
    if (prev) r.forEach((x, i) => assert.ok(Math.abs(x - prev[i]) < 0.15, `skok ${GIANTS[i]} t=${t}`));
    prev = r;
  }
});

test('applyMigration: na konci přesně tam, kde planeta dnes je', () => {
  const anchors = Object.fromEntries(GIANTS.map((id) => [id, new THREE.Object3D()]));
  const date = new Date('2026-12-23T00:00:00Z');
  applyMigration(anchors, date, MIGRATION_END);
  for (const id of GIANTS) {
    const p = orbitalPosition(PLANET_BY_ID[id], date);
    assert.ok(anchors[id].position.distanceTo(new THREE.Vector3(p.x, p.y, p.z)) < 1e-6, id);
  }
  applyMigration(anchors, date, 0);
  assert.ok(anchors.neptune.userData.migration < 1);
});
