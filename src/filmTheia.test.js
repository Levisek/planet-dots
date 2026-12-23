import { test } from 'node:test';
import assert from 'node:assert/strict';
import { theiaCloseUp, moltenAlpha, IMPACT_AT } from './filmTheia.js';
import { formationFocus } from './formationFilm.js';
import { PHASES, sceneStart, sceneEnd, LIVE_START } from './animation.js';

test('náraz leží ve své scéně a kamera je v tu chvíli u Země', () => {
  assert.ok(IMPACT_AT > sceneStart('theia') && IMPACT_AT < sceneEnd('theia'));
  const f = formationFocus(IMPACT_AT);
  assert.equal(f.id, 'earth');
  assert.equal(f.w, 1);
  assert.equal(theiaCloseUp(IMPACT_AT), 1);
});

test('Měsíc se začne skládat až po nárazu a hotový je dřív, než kamera odletí', () => {
  const ph = PHASES.find((p) => p.parentId === 'earth');
  assert.ok(ph.start > IMPACT_AT);
  assert.ok(theiaCloseUp(ph.end) === 1);
});

test('mimo scénu je Země zvětšená jako v přehledu a není roztavená', () => {
  for (const t of [0, sceneStart('migration'), LIVE_START]) {
    assert.equal(theiaCloseUp(t), 0);
    assert.equal(moltenAlpha(t), 0);
  }
  assert.ok(moltenAlpha(IMPACT_AT + 1) > 0.99);
});
