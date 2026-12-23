// shapeModel — skutečné tvary malých těles (models/<id>.bin) ze sond.
// Soubory vyrábí scripts/blender/build-shapes.py, tam je i popis formátu.
// Trojúhelníky mají jednu barvu jako ostatní tělesa (bodyMesh.js), zastínění
// kráterů je zapečené v barvě.

import * as THREE from 'three';
import { srgbToLinear } from './textureUtils.js';

const MAGIC = 0x31485344; // 'DSH1'

/** Rozbalí .bin; vyhodí chybu, když soubor není celý nebo je to něco jiného. */
export function parseShape(buffer) {
  const head = new DataView(buffer);
  if (buffer.byteLength < 12 || head.getUint32(0, true) !== MAGIC) throw new Error('není to DSH1');
  const nv = head.getUint32(4, true), nf = head.getUint32(8, true);
  const facesAt = 12 + nv * 6 + (nv % 2) * 2;
  if (buffer.byteLength !== facesAt + nf * 9) throw new Error('soubor má jinou délku, než říká hlavička');
  return {
    vertices: new Int16Array(buffer, 12, nv * 3),
    faces: new Uint16Array(buffer, facesAt, nf * 3),
    colors: new Uint8Array(buffer, facesAt + nf * 6, nf * 3),
  };
}

/** Mesh ve velikosti `radius` (= nejdelší poloosa), stejné materiály jako bodyMesh. */
export function buildShapeMesh({ vertices, faces, colors }, radius) {
  const indexed = new THREE.BufferGeometry();
  const pos = new Float32Array(vertices.length);
  for (let i = 0; i < pos.length; i++) pos[i] = (vertices[i] / 32767) * radius;
  indexed.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  indexed.setIndex(new THREE.BufferAttribute(faces, 1));
  indexed.computeVertexNormals(); // hladké normály ze sdílených vrcholů
  const geometry = indexed.toNonIndexed();
  const col = new Float32Array(faces.length * 3);
  for (let f = 0; f < colors.length / 3; f++) {
    for (let c = 0; c < 3; c++) {
      const v = srgbToLinear(colors[f * 3 + c] / 255);
      col[f * 9 + c] = col[f * 9 + 3 + c] = col[f * 9 + 6 + c] = v;
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.computeBoundingSphere();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: false, opacity: 1 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData._flatMaterial = material;
  return mesh;
}

/**
 * Načte tvary těles, která mají v datech `model`. Když se soubor nenačte,
 * těleso se postaví po staru (koule zvlněná šumem) — chyba jen do konzole.
 * @param {Array<{id: string, model?: string}>} bodies
 * @returns {Promise<Object<string, ReturnType<typeof parseShape>>>}
 */
export async function loadShapes(bodies) {
  const out = {};
  await Promise.all(bodies.filter((b) => b.model).map(async (b) => {
    try {
      const res = await fetch(b.model);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      out[b.id] = parseShape(await res.arrayBuffer());
    } catch (e) {
      console.warn(`Tvar ${b.id} se nenačetl:`, e.message);
    }
  }));
  return out;
}
