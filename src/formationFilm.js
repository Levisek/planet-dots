// formationFilm — režie formace (vznik soustavy), ať jde stejným jazykem
// jako přelety a show v detailu: kamera plynule jede, tělesa rostou,
// nic „necvakne".
//
//  - formationCameraPose: jízda kamery. Začíná nízko nad rotujícím diskem,
//    při zážehu se přiblíží ke Slunci, během akrece vyjede do přehledu
//    (přesně na výchozí pozici, ať přechod na live je bez skoku).
//    Klíčové snímky v KEYS níž.
//  - sunIgnitionScale: Slunce vyroste z bodu, zatímco do něj padá prach.
//  - growthScale: planeta / měsíc roste, jak do něj dopadají tečky
//    (dřív byla neviditelná a při 95 % najednou naskočila celá).
//  - sunGlow: záblesk při zážehu a trvalá záře kolem Slunce.
//  - protoTint: rostoucí planeta je zprvu zbarvená do prachu, ze kterého
//    vzniká, a teprve s plnou velikostí dostane své barvy.
//  - orbitTrace: dráha planety se dokreslí od planety dokola, jakmile dorostla.
//  - revealFade: pás, mřížka a popisky se po formaci prolnou dovnitř.
//
// Čisté funkce bez three.js — testy v formationFilm.test.js.

import { PHASES, ACCRETION_WINDOWS, LIVE_START, sceneStart } from './animation.js';

const DEG = Math.PI / 180;

// Klíčové snímky jízdy: čas (s), azimut (°, 0 = výchozí pohled), výška nad
// rovinou (°), vzdálenost (násobek vzdálenosti výchozí kamery). Poslední
// výška se doplní z výchozí pozice (Pochopení i Fyzikální mají ~29°).
const KEYS = [
  { t: 0,  az: -75, el: 30, d: 0.74 },  // mrak: celý v záběru
  { t: 11, az: -60, el: 26, d: 0.66 }, // rázová vlna prošla
  { t: 20, az: -42, el: 16, d: 0.55 }, // kolaps: s mrakem dovnitř, k rovině disku
  { t: 28, az: -32, el: 40, d: 0.66 }, // disk shora (jako snímek ALMA), vyplní záběr
  { t: 38, az: -22, el: 44, d: 0.72 }, // obři a mezery v disku
  { t: 44, az: -16, el: 28, d: 0.6 },  // plyn odfouknutý
  { t: 54, az: -10, el: 18, d: 0.14 }, // kamenné planety u Slunce
  { t: 57, az: -6,  el: 18, d: 0.14 }, // zážeh fúze
  { t: 60.5, az: -5, el: 32, d: 0.72 }, // stěhování obrů
  { t: 64, az: -3,  el: 34, d: 0.8 },
  { t: 70, az: -2,  el: 22, d: 0.2 },  // Theia a Země
  { t: 75, az: 0,   el: null, d: 1 },  // přehled — výchozí pozice
];
export const FILM_END = KEYS[KEYS.length - 1].t;

/** Monotónní kubická interpolace (Fritsch–Carlson): bez překmitů, na
 *  krajích nulová rychlost — kamera se rozjede i dosedne plynule. */
export function pchip(ts, ys, t) {
  const n = ts.length;
  if (t <= ts[0]) return ys[0];
  if (t >= ts[n - 1]) return ys[n - 1];
  const h = [], s = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(ts[i + 1] - ts[i]);
    s.push((ys[i + 1] - ys[i]) / h[i]);
  }
  const m = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (s[i - 1] * s[i] <= 0) continue;
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / s[i - 1] + w2 / s[i]);
  }
  let k = 0;
  while (t > ts[k + 1]) k++;
  const u = (t - ts[k]) / h[k];
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * ys[k] + (u3 - 2 * u2 + u) * h[k] * m[k]
    + (-2 * u3 + 3 * u2) * ys[k + 1] + (u3 - u2) * h[k] * m[k + 1];
}

/**
 * Pozice kamery během formace. Cíl je vždy střed soustavy.
 * @param {number} t — čas formace (s)
 * @param {{x:number,y:number,z:number}} mainPos — výchozí pozice kamery módu
 * @returns {{x:number,y:number,z:number}}
 */
export function formationCameraPose(t, mainPos) {
  const r0 = Math.hypot(mainPos.x, mainPos.y, mainPos.z);
  const az0 = Math.atan2(mainPos.x, mainPos.z) / DEG;
  const el0 = Math.asin(mainPos.y / r0) / DEG;
  if (t >= FILM_END) return { x: mainPos.x, y: mainPos.y, z: mainPos.z };
  const ts = KEYS.map((k) => k.t);
  const az = (pchip(ts, KEYS.map((k) => k.az), t) + az0) * DEG;
  const el = pchip(ts, KEYS.map((k) => k.el ?? el0), t) * DEG;
  // Vzdálenost v logaritmu — přiblížení i oddálení stejně rychlé „na oko".
  const d = r0 * Math.exp(pchip(ts, KEYS.map((k) => Math.log(k.d)), t));
  return { x: d * Math.cos(el) * Math.sin(az), y: d * Math.sin(el), z: d * Math.cos(el) * Math.cos(az) };
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Přiblížení k tělesu, které právě vzniká: kamera opustí střed soustavy
// a zajede k němu (t0 → t1 nájezd, t2 → t3 odjezd). dist = vzdálenost
// v poloměrech tělesa (plné velikosti) — z dálky by růst z teček nebyl vidět.
// lift = jak moc se pohled zvedne nad rovinu disku (0 = směr celku, 1 = svisle).
export const FOCUS = [
  { id: 'sun', t0: 14, t1: 17, t2: 21, t3: 24.5, dist: 7, lift: 0.55 },
  { id: 'jupiter', t0: 27.5, t1: 29.5, t2: 33.5, t3: 36, dist: 7, lift: 0.35 },
  { id: 'earth', t0: 45.5, t1: 47.5, t2: 52.9, t3: 54, dist: 9, lift: 0.35 },
  { id: 'sun', t0: 54, t1: 55.5, t2: 57, t3: 59.2, dist: 6, lift: 0.3 }, // zážeh fúze
  { id: 'earth', t0: 63.3, t1: 65.2, t2: 69.8, t3: 72.6, dist: 9.5, lift: 0.3 }, // Theia
];

/** Těleso v záběru a váha přiblížení (0 = celek soustavy, 1 = u tělesa). */
export function formationFocus(t) {
  for (const f of FOCUS) {
    if (t <= f.t0 || t >= f.t3) continue;
    const w = t < f.t1 ? smooth((t - f.t0) / (f.t1 - f.t0))
      : t > f.t2 ? 1 - smooth((t - f.t2) / (f.t3 - f.t2)) : 1;
    return { id: f.id, w, dist: f.dist, lift: f.lift };
  }
  return null;
}

/**
 * Kamera s přiblížením: z pozice celku `sys` (míří na střed) po přímce
 * k tělesu v `c`, vzdálenost se mění v logaritmu (stejně rychle „na oko").
 * Cíl pohledu se přesune na těleso dřív, než kamera dojede.
 * @returns {{ pos: {x,y,z}, target: {x,y,z} }}
 */
export function focusPose(sys, c, near, w, lift = 0) {
  const dx = sys.x - c.x, dy = sys.y - c.y, dz = sys.z - c.z;
  const far = Math.hypot(dx, dy, dz) || 1;
  const d = Math.exp(Math.log(far) + (Math.log(near) - Math.log(far)) * w);
  // Směr od tělesa ke kameře, zvednutý nad rovinu disku.
  const l = lift * w;
  const ux = dx / far * (1 - l), uy = dy / far * (1 - l) + l, uz = dz / far * (1 - l);
  const ul = Math.hypot(ux, uy, uz) || 1;
  const wt = smooth(clamp01(w * 1.6));
  return {
    pos: { x: c.x + ux / ul * d, y: c.y + uy / ul * d, z: c.z + uz / ul * d },
    target: { x: c.x * wt, y: c.y * wt, z: c.z * wt },
  };
}

// Protohvězda: Slunce roste během kolapsu (prach sluneční zásoby do něj
// padá); hvězdou se stane až zážehem fúze (FUSION_START, sunTint/sunGlow).
export const SUN_GROW_START = sceneStart('collapse') + 1;
export const SUN_GROW_END = sceneStart('disk') - 0.5;
export const FUSION_START = sceneStart('fusion');
const FUSION_DUR = 2.5;

/** Poloměr Slunce během zážehu jako podíl plné velikosti (0 = ještě není). */
export function sunIgnitionScale(t) {
  const p = clamp01((t - SUN_GROW_START) / (SUN_GROW_END - SUN_GROW_START));
  // Roste, jak do něj padá hmota: plynule se rozjede i dosedne. Dřív
  // 1 − (1 − p)³ — z ničeho se za sekundu nafouklo na třetinu (poskočilo).
  return p * p * (3 - 2 * p);
}

// Tečky letí ještě až 1,2 s po konci emisního okna (TRAVEL_TIME_MAX
// ve formationIntro) — těleso dorůstá, dokud nedoletí poslední.
const TRAVEL_TAIL = 1.2;

// Planeta se ukáže až po téhle části akrečního okna — nejdřív se musí
// sejít prach (dřív se hotová koule objevila uprostřed řídkého oblaku).
export const GROWTH_DELAY = 0.4;

/** Okno růstu tělesa: planeta z ACCRETION_WINDOWS, měsíc z fáze rodiče. */
export function growthWindow(id, parentId = null) {
  const w = ACCRETION_WINDOWS.find((a) => a.planetId === id);
  if (w) return { start: w.start + GROWTH_DELAY * (w.end - w.start), end: w.end + TRAVEL_TAIL };
  const ph = parentId && PHASES.find((p) => p.parentId === parentId);
  if (ph) return { start: ph.start, end: ph.end + 0.4 };
  return null;
}

/** Poloměr rostoucího tělesa jako podíl plné velikosti. Hmota přibývá
 *  rovnoměrně, poloměr ~ odmocnina — růst je vidět celou dobu okna. */
export function growthScale(t, win) {
  if (!win) return 1;
  return Math.sqrt(clamp01((t - win.start) / (win.end - win.start)));
}

const smooth = (p) => p * p * (3 - 2 * p);

/** Měřítko pevného tělesa planety při růstu (k = growthScale): do 0,55
 *  ho není vidět (planeta je jen koule z prachu, formationIntro), pak se
 *  z prachu vynoří a dorovná se na k. */
export function planetMeshScale(k) {
  return k * smooth(clamp01((k - 0.55) / 0.45));
}

// Barva prachu, ze kterého planeta roste (násobí barvy povrchu): skalnaté
// planety jsou rozžhavené, obři za sněžnou čarou ledově studení.
const PROTO_HOT = [1.0, 0.5, 0.3];
const PROTO_COLD = [0.55, 0.62, 0.8];

/** Násobitel barvy rostoucí planety; k = growthScale, 1 → vlastní barvy. */
export function protoTint(k, cold) {
  const base = cold ? PROTO_COLD : PROTO_HOT;
  const u = smooth(clamp01((k - 0.5) / 0.5)); // do poloviny velikosti jen prach
  if (u >= 1) return [1, 1, 1];
  return base.map((c) => c + (1 - c) * u);
}

// Protohvězda svítí jasně žlutooranžově (akrecí, T Tauri); při zážehu
// fúze záblesk (náběh 0,3 s, dozní za ~3 s) a trvalá záře. Hodnoty jsou
// průhlednost spritu (0..1).
export const GLOW_STEADY = 0.75;
const GLOW_PROTO = 0.2; // akrece: protohvězda září jasně (test: < GLOW_STEADY/2)
const FLASH_RISE = 0.3;
const FLASH_FALL = 3.2;
/** @returns {{ flash: number, glow: number }} */
export function sunGlow(t) {
  if (t < SUN_GROW_START) return { flash: 0, glow: 0 };
  const proto = GLOW_PROTO * smooth(clamp01((t - SUN_GROW_START) / (SUN_GROW_END - SUN_GROW_START)));
  if (t < FUSION_START) return { flash: 0, glow: proto };
  const dt = t - FUSION_START;
  const flash = dt < FLASH_RISE
    ? smooth(dt / FLASH_RISE)
    : 1 - smooth(clamp01((dt - FLASH_RISE) / (FLASH_FALL - FLASH_RISE)));
  const glow = proto + (GLOW_STEADY - proto) * smooth(clamp01(dt / FUSION_DUR));
  return { flash, glow };
}

// Barva protohvězdy (násobí texturu Slunce): žlutooranžová, se zážehem plné barvy.
const PROTO_SUN = [1.0, 0.9, 0.46];
/** Násobitel barvy Slunce (a jeho záře) v čase t. */
export function sunTint(t) {
  const u = smooth(clamp01((t - FUSION_START) / FUSION_DUR));
  if (u >= 1) return [1, 1, 1];
  return PROTO_SUN.map((c) => c + (1 - c) * u);
}

// Dráhy se dokreslí ve scéně Dnes, zevnitř ven (po stěhování obrů už
// planety stojí na dnešních drahách).
export const ORBIT_TRACE_SEC = 2.4;
const ORBIT_ORDER = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const ORBIT_STAGGER = 0.35;
/** Kolik dráhy planety je nakresleno (0..1). */
export function orbitTrace(t, planetId) {
  const i = ORBIT_ORDER.indexOf(planetId);
  if (i < 0) return 1;
  const start = sceneStart('today') + ORBIT_STAGGER * i;
  return smooth(clamp01((t - start) / ORBIT_TRACE_SEC));
}

export const REVEAL_SEC = 1.6;
/** Prolnutí drah, pásu a popisků po formaci (0 → 1, hladký start i konec). */
export function revealFade(t) {
  const p = clamp01((t - LIVE_START) / REVEAL_SEC);
  return p * p * (3 - 2 * p);
}
