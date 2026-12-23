// asteroids — V4.3 teaser (Ceres + Vesta + Pallas + 300-particle ring).
// Schema kompatibilní s budoucím rozšířením V4.5+ (10+ named asteroids,
// Kirkwoodovy mezery, Trojané, NEO).

// radiusPx ve stejném měřítku jako planety a měsíce (R⊕ 6 371 km = 8,2),
// min 0,5. Dřív Ceres 10 > Země 8,2 — zvětšené kvůli detailu, ten teď řeší
// kamera (r × 6, viz main.js getCameraDistance).
export const ASTEROIDS = [
  { id: 'ceres', name: 'CERES', category: 'dwarf',
    spinHours: 9.07,
    eReal: 0.0758, inclinationDeg: 10.59,
    // JPL Horizons (1 Ceres), heliocentricky, ekliptika J2000.
    elements: { aAU: 2.766496, e: 0.07837563, incDeg: 10.58336, OmegaDeg: 80.49436, omegaDeg: 73.92286, M0Deg: 6.176655, periodDays: 1680.713 },
    realDiameterKm: 940, realSemiMajorAxisKm: 414.01e6,
    color: '#9a8d7a', texture: 'textures/ceres.jpg', // USGS Dawn FC DLR global mosaic 400m (reálná data, greyscale)
    radiusPx: 0.6,
    coverageNote: null,
  },
  { id: 'vesta', name: 'VESTA', category: 'dwarf',
    spinHours: 5.34, model: 'models/vesta.bin',
    eReal: 0.0887, inclinationDeg: 7.14,
    // JPL Horizons (4 Vesta), heliocentricky, ekliptika J2000.
    elements: { aAU: 2.361535, e: 0.09002245, incDeg: 7.133936, OmegaDeg: 103.95144, omegaDeg: 149.58667, M0Deg: 341.02383, periodDays: 1325.531 },
    realDiameterKm: 525, realSemiMajorAxisKm: 353.32e6,
    color: '#b0a08c', texture: 'textures/vesta.jpg', // Dawn FC HAMO global photomap 3561×1781 (2:1 equirectangular, PD)
    radiusPx: 0.5,
    shape: { scale: [1.0, 0.93, 0.88], displacement: { type: 'simplex', amplitude: 0.06, seed: 'vesta' } },
  },
  { id: 'pallas', name: 'PALLAS', category: 'irregular',
    spinHours: 7.81, model: 'models/pallas.bin',
    eReal: 0.2305, inclinationDeg: 34.84,
    // JPL Horizons (2 Pallas), heliocentricky, ekliptika J2000.
    elements: { aAU: 2.772322, e: 0.2296435, incDeg: 34.84614, OmegaDeg: 173.19780, omegaDeg: 310.26564, M0Deg: 352.96029, periodDays: 1686.025 },
    realDiameterKm: 512, realSemiMajorAxisKm: 414.7e6,
    color: '#8a8a8a', texture: 'textures/pallas.jpg', // procedurální moonscape (simplex noise, C-typ povrch)
    radiusPx: 0.5,
    shape: { scale: [1.0, 0.95, 0.90], displacement: { type: 'simplex', amplitude: 0.08, seed: 'pallas' } },
    coverageNote: 'Hrubý tvar z pozorování dalekohledy (B. Carry, 2009). Mapa neexistuje, povrch je dokreslený.',
  },
];

export const ASTEROID_BELT = {
  count: 300,
  innerAU: 2.2,
  outerAU: 3.2,
  peakAU: 2.8,
  distribution: 'gaussian',
  sigmaAU: 0.25,
  colorRange: { min: '#3a3530', max: '#7a7065' },
  sizeRange: { minPx: 1, maxPx: 3 },
};
