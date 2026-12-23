# Skutečné tvary malých těles → lehké sítě pro web (models/<id>.bin).
#
#   blender -b --factory-startup -P scripts/blender/build-shapes.py -- <adresář se zdroji> [id …]
#
# Zdroje (názvy souborů, odkud jsou) popisuje README, část Tvary malých těles.
# Co se děje: import → sjednocení os (pól = +Z, nultý poledník = +X) →
# pravidelná síť 20 480 trojúhelníků promítnutá na povrch → barva každého trojúhelníku z textury plného
# modelu → zastínění okolím (AO) paprsky proti plnému modelu. AO je zapečené
# v barvě, takže krátery mají hloubku i s vypnutými stíny.
#
# Formát .bin (little-endian): u32 magic 'DSH1', u32 vrcholů, u32 trojúhelníků,
# i16×3 na vrchol (/32767, nejvzdálenější vrchol = 1), výplň na 4 B,
# u16×3 na trojúhelník, u8×3 sRGB na trojúhelník. Osy scény: +Y pól, délka roste k −Z.

import math
import os
import random
import struct
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
AO_RAYS = 48
AO_DIST = 0.7      # dosah stínění v poloměrech tělesa
AO_STRENGTH = 1.5  # mocnina: krátery čitelné i bez světla

# Nejdelší osa v rovníku se natočí na +X (vázaná rotace: míří k planetě).
# half = otočit ještě o 180° (která z obou špiček je přivrácená).
# tilt = pól modelu není nejkratší osa → otočit o 90° kolem X, těleso rotuje
#      kolem osy s největším momentem setrvačnosti.
# tex: None = textura uvnitř GLB; 'map:x' = textures/x.jpg podle délky a šířky;
#      '#rrggbb' = jednobarevný povrch (mapa neexistuje).
BODIES = {
    'phobos':   {'src': 'phobos.glb', 'tex': None, 'half': True},
    'deimos':   {'src': 'deimos.glb', 'tex': None, 'tilt': True, 'half': True},
    'hyperion': {'src': 'hyperion.glb', 'tex': None},
    'vesta':    {'src': 'vesta.glb', 'tex': None},
    'phoebe':   {'src': 'S9_Phoebe.obj', 'tex': '#6b6660'},
    'proteus':  {'src': 'N8_Proteus.obj', 'tex': 'map:proteus', 'subdiv': 1},
    'pallas':   {'src': '2_Pallas_Carry.obj', 'tex': 'map:pallas', 'subdiv': 3},
}


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if path.endswith('.glb'):
        bpy.ops.import_scene.gltf(filepath=path)
    else:
        bpy.ops.wm.obj_import(filepath=path, forward_axis='Y', up_axis='Z')
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.data.transform(ob.matrix_world)
    ob.parent = None
    ob.matrix_world = Matrix.Identity(4)
    return ob


def modifier(ob, kind, **kw):
    m = ob.modifiers.new(kind, kind)
    for k, v in kw.items():
        setattr(m, k, v)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=m.name)


def coords(me):
    a = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


def long_axis_angle(v, me):
    """Úhel nejdelší osy v rovině rovníku (rad), vážený plochou trojúhelníků."""
    f = np.empty(len(me.polygons) * 3, dtype=np.int32)
    me.polygons.foreach_get('vertices', f)
    t = v[f.reshape(-1, 3)]
    area = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1)
    c = np.cov(t.mean(1)[:, :2].T, aweights=area)
    w, e = np.linalg.eigh(c)
    ax = e[:, np.argmax(w)]
    a = math.atan2(ax[1], ax[0])
    return (a + math.pi / 2) % math.pi - math.pi / 2


class Image:
    def __init__(self, img):
        self.w, self.h = img.size
        self.px = np.empty(self.w * self.h * 4, dtype=np.float32)
        img.pixels.foreach_get(self.px)
        self.px = self.px.reshape(self.h, self.w, 4)[:, :, :3]

    def at(self, u, v):
        x = int((u % 1.0) * self.w) % self.w
        y = min(self.h - 1, max(0, int(v * self.h)))
        return self.px[y, x]


def build(name, cfg, srcdir):
    ob = load(os.path.join(srcdir, cfg['src']))
    me = ob.data
    # Švy UV rozdělují vrcholy; pro normály a decimaci je svařit.
    if cfg.get('subdiv'):
        modifier(ob, 'WELD', merge_threshold=1e-6)
        modifier(ob, 'SUBSURF', levels=cfg['subdiv'], render_levels=cfg['subdiv'])
    modifier(ob, 'TRIANGULATE')
    v = coords(me)
    v -= (v.max(0) + v.min(0)) / 2
    if cfg.get('tilt'):
        v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], axis=1)
    turn = -long_axis_angle(v, me) + (math.pi if cfg.get('half') else 0)
    c, s = math.cos(turn), math.sin(turn)
    v = v @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    v /= np.linalg.norm(v, axis=1).max()
    me.vertices.foreach_set('co', v.ravel())
    me.update()
    d = v.max(0) - v.min(0)
    print(f'SHAPE {name}: osy 1:{d[1] / d[0]:.2f}:{d[2] / d[0]:.2f}, otočeno {math.degrees(turn):.0f}°')

    # Plný model: BVH pro barvu i AO.
    hv = [Vector(p) for p in v]
    hf = [tuple(p.vertices) for p in me.polygons]
    bvh = BVHTree.FromPolygons(hv, hf)
    uv = None
    img = None
    flat = None
    if cfg['tex'] is None:
        img = Image(next(i for i in bpy.data.images if i.size[0] and not i.name.lower().endswith('_n.png')))
        layer = me.uv_layers.active.data
        uv = [[Vector((*layer[li].uv, 0)) for li in p.loop_indices] for p in me.polygons]
    elif cfg['tex'].startswith('map:'):
        img = Image(bpy.data.images.load(os.path.join(ROOT, 'textures', cfg['tex'][4:] + '.jpg')))
    else:
        flat = np.array([int(cfg['tex'][i:i + 2], 16) / 255 for i in (1, 3, 5)])

    # Pravidelná síť jako u ostatních těles (icosphere, bodyMesh.js) promítnutá
    # zvenku na povrch. Decimace dělala protáhlé třísky.
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1)
    lm = bpy.context.view_layer.objects.active.data
    lv = coords(lm)
    for i, q in enumerate(lv):
        n = Vector(q).normalized()
        hit = bvh.ray_cast(n * 2, -n)[0]
        assert hit is not None, f'{name}: paprsek minul povrch'
        lv[i] = hit
    lv /= np.linalg.norm(lv, axis=1).max()
    faces = [tuple(p.vertices) for p in lm.polygons]

    rnd = random.Random(7)
    rays = []
    for i in range(AO_RAYS):  # kosinově vážená polokoule
        r = math.sqrt((i + 0.5) / AO_RAYS)
        a = i * math.pi * (3 - math.sqrt(5))
        rays.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))
    bary = [(1 / 3, 1 / 3), (0.6, 0.2), (0.2, 0.6), (0.2, 0.2)]
    out = bytearray()
    aos = []
    for f in faces:
        a, b, c3 = (Vector(lv[i]) for i in f)
        nrm = (b - a).cross(c3 - a).normalized()
        col = np.zeros(3)
        for s0, t0 in bary:
            p = a * s0 + b * t0 + c3 * (1 - s0 - t0)
            if flat is not None:
                col += flat
            elif uv is not None:
                q, _, fi, _ = bvh.find_nearest(p)
                w = barycentric_transform(q, *(hv[i] for i in hf[fi]), *uv[fi])
                col += img.at(w.x, w.y)
            else:
                u = p.normalized()
                col += img.at(math.atan2(u.y, u.x) / (2 * math.pi) + 0.5, math.asin(u.z) / math.pi + 0.5)
        col /= len(bary)
        rot = nrm.to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(rnd.random() * 6.283, 3, 'Z')
        o = (a + b + c3) / 3 + nrm * 0.012
        ao = 0.0
        for r in rays:
            hit = bvh.ray_cast(o, rot @ Vector(r), AO_DIST)
            ao += 1.0 if hit[0] is None else min(1.0, hit[3] / AO_DIST) ** 0.5
        ao = (ao / AO_RAYS) ** AO_STRENGTH
        aos.append(ao)
        out += bytes(int(max(0, min(1, x * ao)) * 255 + 0.5) for x in col)

    q = np.round(lv * 32767).astype('<i2')
    q = np.stack([q[:, 0], q[:, 2], -q[:, 1]], axis=1)  # Blender Z-up → scéna Y-up
    assert len(lv) < 65536
    os.makedirs(os.path.join(ROOT, 'models'), exist_ok=True)
    path = os.path.join(ROOT, 'models', name + '.bin')
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<4sII', b'DSH1', len(lv), len(faces)))
        fh.write(q.tobytes())
        if len(q) % 2:
            fh.write(b'\0\0')
        fh.write(np.array(faces, dtype='<u2').tobytes())
        fh.write(out)
    print(f'SHAPE {name}: {len(lv)} vrcholů, {len(faces)} trojúhelníků, AO {min(aos):.2f}–{max(aos):.2f}, '
          f'{os.path.getsize(path) // 1024} kB')


args = sys.argv[sys.argv.index('--') + 1:]
for body in args[1:] or BODIES:
    build(body, BODIES[body], args[0])
