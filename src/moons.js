// MOONS — data 26 měsíců.
// Pozice a perioda jdou z efemerid / JPL `elements` (positionProvider.js),
//   tvar dráhy je v obou módech skutečný.
// `a` = zobrazená velká poloosa v Pochopení jako násobek poloměru rodiče
//   (ručně laděná komprese, viz moonScale.js). Fyzikální bere realSemiMajorAxisKm.
// `eReal`, `inclinationDeg` (k rovníku rodiče) — referenční údaje, simulace je nečte.

// `mapCenterLon` = zeměpisná délka uprostřed textury (výchozí 0 = střed
//   přivrácené strany). Ověřeno podle kráterů: Pele, Valhalla, Herschel, Odysseus…

const MOON_TICK = 10242;

export const MOONS = [
  { id: 'luna', name: 'LUNA', parent: 'earth',
    diameterKm: 3474, radiusPx: 2.2, tickCount: MOON_TICK,
    texture: 'textures/luna.jpg',
    a: 2.0, eReal: 0.0549,
    realSemiMajorAxisKm: 384_400,
    category: 'moon', inclinationDeg: 5.15,
    dotSize: 1.1, detailDotSize: 0.03 },

  { id: 'phobos', name: 'PHOBOS', parent: 'mars',
    model: 'models/phobos.bin', // skutečný tvar (shapeModel.js); `shape` je jen záloha
    diameterKm: 22, radiusPx: 0.5, tickCount: MOON_TICK,
    texture: 'textures/phobos.jpg',
    a: 1.3, eReal: 0.0151,
    realSemiMajorAxisKm: 9_376,
    category: 'moon', inclinationDeg: 1.08,
    // JPL Horizons, ekliptika J2000, vůči Marsu (401 @ 500@499).
    elements: { aAU: 0.00006269214, e: 0.01469842, incDeg: 26.05670, OmegaDeg: 84.81514, omegaDeg: 342.78486, M0Deg: 189.82243, periodDays: 0.319160 },
    shape: { scale: [1.0, 0.81, 0.67], displacement: { type: 'simplex', amplitude: 0.15, seed: 'phobos' } },
    dotSize: 0.35, detailDotSize: 0.008 },
  { id: 'deimos', name: 'DEIMOS', parent: 'mars',
    model: 'models/deimos.bin', // skutečný tvar (shapeModel.js); `shape` je jen záloha
    diameterKm: 12, radiusPx: 0.5, tickCount: MOON_TICK,
    texture: 'textures/deimos.jpg',
    a: 2.0, eReal: 0.0002,
    realSemiMajorAxisKm: 23_463,
    category: 'moon', inclinationDeg: 1.79,
    // JPL Horizons, ekliptika J2000, vůči Marsu (402 @ 500@499).
    elements: { aAU: 0.0001568083, e: 0.0003299625, incDeg: 27.56937, OmegaDeg: 83.66927, omegaDeg: 211.89479, M0Deg: 5.093951, periodDays: 1.262530 },
    shape: { scale: [1.0, 0.80, 0.73], displacement: { type: 'simplex', amplitude: 0.12, seed: 'deimos' } },
    dotSize: 0.35, detailDotSize: 0.008 },

  { id: 'io', name: 'IO', parent: 'jupiter',
    diameterKm: 3643, radiusPx: 2.3, tickCount: MOON_TICK,
    texture: 'textures/io.jpg',
    mapCenterLon: 180, // mapa má uprostřed odvrácenou stranu
    a: 1.33, eReal: 0.0041,
    realSemiMajorAxisKm: 421_700,
    category: 'moon', inclinationDeg: 0.04,
    dotSize: 1.1, detailDotSize: 0.032 },
  { id: 'europa', name: 'EUROPA', parent: 'jupiter',
    diameterKm: 3122, radiusPx: 2.0, tickCount: MOON_TICK,
    texture: 'textures/europa.jpg',
    mapCenterLon: 180, // mapa má uprostřed odvrácenou stranu
    a: 1.56, eReal: 0.0094,
    realSemiMajorAxisKm: 671_034,
    category: 'moon', inclinationDeg: 0.47,
    dotSize: 1.0, detailDotSize: 0.028 },
  { id: 'ganymede', name: 'GANYMEDE', parent: 'jupiter',
    diameterKm: 5268, radiusPx: 3.4, tickCount: MOON_TICK,
    texture: 'textures/ganymede.jpg',
    mapCenterLon: 180, // mapa má uprostřed odvrácenou stranu
    a: 1.78, eReal: 0.0013,
    realSemiMajorAxisKm: 1_070_400,
    category: 'moon', inclinationDeg: 0.18,
    dotSize: 1.5, detailDotSize: 0.05 },
  { id: 'callisto', name: 'CALLISTO', parent: 'jupiter',
    diameterKm: 4820, radiusPx: 3.1, tickCount: MOON_TICK,
    texture: 'textures/callisto.jpg',
    mapCenterLon: 180, // mapa má uprostřed odvrácenou stranu
    a: 2.0, eReal: 0.0074,
    realSemiMajorAxisKm: 1_882_700,
    category: 'moon', inclinationDeg: 0.19,
    dotSize: 1.4, detailDotSize: 0.045 },
  { id: 'sinope', name: 'SINOPE', parent: 'jupiter',
    spinHours: 13.16, // rotace není vázaná
    diameterKm: 38, radiusPx: 0.5, tickCount: 2066,
    category: 'irregular',
    a: 16.0, eReal: 0.2495,
    inclinationDeg: 158.1,
    // JPL Horizons, ekliptika J2000, vůči Jupiteru (509 @ 500@599). Osculující e.
    elements: { aAU: 0.15353683, e: 0.31641458, incDeg: 152.13734, OmegaDeg: 308.02154, omegaDeg: 354.27878, M0Deg: 157.45056, periodDays: 711.22639 },
    realDiameterKm: 38,
    realSemiMajorAxisKm: 23_939_000,
    color: '#605040',
    texture: 'textures/sinope.jpg',
    shape: { scale: [1.0, 0.95, 0.9], displacement: { type: 'simplex', amplitude: 0.10, seed: 'sinope' } },
    coverageNote: 'Sinope zblízka nikdo nevyfotil. Tvar i povrch jsou vymyšlené.',
    dotSize: 0.35, detailDotSize: 0.008 },
  { id: 'pasiphae', name: 'PASIPHAE', parent: 'jupiter',
    diameterKm: 60, radiusPx: 0.5, tickCount: 2066,
    category: 'irregular',
    a: 15.5, eReal: 0.4090,
    inclinationDeg: 151.4,
    // JPL Horizons, ekliptika J2000, vůči Jupiteru (508 @ 500@599). Osculující e.
    elements: { aAU: 0.15658807, e: 0.37953951, incDeg: 140.08742, OmegaDeg: 315.74889, omegaDeg: 172.82935, M0Deg: 279.22449, periodDays: 732.53269 },
    realDiameterKm: 60,
    realSemiMajorAxisKm: 23_624_000,
    color: '#554638',
    texture: 'textures/pasiphae.jpg',
    shape: { scale: [1.0, 0.92, 0.88], displacement: { type: 'simplex', amplitude: 0.10, seed: 'pasiphae' } },
    coverageNote: 'Pasiphae zblízka nikdo nevyfotil. Tvar i povrch jsou vymyšlené.',
    dotSize: 0.35, detailDotSize: 0.008 },

  { id: 'titan', name: 'TITAN', parent: 'saturn',
    diameterKm: 5150, radiusPx: 3.3, tickCount: MOON_TICK,
    texture: 'textures/titan.jpg',
    mapCenterLon: 180, // mapa má uprostřed odvrácenou stranu
    a: 3.8, eReal: 0.0288,
    realSemiMajorAxisKm: 1_221_870,
    category: 'moon', inclinationDeg: 0.33,
    // JPL Horizons, ekliptika J2000, vůči Saturnu (606 @ 500@699).
    elements: { aAU: 0.008168130, e: 0.02860066, incDeg: 27.71834, OmegaDeg: 169.23916, omegaDeg: 164.40913, M0Deg: 163.43620, periodDays: 15.94735 },
    dotSize: 1.5, detailDotSize: 0.048 },
  { id: 'rhea', name: 'RHEA', parent: 'saturn',
    diameterKm: 1527, radiusPx: 1.0, tickCount: MOON_TICK,
    texture: 'textures/rhea.jpg',
    mapCenterLon: 180, // mapa má uprostřed odvrácenou stranu
    a: 3.1, eReal: 0.001,
    realSemiMajorAxisKm: 527_108,
    category: 'moon', inclinationDeg: 0.35,
    // JPL Horizons, ekliptika J2000, vůči Saturnu (605 @ 500@699).
    elements: { aAU: 0.003524283, e: 0.0008002150, incDeg: 28.24142, OmegaDeg: 168.98420, omegaDeg: 165.78182, M0Deg: 206.90211, periodDays: 4.520237 },
    dotSize: 0.5, detailDotSize: 0.014 },
  { id: 'iapetus', name: 'IAPETUS', parent: 'saturn',
    diameterKm: 1470, radiusPx: 0.95, tickCount: MOON_TICK,
    texture: 'textures/iapetus.jpg',
    mapCenterLon: 180, // mapa má uprostřed odvrácenou stranu
    // a: 5.2 (dřív 4.4 < Hyperion 4.6 — pořadí drah bylo prohozené, reálně je
    // Iapetus 2,4× dál než Hyperion).
    a: 5.2, eReal: 0.0286,
    realSemiMajorAxisKm: 3_560_820,
    category: 'irregular', inclinationDeg: 14.72,
    // JPL Horizons, ekliptika J2000, vůči Saturnu (608 @ 500@699).
    elements: { aAU: 0.02381429, e: 0.02786249, incDeg: 17.23820, OmegaDeg: 139.69176, omegaDeg: 229.65840, M0Deg: 208.01759, periodDays: 79.39837 },
    dotSize: 0.48, detailDotSize: 0.014 },
  { id: 'dione', name: 'DIONE', parent: 'saturn',
    diameterKm: 1123, radiusPx: 0.72, tickCount: MOON_TICK,
    texture: 'textures/dione.jpg',
    a: 2.9, eReal: 0.0022,
    realSemiMajorAxisKm: 377_396,
    category: 'moon', inclinationDeg: 0.02,
    // JPL Horizons, ekliptika J2000, vůči Saturnu (604 @ 500@699).
    elements: { aAU: 0.002524449, e: 0.002928360, incDeg: 28.04140, OmegaDeg: 169.47020, omegaDeg: 164.93540, M0Deg: 332.05656, periodDays: 2.740346 },
    dotSize: 0.4, detailDotSize: 0.010 },
  { id: 'tethys', name: 'TETHYS', parent: 'saturn',
    diameterKm: 1062, radiusPx: 0.68, tickCount: MOON_TICK,
    texture: 'textures/tethys.jpg',
    a: 2.7, eReal: 0.0001,
    realSemiMajorAxisKm: 294_619,
    category: 'moon', inclinationDeg: 1.09,
    // JPL Horizons, ekliptika J2000, vůči Saturnu (603 @ 500@699).
    elements: { aAU: 0.001971821, e: 0.0009698779, incDeg: 27.22073, OmegaDeg: 167.99773, omegaDeg: 158.05707, M0Deg: 350.38282, periodDays: 1.891721 },
    dotSize: 0.4, detailDotSize: 0.010 },
  { id: 'enceladus', name: 'ENCELADUS', parent: 'saturn',
    diameterKm: 504, radiusPx: 0.5, tickCount: MOON_TICK,
    texture: 'textures/enceladus.jpg',
    a: 2.55, eReal: 0.0047,
    realSemiMajorAxisKm: 237_948,
    category: 'moon', inclinationDeg: 0.02,
    // JPL Horizons, ekliptika J2000, vůči Saturnu (602 @ 500@699).
    elements: { aAU: 0.001593738, e: 0.006351597, incDeg: 28.05202, OmegaDeg: 169.50660, omegaDeg: 135.48303, M0Deg: 6.953398, periodDays: 1.374616 },
    dotSize: 0.35, detailDotSize: 0.008 },
  { id: 'mimas', name: 'MIMAS', parent: 'saturn',
    diameterKm: 396, radiusPx: 0.5, tickCount: MOON_TICK,
    texture: 'textures/mimas.jpg',
    mapCenterLon: 180, // mapa má uprostřed odvrácenou stranu
    a: 2.4, eReal: 0.0196,
    realSemiMajorAxisKm: 185_539,
    category: 'moon', inclinationDeg: 1.57,
    // JPL Horizons, ekliptika J2000, vůči Saturnu (601 @ 500@699).
    elements: { aAU: 0.001243579, e: 0.02175635, incDeg: 27.00266, OmegaDeg: 172.05694, omegaDeg: 108.72538, M0Deg: 37.39806, periodDays: 0.9474715 },
    dotSize: 0.35, detailDotSize: 0.008 },
  { id: 'hyperion', name: 'HYPERION', parent: 'saturn',
    model: 'models/hyperion.bin', // skutečný tvar (shapeModel.js); `shape` je jen záloha
    diameterKm: 270, radiusPx: 0.5, tickCount: MOON_TICK,
    texture: null, // žádná cylindrická mapa — Cassini foto je orthographic, ne equirectangular
    a: 4.6, eReal: 0.1230,
    realDiameterKm: 270,
    realSemiMajorAxisKm: 1481010,
    category: 'irregular', inclinationDeg: 0.43,
    // JPL Horizons, ekliptika J2000, vůči Saturnu (607 @ 500@699).
    elements: { aAU: 0.009927017, e: 0.1267309, incDeg: 27.20903, OmegaDeg: 168.30501, omegaDeg: 188.69327, M0Deg: 70.60386, periodDays: 21.36899 },
    color: '#a89478',
    shape: { scale: [1.0, 0.74, 0.57], displacement: { type: 'simplex', amplitude: 0.10, seed: 'hyperion' } },
    chaoticRotation: true,
    coverageNote: 'Tvar i povrch podle snímků sondy Cassini (NASA).',
    dotSize: 0.35, detailDotSize: 0.008 },
  { id: 'phoebe', name: 'PHOEBE', parent: 'saturn',
    spinHours: 9.27, // rotace není vázaná
    model: 'models/phoebe.bin', // skutečný tvar (shapeModel.js); `shape` je jen záloha
    diameterKm: 213, radiusPx: 0.5, tickCount: MOON_TICK,
    texture: null, // žádná cylindrická mapa — Cassini foto je orthographic, ne equirectangular
    a: 13.5, eReal: 0.1634,
    realDiameterKm: 213,
    realSemiMajorAxisKm: 12947780,
    category: 'irregular', inclinationDeg: 175.3,
    // JPL Horizons, ekliptika J2000, vůči Saturnu (609 @ 500@699). Retrográdní.
    elements: { aAU: 0.08652386, e: 0.1654052, incDeg: 173.25871, OmegaDeg: 263.19901, omegaDeg: 353.73003, M0Deg: 58.64904, periodDays: 549.86960 },
    color: '#7a6650',
    shape: { scale: [1.0, 1.02, 0.94], displacement: { type: 'simplex', amplitude: 0.06, seed: 'phoebe' } },
    coverageNote: 'Tvar podle snímků sondy Cassini z roku 2004 (R. Gaskell). Barevná mapa povrchu neexistuje.',
    dotSize: 0.33, detailDotSize: 0.008 },

  { id: 'miranda', name: 'MIRANDA', parent: 'uranus',
    diameterKm: 471, radiusPx: 0.5, tickCount: MOON_TICK,
    texture: 'textures/miranda.jpg',
    a: 1.7, eReal: 0.0013,
    realSemiMajorAxisKm: 129_390,
    category: 'moon', inclinationDeg: 4.34,
    // JPL Horizons, ekliptika J2000, vůči Uranu (705 @ 500@799). inc ~97° = osa Uranu.
    elements: { aAU: 0.0008681391, e: 0.001509799, incDeg: 97.25415, OmegaDeg: 172.08758, omegaDeg: 261.02213, M0Deg: 62.06189, periodDays: 1.414004 },
    coverageNote: 'Druhá strana neviděna od Voyager 2 (1986). Severní hemisféra dosud nenafocena.',
    dotSize: 0.35, detailDotSize: 0.008 },
  { id: 'ariel', name: 'ARIEL', parent: 'uranus',
    diameterKm: 1158, radiusPx: 0.74, tickCount: MOON_TICK,
    texture: 'textures/ariel.jpg',
    a: 1.9, eReal: 0.0012,
    realSemiMajorAxisKm: 191_020,
    category: 'moon', inclinationDeg: 0.04,
    // JPL Horizons, ekliptika J2000, vůči Uranu (701 @ 500@799). inc ~97° = osa Uranu.
    elements: { aAU: 0.001276364, e: 0.001520812, incDeg: 97.71932, OmegaDeg: 167.64555, omegaDeg: 45.35674, M0Deg: 152.79437, periodDays: 2.520726 },
    coverageNote: 'Druhá strana neviděna od Voyager 2 (1986). Severní hemisféra dosud nenafocena.',
    dotSize: 0.4, detailDotSize: 0.011 },
  { id: 'umbriel', name: 'UMBRIEL', parent: 'uranus',
    diameterKm: 1169, radiusPx: 0.75, tickCount: MOON_TICK,
    texture: 'textures/umbriel.jpg',
    a: 2.15, eReal: 0.0039,
    realSemiMajorAxisKm: 266_000,
    category: 'moon', inclinationDeg: 0.13,
    // JPL Horizons, ekliptika J2000, vůči Uranu (702 @ 500@799). inc ~97° = osa Uranu.
    elements: { aAU: 0.001778182, e: 0.004170165, incDeg: 97.66607, OmegaDeg: 167.63818, omegaDeg: 334.95167, M0Deg: 271.22338, periodDays: 4.145032 },
    coverageNote: 'Druhá strana neviděna od Voyager 2 (1986). Severní hemisféra dosud nenafocena.',
    dotSize: 0.4, detailDotSize: 0.011 },
  { id: 'titania', name: 'TITANIA', parent: 'uranus',
    diameterKm: 1577, radiusPx: 1.01, tickCount: MOON_TICK,
    texture: 'textures/titania.jpg',
    a: 2.5, eReal: 0.0011,
    realSemiMajorAxisKm: 435_910,
    category: 'moon', inclinationDeg: 0.08,
    // JPL Horizons, ekliptika J2000, vůči Uranu (703 @ 500@799). inc ~97° = osa Uranu.
    elements: { aAU: 0.002916436, e: 0.002479000, incDeg: 97.81837, OmegaDeg: 167.61781, omegaDeg: 202.11677, M0Deg: 74.41678, periodDays: 8.706373 },
    coverageNote: 'Druhá strana neviděna od Voyager 2 (1986). Severní hemisféra dosud nenafocena.',
    dotSize: 0.5, detailDotSize: 0.014 },
  { id: 'oberon', name: 'OBERON', parent: 'uranus',
    diameterKm: 1523, radiusPx: 0.98, tickCount: MOON_TICK,
    texture: 'textures/oberon.jpg',
    a: 2.8, eReal: 0.0014,
    realSemiMajorAxisKm: 583_520,
    category: 'moon', inclinationDeg: 0.07,
    // JPL Horizons, ekliptika J2000, vůči Uranu (704 @ 500@799). inc ~97° = osa Uranu.
    elements: { aAU: 0.003900790, e: 0.0005523245, incDeg: 97.87585, OmegaDeg: 167.75553, omegaDeg: 254.00673, M0Deg: 93.49629, periodDays: 13.46752 },
    coverageNote: 'Druhá strana neviděna od Voyager 2 (1986). Severní hemisféra dosud nenafocena.',
    dotSize: 0.5, detailDotSize: 0.014 },

  // Neptune moony.
  { id: 'triton', name: 'TRITON', parent: 'neptune',
    diameterKm: 2707, radiusPx: 1.74, tickCount: MOON_TICK,
    texture: 'textures/triton.jpg',
    a: 1.5, eReal: 0.000016,
    realSemiMajorAxisKm: 354_800,
    category: 'irregular', inclinationDeg: 157.0,
    // JPL Horizons, ekliptika J2000, vůči Neptunu (801 @ 500@899). Retrográdní.
    elements: { aAU: 0.002371465, e: 0.0001461079, incDeg: 130.26141, OmegaDeg: 215.85911, omegaDeg: 91.17138, M0Deg: 343.46067, periodDays: 5.877077 },
    coverageNote: 'Severní hemisféra neviděna — Voyager 2 (1989) zachytil pouze jižní stranu.',
    dotSize: 0.9, detailDotSize: 0.025 },
  { id: 'nereid', name: 'NEREID', parent: 'neptune',
    spinHours: 11.6, // rotace není vázaná
    diameterKm: 340, radiusPx: 0.5, tickCount: MOON_TICK,
    texture: 'textures/nereid.jpg',
    a: 5.0, eReal: 0.7507,
    realSemiMajorAxisKm: 5_513_400,
    category: 'irregular', inclinationDeg: 5.0,
    // JPL Horizons, ekliptika J2000, vůči Neptunu (802 @ 500@899). Extrémní e.
    elements: { aAU: 0.03683979, e: 0.7506509, incDeg: 5.060553, OmegaDeg: 319.59122, omegaDeg: 297.00205, M0Deg: 215.62555, periodDays: 359.87991 },
    shape: { scale: [1.0, 0.9, 0.85], displacement: { type: 'simplex', amplitude: 0.08, seed: 'nereid' } },
    coverageNote: 'Zblízka jen průlet sondy Voyager 2 (1989). Mapa neexistuje, tvar i povrch jsou dokreslené.',
    dotSize: 0.3, detailDotSize: 0.007 },
  { id: 'proteus', name: 'PROTEUS', parent: 'neptune',
    model: 'models/proteus.bin', // skutečný tvar (shapeModel.js); `shape` je jen záloha
    diameterKm: 420, radiusPx: 0.5, tickCount: MOON_TICK,
    texture: 'textures/proteus.jpg',
    a: 1.2, eReal: 0.000534,
    realSemiMajorAxisKm: 117_647,
    category: 'moon', inclinationDeg: 0.04,
    // JPL Horizons, ekliptika J2000, vůči Neptunu (808 @ 500@899).
    elements: { aAU: 0.0007866074, e: 0.0004949304, incDeg: 28.99164, OmegaDeg: 48.27950, omegaDeg: 326.80365, M0Deg: 283.62409, periodDays: 1.122842 },
    shape: { scale: [1.0, 0.99, 0.96], displacement: { type: 'simplex', amplitude: 0.05, seed: 'proteus' } },
    coverageNote: 'Hrubý tvar podle snímků sondy Voyager 2 z roku 1989 (P. Stooke). Mapa neexistuje, povrch je dokreslený.',
    dotSize: 0.32, detailDotSize: 0.008 },
];

export const MOON_BY_ID = Object.fromEntries(MOONS.map(m => [m.id, m]));

export const MOONS_BY_PARENT = MOONS.reduce((acc, m) => {
  (acc[m.parent] ??= []).push(m);
  return acc;
}, {});
