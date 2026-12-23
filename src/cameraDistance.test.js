import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameraDistanceFor, overviewPose } from './cameraDistance.js';

test('měsíc/asteroid — max(r*6, r+2)', () => {
  // io: radiusPx 2.3 → r*6=13.8, r+2=4.3 → max=13.8
  const d = cameraDistanceFor('io', false, () => 2.3);
  assert.equal(d, Math.max(2.3 * 6, 2.3 + 2));
});

test('planeta bez regulárních měsíců → r*4.5', () => {
  // Merkur nemá měsíce
  const d = cameraDistanceFor('mercury', false, (id) => (id === 'mercury' ? 50 : 1));
  assert.equal(d, 50 * 4.5);
});

test('Jupiter — cap na radiusPx*40 a výsledek ≥ baseDist (fyzikální módu měsíce daleko)', () => {
  const getR = (id) => (id === 'jupiter' ? 90 : 3);
  const d = cameraDistanceFor('jupiter', true, getR);
  assert.equal(d, 90 * 40);
  assert.ok(d >= 90 * 4.5);
});

test('overviewPose: dráha Neptunu se vejde do šířky na monitoru i na telefonu', () => {
  for (const aspect of [16 / 9, 4 / 3, 3 / 4, 390 / 844]) {
    const p = overviewPose(1000, aspect);
    const d = Math.hypot(p.y, p.z);
    const tan = Math.tan((22.5 * Math.PI) / 180);
    // Každý bod kružnice o poloměru 1000 promítnutý kamerou, která hledí na střed.
    let mx = 0, my = 0;
    for (let i = 0; i < 360; i++) {
      const a = (i * Math.PI) / 180, x = 1000 * Math.cos(a), z = 1000 * Math.sin(a);
      const depth = d - (z * p.z) / d;
      mx = Math.max(mx, Math.abs(x) / (depth * tan * aspect));
      my = Math.max(my, Math.abs((z * p.y) / d) / (depth * tan));
    }
    assert.ok(mx < 1.05, `poměr ${aspect}: šířka ${mx}`);
    // Přední oblouk smí na šířku kousek pod časovou lištu — záběr zblízka.
    assert.ok(my < 1.2, `poměr ${aspect}: výška ${my}`);
  }
});

test('detail na výšku: těleso i Saturnův prstenec se vejdou do šířky displeje', () => {
  const aspect = 390 / 844;
  const tan = Math.tan((22.5 * Math.PI) / 180) * aspect;
  for (const [id, r, extent] of [['mercury', 3.15, 3.15], ['venus', 7.8, 7.8], ['saturn', 75, 175]]) {
    const d = cameraDistanceFor(id, false, () => r, aspect);
    assert.ok(extent / d / tan < 0.85, `${id}: ${(extent / d / tan).toFixed(2)} šířky`);
    assert.equal(cameraDistanceFor(id, false, () => r, 1.78), cameraDistanceFor(id, false, () => r));
  }
});
