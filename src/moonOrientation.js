// moonOrientation — natočení měsíce s vázanou rotací.
//
// Nultý poledník map (těleso +X, viz textureUtils.sphericalUV) míří k planetě
// a pól (+Y) je kolmý k rovině dráhy. Dřív se natáčela osa +Z kolem svislice
// scény: k Zemi mířila délka 90° západně místo přivrácené strany a měsíce
// Uranu (dráha kolmo k ekliptice) ukazovaly planetě pól.

/** Normála dráhy ze dvou poloh, orientovaná na stranu severního pólu planety. */
export function orbitNormal(r1, r2, parentPole) {
  const n = {
    x: r1.y * r2.z - r1.z * r2.y,
    y: r1.z * r2.x - r1.x * r2.z,
    z: r1.x * r2.y - r1.y * r2.x,
  };
  const len = Math.hypot(n.x, n.y, n.z);
  if (len === 0) return { ...parentPole };
  // Uran i jeho měsíce obíhají „pozpátku" vůči severnímu pólu podle IAU,
  // Triton proti Neptunu — sever mapy je vždycky na straně pólu planety.
  const k = (n.x * parentPole.x + n.y * parentPole.y + n.z * parentPole.z < 0 ? -1 : 1) / len;
  return { x: n.x * k, y: n.y * k, z: n.z * k };
}

/**
 * Osy tělesa ve scéně: x → k planetě, y → pól, z = x × y.
 * @param {{x,y,z}} rel — poloha měsíce vůči planetě
 * @param {{x,y,z}} pole — jednotková normála dráhy (orbitNormal)
 */
export function tidalLockAxes(rel, pole) {
  // Složka podél pólu pryč, ať je báze přesně kolmá.
  const d = rel.x * pole.x + rel.y * pole.y + rel.z * pole.z;
  const x = { x: -(rel.x - d * pole.x), y: -(rel.y - d * pole.y), z: -(rel.z - d * pole.z) };
  const len = Math.hypot(x.x, x.y, x.z) || 1;
  x.x /= len; x.y /= len; x.z /= len;
  return {
    x,
    y: pole,
    z: { x: x.y * pole.z - x.z * pole.y, y: x.z * pole.x - x.x * pole.z, z: x.x * pole.y - x.y * pole.x },
  };
}
