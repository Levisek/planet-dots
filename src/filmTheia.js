// filmTheia — scéna „Srážka s Theiou" (docs/vznik-plan.md, etapa E).
//
// Theia (velká jako Mars) narazí šikmo do Země, povrch se roztaví a z trosek
// se kolem Země udělá prstenec, ze kterého se poskládá Měsíc. Tempo je
// režírované, geometrie ne: šikmý náraz ~45°, trosky obíhají podle Keplera
// v rovině dráhy Měsíce. Ve Fyzikálním Měsíc vznikne ~4 poloměry od Země
// (těsně za Rocheovou mezí) a pak se odstěhuje na dnešní dráhu.
//
// V přehledu je Země zvětšená a Měsíc by byl uvnitř ní — záběr ji zmenší
// na věrnou velikost (theiaCloseUp v planetScaleOf, main.js).

import * as THREE from 'three';
import { sceneStart } from './animation.js';
import { PHASE } from './phase.js';
import { buildFallbackMesh } from './bodyMesh.js';
import { makeSeededSimplex } from './displacement.js';
import { createFlashSprite } from './sunGlowSprite.js';

const T0 = sceneStart('theia');
const APPEAR = T0 + 0.9;
export const IMPACT_AT = T0 + 2.8;
const END = T0 + 8.6;
const THEIA_R = 0.53;      // Mars / Země
const APPROACH = 11;       // odkud Theia přiletí (poloměry Země)
const IMPACT_ANGLE = Math.PI / 4;
const DEBRIS = 2600;
const DEBRIS_PHASE = 97;   // mimo PHASE enum, jako prach (99) a vítr (98)
const MOON_MAX_R = 4.2;    // kde se Měsíc nejdál složí (poloměry Země)
const RING_PERIOD = 2.6;   // s / oběh prstence ve vzdálenosti Měsíce

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const u = clamp01(x); return u * u * (3 - 2 * u); };

/** Jak moc je Země ve věrné velikosti (0 = zvětšená jako v přehledu). */
export function theiaCloseUp(t) {
  return smooth((t - T0 + 0.7) / 1.6) * (1 - smooth((t - T0 - 6.2) / 2));
}

/** Roztavený povrch (0..1): naskočí nárazem, pak chladne. */
export function moltenAlpha(t) {
  if (t < IMPACT_AT) return 0;
  return smooth((t - IMPACT_AT) / 0.25) * (1 - smooth((t - IMPACT_AT - 1.4) / 3.2));
}

/** Láva: tmavá kůra, oranžové pukliny (barvy lineární, jako u ostatních těles). */
function lavaMesh(radius) {
  const mesh = buildFallbackMesh(radius, '#ffffff', 10242, 'lava');
  const noise = makeSeededSimplex('lava-crust');
  const pos = mesh.geometry.attributes.position, col = mesh.geometry.attributes.color;
  for (let f = 0; f < pos.count; f += 3) {
    const x = pos.getX(f) / radius, y = pos.getY(f) / radius, z = pos.getZ(f) / radius;
    const n = 1 - Math.abs(0.65 * noise(x * 2.2, y * 2.2, z * 2.2) + 0.35 * noise(x * 6, y * 6, z * 6)) * 2.4;
    const h = clamp01(n);
    for (let v = 0; v < 3; v++) col.setXYZ(f + v, 0.16 + 0.84 * h, 0.012 + 0.42 * h * h, 0.004 + 0.1 * h * h * h);
  }
  mesh.material.transparent = true;
  mesh.material.opacity = 0;
  mesh.visible = false;
  return mesh;
}

/**
 * @param {{ scene, pool, camera, earth: THREE.Object3D, earthSpin: THREE.Object3D,
 *   earthRadius: number, moon: THREE.Object3D, moonMesh?: THREE.Mesh, flash?: boolean }} deps
 */
export function createTheiaScene({ scene, pool, camera, earth, earthSpin, earthRadius, moon, moonMesh, flash = true }) {
  let S = null;
  let done = false;

  const v = () => new THREE.Vector3();
  const _p = v(), _q = v();

  /** Směry se berou z kamery, ať je náraz vidět z boku, a z roviny dráhy Měsíce. */
  function begin() {
    const view = v().subVectors(camera.position, earth.position).normalize();
    const right = v().crossVectors(new THREE.Vector3(0, 1, 0), view).normalize();
    const up = v().crossVectors(view, right);
    const from = v().addScaledVector(right, 0.92).addScaledVector(view, 0.3).addScaledVector(up, 0.25).normalize();
    const side = v().crossVectors(view, from).normalize();
    const normal = v().addScaledVector(from, Math.cos(IMPACT_ANGLE)).addScaledVector(side, Math.sin(IMPACT_ANGLE));
    const theia = buildFallbackMesh(1, '#9a5334', 2562, 'theia');
    const lava = lavaMesh(earthRadius * 1.012);
    scene.add(theia);
    earthSpin.add(lava);
    S = { from, normal, theia, lava, flash: null, idx: null };
  }

  function spawnDebris(R) {
    S.idx = pool.takeIdleIndices(DEBRIS);
    const n = S.idx.length;
    S.parts = S.idx.map((i) => {
      pool.phase[i] = DEBRIS_PHASE;
      pool.owner[i] = -1;
      pool.ownerAlpha[i] = 1;
      if (pool.soft) pool.soft[i] = 0;
      const kind = Math.random();
      const dir = v().copy(S.normal).multiplyScalar(0.75).addScaledVector(S.from, -0.55)
        .add(_p.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.3)).normalize();
      return {
        i, dir,
        // 72 % prstenec → Měsíc, 18 % spadne zpátky, 10 % odletí pryč
        kind: kind < 0.72 ? 'moon' : kind < 0.9 ? 'fall' : 'escape',
        speed: 1.6 + 2.6 * Math.random(),
        r: 0.72 + 0.55 * Math.random(),
        th: Math.random() * 2 * Math.PI,
        y: (Math.random() - 0.5) * 0.09,
        tc: IMPACT_AT + 1.3 + 1.6 * Math.pow(Math.random(), 0.8),
        size: 0.02 + 0.045 * Math.random() ** 2,
        heat: 0.8 + 0.4 * Math.random(),
        dead: false,
      };
    });
    S.R0 = R;
    return n;
  }

  function release(d) {
    d.dead = true;
    pool.alpha[d.i] = 0;
    pool.phase[d.i] = PHASE.IDLE;
  }

  function updateDebris(t, R, moonPos) {
    const C = earth.position;
    // Rovina prstence = rovina dráhy Měsíce; x̂ míří k Měsíci, ŷ kolmo na sever.
    const ex = _p.subVectors(moonPos, C);
    const dist = ex.length() / R;
    ex.multiplyScalar(1 / (dist * R));
    const n = v().set(0, 1, 0).addScaledVector(ex, -ex.y).normalize();
    const ey = v().crossVectors(n, ex);
    const dt = t - IMPACT_AT;
    const K = v().copy(C).addScaledVector(S.normal, R);
    const cool = Math.exp(-dt / 1.5);
    for (const d of S.parts) {
      if (d.dead) continue;
      const { i } = d;
      _q.copy(K).addScaledVector(d.dir, d.speed * R * dt);
      let alpha = 1;
      if (d.kind === 'escape') {
        alpha = 1 - dt / 2;
      } else if (d.kind === 'fall') {
        // Oblouk zpátky na Zemi.
        const u = dt / (0.7 + 0.35 * d.speed);
        if (u >= 1) { release(d); continue; }
        const land = v().copy(C).addScaledVector(d.dir, R);
        _q.lerp(land, u * u);
      } else {
        const r = d.r * dist * R;
        const a = d.th + (2 * Math.PI / RING_PERIOD) * Math.pow(d.r, -1.5) * dt;
        const orbit = v().copy(C).addScaledVector(ex, r * Math.cos(a)).addScaledVector(ey, r * Math.sin(a)).addScaledVector(n, d.y * r);
        _q.lerp(orbit, smooth(dt / 1.2));
        const cap = (t - d.tc) / 0.5;
        if (cap >= 1) { release(d); continue; }
        if (cap > 0) _q.lerp(moonPos, cap * cap);
      }
      if (alpha <= 0) { release(d); continue; }
      pool.position[3 * i] = _q.x; pool.position[3 * i + 1] = _q.y; pool.position[3 * i + 2] = _q.z;
      const h = clamp01(cool * d.heat);
      pool.color[3 * i] = 0.5 + 0.5 * h;
      pool.color[3 * i + 1] = 0.4 + 0.42 * h;
      pool.color[3 * i + 2] = 0.34 + 0.1 * h;
      pool.alpha[i] = alpha;
      pool.size[i] = d.size * R;
    }
    pool.posAttr.needsUpdate = true;
    pool.colorAttr.needsUpdate = true;
    pool.sizeAttr.needsUpdate = true;
    pool.alphaAttr.needsUpdate = true;
    pool.ownerAlphaAttr.needsUpdate = true;
  }

  function tintMoon(k) {
    if (!moonMesh) return;
    for (const m of [moonMesh.material, moonMesh.userData._flatMaterial, moonMesh.userData._lambertMaterial]) {
      m?.color.setRGB(1, 0.5 + 0.5 * k, 0.26 + 0.74 * k);
    }
  }

  function end() {
    if (done) return;
    done = true;
    if (!S) return;
    scene.remove(S.theia);
    S.theia.geometry.dispose();
    earthSpin.remove(S.lava);
    S.lava.geometry.dispose();
    S.flash?.dispose();
    for (const d of S.parts ?? []) if (!d.dead) release(d);
    pool.alphaAttr.needsUpdate = true;
    tintMoon(1);
    S = null;
  }

  return {
    /** Volat každý snímek filmu po aktualizaci poloh těles. */
    update(t) {
      if (done || t < APPEAR) return;
      if (t >= END) { end(); return; }
      if (!S) begin();
      const R = earthRadius * earthSpin.scale.x;

      // Měsíc se složí nejdál MOON_MAX_R od Země, pak odputuje na svou dráhu.
      const full = moon.position.length() / R;
      if (full > MOON_MAX_R) {
        const p = smooth((t - T0 - 5.6) / 2.8);
        moon.position.multiplyScalar(Math.pow(MOON_MAX_R / full, 1 - p));
        moon.updateMatrixWorld(true);
      }
      tintMoon(smooth((t - IMPACT_AT - 2.2) / 2.6));

      const s = (t - APPEAR) / (IMPACT_AT - APPEAR);
      const rT = THEIA_R * R;
      if (s < 1.12) {
        const gone = clamp01((s - 1) / 0.12); // po nárazu se zaboří do Země
        const d = s < 1 ? APPROACH * R * (1 - Math.pow(s, 1.3)) : -gone * R * 0.6;
        S.theia.position.copy(earth.position).addScaledVector(S.normal, R + rT * 0.5).addScaledVector(S.from, d);
        S.theia.scale.setScalar(rT * (1 - gone));
        S.theia.rotation.set(0.3, t * 0.9, 0);
      }
      S.theia.visible = s < 1.12;

      const m = moltenAlpha(t);
      S.lava.material.opacity = m;
      S.lava.visible = m > 0.01;

      if (t >= IMPACT_AT) {
        if (!S.idx) spawnDebris(R);
        if (flash) {
          S.flash ??= createFlashSprite(scene, _p.copy(earth.position).addScaledVector(S.normal, R * 1.1), R * 10);
          const u = (t - IMPACT_AT) / 1.2;
          S.flash.update(u >= 1 ? 0 : u < 0.08 ? u / 0.08 : (1 - (u - 0.08) / 0.92) ** 2);
        }
        moon.getWorldPosition(_q);
        updateDebris(t, R, _q.clone());
      }
    },
    end,
  };
}
