import { test } from 'node:test';
import assert from 'node:assert/strict';
import { declutter, isBehindSphere } from './labelDeclutter.js';

const lbl = (x, y, priority, w = 40, h = 8) => ({ x, y, w, h, priority });

test('nepřekrývající se popisky zůstanou na místě', () => {
  const out = declutter([lbl(0, 0, 1), lbl(200, 0, 1)]);
  assert.deepEqual(out, [{ shift: 0, hidden: false }, { shift: 0, hidden: false }]);
});

test('při kolizi zůstane vyšší priorita, nižší se posune nahoru', () => {
  const out = declutter([lbl(0, 0, 1), lbl(10, 2, 5)]);
  assert.deepEqual(out[1], { shift: 0, hidden: false });
  assert.equal(out[0].hidden, false);
  assert.ok(out[0].shift >= 1);
});

test('když není místo ani po posunu, nižší priorita se skryje', () => {
  const items = [lbl(0, 0, 9), lbl(0, 0, 8), lbl(0, 0, 7), lbl(0, 0, 1)];
  const out = declutter(items, { maxShift: 2 });
  assert.deepEqual(out.map((o) => o.shift).slice(0, 3), [0, 1, 2]);
  assert.equal(out[3].hidden, true);
});

test('isBehindSphere: bod za koulí ano, před ní a vedle ne', () => {
  const cam = { x: 0, y: 0, z: 100 };
  const c = { x: 0, y: 0, z: 0 };
  assert.equal(isBehindSphere(cam, { x: 0, y: 0, z: -50 }, c, 10), true);
  assert.equal(isBehindSphere(cam, { x: 0, y: 0, z: 50 }, c, 10), false);
  assert.equal(isBehindSphere(cam, { x: 30, y: 0, z: -50 }, c, 10), false);
});

test('declutter: popisek neleží na cizím kotouči (posune se mimo)', () => {
  const items = [{ x: 100, y: 100, w: 40, h: 8, priority: 1 }];
  const out = declutter(items, { obstacles: [{ x: 100, y: 90, r: 12 }] });
  assert.equal(out[0].hidden, false);
  assert.notEqual(out[0].shift, 0);
});

test('declutter: když se nevejde mimo překážku, skryje se', () => {
  const items = [{ x: 100, y: 100, w: 40, h: 8, priority: 1 }];
  const out = declutter(items, { obstacles: [{ x: 100, y: 100, r: 200 }] });
  assert.equal(out[0].hidden, true);
});

test('popisek tělesa u kraje okna se přisune dovnitř, těleso mimo okno nechá být', () => {
  const bounds = { l: 4, r: 386 };
  const it = { x: 380, y: 100, w: 60, h: 10, priority: 1 };
  const [a] = declutter([it], { bounds });
  assert.equal(a.hidden, false);
  assert.equal(it.x + a.dx + it.w / 2, bounds.r);
  const [b] = declutter([{ ...it, x: 460 }], { bounds });
  assert.equal(b.dx ?? 0, 0);
});
