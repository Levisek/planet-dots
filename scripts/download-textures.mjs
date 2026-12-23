// Stáhne kompletní sadu textur (Sun + 9 planet + 19 měsíců + ring).
//
// Princip: textura MUSÍ být cylindrická equirectangular projekce (ne fotka sféry),
// jinak sphericalUV() v textureUtils.js dá špatné mapování → kontinenty / povrch
// na špatných místech, viditelný UV seam.
//
// Zdroje:
// - Solar System Scope (CC BY 4.0): Sun, Mercury, Venus, Moon, Mars,
//   Jupiter, Saturn, Uranus, Neptune. Definitivní cylindrické.
// - NASA Visible Earth, Blue Marble Next Generation (public domain): Země —
//   červen 2004 s reliéfem mořského dna. Mapa SSS měla oceán jednou plochou
//   barvou, takže Země jako jediná vypadala hladce, bez ploškové struktury.
// - Björn Jónsson (bjj.mmedia.is, free non-commercial s attribution): Galileovy
//   měsíce + Rhea.
// - Wikimedia Commons: cylindrické mapy ostatních měsíců (NASA/JPL/USGS PD nebo
//   CC BY-SA per file).
//
// Usage:
//   node scripts/download-textures.mjs            # jen chybějící
//   node scripts/download-textures.mjs --force    # přepiš existující
//   node scripts/download-textures.mjs --only=earth,io   # jen vybrané

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TEXDIR = path.join(ROOT, 'textures');
await fs.mkdir(TEXDIR, { recursive: true });

// Wikimedia chce v User-Agent kontakt (jinak rate-limit 429) — repo je veřejné,
// proto se bere z prostředí: DOTS_KONTAKT="…" node scripts/download-textures.mjs
// https://meta.wikimedia.org/wiki/User-Agent_policy
const UA = `dots-edu/1.0 (education project${process.env.DOTS_KONTAKT ? `; contact: ${process.env.DOTS_KONTAKT}` : ''})`;
const MAX_DIM = 2048;

const sss = (name) => `https://www.solarsystemscope.com/textures/download/2k_${name}.jpg`;
const wm = (filename, width = 2048) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(filename)}?width=${width}`;

const URLS = {
  // SUN + PLANETS — Solar System Scope (definitivní cylindric albedo)
  sun:     [sss('sun')],
  mercury: [sss('mercury')],
  venus:   [sss('venus_surface')],
  earth:   ['https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/73726/world.topo.bathy.200406.3x5400x2700.jpg', sss('earth_daymap')],
  mars:    [sss('mars')],
  jupiter: [sss('jupiter')],
  saturn:  [sss('saturn')],
  uranus:  [sss('uranus')],
  neptune: [sss('neptune')],

  // MOON
  luna: [sss('moon')],

  // GALILEOVY + RHEA — Björn Jónsson
  io:       ['https://bjj.mmedia.is/data/io/io.jpg', wm('Io_map_projection_PIA00319.jpg')],
  europa:   ['https://bjj.mmedia.is/data/europa/europa.jpg'],
  ganymede: ['https://bjj.mmedia.is/data/ganymede/ganymede.jpg', wm('Map_of_Ganymede_by_Bj%C3%B6rn_J%C3%B3nsson.jpg')],
  callisto: ['https://bjj.mmedia.is/data/callisto/callisto.jpg', wm('Callisto_map_NASA_JPL_Voyager.jpg')],
  rhea:     ['https://bjj.mmedia.is/data/rhea/rhea_a.jpg'],

  // SATURN MOONS (kromě Rhea) — Wikimedia cylindrical
  // Titan: Cassini ISS albedo map (2:1 equirectangular, 938nm filter, reálná povrchová data)
  titan:     [wm('Titan_map_April_2011_full.png')],
  // Iapetus: Color mosaic (Cassini ISS, 2:1 equirectangular, UV+IR, 400m/px — Cassini Regio + equatorial ridge)
  iapetus:   [wm('Iapetus_Color_Map.jpg'), wm('Iapetus_May_2008_PIA11116_moon_only.jpg'), wm('Iapetus_May_2008_PIA11116.jpg')],
  dione:     [wm('Dione_map_2010_PIA12814.jpg')],
  tethys:    [wm('Tethys_map_June_2008_PIA08416_moon_only.jpg'), wm('Tethys_map_June_2008_PIA08416.jpg')],
  enceladus: [wm('Map_of_Enceladus_December_2008_PIA11145.jpg'), wm('Map_of_Enceladus_October_2009_PIA11680.jpg')],
  // Mimas: colorized 2014 PIA18437 (2:1 equirectangular, 200m/px, Herschel crater viditelný)
  mimas:     [wm('Map_of_Mimas_colorized_2014-04_PIA18437.jpg'), wm('Map_of_Mimas_2017-01_PIA17214.jpg'), wm('Map_of_Mimas_2010-02_PIA12780.jpg')],
  // POZNÁMKA: hyperion a phoebe mají texture: null v moons.js (orthographic foto, ne equirectangular).
  // Soubory níže jsou záložní archive — nejsou aktivně načítány scénou.
  hyperion:  [wm('Hyperion_PIA07740.jpg')], // orthographic Cassini
  phoebe:    [wm('Phoebe_cassini_full.jpg'), wm('Phoebe_cassini.jpg')], // orthographic Cassini

  // URANUS MOONS — Wikimedia (USGS Voyager + 2009 reprocessed s lepším pokrytím)
  miranda: [wm('Miranda_albedo.jpg'), wm('Map_of_Miranda.jpg'), wm('Miranda_map_JPL_USGS.jpg'), wm('Miranda_map.jpg')],
  ariel:   [wm('Ariel_map_USGS.jpg'), wm('Ariel_albedo.jpg'), wm('Ariel_map_JPL_USGS.jpg')],
  umbriel: [wm('Umbriel_map_USGS_(2009).jpg'), wm('Umbriel_albedo.jpg'), wm('Umbriel_map_JPL_USGS.jpg')],
  titania: [wm('Titania_map_USGS_(2009).jpg'), wm('Titania_albedo.jpg'), wm('Titania_map_JPL_USGS.jpg')],
  oberon:  [wm('Oberon_map_USGS_(2009).jpg'), wm('Oberon_albedo.jpg'), wm('Oberon_map_JPL_USGS.jpg')],

  // MARS MOONS
  phobos: [wm('Phobos_map_by_Askaniy.png')],
  deimos: [wm('Deimos_map_by_Askaniy.png')],

  // NEPTUNE MOON — Voyager 2 cylindrical
  triton: [wm('Triton_map_no_grid.jpg'), wm('Triton_map1987.png')],

  // ASTEROIDS — V4.3 teaser
  // Ceres: Dawn FC DLR global mosaic (USGS, equirectangular, greyscale, reálná data, 400m/px)
  // Fallback: false-color composition (reálná Dawn data), poté SSS fictional
  // Pallas: žádná cylindrická mapa neexistuje — pallas.jpg generuje scripts/build-procedural-textures.mjs
  ceres:  [
    'https://astrogeology.usgs.gov/ckan/dataset/39338f6b-5fef-4ac4-9310-ce5b1cdd0f69/resource/8b1e5592-c2b0-4ed7-8cd2-5a3590d88bf7/download/ceres_dawn_fc_dlr_global_1024.jpg',
    wm('PIA19977-Ceres-CompositionMap-Dawn-20150930.jpg'),
    sss('ceres_fictional'),
  ],
  // Vesta: Dawn FC HAMO global photomap (3561×1781px 2:1 equirectangular, full coverage, PD)
  vesta:  [wm('Vesta_map_for_GeoHack.png'), wm('Vesta_full_mosaic.jpg')],
};

const RING = ['saturn_ring', 'https://www.solarsystemscope.com/textures/download/2k_saturn_ring_alpha.png', 'png'];

async function fetchBuffer(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  // Detekuj HTML response (404 page)
  const head = buf.slice(0, 16).toString('utf8').toLowerCase();
  if (head.startsWith('<!doctype') || head.startsWith('<html')) {
    throw new Error('HTML response (404)');
  }
  return buf;
}

/**
 * Pokud texture má >30 % dark pixelů (RGB sum < 120), vyplní chybějící část
 * solidní průměrnou barvou světlé hemisféry + mírný šum (bez falešných zrcadlových vzorů).
 *
 * Místo mirror+blur (který způsoboval vlnité symetrické artefakty a černé póly)
 * detekujeme průměrnou barvu jasných pixelů a tmavé oblasti vyplníme touto barvou
 * s malým pseudo-náhodným šumem → čistý "nemáme data" výsledek.
 *
 * @param {Buffer} buf — original image buffer
 * @returns {Promise<{buf: Buffer, completed: boolean, darkRatio: number}>}
 */
async function maybeCompleteHemisphere(buf) {
  const img = sharp(buf, { failOn: 'none' });
  const { width, height } = await img.metadata();
  const raw = await img.raw().toBuffer();

  // 1. Detekuj dark pixely + spočítej průměrnou barvu jasných pixelů
  let sumR = 0, sumG = 0, sumB = 0, brightCount = 0, darkCount = 0;
  for (let i = 0; i < raw.length; i += 3) {
    const lum = raw[i] + raw[i+1] + raw[i+2];
    if (lum >= 120) {
      sumR += raw[i]; sumG += raw[i+1]; sumB += raw[i+2];
      brightCount++;
    } else {
      darkCount++;
    }
  }
  const darkRatio = darkCount / (width * height);

  if (darkRatio < 0.30) {
    return { buf, completed: false, darkRatio };
  }

  // 2. Průměrná barva jasné hemisféry (fallback šedá pokud žádné jasné pixely)
  const avgR = brightCount > 0 ? sumR / brightCount : 80;
  const avgG = brightCount > 0 ? sumG / brightCount : 80;
  const avgB = brightCount > 0 ? sumB / brightCount : 80;

  // 3. Vyplň tmavé oblasti průměrnou barvou + mírný pseudo-náhodný šum
  //    Šum závisí na pozici → nevznikají viditelné pattern artefakty
  const out = Buffer.from(raw);
  for (let i = 0; i < raw.length; i += 3) {
    const lum = raw[i] + raw[i+1] + raw[i+2];
    if (lum < 120) {
      const idx = i / 3;
      // Lehký pseudo-náhodný šum v rozsahu ±8 (~3% z 255)
      const noise = ((idx * 2654435761 >>> 0) % 17) - 8;
      out[i]   = Math.max(0, Math.min(255, avgR + noise));
      out[i+1] = Math.max(0, Math.min(255, avgG + noise));
      out[i+2] = Math.max(0, Math.min(255, avgB + noise));
    }
  }

  // 4. Jemný blur na hranicích tmavé/jasné oblasti (pouze 2px — ne 20px jako dřív)
  //    Přechod bude hladký ale nezdeformuje jasnou hemisféru
  const result = await sharp(out, { raw: { width, height, channels: 3 } })
    .blur(2)
    .jpeg({ quality: 88 })
    .toBuffer();

  return { buf: result, completed: true, darkRatio };
}

async function saveImage(buf, out, keepAlpha) {
  // sharp dekóduje + resize + saves
  let img = sharp(buf, { failOn: 'none' });
  const meta = await img.metadata();
  const max = Math.max(meta.width || 0, meta.height || 0);
  if (max > MAX_DIM) {
    img = img.resize({ width: MAX_DIM, height: MAX_DIM, fit: 'inside', kernel: 'lanczos3' });
  }
  if (keepAlpha) {
    await img.png({ compressionLevel: 9 }).toFile(out);
  } else {
    await img.flatten({ background: '#000' }).jpeg({ quality: 88, mozjpeg: true }).toFile(out);
  }
  return (await fs.stat(out)).size;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function downloadOne(name, urls, force, ext) {
  const out = path.join(TEXDIR, `${name}.${ext}`);
  try {
    const stat = await fs.stat(out);
    if (!force && stat.size > 5000) {
      console.log(`[skip] ${name}.${ext} (${stat.size}b)`);
      return true;
    }
  } catch {}
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    // Wikimedia rate-limits unauthenticated requests — buď slušný a čekej.
    if (url.includes('commons.wikimedia.org')) await sleep(4000);
    try {
      const rawBuf = await fetchBuffer(url);
      let buf, completed = false, darkRatio = 0;
      if (ext === 'jpg') {
        ({ buf, completed, darkRatio } = await maybeCompleteHemisphere(rawBuf));
      } else {
        buf = rawBuf;
      }
      const size = await saveImage(buf, out, ext === 'png');
      const tag = completed ? `[ok+complete (${(darkRatio*100).toFixed(0)}% dark)]` : '[ok]';
      console.log(`${tag} ${name}.${ext} (${size}b) <- ${url.slice(0, 80)}`);
      return true;
    } catch (e) {
      const tag = i < urls.length - 1 ? 'fallback' : 'FAIL';
      console.log(`[${tag}] ${name}: ${e.message.slice(0, 60)} <- ${url.slice(0, 60)}`);
    }
  }
  return false;
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const onlyArg = args.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',')) : null;

const failed = [];
for (const [name, urls] of Object.entries(URLS)) {
  if (only && !only.has(name)) continue;
  const ok = await downloadOne(name, urls, force, 'jpg');
  if (!ok) failed.push(name);
}
if (!only || only.has(RING[0])) {
  const ok = await downloadOne(RING[0], [RING[1]], force, RING[2]);
  if (!ok) failed.push(RING[0]);
}

if (failed.length) {
  console.log(`\nSelhalo: ${failed.join(', ')} (${failed.length})`);
  process.exit(1);
}
console.log(`\nVšechny textury OK.`);
