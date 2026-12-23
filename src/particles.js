import * as THREE from 'three';
import { PHASE, MOON_OWNER_BASE } from './phase.js';
import { icosphere } from './geometry.js';
import { sphericalUV, sampleColorPoleSafe } from './textureUtils.js';

export { PHASE };

const _tmpVec3 = new THREE.Vector3();
const FLIGHT_COLOR_EASE = 0.35;

const VERTEX_SHADER = /* glsl */ `
uniform float uPxPerUnit;
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
attribute float aOwnerAlpha;
attribute float aSoft;
varying vec3 vColor;
varying float vAlpha;
varying float vSoft;
void main() {
  vColor = aColor;
  vSoft = aSoft;
  vAlpha = aAlpha * aOwnerAlpha;
  if (vAlpha <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * (uPxPerUnit / -mv.z);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying float vSoft;
void main() {
  // Měkká hrana (opt-in, aSoft > 0): gaussovský profil, průhlednost klesá
  // k okraji. aSoft = 0 → beze změny ostrý osmiúhelník níž.
  if (vSoft > 0.0) {
    float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float g = exp(-4.0 * r * r) * (1.0 - smoothstep(0.85, 1.0, r));
    float a = vAlpha * mix(1.0, g, vSoft);
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor, a);
    return;
  }
  // Octagon — kulatější než hexagon, hranatější než kruh.
  // Netilují dokonale (mezi 4 octagony vzniknou čtvercové mezery), ale
  // vypadají pixelart-příjemně a při malé velikosti vizuálně zaplní.
  vec2 p = abs(gl_PointCoord - vec2(0.5));
  const float INV_SQRT2 = 0.7071068;
  float oct = max(max(p.x, p.y), (p.x + p.y) * INV_SQRT2);
  if (oct > 0.5) discard;
  gl_FragColor = vec4(vColor, vAlpha);
}
`;

export class ParticlePool {
  /**
   * @param {number} count — kapacita poolu
   * @param {number} ownerCount — počet vlastníků (planety + měsíce); velikost
   *   ownerAlphaMul. Dřív natvrdo 28 → měsíce s indexem ≥ 28 (Ariel…Proteus)
   *   četly undefined a jejich tečky dostaly ownerAlpha = NaN.
   */
  constructor(count, ownerCount = 64) {
    this.count = count;
    this.ownerAlphaMul = new Float32Array(ownerCount).fill(1);
    // Aktuální velikost teček vlastníka (0 = výchozí z dat). setOwnerSize ji
    // nastaví při vstupu do detailu — spawn ji pak použije i pro tečky, které
    // k tělesu teprve vyletí (dřív dostaly velikost z přehledu).
    this.ownerSize = new Float32Array(ownerCount);
    // Horní hranice (exkluzivní) indexů, které kdy byly ne-IDLE. Per-frame
    // smyčky, upload na GPU i draw range jedou jen do ní — po formaci
    // (releaseSettled + compact) žije v poolu jen pár set částic větru
    // a erupcí, ne 600k.
    this.activeEnd = 0;
    // GPU-uploaded
    this.position = new Float32Array(count * 3);
    this.color = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.alpha = new Float32Array(count);
    this.ownerAlpha = new Float32Array(count); // per-particle kopie ownerAlphaMul[owner]
    // Měkkost hrany tečky 0..1 (0 = ostrý osmiúhelník = původní vzhled). Opt-in,
    // nastavuje ji jen formationIntro pro prach disku. softActive = někde je
    // soft > 0 → pool se kreslí bez zápisu hloubky (měkké okraje by jinak
    // v náhodném pořadí vrstev vyřezávaly díry do tečky za nimi).
    this.soft = new Float32Array(count);
    this.softActive = false;
    // CPU-only
    this.target = new Float32Array(count * 3);
    this.velocity = new Float32Array(count * 3);    // pro FLYING tečky (world-space units/sec)
    this.localOffset = new Float32Array(count * 3); // relative to owner anchor — pro cluster rotaci
    this.arrivalTime = new Float32Array(count);      // kdy FLYING tečka dorazí
    this.postArrivalTarget = new Float32Array(count * 3); // kam jít po settle (final surface pos)
    this.postArrivalColor = new Float32Array(count * 3);  // barva po settle (sampled z textury)
    this.postArrivalAlpha = new Float32Array(count);      // alpha po settle (Jupiter/Saturn průhlednost)
    this.phase = new Uint8Array(count);
    this.finalPhase = new Uint8Array(count); // cílový phase po příletu (ON_PLANET / ON_RING / ON_MOON)
    this.owner = new Int16Array(count);

    const geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.position, 3);
    this.colorAttr = new THREE.BufferAttribute(this.color, 3);
    this.sizeAttr = new THREE.BufferAttribute(this.size, 1);
    this.alphaAttr = new THREE.BufferAttribute(this.alpha, 1);
    this.ownerAlphaAttr = new THREE.BufferAttribute(this.ownerAlpha, 1);
    this.softAttr = new THREE.BufferAttribute(this.soft, 1);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr.setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.ownerAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.softAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.posAttr);
    geometry.setAttribute('aColor', this.colorAttr);
    geometry.setAttribute('aSize', this.sizeAttr);
    geometry.setAttribute('aAlpha', this.alphaAttr);
    geometry.setAttribute('aOwnerAlpha', this.ownerAlphaAttr);
    geometry.setAttribute('aSoft', this.softAttr);
    this.geometry = geometry;

    // Pixelů na jednotku scény ve vzdálenosti 1 (setViewport). Dřív pevných
    // 900, což sedělo jen na okno vysoké ~745 px: na telefonu s jemným
    // displejem i na televizi byly tečky menší, než mají, a disk zrnitý.
    this.pxPerUnit = 900;
    this.material = new THREE.ShaderMaterial({
      uniforms: { uPxPerUnit: { value: this.pxPerUnit } },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,                  // solid look, planety neprůsvitné
      blending: THREE.NormalBlending,    // bez additive překrytí
    });

    this.mesh = new THREE.Points(geometry, this.material);

    // init všechny IDLE
    for (let i = 0; i < count; i++) {
      this.phase[i] = PHASE.IDLE;
      this.owner[i] = -1;
      this.size[i] = 5.5;
      this.alpha[i] = 0;
      this.ownerAlpha[i] = 1.0;
      this.postArrivalAlpha[i] = 1.0;
    }
    this.flushAll();
  }

  /**
   * Nastaví ownerAlphaMul[ownerIdx] a propaguje hodnotu do per-particle ownerAlpha arrayu.
   */
  setOwnerAlpha(ownerIdx, value) {
    this.ownerAlphaMul[ownerIdx] = value;
    for (let i = 0; i < this.activeEnd; i++) {
      if (this.owner[i] === ownerIdx) {
        this.ownerAlpha[i] = value;
      }
    }
    this.ownerAlphaAttr.needsUpdate = true;
  }

  /**
   * Přepíše size[i] pro všechny tečky daného ownera — kromě ON_RING (ring má
   * vlastní velikost). Volá se z detail view při vstupu / výstupu.
   * Zapamatuje si ji i pro budoucí spawn (viz _spawnSize).
   */
  setOwnerSize(ownerIdx, size) {
    this.ownerSize[ownerIdx] = size;
    for (let i = 0; i < this.activeEnd; i++) {
      if (this.owner[i] === ownerIdx && this.phase[i] !== PHASE.ON_RING) {
        this.size[i] = size;
      }
    }
    this.sizeAttr.needsUpdate = true;
  }

  /** Velikost nově vypuštěné tečky: aktuální velikost vlastníka, jinak z dat. */
  _spawnSize(ownerIdx, finalPhase, requested) {
    const cur = this.ownerSize[ownerIdx];
    return cur > 0 && finalPhase !== PHASE.ON_RING ? cur : requested;
  }

  /** Výška kreslicí plochy (px zařízení) a svislý zorný úhel kamery (°). */
  setViewport(bufferHeight, fovDeg) {
    this.pxPerUnit = bufferHeight / (2 * Math.tan((fovDeg * Math.PI) / 360));
    this.material.uniforms.uPxPerUnit.value = this.pxPerUnit;
  }

  flushAll() {
    this.posAttr.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
    this.ownerAlphaAttr.needsUpdate = true;
    this.softAttr.needsUpdate = true;
  }

  /** Rozšíří activeEnd, aby index i spadal do aktivního rozsahu. */
  touch(i) {
    if (i >= this.activeEnd) this.activeEnd = i + 1;
  }

  /**
   * Zúží activeEnd na 1 + poslední ne-IDLE index (volat po hromadném uvolnění).
   */
  compact() {
    let end = this.activeEnd;
    while (end > 0 && this.phase[end - 1] === PHASE.IDLE) end--;
    this.activeEnd = end;
  }

  /**
   * Uvolní usazené tečky (ON_SUN/ON_PLANET/ON_MOON) do IDLE. Po příletu mají
   * alpha 0 — povrch kreslí mesh — takže po formaci jsou jen mrtvá váha:
   * ~576k teček, které se jinak každý frame transformovaly a posílaly na GPU.
   * @returns {number} kolik teček se uvolnilo
   */
  releaseSettled() {
    let n = 0;
    for (let i = 0; i < this.activeEnd; i++) {
      const ph = this.phase[i];
      if (ph !== PHASE.ON_SUN && ph !== PHASE.ON_PLANET && ph !== PHASE.ON_MOON) continue;
      this.phase[i] = PHASE.IDLE;
      this.owner[i] = -1;
      this.alpha[i] = 0;
      n++;
    }
    this.compact();
    this.flushAll();
    return n;
  }

  /**
   * Omezí upload atributů na GPU i vykreslování na [0, activeEnd). Volat
   * jednou za frame těsně před renderem — needsUpdate si moduly nastavují
   * samy, tady se jen zúží rozsah, který se při uploadu přenese.
   */
  prepareUpload() {
    // Průběžné zúžení: částice na konci rozsahu mohly mezitím umřít (vítr
    // alokovaný při plném poolu sedí na indexech ~599k). Dokud konec žije,
    // je to O(1).
    this.compact();
    const n = this.activeEnd;
    for (const attr of [this.posAttr, this.colorAttr, this.sizeAttr, this.alphaAttr, this.ownerAlphaAttr, this.softAttr]) {
      attr.clearUpdateRanges();
      if (n > 0) attr.addUpdateRange(0, n * attr.itemSize);
    }
    this.geometry.setDrawRange(0, n);
    this.material.depthWrite = !this.softActive;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }

  /**
   * Naplní prvních `count` teček statickými pozicemi na Slunci (Fibonacci sphere).
   * Tečky mají phase ON_SUN, barvy sampled ze sun texture.
   * Tyto tečky jsou „zdrojem" — solar wind controller z nich bude brát při emisi.
   * @param {{x,y,z}} center
   * @param {number} radius
   * @param {ImageData} sunImageData
   * @param {number} count — kolik teček naplnit (první v poolu)
   * @returns {number[]} indices — použité indexy
   */
  initFullSun(center, radius, sunImageData, count, dotSize = 6.0) {
    this._sunDotSize = dotSize;
    const indices = [];
    const unit = icosphere(count, 1);
    const total = Math.min(count, unit.length);
    for (let i = 0; i < total; i++) {
      if (i >= this.count) break;
      const [sx, sy, sz] = unit[i];
      const ox = sx * radius;
      const oy = sy * radius;
      const oz = sz * radius;
      this.position[3*i]     = center.x + ox;
      this.position[3*i + 1] = center.y + oy;
      this.position[3*i + 2] = center.z + oz;
      this.localOffset[3*i]     = ox;
      this.localOffset[3*i + 1] = oy;
      this.localOffset[3*i + 2] = oz;
      const [u, v] = sphericalUV(sx, sy, sz, 1);
      const [cr, cg, cb] = sampleColorPoleSafe(sunImageData, u, v);
      this.color[3*i]     = cr;
      this.color[3*i + 1] = cg;
      this.color[3*i + 2] = cb;
      this.alpha[i] = 0; // sun reveal ramp odemkne v sun fázi (1..2s)
      this.postArrivalAlpha[i] = 1.0;
      this.size[i] = this._sunDotSize ?? 6.0;
      this.phase[i] = PHASE.ON_SUN;
      this.owner[i] = 0; // Sun = index 0 in PLANETS
      indices.push(i);
    }
    this.touch(total - 1);
    this.flushAll();
    return indices;
  }

  /**
   * Spawn jedné letící tečky ze Slunce. Použije FREE (IDLE) index.
   * Nastaví position = ze Slunce (random point on Sun surface), velocity k target.
   * @param {number} sourceIdx — index volné IDLE tečky
   * @param {{x,y,z}} sunCenter — world pos Slunce
   * @param {number} sunRadius
   * @param {{x,y,z}} finalTarget — kam dorazí (world pos)
   * @param {{x,y,z}} finalTargetLocal — local offset relativně k ownerovi (po příletu pro cluster rotaci)
   * @param {[number,number,number]} finalColor — barva po příletu (sampled from texture)
   * @param {number} planetOwnerIdx — planet index (pro ON_PLANET owner)
   * @param {number} finalPhase — PHASE.ON_PLANET nebo PHASE.ON_RING po příletu
   * @param {number} currentTime — čas v sekundách
   * @param {number} travelTime — jak dlouho letět
   */
  spawnFromSun(sourceIdx, sunCenter, sunRadius, finalTarget, finalTargetLocal,
               finalColor, planetOwnerIdx, finalPhase, currentTime, travelTime,
               finalAlpha = 1.0, finalSize = null) {
    const i = sourceIdx;
    this.touch(i);
    // start pozice = random na Sun surface
    const rx = (Math.random() - 0.5) * 2;
    const ry = (Math.random() - 0.5) * 2;
    const rz = (Math.random() - 0.5) * 2;
    const len = Math.sqrt(rx*rx + ry*ry + rz*rz) || 1;
    const sx = sunCenter.x + (rx/len) * sunRadius;
    const sy = sunCenter.y + (ry/len) * sunRadius;
    const sz = sunCenter.z + (rz/len) * sunRadius;
    this.position[3*i]     = sx;
    this.position[3*i + 1] = sy;
    this.position[3*i + 2] = sz;
    // Barva při emit = bílá/sluneční (zažehnutá z povrchu), final color se lerpne během letu.
    this.color[3*i]     = 1;
    this.color[3*i + 1] = 0.95;
    this.color[3*i + 2] = 0.7;
    this.alpha[i] = 1.0;

    const tx = finalTarget.x, ty = finalTarget.y, tz = finalTarget.z;
    this.target[3*i]     = tx;
    this.target[3*i + 1] = ty;
    this.target[3*i + 2] = tz;
    this.velocity[3*i]     = (tx - sx) / travelTime;
    this.velocity[3*i + 1] = (ty - sy) / travelTime;
    this.velocity[3*i + 2] = (tz - sz) / travelTime;

    this.postArrivalTarget[3*i]     = finalTarget.x;
    this.postArrivalTarget[3*i + 1] = finalTarget.y;
    this.postArrivalTarget[3*i + 2] = finalTarget.z;
    this.postArrivalColor[3*i]     = finalColor[0];
    this.postArrivalColor[3*i + 1] = finalColor[1];
    this.postArrivalColor[3*i + 2] = finalColor[2];
    this.postArrivalAlpha[i] = finalAlpha;
    this.localOffset[3*i]     = finalTargetLocal.x;
    this.localOffset[3*i + 1] = finalTargetLocal.y;
    this.localOffset[3*i + 2] = finalTargetLocal.z;

    this.arrivalTime[i] = currentTime + travelTime;
    this.owner[i] = planetOwnerIdx;
    this.ownerAlpha[i] = this.ownerAlphaMul[planetOwnerIdx];
    this.phase[i] = PHASE.FLYING;
    this.finalPhase[i] = finalPhase; // ON_PLANET nebo ON_RING — ukládáme explicitně
    this.size[i] = this._spawnSize(planetOwnerIdx, finalPhase,
      finalSize !== null ? finalSize : (finalPhase === PHASE.ON_RING ? 4.5 : 6.0));
  }

  /**
   * Emise z disku (akrece V4.4 F3) — jako spawnFromSun, ale zdroj je explicitní
   * pozice v disku (okolí planety), start barva = protoplanetární prach.
   * @param {number} sourceIdx — volný IDLE index
   * @param {{x,y,z}} sourcePos — explicitní world pos startu (bod v disku)
   * @param {{x,y,z}} finalTarget — kam dorazí (world pos)
   * @param {{x,y,z}} finalTargetLocal — local offset relativně k ownerovi
   * @param {[number,number,number]} finalColor — barva po příletu (sampled from texture)
   * @param {number} ownerIdx — planet/anchor index
   * @param {number} finalPhase — PHASE.ON_PLANET / ON_RING / ON_MOON po příletu
   * @param {number} currentTime — čas v sekundách
   * @param {number} travelTime — jak dlouho letět
   */
  spawnFromDisk(sourceIdx, sourcePos, finalTarget, finalTargetLocal,
                finalColor, ownerIdx, finalPhase, currentTime, travelTime,
                finalAlpha = 1.0, finalSize = null, startColor = null) {
    const i = sourceIdx;
    this.touch(i);
    const sx = sourcePos.x, sy = sourcePos.y, sz = sourcePos.z;
    this.position[3*i]     = sx;
    this.position[3*i + 1] = sy;
    this.position[3*i + 2] = sz;
    // Start: barva prachu disku v místě zdroje (startColor), jinak barva
    // povrchu vybledlá do prachové; do finální barvy se přejde během letu.
    if (startColor) {
      this.color[3*i]     = startColor[0];
      this.color[3*i + 1] = startColor[1];
      this.color[3*i + 2] = startColor[2];
      this.alpha[i] = 0.55; // prach řidší než povrch — oblak, ne skvrna
    } else {
      this.color[3*i]     = 0.6 * finalColor[0] + 0.28;
      this.color[3*i + 1] = 0.6 * finalColor[1] + 0.27;
      this.color[3*i + 2] = 0.6 * finalColor[2] + 0.27;
      this.alpha[i] = 0.8;
    }

    const tx = finalTarget.x, ty = finalTarget.y, tz = finalTarget.z;
    this.target[3*i]     = tx;
    this.target[3*i + 1] = ty;
    this.target[3*i + 2] = tz;
    this.velocity[3*i]     = (tx - sx) / travelTime;
    this.velocity[3*i + 1] = (ty - sy) / travelTime;
    this.velocity[3*i + 2] = (tz - sz) / travelTime;

    this.postArrivalTarget[3*i]     = tx;
    this.postArrivalTarget[3*i + 1] = ty;
    this.postArrivalTarget[3*i + 2] = tz;
    this.postArrivalColor[3*i]     = finalColor[0];
    this.postArrivalColor[3*i + 1] = finalColor[1];
    this.postArrivalColor[3*i + 2] = finalColor[2];
    this.postArrivalAlpha[i] = finalAlpha;
    this.localOffset[3*i]     = finalTargetLocal.x;
    this.localOffset[3*i + 1] = finalTargetLocal.y;
    this.localOffset[3*i + 2] = finalTargetLocal.z;

    this.arrivalTime[i] = currentTime + travelTime;
    this.owner[i] = ownerIdx;
    this.ownerAlpha[i] = this.ownerAlphaMul[ownerIdx];
    this.phase[i] = PHASE.FLYING;
    this.finalPhase[i] = finalPhase;
    this.size[i] = this._spawnSize(ownerIdx, finalPhase, finalSize !== null ? finalSize : 6.0);
  }

  /**
   * Spawn tečky z povrchu mateřské planety ven na orbitu měsíce.
   * Podobné spawnFromSun, ale zdroj = planet surface, cíl = moon orbit position.
   * Používá IDLE index, nastaví FLYING pak ON_MOON po arrival.
   *
   * @param {number} sourceIdx — volný IDLE index
   * @param {{x,y,z}} planetCenter — world pos planety
   * @param {number} planetRadius
   * @param {{x,y,z}} moonOrbitWorld — world pos cílové pozice (moonAnchor surface point)
   * @param {{x,y,z}} moonLocalOffset — offset v moonAnchor frame (pro cluster rotaci)
   * @param {[number,number,number]} planetColor — barva startu
   * @param {[number,number,number]} moonColor — barva po příletu
   * @param {number} moonOwnerIdx — unified anchor index (9 + moon array index)
   * @param {number} currentTime
   * @param {number} travelTime — 0.25–0.35 s
   */
  spawnFromPlanet(sourceIdx, planetCenter, planetRadius, moonOrbitWorld, moonLocalOffset,
                  planetColor, moonColor, moonOwnerIdx, currentTime, travelTime, finalSize = 5.0) {
    const i = sourceIdx;
    this.touch(i);
    // start pozice = random bod na povrchu planety
    const rx = (Math.random() - 0.5) * 2;
    const ry = (Math.random() - 0.5) * 2;
    const rz = (Math.random() - 0.5) * 2;
    const len = Math.sqrt(rx*rx + ry*ry + rz*rz) || 1;
    const sx = planetCenter.x + (rx/len) * planetRadius;
    const sy = planetCenter.y + (ry/len) * planetRadius;
    const sz = planetCenter.z + (rz/len) * planetRadius;
    this.position[3*i]     = sx;
    this.position[3*i + 1] = sy;
    this.position[3*i + 2] = sz;
    // barva při emit = planet color (sampled)
    this.color[3*i]     = planetColor[0];
    this.color[3*i + 1] = planetColor[1];
    this.color[3*i + 2] = planetColor[2];
    this.alpha[i] = 1.0;

    const tx = moonOrbitWorld.x;
    const ty = moonOrbitWorld.y;
    const tz = moonOrbitWorld.z;
    this.target[3*i]     = tx;
    this.target[3*i + 1] = ty;
    this.target[3*i + 2] = tz;

    this.velocity[3*i]     = (tx - sx) / travelTime;
    this.velocity[3*i + 1] = (ty - sy) / travelTime;
    this.velocity[3*i + 2] = (tz - sz) / travelTime;

    this.postArrivalTarget[3*i]     = tx;
    this.postArrivalTarget[3*i + 1] = ty;
    this.postArrivalTarget[3*i + 2] = tz;
    this.postArrivalColor[3*i]     = moonColor[0];
    this.postArrivalColor[3*i + 1] = moonColor[1];
    this.postArrivalColor[3*i + 2] = moonColor[2];
    this.postArrivalAlpha[i] = 1.0;
    this.localOffset[3*i]     = moonLocalOffset.x;
    this.localOffset[3*i + 1] = moonLocalOffset.y;
    this.localOffset[3*i + 2] = moonLocalOffset.z;

    this.arrivalTime[i] = currentTime + travelTime;
    this.owner[i] = moonOwnerIdx;
    this.ownerAlpha[i] = this.ownerAlphaMul[moonOwnerIdx];
    this.phase[i] = PHASE.FLYING;
    this.finalPhase[i] = PHASE.ON_MOON;
    this.size[i] = this._spawnSize(moonOwnerIdx, PHASE.ON_MOON, finalSize);
  }

  /**
   * Update tečky pro daný frame:
   *  - FLYING: position += velocity * dt; if time >= arrivalTime → snap to target, settle.
   *  - Lerp color from current to postArrivalColor during FLYING.
   *  - Settled (ON_PLANET / ON_MOON) → mesh canonical, alpha = 0. ON_RING zůstává visible.
   */
  updateFlight(currentTime, dt) {
    let any = false;
    for (let i = 0; i < this.activeEnd; i++) {
      if (this.phase[i] !== PHASE.FLYING) continue;
      any = true;
      this.position[3*i]     += this.velocity[3*i]     * dt;
      this.position[3*i + 1] += this.velocity[3*i + 1] * dt;
      this.position[3*i + 2] += this.velocity[3*i + 2] * dt;
      // Barva drží startovní (prach) a k cílové se stáčí až ke konci letu:
      // zbytek rozdílu ~ (zbývající čas)^0.35. Oblaky kolem rostoucích
      // planet tak mají barvu disku, ne modrou Neptunu.
      const rem = this.arrivalTime[i] - currentTime;
      const k = rem > dt ? FLIGHT_COLOR_EASE * dt / rem : 1;
      this.color[3*i]     += (this.postArrivalColor[3*i]     - this.color[3*i])     * k;
      this.color[3*i + 1] += (this.postArrivalColor[3*i + 1] - this.color[3*i + 1]) * k;
      this.color[3*i + 2] += (this.postArrivalColor[3*i + 2] - this.color[3*i + 2]) * k;
      if (currentTime < this.arrivalTime[i]) continue;
      // arrival — snap + settle
      this.position[3*i]     = this.target[3*i];
      this.position[3*i + 1] = this.target[3*i + 1];
      this.position[3*i + 2] = this.target[3*i + 2];
      const fp = this.finalPhase[i] || PHASE.ON_PLANET;
      this.phase[i] = fp;
      this.color[3*i]     = this.postArrivalColor[3*i];
      this.color[3*i + 1] = this.postArrivalColor[3*i + 1];
      this.color[3*i + 2] = this.postArrivalColor[3*i + 2];
      this.alpha[i] = (fp === PHASE.ON_PLANET || fp === PHASE.ON_MOON) ? 0 : this.postArrivalAlpha[i];
    }
    if (!any) return;
    this.posAttr.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
  }

  /**
   * Pro ON_PLANET/ON_RING tečky: worldPos = anchor.matrixWorld * localOffset
   * @param {THREE.Object3D[]} anchorsByIndex
   */
  applyClusterRotation(anchorsByIndex) {
    const tmp = _tmpVec3;
    let any = false;
    for (let i = 0; i < this.activeEnd; i++) {
      const ph = this.phase[i];
      if (ph !== PHASE.ON_PLANET && ph !== PHASE.ON_RING && ph !== PHASE.ON_SUN && ph !== PHASE.ON_MOON) continue;
      // Přeskočit neviditelné tečky (vAlpha = alpha × ownerAlpha = 0 → GPU je
      // zahodí). Usazené ON_PLANET/ON_MOON/ON_SUN mají alpha 0 vždy (povrch
      // kreslí mesh) — bez tohohle se jich během formace transformovaly
      // statisíce každý frame zbytečně.
      if (this.alpha[i] === 0 || this.ownerAlpha[i] === 0) continue;
      any = true;
      const oi = this.owner[i];
      if (oi < 0) continue;
      const anchor = anchorsByIndex[oi];
      if (!anchor) continue;
      tmp.set(
        this.localOffset[3*i],
        this.localOffset[3*i + 1],
        this.localOffset[3*i + 2],
      );
      tmp.applyMatrix4(anchor.matrixWorld);
      this.position[3*i]     = tmp.x;
      this.position[3*i + 1] = tmp.y;
      this.position[3*i + 2] = tmp.z;
    }
    if (any) this.posAttr.needsUpdate = true;
  }

  /**
   * Najde první N IDLE indexů, nebo vyhoří pokud ne je dostatek.
   */
  takeIdleIndices(count) {
    const out = [];
    for (let i = 0; i < this.count && out.length < count; i++) {
      if (this.phase[i] === PHASE.IDLE) out.push(i);
    }
    if (out.length > 0) this.touch(out[out.length - 1]);
    return out;
  }

  /**
   * Spočítá kolik teček daného owneru už dosedlo (ON_PLANET/ON_MOON/ON_RING/ON_SUN)
   * vs. kolik je celkem alokovaných (ne IDLE). Slouží formation gating —
   * mesh tělesa se zobrazí až když settled/total > threshold.
   *
   * @param {number} ownerIdx
   * @returns {{ settled: number, total: number }}
   */
  countSettled(ownerIdx) {
    let settled = 0;
    let total = 0;
    for (let i = 0; i < this.activeEnd; i++) {
      if (this.owner[i] !== ownerIdx) continue;
      if (this.phase[i] === PHASE.IDLE) continue;
      total++;
      const ph = this.phase[i];
      if (ph === PHASE.ON_PLANET || ph === PHASE.ON_MOON || ph === PHASE.ON_RING || ph === PHASE.ON_SUN) {
        settled++;
      }
    }
    return { settled, total };
  }
}
