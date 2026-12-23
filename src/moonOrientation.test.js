import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orbitNormal, tidalLockAxes } from './moonOrientation.js';
import { sphericalUV } from './textureUtils.js';
import { getRelativePosition } from './positionProvider.js';
import { poleToScene } from './coordinateFrame.js';
import { PLANET_BY_ID } from './planets.js';
import { MOONS } from './moons.js';
import { moonPeriodDays } from './moonOrbitLines.js';

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const T0 = Date.UTC(2026, 11, 23);

function frame(m, days = 0) {
  const at = (d) => getRelativePosition(m.id, new Date(T0 + d * 86400000));
  const { raDeg, decDeg } = PLANET_BY_ID[m.parent].pole;
  const pole = poleToScene(raDeg, decDeg);
  const rel = at(days);
  const n = orbitNormal(rel, at(days + moonPeriodDays(m) / 8), pole);
  return { rel, pole, axes: tidalLockAxes(rel, n) };
}

const LOCKED = MOONS.filter((m) => !m.chaoticRotation && !m.spinHours);

test('k planetě míří střed přivrácené strany (délka 0, šířka 0) — v každé fázi dráhy', () => {
  for (const m of LOCKED) {
    for (const part of [0, 0.3, 0.7]) {
      const { rel, axes } = frame(m, part * moonPeriodDays(m));
      const l = Math.hypot(rel.x, rel.y, rel.z);
      const d = { x: -rel.x / l, y: -rel.y / l, z: -rel.z / l };
      const [u, v] = sphericalUV(dot(d, axes.x), dot(d, axes.y), dot(d, axes.z), 1);
      assert.ok(Math.abs(u - 0.5) * 360 < 2, `${m.id}: délka ${(u - 0.5) * 360}`);
      assert.ok(Math.abs(v - 0.5) * 180 < 2, `${m.id}: šířka ${(v - 0.5) * 180}`);
    }
  }
});

test('osy jsou pravotočivá ortonormální báze (jinak by byla textura zrcadlově)', () => {
  for (const m of LOCKED) {
    const { axes: { x, y, z } } = frame(m);
    for (const a of [x, y, z]) assert.ok(Math.abs(dot(a, a) - 1) < 1e-9, m.id);
    assert.ok(Math.abs(dot(x, y)) < 1e-9 && Math.abs(dot(y, z)) < 1e-9, m.id);
    const det = x.x * (y.y * z.z - y.z * z.y) - x.y * (y.x * z.z - y.z * z.x) + x.z * (y.x * z.y - y.y * z.x);
    assert.ok(Math.abs(det - 1) < 1e-9, `${m.id}: det ${det}`);
  }
});

test('sever měsíce je na straně severu planety, i u Uranu a Tritonu', () => {
  for (const m of LOCKED) {
    const { pole, axes } = frame(m);
    assert.ok(dot(axes.y, pole) > 0, m.id);
  }
  const oberon = frame(MOONS.find((m) => m.id === 'oberon'));
  assert.ok(dot(oberon.axes.y, oberon.pole) > 0.99, 'Oberon obíhá v rovině rovníku Uranu');
});
