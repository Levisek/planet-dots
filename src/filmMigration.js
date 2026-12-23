// filmMigration — scéna „Obři se stěhují" (docs/vznik-plan.md, etapa F).
//
// Podle modelu z Nice vznikli obři blíž u sebe a do dnešních drah se
// rozestoupili až později: Neptun, Uran a Saturn ven, Jupiter o kousek dovnitř.
// Do začátku scény proto planety (i mezery v disku) sedí na START_AU, během ní
// doputují na dnešní místo a přitom obíhají. Zbytky disku za Neptunem
// rozmetá formationIntro. Výchozí vzdálenosti jsou přibližné, modely se liší.

import * as THREE from 'three';
import { sceneStart } from './animation.js';
import { PLANET_BY_ID } from './planets.js';
import { orbitalPosition } from './planetOrbits.js';
import { samplePlanetOrbit } from './orbitLines.js';
import { isFyzikalni, onModeChange } from './simMode.js';

export const MIGRATION_START = sceneStart('migration') + 1.4;   // dojede záběr na Slunce
export const MIGRATION_END = sceneStart('theia') - 0.8;       // pak kamera letí k Zemi
const TODAY_AU = { jupiter: 5.2, saturn: 9.55, uranus: 19.2, neptune: 30.07 };
const START_AU = { jupiter: 5.4, saturn: 8.3, uranus: 14, neptune: 22 };
export const GIANTS = Object.keys(START_AU);
// O kolik dnů jsou obři během filmu pozadu za dneškem (doženou to stěhováním):
// Neptun ujede 42°, Jupiter půldruhého oběhu — poměry podle Keplera.
const LAG_DAYS = 7000;

const smooth = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
const progress = (t) => smooth((t - MIGRATION_START) / (MIGRATION_END - MIGRATION_START));

/** Vzdálenost obra v čase filmu jako podíl dnešní (AU / AU). */
export function migrationRatio(id, t) {
  const from = START_AU[id];
  if (!from) return 1;
  const p = progress(t);
  return p >= 1 ? 1 : (from + (TODAY_AU[id] - from) * p) / TODAY_AU[id];
}

/** Totéž v jednotkách scény (Pochopení stlačuje vzdálenosti mocninou 0,6). */
const sceneRatio = (id, t) => (isFyzikalni() ? migrationRatio(id, t) : Math.pow(migrationRatio(id, t), 0.6));

/** Přepíše polohy obrů podle času filmu; volat po updatePlanetOrbits. */
export function applyMigration(anchors, date, t) {
  const lag = LAG_DAYS * (1 - progress(t)) * 86400000;
  for (const id of GIANTS) {
    const k = sceneRatio(id, t);
    const p = orbitalPosition(PLANET_BY_ID[id], new Date(date.getTime() - lag));
    anchors[id].position.set(p.x * k, p.y * k, p.z * k);
    anchors[id].userData.migration = k; // formationIntro: kam až sahal disk
  }
}

/** Dráhy obrů během scény: oranžově odkud, modře kde právě jsou. */
export function createMigrationLines(scene) {
  const mat = (color) => new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
  const oldMat = mat(0xff9a4a), nowMat = mat(0x9db4d4);
  let lines = null;
  const clear = () => {
    for (const l of lines ?? []) { scene.remove(l.old, l.now); l.old.geometry.dispose(); }
    lines = null;
  };
  onModeChange(clear); // jiné měřítko → postavit znovu
  return {
    update(t) {
      const a = smooth((t - MIGRATION_START + 0.8) / 0.8) * (1 - smooth((t - MIGRATION_END) / 0.8));
      if (a <= 0) { if (lines) clear(); return; }
      lines ??= GIANTS.map((id) => {
        const geom = new THREE.BufferGeometry().setFromPoints(samplePlanetOrbit(PLANET_BY_ID[id]));
        const old = new THREE.Line(geom, oldMat), now = new THREE.Line(geom, nowMat);
        scene.add(old, now);
        return { id, old, now };
      });
      oldMat.opacity = 0.45 * a;
      nowMat.opacity = 0.75 * a;
      for (const l of lines) {
        l.old.scale.setScalar(sceneRatio(l.id, 0));
        l.now.scale.setScalar(sceneRatio(l.id, t));
      }
    },
    end: clear,
  };
}
