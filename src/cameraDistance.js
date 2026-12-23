// cameraDistance — jak daleko od tělesa má kamera stát v detail view.
// Pure funkce (bez Three); poloměr tělesa dodá main.js callbackem
// getBodyRadiusRaw (Slunce mění velikost s módem).

import { PLANET_BY_ID } from './planets.js';
import { MOONS } from './moons.js';
import { moonDisplaySemiMajor } from './moonScale.js';

/**
 * Výchozí poloha kamery přehledu. Na šířku ~27° nad rovinou drah; na výšku
 * (telefon) dál a strměji, aby se dráha Neptunu vešla do šířky — dřív byly
 * z Pochopení na telefonu vidět jen planety po Jupiter.
 * @param {number} systemR — poloměr dráhy Neptunu v aktuálním módu
 * @param {number} aspect — šířka / výška okna
 */
export function overviewPose(systemR, aspect) {
  const narrow = Math.max(1, FIT_ASPECT / aspect);
  const t = Math.min(1, (narrow - 1) / 1.2);
  const elev = ELEV_WIDE + (ELEV_TALL - ELEV_WIDE) * t;
  const dist = OVERVIEW_DIST * systemR * Math.pow(narrow, 0.85);
  return { x: 0, y: dist * Math.sin(elev), z: dist * Math.cos(elev) };
}
const FIT_ASPECT = 1.6;
const OVERVIEW_DIST = Math.hypot(0.84, 1.65);
const ELEV_WIDE = Math.atan2(0.84, 1.65);
const ELEV_TALL = (48 * Math.PI) / 180;

/**
 * Vzdálenost kamery od fokusovaného tělesa v detail view.
 * @param {string} id
 * @param {boolean} fyz - isFyzikalni() — real měřítko měsíců
 * @param {(id: string) => number} getBodyRadiusRaw
 * @param {number} [aspect] — šířka / výška okna; na výšku (telefon) kamera ustoupí,
 *   ať se těleso vejde do šířky (Merkur měl 132 % šířky displeje)
 */
export function cameraDistanceFor(id, fyz, getBodyRadiusRaw, aspect = FIT_ASPECT) {
  return baseDistanceFor(id, fyz, getBodyRadiusRaw) * Math.max(1, 0.72 / aspect);
}

function baseDistanceFor(id, fyz, getBodyRadiusRaw) {
  // Pro planety se zahrnou i jejich měsíce (camera z-offset zahrne max moon dist).
  const p = PLANET_BY_ID[id];
  if (!p) {
    // Měsíc / asteroid — těleso má zabrat zhruba třetinu výšky záběru.
    // Dřív floor 12 (měsíc) resp. natvrdo 40 (asteroid): měsíc s radiusPx
    // 0.5 pak měl na obrazovce ~4° z 45°.
    const r = getBodyRadiusRaw(id);
    return Math.max(r * 6, r + 2);
  }
  const baseDist = getBodyRadiusRaw(id) * 4.5;
  // Irregular měsíce (Phoebe, Sinope, Pasiphae, Iapetus, Nereid...) se do
  // distance nepočítají v ŽÁDNÉM módu — jejich orbity jsou řádově větší
  // než regulární měsíce (VISUAL-AUDIT I2). Uživatel může zoom-out.
  const childMoons = MOONS.filter(
    (mm) => mm.parent === id && mm.category !== 'irregular',
  );
  if (childMoons.length === 0) return baseDist;
  let maxMoonDist = 0;
  for (const m of childMoons) {
    const moonDist = moonDisplaySemiMajor(m, fyz);
    if (moonDist > maxMoonDist) maxMoonDist = moonDist;
  }
  // Camera musí být dál než nejvzdálenější měsíc a celý orbit musí být ve viewportu.
  // FOV=45° → half_angle=22.5° → tan(22.5°)≈0.414. S 15% safety marginem:
  // cameraDist = maxMoonDist / tan(22.5°) * 1.15 ≈ maxMoonDist * 2.78
  // Safety cap: max p.radiusPx × 40, aby planeta zůstala viditelná (angul. > 2.8°).
  const rawDist = Math.max(baseDist, maxMoonDist * 2.8 + p.radiusPx);
  return Math.min(rawDist, p.radiusPx * 40);
}
