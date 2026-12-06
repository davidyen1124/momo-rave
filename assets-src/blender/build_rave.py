# Builds the rooftop, the city round it, the gear, Momo and the cats, and writes public/models/rave.glb.
#
#   assets-src/blender/blender.sh -P build_rave.py -- ../../public/models/rave.glb
#
# The look is a 1996 console game: a Tokyo roof at night made of big flat faces with one small picture each, light
# baked into the vertices, characters made of rigid pieces. Everything that moves on the page is its own object with
# its pivot where it turns (README.md in this folder lists them). Run `node scripts/textures.mjs` first: it makes the
# texture sheet and says where things are on it.
import bpy
import bmesh
import json
import math
import os
import random
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
for p in (HERE, os.path.join(HERE, 'momo'), os.path.join(HERE, 'cats')):
    sys.path.insert(0, p)
from kit import *  # noqa: E402,F403
from mathutils import Vector, Matrix  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

TEX = os.path.join(HERE, 'tex')
ATLAS = json.load(open(os.path.join(TEX, 'atlas.json')))
LAY = json.load(open(os.path.join(ROOT, 'src', 'dj', 'layout.json')))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else os.path.join(ROOT, 'public', 'models', 'rave.glb'))
T0 = time.time()
random.seed(1996)
bpy.ops.wm.read_factory_settings(use_empty=True)


def log(*a):
    print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)


SHEET = ('env', 'prop', 'cutout', 'glow')  # materials that read the texture sheet
# the page shows a record's label by moving UVs that start on the first sleeve picture of the sheet
FIRST_SLEEVE = next((k for k in ATLAS['labels'] if k.startswith('sleeve_')), 'white')
SLEEVE_PICS = [k for k in ATLAS['labels'] if k.startswith('sleeve_') and k != 'sleeve_blank'] or ['sleeve_blank']
OBJECTS = []


def obj(name, geo, pivot=None, parent=None, bake='ao', ao_reach=0.34, **extras):
    """bake: 'env' (light and AO into the colours: scenery), 'ao' (AO only: lit on the page), 'flat' (colours as given)"""
    OBJECTS.append({'name': name, 'geo': geo, 'pivot': Vector(pivot) if pivot is not None else geo.centre(), 'parent': parent, 'extras': extras, 'bake': bake, 'reach': ao_reach})
    return OBJECTS[-1]


def group(name, pivot=(0, 0, 0), parent=None, **extras):
    OBJECTS.append({'name': name, 'geo': None, 'pivot': Vector(pivot), 'parent': parent, 'extras': extras, 'bake': 'flat', 'reach': 0})
    return OBJECTS[-1]


def basis(x, y, z):
    return Matrix(((x.x, y.x, z.x, 0), (x.y, y.y, z.y, 0), (x.z, y.z, z.z, 0), (0, 0, 0, 1)))


def aim(origin, d, up=Vector((0, 1, 0))):
    """4x4 at `origin` turning local +y onto d"""
    d = Vector(d).normalized()
    x = d.cross(Vector(up))
    if x.length < 1e-6:
        x = Vector((1, 0, 0))
    x.normalize()
    z = x.cross(d)
    return Matrix.Translation(Vector(origin)) @ basis(x, d, z)


def facing(origin, n):
    """4x4 at `origin` turning local +z onto n, +y as upright as it allows"""
    n = Vector(n).normalized()
    x = Vector((0, 1, 0)).cross(n)
    if x.length < 1e-6:
        x = Vector((1, 0, 0))
    x.normalize()
    return Matrix.Translation(Vector(origin)) @ basis(x, n.cross(x), n)


# ── where a picture is on the sheet ──────────────────────────────────────────
def uv(name, sub=(0, 0, 1, 1), flip=False, rot=0):
    """Corner UVs (bottom-left, bottom-right, top-right, top-left) of a picture, or part of it (sub: x0, y0 from the
    bottom, x1, y1)."""
    a = ATLAS['labels'][name]
    W, H = ATLAS['w'], ATLAS['h']
    e = 0.06
    x0, x1 = a['x'] + e + (a['w'] - 2 * e) * sub[0], a['x'] + e + (a['w'] - 2 * e) * sub[2]
    y0, y1 = a['y'] + a['h'] - e - (a['h'] - 2 * e) * sub[1], a['y'] + a['h'] - e - (a['h'] - 2 * e) * sub[3]
    out = [(x0 / W, 1 - y0 / H), (x1 / W, 1 - y0 / H), (x1 / W, 1 - y1 / H), (x0 / W, 1 - y1 / H)]
    if flip:
        out = [out[1], out[0], out[3], out[2]]
    for _ in range(rot):
        out = out[1:] + out[:1]
    return out


def uv_at(name, u, v):
    """one point of a picture (u across, v up from its bottom), for mapping round shapes"""
    q = uv(name)
    return (q[0][0] + (q[1][0] - q[0][0]) * u, q[0][1] + (q[2][1] - q[0][1]) * v)


def face(p0, right, up, w, h, name, **kw):
    """A flat picture: bottom-left corner p0, w along `right`, h along `up`. It faces right x up."""
    p0, right, up = Vector(p0), Vector(right), Vector(up)
    return [p0, p0 + right * w, p0 + right * w + up * h, p0 + up * h], [(0, 1, 2, 3)], [uv(name, **kw) if name else None]


def top(w, d, name, **kw):
    """A picture lying flat, drawn the way the DJ reads it: their left (+x) is its left, far (+z) is its top."""
    return [(w / 2, 0, -d / 2), (-w / 2, 0, -d / 2), (-w / 2, 0, d / 2), (w / 2, 0, d / 2)], [(0, 1, 2, 3)], [uv(name, **kw)]


FLAT = RY(math.pi) @ RX(-math.pi / 2)  # lays one of kit's discs down the same way round


def boxf(w, h, d, **faces):
    """a box with only the faces named (front +z, back, right +x, left, top, bottom): a picture name, corner UVs, or True"""
    v, f = box(w, h, d)
    ff, uvs = [], []
    for k, fc in zip(('front', 'back', 'right', 'left', 'top', 'bottom'), f):
        val = faces.get(k)
        if not val:
            continue
        ff.append(fc)
        uvs.append(uv(val) if isinstance(val, str) else (val if isinstance(val, list) else None))
    return v, ff, uvs


def texbox(w, h, d, default=None, **faces):
    v, f = box(w, h, d)
    uvs = []
    for k in ('front', 'back', 'right', 'left', 'top', 'bottom'):
        n = faces.get(k, default)
        uvs.append(uv(n) if isinstance(n, str) else (n if n else None))
    return v, f, uvs


def catenary(a, b, sag, n):
    a, b = Vector(a), Vector(b)
    return [a.lerp(b, i / n) - Vector((0, sag * 4 * (i / n) * (1 - i / n), 0)) for i in range(n + 1)]


def along(pts, t):
    """the point a fraction t of the way along a polyline"""
    L = [0.0]
    for i in range(1, len(pts)):
        L.append(L[-1] + (pts[i] - pts[i - 1]).length)
    s = t * L[-1]
    for i in range(1, len(pts)):
        if L[i] >= s:
            k = (s - L[i - 1]) / max(L[i] - L[i - 1], 1e-9)
            return pts[i - 1].lerp(pts[i], k)
    return pts[-1]


# ════════════════════════════════════════════════════════════════════════════
# The roof: x from -7.5 to 7.5, z from -5.8 (behind the stage) to 10.5 (the front wall), floor at y -0.5
# ════════════════════════════════════════════════════════════════════════════
ROOF = -0.5
X0, X1, Z0, Z1 = -7.5, 7.5, -5.8, 10.5
PTOP = ROOF + 1.0          # the top of the parapet
PT = 0.25                  # and how thick it is
FENCE = PTOP + 1.5         # the top of the chain-link fence on it (back and sides)
CW, CH, CD = 0.46, 0.24, 0.34   # a beer crate: long side, height, short side
CRATE_COLS = (0xf0b81c, 0xd23a2c, 0x2f62c8)
STEEL = 0x66716c
DARKSTEEL = 0x3a3f42
roof = Geo()
LAMPS = []          # (where, colour, strength, reach, facing or None): baked into the scenery
BULBS = []


def plain(shape, col, m=None, mat='env', smooth=False, ao=True):
    roof.add(shape, mat, col, smooth=smooth, m=m, ao=ao)


# the floor: one picture a metre
for i in range(15):
    for k in range(17):
        z0 = Z0 + k
        d = min(1.0, Z1 - z0)
        roof.add(face((X0 + i, ROOF, z0 + d), (1, 0, 0), (0, 0, -1), 1, d, 'roof-floor', sub=(0, 0, 1, d), rot=0, flip=random.random() < 0.5), 'env', 0xffffff, smooth=False)
# puddles from the last rain, where the roof sags
for (x, z, r, rz) in ((-4.6, 1.4, 0.55, 0.35), (3.6, 8.6, 0.7, 0.4), (-1.8, 9.4, 0.4, 0.28), (5.6, -0.6, 0.45, 0.3)):
    pts = [(x + math.cos(a) * r * (1 + 0.18 * math.sin(a * 3 + x)), ROOF + 0.004, z + math.sin(a) * rz * (1 + 0.15 * math.cos(a * 2 + z))) for a in (TAU * j / 9 for j in range(9))]
    roof.add((pts, [tuple(reversed(range(9)))]), 'env', 0x2a3550, smooth=False, ao=False)


# the parapet: a picture a metre along its inside face, its top a strip of the same
def parapet_run(p0, right, length, n_out):
    p0, right, n_out = Vector(p0), Vector(right), Vector(n_out)
    k = 0
    while k < length - 1e-6:
        w = min(1.0, length - k)
        a = p0 + right * k
        # inside face: faces back into the roof (right x up = -n_out)
        roof.add(face(a, right, (0, 1, 0), w, 1.0, 'parapet', sub=(0, 0, w, 1)), 'env', 0xffffff, smooth=False)
        # the top, from the inside edge out
        t0 = a + Vector((0, 1.0, 0))
        q = [t0, t0 + right * w, t0 + right * w + n_out * PT, t0 + n_out * PT]
        if right.cross(n_out).y < 0:
            q = q[::-1]
        roof.add((q, [(0, 1, 2, 3)], [uv('parapet', sub=(0, 0.75, w, 1))]), 'env', 0xd0d0cc, smooth=False)
        k += w


parapet_run((X0, ROOF, Z0), (1, 0, 0), X1 - X0, (0, 0, -1))       # back
parapet_run((X1, ROOF, Z1), (-1, 0, 0), X1 - X0, (0, 0, 1))       # front
parapet_run((X1, ROOF, Z0), (0, 0, 1), Z1 - Z0, (1, 0, 0))        # right (+x)
parapet_run((X0, ROOF, Z1), (0, 0, -1), Z1 - Z0, (-1, 0, 0))      # left (-x)
# the corners of the top
for cx, cz, sx, sz in ((X0, Z0, -1, -1), (X1, Z0, 1, -1), (X0, Z1, -1, 1), (X1, Z1, 1, 1)):
    q = [Vector((cx, PTOP, cz)), Vector((cx + sx * PT, PTOP, cz)), Vector((cx + sx * PT, PTOP, cz + sz * PT)), Vector((cx, PTOP, cz + sz * PT))]
    if sx * sz > 0:
        q = q[::-1]
    roof.add((q, [(0, 1, 2, 3)], [uv('parapet', sub=(0, 0.75, 0.25, 1))]), 'env', 0xd0d0cc, smooth=False)


# chain-link fence along the back and the sides, set on the parapet's middle; the front wall is left open
def fence_run(p0, right, length):
    p0, right = Vector(p0), Vector(right)
    n = int(math.ceil(length / 2.0))
    step = length / n
    for i in range(n):
        a = p0 + right * (i * step)
        for (y0, h, sub) in ((PTOP, 1.0, (0, 0, 1, 1)), (PTOP + 1.0, 0.5, (0, 0, 1, 0.5))):
            for half in range(2):
                b = a + right * (half * step / 2)
                roof.add(face(b + Vector((0, y0 - b.y, 0)), right, (0, 1, 0), step / 2, h, 'fence', sub=(0, sub[1], 1, sub[3])), 'cutout', 0xc8ccd2, smooth=False, ao=False)
    for i in range(n + 1):
        a = p0 + right * (i * step)
        roof.add(box(0.05, FENCE - PTOP + 0.05, 0.05), 'env', STEEL, smooth=False, m=T(a.x, (PTOP + FENCE) / 2, a.z))
    b = p0 + right * length
    roof.add(tube([Vector((p0.x, FENCE, p0.z)), Vector((b.x, FENCE, b.z))], 0.025, 4), 'env', STEEL)


# the fence faces the roof: its picture is seen from inside
fence_run((X0, 0, Z0 - PT / 2), (1, 0, 0), X1 - X0)
fence_run((X1 + PT / 2, 0, Z0), (0, 0, 1), Z1 - 0.6 - Z0)
fence_run((X0 - PT / 2, 0, Z1 - 0.6), (0, 0, -1), Z1 - 0.6 - Z0)
# a steel handrail along the front wall instead, low enough to sit by
for x in (X0 + 0.3, -3.0, 3.0, X1 - 0.3):
    roof.add(box(0.04, 0.32, 0.04), 'env', STEEL, smooth=False, m=T(x, PTOP + 0.16, Z1 + PT - 0.05))
roof.add(tube([Vector((X0 + 0.3, PTOP + 0.32, Z1 + PT - 0.05)), Vector((X1 - 0.3, PTOP + 0.32, Z1 + PT - 0.05))], 0.022, 4), 'env', STEEL)
# a drain in the corner, and the conduit that runs round the foot of the walls
roof.add(face((X0 + 0.05, ROOF + 0.003, -2.6), (1, 0, 0), (0, 0, -1), 0.4, 0.4, None), 'env', 0x15161a, smooth=False, ao=False)
for pts in (((X1 - 0.12, ROOF + 0.06, Z1 - 0.2), (X1 - 0.12, ROOF + 0.06, -1.5)), ((X0 + 0.12, ROOF + 0.06, Z1 - 0.2), (X0 + 0.12, ROOF + 0.06, Z0 + 0.2), (X0 + 0.12, PTOP - 0.1, Z0 + 0.2))):
    roof.add(tube([Vector(p) for p in pts], 0.045, 4), 'env', 0x8a8478)


# ── beer crates ──────────────────────────────────────────────────────────────
def crate(m, col=None, faces=('front', 'back', 'right', 'left', 'top')):
    """one crate, m at the middle of its bottom, long side along local x"""
    col = col if col is not None else random.choice(CRATE_COLS)
    spec = {k: (uv('crate-top') if k == 'top' else uv('crate-side', sub=(0, 0, 1, 1) if k in ('front', 'back') else (0.18, 0, 0.82, 1))) for k in faces}
    roof.add(boxf(CW, CH, CD, **spec), 'env', col, smooth=False, m=m @ T(0, CH / 2, 0))


def crate_wall(p0, right, length, layers, y0, out):
    """a wall of crates seen side-on: one picture per crate, set a little in and out"""
    p0, right = Vector(p0), Vector(right)
    n = max(1, round(length / CW))
    w = length / n
    for j in range(layers):
        for i in range(n):
            jit = Vector(out) * random.uniform(-0.012, 0.012)
            a = p0 + right * (i * w) + Vector((0, y0 + j * CH, 0)) + jit
            roof.add(face(a, right, (0, 1, 0), w, CH, 'crate-side'), 'env', random.choice(CRATE_COLS), smooth=False)


# the stage: a platform of crates two high, plywood on top (top at y 0)
SX, SZ0, SZ1 = 2.1, -1.5, 2.0
crate_wall((-SX, 0, SZ1), (1, 0, 0), 2 * SX, 2, ROOF, (0, 0, 1))
crate_wall((SX, 0, SZ1), (0, 0, -1), SZ1 - SZ0, 2, ROOF, (1, 0, 0))
crate_wall((-SX, 0, SZ0), (0, 0, 1), SZ1 - SZ0, 2, ROOF, (-1, 0, 0))
crate_wall((SX, 0, SZ0), (-1, 0, 0), 2 * SX, 2, ROOF, (0, 0, -1))
for i in range(4):
    for k in range(4):
        x0 = -SX + i * (2 * SX / 4)
        z1 = SZ1 - k * ((SZ1 - SZ0) / 4)
        roof.add(face((x0, -0.0, z1), (1, 0, 0), (0, 0, -1), 2 * SX / 4, (SZ1 - SZ0) / 4, 'plywood', rot=random.randrange(4)), 'env', 0xffffff, smooth=False)
for p0, right, length in (((-SX, -0.02, SZ1), (1, 0, 0), 2 * SX), ((SX, -0.02, SZ1), (0, 0, -1), SZ1 - SZ0), ((-SX, -0.02, SZ0), (0, 0, 1), SZ1 - SZ0)):
    roof.add(face(p0, right, (0, 1, 0), length, 0.02, 'plywood', sub=(0, 0, 1, 0.05)), 'env', 0xc8a070, smooth=False)
# the step up at the front: one row of crates and a board
for i in range(4):
    crate(T(-0.69 + i * CW, ROOF, SZ1 + CD / 2 + 0.005), faces=('front', 'right', 'left'))
roof.add(boxf(1.92, 0.02, 0.4, front=uv('plywood', sub=(0, 0, 1, 0.05)), top='plywood', right=True, left=True), 'env', 0xffffff, smooth=False, m=T(0, ROOF + CH + 0.01, SZ1 + 0.19))
# gaffer tape on the boards where the cables cross, and a set list taped down at the front
for (x, z, a) in ((-1.4, 0.4, 0.2), (1.6, -0.6, -0.4), (0.4, 1.8, 0.05)):
    roof.add(top(0.32, 0.06, 'white'), 'env', 0x2a2a2e, smooth=False, m=T(x, 0.002, z) @ RY(a), ao=False)

# the table: plywood on crates four high (its top at the gear's y)
TB = LAY['table']
TY = TB['y']
for side in (-1, 1):
    for zc in (0.86, 1.3):
        for j in range(4):
            m = T(side * 1.02 + random.uniform(-0.015, 0.015), j * CH, zc + random.uniform(-0.015, 0.015)) @ RY(random.uniform(-0.04, 0.04))
            crate(m, faces=('front', 'back', 'right', 'left'))
roof.add(boxf(TB['x'] * 2 + 0.04, 0.024, TB['z1'] - TB['z0'] + 0.04, top='plywood', front=uv('plywood', sub=(0, 0, 1, 0.04)), right=uv('plywood', sub=(0, 0, 1, 0.04)), left=uv('plywood', sub=(0, 0, 1, 0.04)), back=uv('plywood', sub=(0, 0, 1, 0.04)), bottom=True), 'env', 0xffffff, smooth=False, m=T(0, TY - 0.012, (TB['z0'] + TB['z1']) / 2))
# a black cloth across the front between the stacks, so his feet under the table don't show from the floor
for (x0, x1, lean) in ((-0.79, 0.0, 0.012), (0.0, 0.79, -0.008)):
    roof.add(([Vector((x0, 0.0, TB['z1'] - 0.012 + lean)), Vector((x1, 0.0, TB['z1'] - 0.012 - lean)), Vector((x1, TY - 0.03, TB['z1'] - 0.006)), Vector((x0, TY - 0.03, TB['z1'] - 0.006))], [(0, 1, 2, 3)]), 'env', 0x1c1a24, smooth=False)
# DJ MOMO, lit, hung on the front of the table
roof.add(face((-0.68, TY - 0.33, TB['z1'] + 0.025), (1, 0, 0), (0, 1, 0), 1.36, 0.284, 'table_sign'), 'glow', 0xffffff, smooth=False, ao=False)
roof.add(box(1.42, 0.32, 0.02), 'env', 0x18181c, smooth=False, m=T(0, TY - 0.19, TB['z1'] + 0.013))
LAMPS.append((Vector((0, TY - 0.2, TB['z1'] + 0.12)), (1.0, 0.35, 0.75), 0.35, 1.0, Vector((0, 0, 1))))

# his stool: two crates and a cushion
STOOL = Vector((0, 0, -0.13))
crate(T(STOOL.x, 0, STOOL.z) @ RY(0.03))
crate(T(STOOL.x, CH, STOOL.z) @ RY(-0.02), faces=('front', 'back', 'right', 'left'))
roof.add(loft(rounded_rect(0.52, 0.46, 0.06, n=1), [(2 * CH - 0.005, 0.96, 0.96), (2 * CH + 0.02, 1, 1), (2 * CH + 0.045, 0.94, 0.94)]), 'env', 0xb02a48, smooth=True, m=T(STOOL.x, 0, STOOL.z))

# the record box: a crate of records on a stack of crates, behind him to his left
RB = T(1.5, 0, -0.42) @ RY(0.22)
for j in range(4):
    crate(RB @ T(random.uniform(-0.01, 0.01), j * CH, 0) @ RY(random.uniform(-0.03, 0.03)), faces=('front', 'back', 'right', 'left', 'top') if j == 3 else ('front', 'back', 'right', 'left'))
BOXM = RB @ T(0, 4 * CH, 0)
inner = 0x101114
roof.add(boxf(CW, CH, CD, front='crate-side', back='crate-side', right=uv('crate-side', sub=(0.18, 0, 0.82, 1)), left=uv('crate-side', sub=(0.18, 0, 0.82, 1))), 'env', 0x2f62c8, smooth=False, m=BOXM @ T(0, CH / 2, 0))
# its inside, dark
v, f = box(CW - 0.03, CH - 0.01, CD - 0.03)
roof.add((v, [tuple(reversed(fc)) for fc in (f[0], f[1], f[2], f[3], f[5])]), 'env', inner, smooth=False, m=BOXM @ T(0, CH / 2 + 0.005, 0), ao=False)
SLEEVE_COLS = (0xff5aa8, 0x40d0d8, 0xf4d040, 0x1a1a20, 0xf2eee6, 0x9a60e0, 0xff8a3a, 0x60c060, 0xe84848, 0x3a7ae0, 0xffffff, 0x222228)
for i, c in enumerate(SLEEVE_COLS):
    q = uv(SLEEVE_PICS[(i // 2) % len(SLEEVE_PICS)]) if i % 2 == 1 else None
    lean = -0.14 + 0.025 * (i % 4)
    roof.add(boxf(0.006, 0.31, 0.31, right=q or True, left=q or True, top=True, front=True, back=True), 'env', c, smooth=False, m=BOXM @ T(-0.19 + i * 0.034, 0.02 + 0.155, 0) @ RZ(lean), ao=False)

# a cool box and a few spare crates at the back of the stage, a can on the table
roof.add(boxf(0.62, 0.4, 0.4, front=True, back=True, right=True, left=True, top=True), 'env', 0x2a8ad0, smooth=False, m=T(-1.55, 0.2, -1.05) @ RY(0.25))
roof.add(boxf(0.64, 0.05, 0.42, front=True, back=True, right=True, left=True, top=True), 'env', 0xf2f2ee, smooth=False, m=T(-1.55, 0.425, -1.05) @ RY(0.25))
for j, (x, z, a) in enumerate(((-3.35, -1.55, 0.1), (-3.3, -1.5, -0.15), (-3.95, -1.6, 0.3))):
    crate(T(x, ROOF + (CH if j == 1 else 0), z) @ RY(a))
roof.add(cyl(0.033, 0.033, 0.12, 8), 'env', 0xd8dde0, smooth=True, m=T(-1.22, TY + 0.06, 0.74))
roof.add(disc(0.03, 8), 'env', 0x9aa2a8, smooth=False, m=T(-1.22, TY + 0.1205, 0.74) @ RX(-math.pi / 2), ao=False)

# ── the water tank on its steel frame, behind the stage ─────────────────────────
TX, TZ0, TZ1, TY0, TY1 = 1.8, -5.4, -3.2, 1.6, 4.0
for i in range(3):
    for j in range(2):
        roof.add(face((-TX + i * 1.2, TY0 + j * 1.2, TZ1), (1, 0, 0), (0, 1, 0), 1.2, 1.2, 'tank-panel'), 'env', 0xffffff, smooth=False)
        roof.add(face((-TX + i * 1.2, TY1, TZ1 - j * 1.1), (1, 0, 0), (0, 0, -1), 1.2, 1.1, 'tank-panel'), 'env', 0xf0f0f0, smooth=False)
for side in (-1, 1):
    for i in range(2):
        for j in range(2):
            if side > 0:
                roof.add(face((TX, TY0 + j * 1.2, TZ1 - i * 1.1), (0, 0, -1), (0, 1, 0), 1.1, 1.2, 'tank-panel'), 'env', 0xffffff, smooth=False)
            else:
                roof.add(face((-TX, TY0 + j * 1.2, TZ0 + i * 1.1), (0, 0, 1), (0, 1, 0), 1.1, 1.2, 'tank-panel'), 'env', 0xffffff, smooth=False)
roof.add(face((-TX, TY0, TZ0), (1, 0, 0), (0, 0, 1), 2 * TX, TZ1 - TZ0, None), 'env', 0x7a8a98, smooth=False)
# the manhole and the vent on its top
roof.add(cyl(0.32, 0.32, 0.06, 8), 'env', 0x9aaab8, smooth=False, m=T(0.9, TY1 + 0.03, -4.6))
roof.add(tube([Vector((-1.0, TY1, -4.8)), Vector((-1.0, TY1 + 0.5, -4.8)), Vector((-1.0, TY1 + 0.62, -4.62))], 0.05, 4), 'env', 0x8a9aa8)
# the frame: columns, beams under the tank, braces; masts up from its front corners for the light strings
FC = [(-1.86, -3.14), (1.86, -3.14), (-1.86, -5.46), (1.86, -5.46), (0, -5.46)]
for (x, z) in FC:
    roof.add(boxf(0.12, TY0 - ROOF, 0.12, front=True, back=True, right=True, left=True), 'env', STEEL, smooth=False, m=T(x, (ROOF + TY0) / 2, z))
for z in (-3.14, -5.46, -4.3):
    roof.add(boxf(3.84, 0.14, 0.1, front=True, back=True, bottom=True, top=True), 'env', STEEL, smooth=False, m=T(0, TY0 - 0.07, z))
for x in (-1.86, 0, 1.86):
    roof.add(boxf(0.1, 0.14, 2.42, right=True, left=True, bottom=True), 'env', STEEL, smooth=False, m=T(x, TY0 - 0.07, -4.3))
roof.add(boxf(3.72, 0.08, 0.06, front=True, back=True, top=True, bottom=True), 'env', STEEL, smooth=False, m=T(0, 0.35, -3.14))


def brace(a, b, w=0.06):
    a, b = Vector(a), Vector(b)
    roof.add(box(w, (b - a).length, w * 0.6), 'env', DARKSTEEL, smooth=False, m=aim((a + b) / 2, b - a))


for x in (-1.86, 1.86):
    brace((x, ROOF + 0.1, -3.2), (x, TY0 - 0.15, -5.4))
    brace((x, ROOF + 0.1, -5.4), (x, TY0 - 0.15, -3.2))
for x0, x1 in ((-1.86, 0), (0, 1.86)):
    brace((x0, ROOF + 0.1, -5.46), (x1, TY0 - 0.15, -5.46))
    brace((x1, ROOF + 0.1, -5.46), (x0, TY0 - 0.15, -5.46))
MAST = []
for side in (-1, 1):
    base = Vector((side * 1.92, TY0, -3.12))
    roof.add(tube([base, base + Vector((0, 4.0, 0))], 0.04, 4), 'env', STEEL)
    MAST.append(base + Vector((0, 4.0, 0)))
# a ladder up its right side, and a handrail round the top's front edge (the PAR cans clamp to it)
for k in range(13):
    y = ROOF + 0.3 + k * 0.36
    if y > TY1 + 0.6:
        break
    roof.add(box(0.03, 0.03, 0.42), 'env', STEEL, smooth=False, m=T(1.95, y, -4.0))
for z in (-3.79, -4.21):
    roof.add(tube([Vector((1.95, ROOF, z)), Vector((1.95, TY1 + 0.8, z))], 0.022, 4), 'env', STEEL)
RAIL_Y = TY1 + 0.85
for x in (-1.7, -0.6, 0.6, 1.7):
    roof.add(tube([Vector((x, TY1, -3.28)), Vector((x, RAIL_Y, -3.28))], 0.022, 4), 'env', STEEL)
roof.add(tube([Vector((-1.75, RAIL_Y, -3.28)), Vector((1.75, RAIL_Y, -3.28))], 0.026, 4), 'env', STEEL)
for side in (-1, 1):
    roof.add(tube([Vector((side * 1.75, RAIL_Y, -3.28)), Vector((side * 1.75, RAIL_Y, -5.2)), Vector((side * 1.75, TY1, -5.2))], 0.022, 4), 'env', STEEL)
# the banner, tied across the front of the tank: two halves with a fold between them
BN = (-1.65, 2.42, TZ1 + 0.03, 3.3, 1.1)
bx, by, bz, bw, bh = BN
roof.add(([Vector((bx, by, bz)), Vector((bx + bw / 2, by, bz + 0.04)), Vector((bx + bw / 2, by + bh, bz + 0.04)), Vector((bx, by + bh, bz))], [(0, 1, 2, 3)], [uv('banner', sub=(0, 0, 0.5, 1))]), 'env', 0xffffff, smooth=False)
roof.add(([Vector((bx + bw / 2, by, bz + 0.04)), Vector((bx + bw, by, bz)), Vector((bx + bw, by + bh, bz)), Vector((bx + bw / 2, by + bh, bz + 0.04))], [(0, 1, 2, 3)], [uv('banner', sub=(0.5, 0, 1, 1))]), 'env', 0xffffff, smooth=False)
for (x, y) in ((bx, by), (bx, by + bh), (bx + bw, by), (bx + bw, by + bh)):
    s = 1 if x > 0 else -1
    roof.add(tube([Vector((x, y, bz)), Vector((s * 1.9, y + (0.1 if y > 3 else -0.1), -3.12))], 0.012, 3), 'env', 0xe8e0d0)

# ── the PA: two boxes a side on crates, turned in a little ───────────────────────
CAB = (0.75, 1.125, 0.55)
CABS = []
for side in (-1, 1):
    base = T(side * 2.7, ROOF, -0.8) @ RY(side * -0.2)
    for j in range(2):
        for k in (-1, 1):
            crate(base @ T(k * 0.175, j * CH, 0) @ RY(math.pi / 2), faces=('front', 'back', 'right', 'left') + (('top',) if j == 1 else ()))
    for level in range(2):
        m = base @ T(0, 2 * CH + CAB[1] / 2 + level * (CAB[1] + 0.005), 0)
        roof.add(boxf(*CAB, front='speaker'), 'env', 0xffffff, smooth=False, m=m)
        roof.add(boxf(*CAB, back=True, right=True, left=True, top=True), 'env', 0x1d1e22, smooth=False, m=m)
        CABS.append(m)
    # its cable, along the boards to the table
    roof.add(tube([Vector((side * 2.42, ROOF + 0.3, -0.55)), Vector((side * 2.14, 0.03, -0.3)), Vector((side * 1.6, 0.015, 0.2)), Vector((side * 1.27, 0.015, 0.72)), Vector((side * 1.27, 0.5, 0.7))], 0.018, 3), 'env', 0x15161a)

# ── the stairwell: a concrete box with a steel door, a vending machine beside it ───────────
HX0, HX1, HZ0, HZ1, HTOP = 4.6, 7.4, -5.4, -1.8, ROOF + 2.8
DOOR_PIC = (5.8, 7.4, ROOF, ROOF + 2.4)        # the picture of the door and its frame, on the front
LEAF_U, LEAF_V = (0.203, 0.734), (0.016, 0.802)  # where the door leaf is on that picture (u across, v up)
px0, px1, py0, py1 = DOOR_PIC
lx0, lx1 = px0 + (px1 - px0) * LEAF_U[0], px0 + (px1 - px0) * LEAF_U[1]
ly0, ly1 = py0 + (py1 - py0) * LEAF_V[0], py0 + (py1 - py0) * LEAF_V[1]
# front wall: plain wall left of the door picture, the picture round the doorway, wall above it
for j in range(2):
    roof.add(face((HX0, ROOF + j * 1.4, HZ1), (1, 0, 0), (0, 1, 0), px0 - HX0, 1.4, 'stair-wall', sub=(0, 0, (px0 - HX0) / 1.4, 1)), 'env', 0xffffff, smooth=False)
roof.add(face((px0, py1, HZ1), (1, 0, 0), (0, 1, 0), px1 - px0, HTOP - py1, 'stair-wall', sub=(0, 0, 1, (HTOP - py1) / 1.4)), 'env', 0xffffff, smooth=False)
for (u0, v0, u1, v1) in ((0, 0, LEAF_U[0], 1), (LEAF_U[1], 0, 1, 1), (LEAF_U[0], LEAF_V[1], LEAF_U[1], 1), (LEAF_U[0], 0, LEAF_U[1], LEAF_V[0])):
    p0 = (px0 + (px1 - px0) * u0, py0 + (py1 - py0) * v0, HZ1)
    roof.add(face(p0, (1, 0, 0), (0, 1, 0), (px1 - px0) * (u1 - u0), (py1 - py0) * (v1 - v0), 'stair-door', sub=(u0, v0, u1, v1)), 'env', 0xffffff, smooth=False)
# the exit sign over the door glows
roof.add(face((px0 + (px1 - px0) * 0.31, py0 + (py1 - py0) * 0.84, HZ1 + 0.004), (1, 0, 0), (0, 1, 0), (px1 - px0) * 0.38, (py1 - py0) * 0.115, 'stair-door', sub=(0.31, 0.84, 0.69, 0.955)), 'glow', 0xffffff, smooth=False, ao=False)
LAMPS.append((Vector(((px0 + px1) / 2, py0 + (py1 - py0) * 0.91, HZ1 + 0.15)), (0.3, 1.0, 0.5), 0.55, 1.6, None))
# behind the doorway: a landing with the stairs going down, lit by a tube on the ceiling
DZ = HZ1 - 1.0
for (p0, right, up, w, h, col) in (((lx0, ly0, DZ), (1, 0, 0), (0, 1, 0), lx1 - lx0, ly1 - ly0, 0x8a9488),
                                   ((lx0, ly0, HZ1), (0, 0, -1), (0, 1, 0), 1.0, ly1 - ly0, 0x7a847a),
                                   ((lx1, ly0, DZ), (0, 0, 1), (0, 1, 0), 1.0, ly1 - ly0, 0x7a847a),
                                   ((lx0, ly0, HZ1), (1, 0, 0), (0, 0, -1), lx1 - lx0, 1.0, 0x5a5f5a),
                                   ((lx0, ly1, DZ), (1, 0, 0), (0, 0, 1), lx1 - lx0, 1.0, 0x6a706a)):
    roof.add(face(p0, right, up, w, h, None), 'env', col, smooth=False, ao=False)
roof.add(tube([Vector((lx1 - 0.06, ly0 + 0.85, HZ1 - 0.1)), Vector((lx1 - 0.06, ly0 + 0.85, DZ + 0.05))], 0.02, 4), 'env', 0x9a9a90, ao=False)
roof.add(box(0.5, 0.03, 0.06), 'glow', 0xe8fff0, smooth=False, m=T((lx0 + lx1) / 2, ly1 - 0.02, DZ + 0.4), ao=False)
# the side facing the stage, the flyers pasted on it; the top, with a low lip and an aerial
for i in range(3):
    for j in range(2):
        roof.add(face((HX0, ROOF + j * 1.4, HZ0 + i * 1.2), (0, 0, 1), (0, 1, 0), 1.2, 1.4, 'stair-wall', sub=(0, 0, 1.2 / 1.4, 1)), 'env', 0xf0f0f0, smooth=False)
roof.add(face((HX0 - 0.012, 0.42, -3.75), (0, 0, 1), (0, 1, 0), 1.5, 1.0, 'flyers'), 'env', 0xffffff, smooth=False)
roof.add(face((HX0 - 0.018, 1.0, -2.25), (0, 0, 1), (0, 1, 0), 0.42, 0.28, 'flyers', sub=(0.55, 0.5, 0.95, 1.0)), 'env', 0xffffff, smooth=False, m=None)
for i in range(2):
    for k in range(3):
        roof.add(face((HX0 + i * 1.4, HTOP, HZ1 - k * 1.2), (1, 0, 0), (0, 0, -1), 1.4, 1.2, 'roof-floor', rot=random.randrange(4)), 'env', 0xd8d8d8, smooth=False)
for (p, s) in (((HX0 - 0.0, HTOP, HZ1), (HX1 - HX0, 0.15, 0.1)), ((HX0, HTOP, HZ0), (HX1 - HX0, 0.15, 0.1))):
    roof.add(boxf(s[0], s[1], s[2], front=True, back=True, top=True), 'env', 0xb0a490, smooth=False, m=T((HX0 + HX1) / 2, HTOP + 0.075, p[2] + (-0.05 if p[2] == HZ1 else 0.05)))
roof.add(boxf(0.1, 0.15, HZ1 - HZ0, right=True, left=True, top=True), 'env', 0xb0a490, smooth=False, m=T(HX0 + 0.05, HTOP + 0.075, (HZ0 + HZ1) / 2))
roof.add(boxf(0.6, 0.45, 0.6, front=True, back=True, right=True, left=True, top=True), 'env', 0x8a8a84, smooth=False, m=T(6.6, HTOP + 0.225, -4.6))
AER = Vector((5.3, HTOP, -4.7))
roof.add(tube([AER, AER + Vector((0, 2.2, 0))], 0.025, 4), 'env', 0x9aa0a4)
for k, (y, w) in enumerate(((1.4, 1.3), (1.7, 1.1), (1.95, 0.9), (2.15, 0.7))):
    roof.add(box(w, 0.02, 0.02), 'env', 0x9aa0a4, smooth=False, m=T(AER.x, AER.y + y, AER.z) @ RY(0.5))
roof.add(box(0.02, 0.02, 0.9), 'env', 0x9aa0a4, smooth=False, m=T(AER.x, AER.y + 1.75, AER.z) @ RY(0.5))
# the vending machine, lit, and a bin for the cans
VM = (4.72, 5.72, -1.8, -1.12, ROOF, ROOF + 1.72)
vx0, vx1, vz0, vz1, vy0, vy1 = VM
roof.add(face((vx0, vy0 + 0.06, vz1), (1, 0, 0), (0, 1, 0), vx1 - vx0, vy1 - vy0 - 0.06, 'vending'), 'glow', 0xffffff, smooth=False, ao=False)
roof.add(boxf(vx1 - vx0, vy1 - vy0, vz1 - vz0, right=True, left=True, top=True), 'env', 0xc8302c, smooth=False, m=T((vx0 + vx1) / 2, (vy0 + vy1) / 2, (vz0 + vz1) / 2))
roof.add(boxf(vx1 - vx0, 0.06, 0.02, front=True, top=True), 'env', 0x2a2a2e, smooth=False, m=T((vx0 + vx1) / 2, vy0 + 0.03, vz1 + 0.01))
LAMPS.append((Vector(((vx0 + vx1) / 2, 0.55, vz1 + 0.12)), (0.72, 0.86, 1.0), 1.5, 2.4, Vector((0, 0, 1))))
roof.add(boxf(0.42, 0.72, 0.4, front=True, right=True, left=True, top=True), 'env', 0x2a62b8, smooth=False, m=T(4.3, ROOF + 0.36, -1.55))
for dx in (-0.1, 0.1):
    roof.add(disc(0.06, 6), 'env', 0x101014, smooth=False, m=T(4.3 + dx, ROOF + 0.7205, -1.55) @ RX(-math.pi / 2), ao=False)

# ── the shrine in the far corner: a little hokora, a red torii, two stone lanterns ───────────
SH = Vector((-6.55, ROOF, -4.95))
roof.add(boxf(1.0, 0.55, 0.8, front='parapet', right='parapet', left='parapet', top='parapet'), 'env', 0xa8a49a, smooth=False, m=T(SH.x, SH.y + 0.275, SH.z))
roof.add(boxf(0.72, 0.72, 0.56, front='shrine'), 'env', 0xffffff, smooth=False, m=T(SH.x, SH.y + 0.55 + 0.36, SH.z))
roof.add(boxf(0.72, 0.72, 0.56, right=True, left=True, back=True), 'env', 0x6a4a32, smooth=False, m=T(SH.x, SH.y + 0.55 + 0.36, SH.z))
ry_ = SH.y + 0.55 + 0.72
for s in (-1, 1):
    q = [Vector((SH.x + s * 0.0, ry_ + 0.34, SH.z + 0.48)), Vector((SH.x + s * 0.0, ry_ + 0.34, SH.z - 0.42)), Vector((SH.x + s * 0.52, ry_ - 0.02, SH.z - 0.42)), Vector((SH.x + s * 0.52, ry_ - 0.02, SH.z + 0.48))]
    if s > 0:
        q = q[::-1]
    roof.add((q, [(0, 1, 2, 3)]), 'env', 0x3e7a68, smooth=False)
for z in (SH.z + 0.28, SH.z - 0.28):
    q = [Vector((SH.x - 0.36, ry_, z)), Vector((SH.x + 0.36, ry_, z)), Vector((SH.x, ry_ + 0.3, z))]
    if z < SH.z:
        q = q[::-1]
    roof.add((q, [(0, 1, 2)]), 'env', 0x6a4a32, smooth=False)
roof.add(box(0.06, 0.06, 0.92), 'env', 0x2a3a32, smooth=False, m=T(SH.x, ry_ + 0.35, SH.z + 0.03))
for dx in (-0.42, 0.42):   # offerings: a vase of sakaki each side
    roof.add(cyl(0.05, 0.04, 0.12, 6), 'env', 0xf2f0ea, m=T(SH.x + dx, SH.y + 0.61, SH.z + 0.25))
    roof.add(ellipsoid(0.09, 0.12, 0.07, 6, 3), 'env', 0x2e6a34, m=T(SH.x + dx, SH.y + 0.76, SH.z + 0.25))
roof.add(boxf(0.34, 0.16, 0.2, front=True, right=True, left=True, top=True), 'env', 0x5a3a24, smooth=False, m=T(SH.x, SH.y + 0.08, SH.z + 0.62))
TO = Vector((SH.x, ROOF, -3.75))
RED = 0xd2361e
for s in (-1, 1):
    roof.add(cyl(0.055, 0.05, 1.3, 6, caps=False), 'env', RED, m=T(TO.x + s * 0.44, ROOF + 0.65, TO.z))
    roof.add(cyl(0.07, 0.07, 0.14, 6), 'env', 0x1a1a1a, m=T(TO.x + s * 0.44, ROOF + 0.07, TO.z))
roof.add(boxf(1.04, 0.06, 0.08, front=True, back=True, top=True, bottom=True), 'env', RED, smooth=False, m=T(TO.x, ROOF + 1.08, TO.z))
kas = [Vector((TO.x + x, ROOF + 1.34 + 0.07 * (abs(x) / 0.68) ** 2, TO.z)) for x in (-0.68, -0.34, 0, 0.34, 0.68)]
roof.add(tube(kas, 0.05, 4, up=(0, 1, 0), scale=(1.0, 1.2)), 'env', RED)
roof.add(tube([p + Vector((0, 0.06, 0)) for p in kas], 0.04, 4, scale=(0.7, 1.4)), 'env', 0x1a1a1a)
roof.add(box(0.14, 0.2, 0.04), 'env', 0x1a1a1a, smooth=False, m=T(TO.x, ROOF + 1.22, TO.z + 0.02))
rope = [Vector((TO.x + x, ROOF + 1.0 - 0.06 * (1 - (x / 0.42) ** 2), TO.z + 0.06)) for x in (-0.42, -0.21, 0, 0.21, 0.42)]
roof.add(tube(rope, 0.022, 4), 'env', 0xd8c890)
for x in (-0.22, 0.0, 0.22):
    roof.add(quad(0.06, 0.16, None), 'env', 0xf4f4f0, smooth=False, m=T(TO.x + x, ROOF + 0.86, TO.z + 0.085), ao=False)
for x in (SH.x - 0.62, SH.x + 0.62):
    m = T(x, ROOF, -4.3)
    roof.add(cyl(0.16, 0.13, 0.12, 6), 'env', 0x8a8a84, m=m @ T(0, 0.06, 0))
    roof.add(cyl(0.05, 0.05, 0.38, 6, caps=False), 'env', 0x8a8a84, m=m @ T(0, 0.31, 0))
    roof.add(cyl(0.15, 0.12, 0.05, 6), 'env', 0x8a8a84, m=m @ T(0, 0.52, 0))
    roof.add(boxf(0.2, 0.2, 0.2, front=True, back=True, right=True, left=True), 'env', 0x6a6a64, smooth=False, m=m @ T(0, 0.645, 0))
    for (n_, rr) in (((0, 0, 1), 0), ((0, 0, -1), math.pi), ((1, 0, 0), math.pi / 2), ((-1, 0, 0), -math.pi / 2)):
        roof.add(quad(0.11, 0.11, uv('white')), 'glow', 0xffb050, smooth=False, m=m @ T(0, 0.645, 0) @ RY(rr) @ T(0, 0, 0.102), ao=False)
    roof.add(cone(0.2, 0.16, 6), 'env', 0x8a8a84, smooth=False, m=m @ T(0, 0.745, 0))
    LAMPS.append((Vector((x, ROOF + 0.645, -4.3)), (1.0, 0.6, 0.28), 0.85, 1.5, None))

# ── air conditioners on the left, fronts to the roof; the cats like the warm tops ──────────────
AC_Z = (0.6, 2.2, 3.8, 5.4, 7.0)
ACW, ACH, ACD = 0.85, 0.8, 0.4
AC_X = -6.8
AC_Y0 = ROOF + 0.25
FANC = (0.38, 0.53)    # the fan's middle on the picture (u across, v up)
for k, z in enumerate(AC_Z):
    for dz in (-0.3, 0.3):
        roof.add(boxf(0.5, 0.25, 0.05, front=True, back=True, right=True, left=True, top=True), 'env', DARKSTEEL, smooth=False, m=T(AC_X, ROOF + 0.125, z + dz))
    roof.add(face((AC_X + ACD / 2, AC_Y0, z + ACW / 2), (0, 0, -1), (0, 1, 0), ACW, ACH, 'ac-front'), 'env', 0xffffff, smooth=False)
    roof.add(boxf(ACD, ACH, ACW, front=True, back=True, top=True), 'env', 0xd8cbb0, smooth=False, m=T(AC_X, AC_Y0 + ACH / 2, z))
    # its pipes: out of the back corner, down, and along the wall
    roof.add(tube([Vector((AC_X - 0.1, AC_Y0 + 0.2, z + ACW / 2)), Vector((AC_X - 0.1, AC_Y0 + 0.2, z + ACW / 2 + 0.12)), Vector((X0 + 0.25, ROOF + 0.12, z + ACW / 2 + 0.2))], 0.035, 4), 'env', 0xe0d8c0)
roof.add(tube([Vector((X0 + 0.25, ROOF + 0.12, AC_Z[0] - 0.1)), Vector((X0 + 0.25, ROOF + 0.12, AC_Z[-1] + 0.8))], 0.06, 4), 'env', 0xd0c8b0)

# ── the laundry on the right: two stands, a pole, towels ──────────────────────────
for z in (3.0, 7.2):
    roof.add(boxf(0.34, 0.16, 0.34, front=True, back=True, right=True, left=True, top=True), 'env', 0x9a9a94, smooth=False, m=T(6.75, ROOF + 0.08, z))
    roof.add(tube([Vector((6.75, ROOF + 0.16, z)), Vector((6.75, ROOF + 1.68, z))], 0.028, 4), 'env', 0xc8ccd0)
    roof.add(tube([Vector((6.75, ROOF + 1.5, z - 0.1)), Vector((6.75, ROOF + 1.7, z)), Vector((6.75, ROOF + 1.5, z + 0.1))], 0.02, 4), 'env', 0xc8ccd0)
POLE_Y = ROOF + 1.62
roof.add(tube([Vector((6.75, POLE_Y, 2.7)), Vector((6.75, POLE_Y, 7.5))], 0.03, 4), 'env', 0x4a8ad0)
for i, (z, col, w) in enumerate(((3.55, 0xffffff, 0.6), (4.35, 0x8af0ff, 0.55), (5.2, 0xfff07a, 0.6), (6.1, 0xffffff, 0.55), (6.8, 0xc8ffb0, 0.45))):
    hang = 0.62 if i % 2 == 0 else 0.5
    for side, d in ((1, 0.03), (-1, -0.03)):
        for flipn in (False, True):
            p0 = Vector((6.75 + d, POLE_Y - hang, z - w / 2))
            right, up = (Vector((0, 0, 1)), Vector((0, 1, 0)))
            if (side > 0) != flipn:
                p0 = p0 + right * w
                right = -right
            roof.add(face(p0, right, up, w, hang, 'towel', sub=(0, 0, 1, hang / 0.62), flip=flipn), 'env', col, smooth=False)

# potted plants by the right wall, a broom against the stairwell
for (x, z, s) in ((7.05, 0.4, 1.0), (7.0, 1.3, 0.8), (6.95, 9.6, 1.1)):
    roof.add(cyl(0.2 * s, 0.15 * s, 0.32 * s, 7), 'env', 0xb0603a, m=T(x, ROOF + 0.16 * s, z))
    for k in range(3):
        roof.add(ellipsoid(0.22 * s, 0.26 * s, 0.22 * s, 6, 3), 'env', (0x2e6a34, 0x3e7a3a, 0x285a30)[k], m=T(x + 0.08 * (k - 1) * s, ROOF + 0.45 * s + 0.12 * k * s, z + 0.06 * (k % 2) * s))
roof.add(tube([Vector((HX0 - 0.05, ROOF + 0.02, -2.6)), Vector((HX0 - 0.35, ROOF + 1.3, -2.55))], 0.018, 4), 'env', 0xc8a050)
roof.add(cone(0.12, 0.3, 6), 'env', 0xd8b060, smooth=False, m=aim(Vector((HX0 - 0.05, ROOF + 0.02, -2.6)), Vector((0.3, -1.3, -0.05))) @ T(0, -0.05, 0))

# ── the light strings: from masts on the tank frame to poles at the front corners, a bulb every so often ──
POLE = [Vector((s * 7.1, ROOF + 6.3, 10.1)) for s in (-1, 1)]
for p in POLE:
    roof.add(tube([Vector((p.x, ROOF, p.z)), p], 0.05, 4), 'env', 0x8a9096)
    for y in (PTOP - 0.2, PTOP + 0.3):
        roof.add(box(0.12, 0.06, 0.5), 'env', DARKSTEEL, smooth=False, m=T(p.x, y, p.z + 0.25))
STRINGS = [(MAST[0], POLE[0], 0.7, 6), (MAST[1], POLE[1], 0.7, 6), (MAST[0], POLE[1], 1.0, 6), (MAST[1], POLE[0], 1.0, 6)]
WIRES = []
for (a, b, sag, nb) in STRINGS:
    pts = catenary(a, b, sag, 14)
    WIRES.append(pts)
    roof.add(tube(pts, 0.014, 3), 'env', 0x18181c)
    for i in range(nb):
        p = along(pts, (i + 0.5) / nb)
        roof.add(box(0.03, 0.07, 0.03), 'env', 0x18181c, smooth=False, m=T(p.x, p.y - 0.035, p.z))
        BULBS.append(p - Vector((0, 0.12, 0)))
# the wire the mirror ball hangs from, across between the two side strings
BALL = Vector((0, 4.3, 4.5))
def at_z(pts, z):
    for i in range(1, len(pts)):
        if (pts[i - 1].z - z) * (pts[i].z - z) <= 0:
            k = (z - pts[i - 1].z) / (pts[i].z - pts[i - 1].z)
            return pts[i - 1].lerp(pts[i], k)
    return pts[-1]


xa, xb = at_z(WIRES[0], BALL.z), at_z(WIRES[1], BALL.z)
cross = catenary(xa, xb, 0.12, 8)
roof.add(tube(cross, 0.012, 3), 'env', 0x18181c)
mid = along(cross, 0.5)
roof.add(tube([mid, Vector((BALL.x, BALL.y + 0.34, BALL.z))], 0.008, 3), 'env', 0x18181c)
for t in (0.2, 0.8):
    p = along(cross, t)
    roof.add(box(0.03, 0.07, 0.03), 'env', 0x18181c, smooth=False, m=T(p.x, p.y - 0.035, p.z))
    BULBS.append(p - Vector((0, 0.12, 0)))
for p in BULBS:
    LAMPS.append((p, (1.0, 0.7, 0.4), 0.3, 2.4, None))
log(f'roof: {len(roof.f)} faces, {len(BULBS)} bulbs')
obj('roof', roof, pivot=(0, 0, 0), bake='env')

# ════════════════════════════════════════════════════════════════════════════
# Things on the roof that move
# ════════════════════════════════════════════════════════════════════════════
# woofers: the two cones of each box are one object that pumps along the way the box faces
q = uv('speaker')
for i, m in enumerate(CABS):
    g = Geo()
    for (cy, vtop) in ((0.1025, 0.40), (-0.309, 0.775)):
        n = 10
        r = 0.205
        cu, cvv = 0.495, 1 - vtop
        ru, rv = r / CAB[0], r / CAB[1]
        rim = [(math.cos(TAU * k / n) * r, cy + math.sin(TAU * k / n) * r, 0.004) for k in range(n)]
        verts = rim + [(0, cy, 0.03)]
        faces = [(k, (k + 1) % n, n) for k in range(n)]
        uvs = [[uv_at('speaker', cu + math.cos(TAU * k / n) * ru, cvv + math.sin(TAU * k / n) * rv), uv_at('speaker', cu + math.cos(TAU * (k + 1) / n) * ru, cvv + math.sin(TAU * (k + 1) / n) * rv), uv_at('speaker', cu, cvv)] for k in range(n)]
        g.add((verts, faces, uvs), 'env', 0xffffff, smooth=False)
    o = obj(f'woofer_{i}', g, pivot=(0, 0, 0), bake='env', kind='woofer')
    o['matrix'] = m @ T(0, 0, CAB[2] / 2)

# the AC fans: the grille on the picture turns (the page spins it with the bass)
for k, z in enumerate(AC_Z):
    g = Geo()
    n = 12
    r = 0.3
    cz = z + ACW / 2 - ACW * FANC[0]
    cy = AC_Y0 + ACH * FANC[1]
    ru, rv = r / ACW, r / ACH
    verts = [(0, math.sin(TAU * j / n) * r, -math.cos(TAU * j / n) * r) for j in range(n)]
    uvs = [[uv_at('ac-front', FANC[0] + math.cos(TAU * j / n) * ru, FANC[1] + math.sin(TAU * j / n) * rv) for j in range(n)]]
    g.add((verts, [tuple(range(n))], uvs), 'env', 0xffffff, smooth=False)
    g.add(cyl(0.05, 0.05, 0.02, 6), 'env', 0x6a6a64, m=RZ(-math.pi / 2) @ T(0, 0.01, 0))
    o = obj(f'fan_{k}', g, pivot=(0, 0, 0), bake='env', axis=[1, 0, 0])
    o['matrix'] = T(AC_X + ACD / 2 + 0.006, cy, cz)
    group(f'ac_top_{k}', pivot=(AC_X, AC_Y0 + ACH, z), kind='perch') if k in (0, 3, 4) else None
# (perches are numbered 0..2 for the page)
for o in OBJECTS:
    if o['name'].startswith('ac_top_'):
        o['name'] = 'ac_top_' + str((0, None, None, 1, 2)[int(o['name'][7:])])

# the stairwell door, hinged on its right (+x) edge, opening out towards the crowd
g = Geo()
w, h = lx1 - lx0, ly1 - ly0
g.add(([(-w, 0, 0), (0, 0, 0), (0, h, 0), (-w, h, 0)], [(0, 1, 2, 3)], [uv('stair-door', sub=(LEAF_U[1], LEAF_V[0], LEAF_U[0], LEAF_V[1]))]), 'env', 0xffffff, smooth=False)
g.add(([(-w, 0, -0.04), (0, 0, -0.04), (0, h, -0.04), (-w, h, -0.04)], [(3, 2, 1, 0)]), 'env', 0x5a5e62, smooth=False)
g.add(box(0.04, h, 0.04), 'env', 0x4a4e52, smooth=False, m=T(-w + 0.02, h / 2, -0.02))
o = obj('door', g, pivot=(0, 0, 0), bake='env', kind='door')
o['matrix'] = T(lx1, ly0, HZ1 - 0.012)

# bulbs: each its own object so the page can chase them
for i, p in enumerate(BULBS):
    g = Geo()
    g.add(ellipsoid(0.055, 0.075, 0.055, 4, 2), 'glow', (1.0, 0.82, 0.52), smooth=False, ao=False)
    o = obj(f'bulb_{i}', g, pivot=(0, 0, 0), bake='flat', kind='bulb')
    o['matrix'] = T(*p)

# the mirror ball, turning about its middle
g = Geo()
n, rings = 12, 7
ball_prof = [(math.sin(math.pi * j / rings) * 0.28, -math.cos(math.pi * j / rings) * 0.28) for j in range(rings + 1)]
ball_prof[0] = (0, -0.28)
ball_prof[-1] = (0, 0.28)
bv, bf = lathe(ball_prof, n)
g.add((bv, bf, [uv('mirror', sub=(0, 0, 1, 1)) if len(fc) == 4 else uv('mirror')[:3] for fc in bf]), 'glow', (0.82, 0.84, 0.9), smooth=False, ao=False)
g.add(cyl(0.04, 0.04, 0.06, 6), 'glow', (0.3, 0.3, 0.32), m=T(0, 0.3, 0), ao=False)
o = obj('mirrorball', g, pivot=(0, 0, 0), bake='flat', kind='mirrorball')
o['matrix'] = T(*BALL)

# PAR cans on the tank's top rail, each aimed at the crowd; the page draws their beams from these points
PARS = [(-1.35, -1), (-0.45, -1), (0.45, 1), (1.35, 1)]
for i, (x, s) in enumerate(PARS):
    at = Vector((x, RAIL_Y - 0.2, -3.12))
    target = Vector((s * (1.2 + abs(x)), ROOF, 5.6))
    d = (target - at).normalized()
    g = Geo()
    M = aim(Vector((0, 0, 0)), d)
    g.add(cyl(0.12, 0.14, 0.34, 8), 'env', 0x16161a, m=M @ T(0, -0.17, 0))
    g.add(disc(0.11, 8), 'glow', (0.55, 0.42, 0.3), smooth=False, m=M @ RX(-math.pi / 2) @ T(0, 0, 0.003), ao=False)
    g.add(tube([M @ Vector((-0.16, -0.18, 0)), Vector((-0.1, 0.2, 0)), Vector((0.1, 0.2, 0)), M @ Vector((0.16, -0.18, 0))], 0.015, 4), 'env', 0x26262a)
    o = obj(f'par_{i}', g, pivot=(0, 0, 0), bake='env', kind='par')
    o['matrix'] = T(*at)
# the laser, on the tank's top, its window to the crowd
g = Geo()
g.add(boxf(0.34, 0.16, 0.4, front=True, back=True, right=True, left=True, top=True), 'env', 0x1c1c22, smooth=False, m=T(0, -0.0, -0.2))
g.add(disc(0.035, 6), 'glow', (0.3, 1.0, 0.4), smooth=False, m=T(0.08, 0.0, 0.003), ao=False)
g.add(box(0.05, 0.02, 0.02), 'glow', (1.0, 0.2, 0.2), smooth=False, m=T(-0.1, 0.05, 0.003), ao=False)
o = obj('laser', g, pivot=(0, 0, 0), bake='env', kind='laser')
o['matrix'] = T(0, TY1 + 0.08, TZ1 - 0.05)

# ════════════════════════════════════════════════════════════════════════════
# The city: streets of buildings all round, the elevated line behind, the tower, the sky and the moon
# ════════════════════════════════════════════════════════════════════════════
random.seed(77)
city = Geo()
GROUND = -25.0
SEEN = -16.0            # nothing below this is ever seen from the roof
CENTRE = Vector((0, 0, 2))
RAIL_Y, RAIL_Z = -3.0, -22.0
TOWER = Vector((-25, GROUND, -92))
MOON = Vector((16.0, 35.5, -72.4))
SIGNS = ['sign-karaoke', 'sign-ramen', 'sign-snack', 'sign-nya', 'sign-hotel', 'sign-24h', 'sign-bar']


def shade(n, base):
    """a city face's colour: what light there is at night (the sky above, the street glow below, the moon)"""
    k = 0.62 + 0.18 * n.y + 0.2 * max(0.0, n.dot(Vector((0.3, 0.7, -0.65)).normalized()))
    return tuple(min(1.0, c * k) for c in base)


def city_face(p0, right, up, w, h, label, col, rows=14.0, cols=12.0):
    p0, right, up = Vector(p0), Vector(right), Vector(up)
    n = right.cross(up).normalized()
    c = shade(n, col)
    nx = max(1, round(w / cols))
    ny = max(1, round(h / rows))
    for i in range(nx):
        for j in range(ny):
            a = p0 + right * (w * i / nx) + up * (h * j / ny)
            city.add(face(a, right, up, w / nx, h / ny, label, sub=(0, 0, 1, 0.82)), 'glow', c, smooth=False, ao=False)


def building(cx, cz, w, d, ytop, label, col):
    y0 = SEEN
    h = ytop - y0
    if h <= 0.5:
        return
    for (p0, right, nrm, width) in (((cx - w / 2, y0, cz + d / 2), (1, 0, 0), (0, 0, 1), w), ((cx + w / 2, y0, cz - d / 2), (-1, 0, 0), (0, 0, -1), w),
                                    ((cx + w / 2, y0, cz + d / 2), (0, 0, -1), (1, 0, 0), d), ((cx - w / 2, y0, cz - d / 2), (0, 0, 1), (-1, 0, 0), d)):
        fc = Vector(p0) + Vector(right) * (width / 2)
        if Vector(nrm).dot(CENTRE - fc) <= 0:
            continue
        city_face(p0, right, (0, 1, 0), width, h, label, col)
    city.add(face((cx - w / 2, ytop, cz + d / 2), (1, 0, 0), (0, 0, -1), w, d, None), 'glow', (0.07, 0.07, 0.1), smooth=False, ao=False)


BLOCK = 26.0
lots = []
for bi in range(-5, 6):
    for bj in range(-5, 6):
        bx0, bz0 = bi * BLOCK - BLOCK / 2 + 3.5, bj * BLOCK - BLOCK / 2 + 2 + 3.5
        size = BLOCK - 7.0
        dist = math.hypot(bi * BLOCK, bj * BLOCK)
        if dist > 135:
            continue
        if bi == 0 and bj == 0:
            continue        # our own block: our building fills it
        split = 2 if dist < 75 else 1
        cuts = [0.0] + sorted(random.uniform(0.35, 0.65) for _ in range(split - 1)) + [1.0]
        along_x = random.random() < 0.5
        for k in range(split):
            a, b = cuts[k], cuts[k + 1]
            if along_x:
                lx0, lx1, lz0, lz1 = bx0 + size * a + 0.5, bx0 + size * b - 0.5, bz0, bz0 + size
            else:
                lx0, lx1, lz0, lz1 = bx0, bx0 + size, bz0 + size * a + 0.5, bz0 + size * b - 0.5
            lots.append((lx0, lx1, lz0, lz1))
n_buildings = 0
tall = []
for (lx0, lx1, lz0, lz1) in lots:
    cx, cz = (lx0 + lx1) / 2, (lz0 + lz1) / 2
    w, d = (lx1 - lx0) * random.uniform(0.8, 1.0), (lz1 - lz0) * random.uniform(0.8, 1.0)
    if lz0 < RAIL_Z + 5 and lz1 > RAIL_Z - 5:
        continue   # the line runs down this street
    if math.hypot(cx - TOWER.x, cz - TOWER.z) < 16:
        continue
    dist = math.hypot(cx, cz - 2)
    if dist < 40:
        ytop = random.uniform(-12.0, 0.5)
    elif dist < 80:
        ytop = random.uniform(-6.0, 11.0)
    else:
        ytop = random.uniform(-2.0, 15.0)
    narrow = min(w, d) < 11
    label = 'city-c' if (narrow and random.random() < 0.6) else random.choice(('city-a', 'city-b', 'city-b'))
    warm = random.random()
    col = (0.98, 0.9, 0.8) if warm < 0.4 else (0.78, 0.86, 1.0) if warm < 0.75 else (0.9, 0.9, 0.95)
    k = random.uniform(0.62, 1.0)
    building(cx, cz, w, d, ytop, label, tuple(c * k for c in col))
    n_buildings += 1
    if ytop > 6:
        tall.append((cx, cz, w, d, ytop))
    # something on the roof: a lift room or a tank, dark against the sky
    if random.random() < 0.45 and dist < 90:
        bw, bd, bh = random.uniform(2, 4), random.uniform(2, 4), random.uniform(1.5, 3)
        city.add(boxf(bw, bh, bd, front=True, back=True, right=True, left=True, top=True), 'glow', (0.09, 0.09, 0.12), smooth=False, m=T(cx + random.uniform(-w / 4, w / 4), ytop + bh / 2, cz + random.uniform(-d / 4, d / 4)), ao=False)
    # signs on the nearer roofs, turned to face us
    if SIGNS and dist < 75 and -9 < ytop < 9 and random.random() < 0.5 and cz < 30:
        lab = SIGNS.pop(0)
        a = ATLAS['labels'][lab]
        sw = random.uniform(7, 10)
        sh = sw * a['h'] / a['w']
        toward = (CENTRE - Vector((cx, 0, cz)))
        toward.y = 0
        M = facing(Vector((cx, ytop + 1.2 + sh / 2, cz)), toward)
        city.add(face((-sw / 2, -sh / 2, 0.06), (1, 0, 0), (0, 1, 0), sw, sh, lab), 'glow', (1, 1, 1), smooth=False, m=M, ao=False)
        city.add(boxf(sw + 0.3, sh + 0.3, 0.1, back=True, top=True, right=True, left=True), 'glow', (0.08, 0.08, 0.1), smooth=False, m=M, ao=False)
        for sx_ in (-sw / 3, sw / 3):
            city.add(box(0.2, 1.2, 0.2), 'glow', (0.08, 0.08, 0.1), smooth=False, m=M @ T(sx_, -sh / 2 - 0.6, -0.1), ao=False)
# a row of low roofs between us and the line, so the train runs along behind rooftops
x = -70.0
while x < 70:
    w = random.uniform(7, 13)
    if abs(x + w / 2) > 9:
        building(x + w / 2, random.uniform(-13.5, -12), w - 0.8, random.uniform(5, 7), random.uniform(-9.0, -4.5), random.choice(('city-a', 'city-b')), tuple(c * random.uniform(0.6, 0.9) for c in (0.95, 0.9, 0.85)))
    x += w
# red lamps on the tall ones, for aircraft
for (cx, cz, w, d, ytop) in tall:
    for sx_ in (-1, 1):
        city.add(ellipsoid(0.35, 0.35, 0.35, 4, 2), 'glow', (1.0, 0.15, 0.1), smooth=False, m=T(cx + sx_ * w * 0.4, ytop + 0.4, cz + d * 0.4), ao=False)
log(f'city: {n_buildings} buildings, {len(city.f)} faces so far')

# the elevated line: a deck on piers along a street behind us, sound walls, masts for the wires
DECK0 = RAIL_Y - 1.5
for x0 in range(-160, 160, 20):
    x1 = x0 + 20
    city.add(face((x0, DECK0, RAIL_Z + 3.5), (1, 0, 0), (0, 1, 0), 20, 1.5, None), 'glow', (0.2, 0.21, 0.26), smooth=False, ao=False)
    city.add(face((x0, RAIL_Y + 1.2, RAIL_Z + 3.4), (1, 0, 0), (0, 0, 1), 20, 0.25, None), 'glow', (0.24, 0.25, 0.3), smooth=False, ao=False)
    city.add(face((x0, RAIL_Y, RAIL_Z + 3.4), (1, 0, 0), (0, 1, 0), 20, 1.2, None), 'glow', (0.17, 0.18, 0.22), smooth=False, ao=False)
    city.add(face((x0, RAIL_Y, RAIL_Z + 3.3), (1, 0, 0), (0, 0, -1), 20, 6.8, None), 'glow', (0.09, 0.09, 0.11), smooth=False, ao=False)
    city.add(face((x0, RAIL_Y, RAIL_Z - 3.4), (1, 0, 0), (0, 1, 0), 20, 1.4, None), 'glow', (0.13, 0.13, 0.17), smooth=False, ao=False)
    city.add(boxf(2.4, DECK0 - SEEN, 3.0, front=True, right=True, left=True), 'glow', (0.14, 0.15, 0.19), smooth=False, m=T(x0 + 10, (DECK0 + SEEN) / 2, RAIL_Z), ao=False)
    if x0 % 40 == 0:
        city.add(box(0.3, 5.0, 0.3), 'glow', (0.16, 0.16, 0.2), smooth=False, m=T(x0, RAIL_Y + 2.5, RAIL_Z - 3.0), ao=False)
        city.add(box(0.2, 0.2, 5.2), 'glow', (0.16, 0.16, 0.2), smooth=False, m=T(x0, RAIL_Y + 4.8, RAIL_Z - 0.6), ao=False)
        if x0 % 80 == 0:
            city.add(ellipsoid(0.18, 0.18, 0.18, 4, 2), 'glow', (0.2, 1.0, 0.4) if x0 % 160 else (1.0, 0.2, 0.15), smooth=False, m=T(x0 + 0.3, RAIL_Y + 3.2, RAIL_Z - 2.7), ao=False)
city.add(tube([Vector((-160, RAIL_Y + 4.6, RAIL_Z)), Vector((160, RAIL_Y + 4.6, RAIL_Z))], 0.04, 3), 'glow', (0.1, 0.1, 0.12), ao=False)

# the tower: orange and white lattice, lit from below, far off to the left
TW = [(GROUND, 8.0), (GROUND + 20, 4.2), (GROUND + 32, 2.6), (GROUND + 42, 1.5), (GROUND + 52, 0.7)]
TC = [(1.0, 0.42, 0.14), (1.0, 0.84, 0.62)]
band = 0
rows = []
for (ya, wa), (yb, wb) in zip(TW[:-1], TW[1:]):
    n = max(1, round((yb - ya) / 4.0))
    for k in range(n):
        y0 = ya + (yb - ya) * k / n
        y1 = ya + (yb - ya) * (k + 1) / n
        w0 = wa + (wb - wa) * k / n
        w1 = wa + (wb - wa) * (k + 1) / n
        if y1 < SEEN:
            continue
        rows.append((y0, y1, w0, w1))
for j, (y0, y1, w0, w1) in enumerate(rows):
    col = TC[(j // 2) % 2]
    for (nx, nz) in ((0, 1), (1, 0), (-1, 0), (0, -1)):
        nrm = Vector((nx, 0, nz))
        if nrm.dot(CENTRE - TOWER) <= -0.5:
            continue
        r_ = Vector((0, 1, 0)).cross(nrm)
        a0 = TOWER + nrm * w0 + r_ * -w0
        a1 = TOWER + nrm * w0 + r_ * w0
        b1 = TOWER + nrm * w1 + r_ * w1
        b0 = TOWER + nrm * w1 + r_ * -w1
        pts = [Vector((p.x, y, p.z)) for p, y in ((a0, y0), (a1, y0), (b1, y1), (b0, y1))]
        city.add((pts, [(0, 1, 2, 3)], [uv('lattice')]), 'cutout', col, smooth=False, ao=False)
for (y, w) in ((GROUND + 21.5, 5.4), (GROUND + 42.5, 2.2)):
    city.add(boxf(w * 2, 2.6, w * 2, front=True, back=True, right=True, left=True), 'glow', (1.0, 0.92, 0.72), smooth=False, m=T(TOWER.x, y, TOWER.z), ao=False)
    city.add(boxf(w * 2 + 0.4, 0.4, w * 2 + 0.4, front=True, right=True, left=True, top=True, bottom=True), 'glow', (0.85, 0.36, 0.12), smooth=False, m=T(TOWER.x, y + 1.5, TOWER.z), ao=False)
city.add(box(0.5, 12, 0.5), 'glow', (1.0, 0.86, 0.66), smooth=False, m=T(TOWER.x, GROUND + 58, TOWER.z), ao=False)
log(f'city: {len(city.f)} faces')
obj('city', city, pivot=(0, 0, 0), bake='flat')
for i, (dx, y, dz) in enumerate(((0, GROUND + 64.2, 0), (-5.4, GROUND + 23.2, 5.4), (5.4, GROUND + 23.2, 5.4), (-2.2, GROUND + 44.2, 2.2), (2.2, GROUND + 44.2, 2.2))):
    g = Geo()
    g.add(ellipsoid(0.7, 0.7, 0.7, 4, 2), 'glow', (1.0, 0.3, 0.2), smooth=False, ao=False)
    o = obj(f'tower_light_{i}', g, pivot=(0, 0, 0), bake='flat', kind='lamp')
    o['matrix'] = T(TOWER.x + dx, y, TOWER.z + dz)

# the train: four cars, each its own object, the whole of it slid along the line by the page
group('train', pivot=(0, RAIL_Y, RAIL_Z), kind='train')
CAR_L, CAR_W, CAR_H = 20.0, 2.9, 3.33
for i in range(4):
    g = Geo()
    cx = (i - 1.5) * (CAR_L + 0.6)
    yb = RAIL_Y + 0.75
    for k in range(4):
        g.add(face((cx - CAR_L / 2 + k * 5, yb, RAIL_Z + CAR_W / 2), (1, 0, 0), (0, 1, 0), 5, CAR_H, 'train-side'), 'glow', (1, 1, 1), smooth=False, ao=False)
    g.add(boxf(CAR_L, CAR_H, CAR_W, right=True, left=True), 'glow', (0.32, 0.34, 0.38), smooth=False, m=T(cx, yb + CAR_H / 2, RAIL_Z), ao=False)
    roof_pts = [Vector((cx - CAR_L / 2, yb + CAR_H, RAIL_Z + CAR_W / 2)), Vector((cx + CAR_L / 2, yb + CAR_H, RAIL_Z + CAR_W / 2)), Vector((cx + CAR_L / 2, yb + CAR_H + 0.3, RAIL_Z)), Vector((cx - CAR_L / 2, yb + CAR_H + 0.3, RAIL_Z))]
    g.add((roof_pts, [(0, 1, 2, 3)]), 'glow', (0.42, 0.44, 0.48), smooth=False, ao=False)
    g.add(face((cx - CAR_L / 2, RAIL_Y, RAIL_Z + 1.3), (1, 0, 0), (0, 1, 0), CAR_L, 0.75, None), 'glow', (0.07, 0.07, 0.08), smooth=False, ao=False)
    if i == 1:
        for dx in (-4, 4):
            g.add(tube([Vector((cx + dx - 0.8, yb + CAR_H + 0.3, RAIL_Z)), Vector((cx + dx, yb + CAR_H + 1.3, RAIL_Z)), Vector((cx + dx + 0.8, yb + CAR_H + 0.3, RAIL_Z))], 0.05, 3), 'glow', (0.15, 0.15, 0.17), ao=False)
    if i in (0, 3):
        s = -1 if i == 0 else 1
        lamp = (1.0, 0.95, 0.75) if i == 3 else (1.0, 0.15, 0.12)
        for dz in (-0.9, 0.9):
            g.add(disc(0.22, 6), 'glow', lamp, smooth=False, m=T(cx + s * (CAR_L / 2 + 0.01), yb + 0.7, RAIL_Z + dz) @ RY(s * math.pi / 2), ao=False)
    obj(f'train_car_{i}', g, pivot=(cx, RAIL_Y, RAIL_Z), parent='train', bake='flat')

# the sky: a dome, the city's glow low on it; the moon
sky = Geo()
SR = 150.0
n = 16
# the starry picture runs from 9 to 74 degrees; the cap above it (never in a shot) is plain, so its stars don't streak
# into the pole
els = [-22, -4, 3, 9, 22, 40, 58, 74, 90]
SKY_TOP = (0.01, 0.03, 0.13)
cols = [(0.06, 0.04, 0.08), (0.36, 0.17, 0.33), (0.26, 0.16, 0.34), None, None, None, None, SKY_TOP, SKY_TOP]
for j in range(len(els) - 1):
    e0, e1 = math.radians(els[j]), math.radians(els[j + 1])
    for i in range(n):
        a0, a1 = TAU * i / n, TAU * (i + 1) / n

        def p(a, e):
            return Vector((math.sin(a) * math.cos(e) * SR, math.sin(e) * SR - 10, -math.cos(a) * math.cos(e) * SR))
        pts = [p(a0, e0), p(a1, e0), p(a1, e1), p(a0, e1)]
        if j == len(els) - 2:
            pts = pts[:3]
        if cols[j] is not None:
            c0, c1 = cols[j], cols[j + 1] if cols[j + 1] is not None else (0.13, 0.1, 0.27)
            q = [c0, c0, c1, c1][:len(pts)]
            sky.add((pts, [tuple(range(len(pts)))]), 'glow', (1, 1, 1), smooth=False, ao=False)
            sky.fa[-1]['vcols'] = q
        else:
            k = i % 4
            sub = (k / 4, (j - 3) / 4, (k + 1) / 4, (j - 2) / 4)
            u_ = uv('sky', sub=sub)
            if len(pts) == 3:
                u_ = u_[:3]
            sky.add((pts, [tuple(range(len(pts)))], [u_]), 'glow', (1, 1, 1), smooth=False, ao=False)
obj('sky', sky, pivot=(0, 0, 0), bake='flat')
mg = Geo()
mg.add(disc(8.0, 16, uv_rect=uv('moon')), 'glow', (1, 1, 1), smooth=False, ao=False)
o = obj('moon', mg, pivot=(0, 0, 0), bake='flat', kind='moon')
o['matrix'] = facing(MOON, Vector((0, 2, 2)) - MOON)

# ════════════════════════════════════════════════════════════════════════════
# The gear (the tomb's, as it was)
# ════════════════════════════════════════════════════════════════════════════
desk = Geo()
for i, dx in enumerate((-0.16, -0.04, 0.1, 0.2)):
    z = LAY['mixer']['z'] + LAY['mixer']['d'] / 2
    desk.add(tube([(dx, TY + 0.07, z - 0.02), (dx * 1.1, TY + 0.05, z + 0.07), (dx * 1.3, TY + 0.014, TB['z1'] - 0.08), (dx * 1.35, TY - 0.03, TB['z1'] - 0.04)], 0.012, 4), 'rubber', (0x1a1d26, 0x7a2a22, 0x1a1d26, 0x2a4a7a)[i])
obj('cables', desk, pivot=(0, 0, 0))
STEELG = 0xc9ced6
RUBBER = 0x1a1d26
MX = LAY['mixer']
MTOP = TY + MX['h']
mixer = Geo()
mixer.add(box(MX['w'], MX['h'], MX['d']), 'plastic', 0x2c2e36, smooth=False, m=T(MX['x'], TY + MX['h'] / 2, MX['z']))
mixer.add(top(MX['w'], MX['d'], 'mixer_face'), 'prop', 0xffffff, smooth=False, m=T(MX['x'], MTOP + 0.001, MX['z']), ao=False)
obj('mixer', mixer, pivot=(0, 0, 0))


def control(cid, kind, geo, at, **extras):
    name = 'ctl_' + cid.replace('.', '_')
    o = obj(name, geo, pivot=(0, 0, 0), ctl=cid, kind=kind, **extras)
    o['matrix'] = T(*at)


def knob(cid, x, z, r, cap, skirt=0x24262c):
    g = Geo()
    h = LAY['knob']['h']
    g.add(cyl(r * 1.12, r * 0.92, h, 8, caps=False), 'rubber', skirt, m=T(0, h / 2, 0))
    g.add(disc(r * 0.95, 8, uv_rect=uv(cap)), 'prop', 0xffffff, smooth=False, m=T(0, h, 0) @ FLAT, ao=False)
    control(cid, 'knob', g, (MX['x'] + x, MTOP, MX['z'] + z))


def fader_cap(w, d, stripe=0xe8e4d8):
    g = Geo()
    g.add(loft(rounded_rect(w, d, 0.006, n=0), [(0, 1, 1), (0.03, 1, 1), (0.04, 0.8, 0.8)]), 'plastic', 0x3a3c44, smooth=False)
    g.add(box(w * 0.9 if w > d else 0.008, 0.004, 0.008 if w > d else d * 0.9), 'plastic', stripe, smooth=False, m=T(0, 0.041, 0))
    return g


for ch in ('A', 'B'):
    sx = LAY['strip'][ch]
    for row, z in LAY['rows'].items():
        big = row == 'filter'
        knob(f'{ch}.{row}', sx, z, LAY['knob']['big'] if big else LAY['knob']['r'], 'knob_teal' if big else 'knob_dark')
    control(f'{ch}.fader', 'fader', fader_cap(0.06, 0.03), (MX['x'] + sx, MTOP, MX['z'] + LAY['fader']['z0']), axis=[0, 0, 1], travel=LAY['fader']['z1'] - LAY['fader']['z0'])
    g = Geo()
    g.add(box(0.044, 0.016, 0.044), 'glow', (0.5, 0.33, 0.08), smooth=False, m=T(0, 0.008, 0), ao=False, uvs=[uv('white')] * 6)
    control(f'{ch}.cue', 'button', g, (MX['x'] + math.copysign(LAY['cue']['x'], sx), MTOP, MX['z'] + LAY['cue']['z']))
knob('master', LAY['master']['x'], LAY['master']['z'], LAY['knob']['r'], 'knob_red')
knob('echo', LAY['echo']['x'], LAY['echo']['z'], LAY['knob']['r'], 'knob_amber')
knob('reverb', LAY['reverb']['x'], LAY['reverb']['z'], LAY['knob']['r'], 'knob_amber')
control('xfader', 'fader', fader_cap(0.03, 0.056, 0xd8382e), (MX['x'] + LAY['xfader']['travel'], MTOP, MX['z'] + LAY['xfader']['z']), axis=[-1, 0, 0], travel=LAY['xfader']['travel'] * 2)
g = Geo()
g.add(box(0.022, 0.03, 0.03), 'metal', STEELG, smooth=False, m=T(0, 0.015, 0))
control('fxsel', 'switch', g, (MX['x'] + LAY['fxsel']['x'] + LAY['fxsel']['travel'], MTOP, MX['z'] + LAY['fxsel']['z']), axis=[-1, 0, 0], travel=LAY['fxsel']['travel'] * 2)
ME = LAY['meter']
for name, xs in (('A', (math.copysign(ME['ch'], LAY['strip']['A']),)), ('B', (math.copysign(ME['ch'], LAY['strip']['B']),)), ('M', (ME['master'], -ME['master']))):
    g = Geo()
    n = ME['leds']
    pitch_ = (ME['z1'] - ME['z0']) / n
    for x in xs:
        for k in range(n):
            g.add(top(0.016, pitch_ * 0.7, 'white'), 'glow', 0x202020, smooth=False, m=T(MX['x'] + x, MTOP + 0.004, MX['z'] + ME['z0'] + (k + 0.5) * pitch_), ao=False)
    obj('meter_' + name, g, pivot=(0, 0, 0), bake='flat', kind='meter', meter=name, leds=n, columns=len(xs))
DK = LAY['deck']
DTOP = TY + DK['h']
for d in ('A', 'B'):
    cx, cz = DK[d]['x'], DK[d]['z']
    g = Geo()
    g.add(box(DK['w'], DK['h'], DK['d']), 'metal', 0x9a9da6, smooth=False, m=T(cx, TY + DK['h'] / 2, cz))
    g.add(top(DK['w'], DK['d'], 'deck_top'), 'prop', 0xffffff, smooth=False, m=T(cx, DTOP + 0.001, cz), ao=False)
    for fx in (-1, 1):
        for fz in (-1, 1):
            g.add(cyl(0.05, 0.05, 0.02, 6), 'rubber', RUBBER, m=T(cx + fx * 0.33, TY + 0.005, cz + fz * 0.25))
    g.add(cyl(0.036, 0.03, 0.05, 8), 'metal', 0x33353d, m=T(cx + 0.33, DTOP + 0.025, cz - 0.12))
    for dx in (0.11, 0.18):
        g.add(box(0.045, 0.012, 0.04), 'plastic', 0x33353d, smooth=False, m=T(cx + LAY['start']['x'] - dx, DTOP + 0.006, cz + LAY['start']['z'] + 0.018))
    g.add(cyl(0.042, 0.042, 0.06, 8), 'metal', 0x4a4d57, m=T(cx + LAY['tonearm']['x'], DTOP + 0.03, cz + LAY['tonearm']['z']))
    g.add(box(0.03, 0.05, 0.11), 'metal', 0x4a4d57, smooth=False, m=T(cx + LAY['tonearm']['x'] - 0.05, DTOP + 0.025, cz + LAY['tonearm']['z'] - 0.21))
    obj('deck_' + d, g, pivot=(0, 0, 0))
    PL = (cx + LAY['platter']['x'], DTOP, cz + LAY['platter']['z'])
    g = Geo()
    R_ = LAY['platter']['r']
    g.add(lathe([(R_, 0.002), (R_, 0.02), (R_ - 0.012, 0.03), (0, 0.03)], 16), 'metal', 0xc2c5cc, smooth=False)
    for k in range(16):
        a = TAU * (k + 0.5) / 16
        g.add(box(0.012, 0.012, 0.004), 'metal', 0x4a4d57, smooth=False, m=RY(a) @ T(0, 0.011, R_ + 0.001), ao=False)
    g.add(disc(R_ - 0.014, 12), 'rubber', 0x1c1d22, smooth=False, m=T(0, 0.0315, 0) @ FLAT, ao=False)
    g.add(cyl(0.008, 0.006, 0.03, 5), 'metal', STEELG, m=T(0, 0.045, 0))
    o = obj('platter_' + d, g, pivot=(0, 0, 0), kind='platter', deck=d)
    o['matrix'] = T(*PL)
    g = Geo()
    g.add(disc(0.262, 16, uv_rect=uv('vinyl')), 'prop', 0xffffff, smooth=False, m=T(0, 0.034, 0) @ FLAT, ao=False)
    obj('record_' + d, g, pivot=(0, 0, 0), parent='platter_' + d, kind='record', deck=d)
    g = Geo()
    g.add(disc(0.088, 10, uv_rect=uv(FIRST_SLEEVE)), 'prop', 0xffffff, smooth=False, m=T(0, 0.0355, 0) @ FLAT, ao=False)
    obj('label_' + d, g, pivot=(0, 0, 0), parent='record_' + d, kind='label', deck=d)
    g = Geo()
    L = LAY['tonearm']['len']
    g.add(tube([(0, 0.05, 0.1), (0, 0.05, 0), (0.012, 0.05, -L * 0.55), (0.04, 0.042, -L * 0.9), (0.045, 0.036, -L)], 0.007, 4), 'metal', STEELG)
    g.add(cyl(0.024, 0.024, 0.05, 6), 'metal', 0x6a6d77, m=T(0, 0.05, 0.11) @ RX(math.pi / 2))
    g.add(box(0.03, 0.016, 0.055), 'plastic', 0x1c1d22, smooth=False, m=T(0.047, 0.03, -L - 0.01) @ RY(-0.35))
    g.add(box(0.008, 0.012, 0.008), 'plastic', 0xd8382e, smooth=False, m=T(0.05, 0.017, -L - 0.022))
    g.add(cyl(0.02, 0.02, 0.03, 6), 'metal', 0x6a6d77, m=T(0, 0.035, 0))
    o = obj('tonearm_' + d, g, pivot=(0, 0, 0), kind='tonearm', deck=d, length=L)
    o['matrix'] = T(cx + LAY['tonearm']['x'], DTOP + 0.03, cz + LAY['tonearm']['z'])
    o = obj('pitch_' + d, fader_cap(0.05, 0.026, 0xd8d3c9), pivot=(0, 0, 0), ctl=f'{d}.pitch', kind='fader', axis=[0, 0, -1], travel=LAY['pitch']['travel'] * 2)
    o['matrix'] = T(cx + LAY['pitch']['x'], DTOP, cz + LAY['pitch']['z'] + LAY['pitch']['travel'])
    g = Geo()
    g.add(box(0.085, 0.02, 0.085), 'plastic', 0x33353d, smooth=False, m=T(0, 0.01, 0))
    g.add(top(0.05, 0.016, 'white'), 'glow', 0x551510, smooth=False, m=T(0, 0.0205, 0.022), ao=False)
    o = obj('start_' + d, g, pivot=(0, 0, 0), ctl=f'{d}.play', kind='button')
    o['matrix'] = T(cx + LAY['start']['x'], DTOP, cz + LAY['start']['z'])
g = Geo()
g.add(disc(0.262, 16, uv_rect=uv('vinyl')), 'prop', 0xffffff, smooth=False, m=FLAT, ao=False)
g.add(disc(0.262, 16, uv_rect=uv('vinyl')), 'prop', 0xffffff, smooth=False, m=RX(math.pi) @ FLAT, ao=False)
obj('carry', g, pivot=(0, 0, 0), kind='carry')
g = Geo()
g.add(disc(0.088, 10, uv_rect=uv(FIRST_SLEEVE)), 'prop', 0xffffff, smooth=False, m=T(0, 0.002, 0) @ FLAT, ao=False)
obj('carry_label', g, pivot=(0, 0, 0), parent='carry', kind='label')

# ════════════════════════════════════════════════════════════════════════════
# Momo, on his stool
# ════════════════════════════════════════════════════════════════════════════
import dj  # noqa: E402
dj.DP_ATLAS['iris'] = uv('iris')
MOMO_AT = Vector((0, 0, -0.16))
log('momo...')
pieces, info = dj.build(lambda *a: log(*a))
group('momo', pivot=MOMO_AT, kind='dj')
for pc in pieces:
    g = pc['geo']
    g.v = [p + MOMO_AT for p in g.v]
    obj(pc['name'], g, pivot=pc['pivot'] + MOMO_AT, parent=pc['parent'], ao_reach=0.3, **pc['extras'])
log(f"momo: seat {tuple(round(x, 3) for x in info['seat'] + MOMO_AT)}, crown {info['crown']:.3f}")

# ════════════════════════════════════════════════════════════════════════════
# The cats: prototypes for the crowd in a row off the roof (the page sets copies of them down), the sleeper, the watcher
# ════════════════════════════════════════════════════════════════════════════
from poses import Posed  # noqa: E402
import crowd as CR  # noqa: E402
CATS = [('short', 'tabby', 1.1, 'green'), ('chonk', 'ginger', 1.2, 'gold'), ('floof', 'calico', 1.15, 'copper'), ('noodle', 'black', 1.25, 'gold'),
        ('kitten', 'white', 0.66, 'blue'), ('fold', 'grey', 1.0, 'copper'), ('short', 'tuxedo', 1.05, 'green'), ('chonk', 'silver', 1.15, 'green'),
        ('floof', 'cream', 1.2, 'blue'), ('noodle', 'points', 1.2, 'blue'), ('kitten', 'tortie', 0.64, 'amber'), ('fold', 'tabby', 0.98, 'gold'),
        ('short', 'calico', 1.0, 'amber'), ('chonk', 'black', 1.2, 'copper')]
for i, (kind, coat, h, eye) in enumerate(CATS):
    t0 = time.time()
    m = Posed(kind, coat, 'up', h, head=1.32 if kind != 'kitten' else 1.45, widen=0.35 if kind == 'chonk' else 0.28, lean=((i * 7) % 5 - 2) * 1.5)
    at = Vector((30 + 1.6 * i, ROOF, 0))
    name = f'cat_{i}'
    group(name, pivot=at, kind='crowd', breed=kind, coat=coat)
    for pc in CR.crowd_cat(m, name, coat, eye, log=lambda *a: log(*a), stick=0.28 if kind != 'kitten' else 0.2):
        g = pc['geo']
        g.v = [p + at for p in g.v]
        obj(pc['name'], g, pivot=pc['pivot'] + at, parent=pc['parent'], bake='flat' if pc['extras'].get('kind') == 'stick' else 'ao', ao_reach=0.2, **pc['extras'])

m = Posed('short', 'ginger', 'loaf', 0.85, head=1.3, squash=0.92, widen=0.2)
SLEEP_AT = Vector((AC_X, AC_Y0 + ACH, AC_Z[2]))
group('sleeper', pivot=SLEEP_AT, kind='sleeper')
for pc in CR.sleeper(m, log=lambda *a: log(*a), coat='ginger'):
    g = pc['geo']
    g.v = [p + SLEEP_AT for p in g.v]
    obj(pc['name'], g, pivot=pc['pivot'] + SLEEP_AT, parent=pc['parent'], ao_reach=0.2, **pc['extras'])
m = Posed('short', 'black', 'sit', 0.92, head=1.25, squash=0.95, widen=0.1)
WATCH_AT = Vector((-4.6, PTOP, Z1 + PT / 2))
group('watcher', pivot=WATCH_AT, kind='watcher')
for pc in CR.watcher(m, log=lambda *a: log(*a), coat='black'):
    g = pc['geo']
    g.v = [p + WATCH_AT for p in g.v]
    obj(pc['name'], g, pivot=pc['pivot'] + WATCH_AT, parent=pc['parent'], ao_reach=0.2, **pc['extras'])


# ════════════════════════════════════════════════════════════════════════════
# From bags of faces to Blender objects, with the light baked in
# ════════════════════════════════════════════════════════════════════════════
def P(v):
    """Page coordinates (Y up, +Z to the crowd) to Blender's (Z up, -Y to the crowd)."""
    return (v.x, -v.z, v.y)


MATS = {}


def material(name):
    if name in MATS:
        return MATS[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = 1.0
    img = bpy.data.images.load(os.path.join(TEX, 'sheet.png' if name in SHEET else f'tile_{name}.png'), check_existing=True)
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Closest'
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    if name == 'cutout':
        nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
        for attr, val in (('surface_render_method', 'DITHERED'), ('blend_method', 'CLIP')):
            try:
                setattr(mat, attr, val)
            except Exception:
                pass
    MATS[name] = mat
    return mat


def face_normal(geo, fc):
    n = Vector((0, 0, 0))
    for i in range(len(fc)):
        a, b = geo.v[fc[i]], geo.v[fc[(i + 1) % len(fc)]]
        n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
    return n.normalized() if n.length > 1e-12 else Vector((0, 1, 0))


random.seed(7)


def hemi(nrays):
    out = []
    for _ in range(nrays):
        u, v = random.random(), random.random()
        r, t = math.sqrt(u), TAU * v
        out.append(Vector((r * math.cos(t), r * math.sin(t), math.sqrt(1 - u))))
    return out


HEMI40, HEMI20 = hemi(40), hemi(20)


def tree_of(geos):
    verts, faces = [], []
    for g in geos:
        off = len(verts)
        verts += [tuple(p) for p in g.v]
        faces += [tuple(off + k for k in f) for f in g.f]
    return BVHTree.FromPolygons(verts, faces, all_triangles=False, epsilon=0.0)


def vertex_normals(geo):
    normal = [Vector((0, 0, 0)) for _ in geo.v]
    for f in geo.f:
        n = face_normal(geo, f)
        for k in f:
            normal[k] += n
    return normal


def ambient_occlusion(geo, tree, reach, rays):
    out = []
    for p, n in zip(geo.v, vertex_normals(geo)):
        if n.length < 1e-9:
            out.append(1.0)
            continue
        n = n.normalized()
        t = n.cross(Vector((0, 1, 0)) if abs(n.y) < 0.9 else Vector((1, 0, 0))).normalized()
        b = n.cross(t)
        origin = p + n * 0.006
        hit = 0
        for h in rays:
            d = t * h.x + b * h.y + n * h.z
            if tree.ray_cast(origin, d, reach)[0] is not None:
                hit += 1
        out.append(1.0 - hit / len(rays))
    return out


# the light on the roof at night. Stored at half strength (the page doubles 'env'), so a lamp can go past white.
MOON_DIR = Vector((0.3, 0.7, -0.65)).normalized()
MOON_COL = Vector((0.34, 0.42, 0.66))
SKY_AMB = Vector((0.2, 0.22, 0.34))
GROUND_AMB = Vector((0.11, 0.1, 0.14))
MAGENTA, CYAN = Vector((0.85, 0.22, 0.7)), Vector((0.2, 0.62, 0.85))
STATIC = None
JIT = [Vector((0, 0, 0)), Vector((0.05, 0.0, 0.03)), Vector((-0.04, 0.02, -0.03)), Vector((0.0, -0.03, 0.05))]


def roof_light(p, n, ao, face_n):
    up = 0.5 + 0.5 * n.y
    amb = (GROUND_AMB.lerp(SKY_AMB, up)) * (0.3 + 0.7 * ao)
    lit = 0.0
    if n.dot(MOON_DIR) > 0:
        o = p + face_n * 0.02
        for j in JIT:
            if STATIC.ray_cast(o, (MOON_DIR + j).normalized(), 80)[0] is None:
                lit += 0.25
    moon = MOON_COL * (max(0.0, n.dot(MOON_DIR)) * lit)
    pts = Vector((0, 0, 0))
    for (q, col, s, reach, fwd) in LAMPS:
        d = q - p
        dist = d.length
        if dist > reach * 3.2:
            continue
        l = d / max(dist, 1e-4)
        a = s * (0.15 + 0.85 * max(0.0, n.dot(l))) / (1 + (dist / reach) ** 2.2)
        if fwd is not None:
            a *= max(0.0, -l.dot(fwd)) ** 0.7
        a *= 0.55 + 0.45 * ao
        pts += Vector(col) * a
    # the street's neon, coming up over the walls: magenta on the left, cyan on the right
    edge = min(X1 - abs(p.x), p.z - Z0, Z1 - p.z)
    out = Vector((math.copysign(1, p.x), 0, 0)) if X1 - abs(p.x) == edge else Vector((0, 0, -1 if p.z - Z0 == edge else 1))
    k = max(0.0, 1 - max(edge, 0) / 3.5) * (0.35 + 0.65 * max(0.0, n.dot((out + Vector((0, 0.4, 0))).normalized())))
    mix = min(1.0, max(0.0, 0.5 + p.x / 10))
    city_ = MAGENTA.lerp(CYAN, mix) * (0.22 * k)
    tot = amb + moon + pts + city_
    return tot * 0.5


def build(o, by_name):
    geo, pivot = o['geo'], o['pivot']
    if geo is None:
        ob = bpy.data.objects.new(o['name'], None)
        bpy.context.scene.collection.objects.link(ob)
        for k, v in o['extras'].items():
            ob[k] = v
        return ob
    # decimation can fold a thin place (an ear's edge, a paw) into two faces on the same corners: keep one
    seen, keep = set(), []
    for i, f in enumerate(geo.f):
        k = frozenset(f)
        if len(k) == len(f) and k not in seen:
            seen.add(k)
            keep.append(i)
    if len(keep) < len(geo.f):
        geo.f = [geo.f[i] for i in keep]
        geo.fa = [geo.fa[i] for i in keep]
    mesh = bpy.data.meshes.new(o['name'])
    mesh.from_pydata([P(v - pivot) for v in geo.v], [], [tuple(f) for f in geo.f])
    mesh.update()
    assert len(mesh.polygons) == len(geo.f), f"{o['name']}: {len(geo.f) - len(mesh.polygons)} faces were rejected"
    names = sorted({fa['mat'] for fa in geo.fa})
    for n in names:
        mesh.materials.append(material(n))
    for poly, fa in zip(mesh.polygons, geo.fa):
        poly.material_index = names.index(fa['mat'])
        poly.use_smooth = fa['smooth']
    bm = bmesh.new()
    bm.from_mesh(mesh)
    sharp = math.radians(38 if o['bake'] == 'env' else 62)   # characters and gear are shaded smooth over more
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > sharp:
            e.smooth = False
    bm.to_mesh(mesh)
    bm.free()

    bake = o['bake']
    if bake == 'env':
        tree = STATIC if o['name'] == 'roof' else tree_of([geo, by_name['roof']['geo']])
        ao = ambient_occlusion(geo, tree, 1.0, HEMI20)
        vn = vertex_normals(geo)
    elif bake == 'ao':
        ao = ambient_occlusion(geo, tree_of([geo]), o['reach'], HEMI40)
    else:
        ao = [1.0] * len(geo.v)
    uvl = mesh.uv_layers.new(name='UVMap')
    col = mesh.color_attributes.new(name='Col', type='BYTE_COLOR', domain='CORNER')
    tile = ATLAS['tile']
    white = uv('white')
    wu, wv = (white[0][0] + white[2][0]) / 2, (white[0][1] + white[2][1]) / 2
    cache = {}
    if bake != 'env':
        vn = vertex_normals(geo)
    for poly, fa, fc in zip(mesh.polygons, geo.fa, geo.f):
        n = face_normal(geo, fc)
        ax = max(range(3), key=lambda k: abs(n[k]))
        for k, li in enumerate(poly.loop_indices):
            vi = fc[k]
            if fa['uv'] is not None:
                uvl.data[li].uv = fa['uv'][k]
            elif fa['mat'] in SHEET:
                uvl.data[li].uv = (wu, wv)
            else:
                # the cloth pictures are thrown on from the side the surface faces most; on a smooth surface by the
                # vertex's own facing, so neighbouring faces share it
                nn = vn[vi] if fa['smooth'] and vn[vi].length > 1e-9 else n
                axv = max(range(3), key=lambda q: abs(nn[q]))
                ua, va = ((2, 1), (0, 2), (0, 1))[axv]
                p = geo.v[vi] - pivot
                uvl.data[li].uv = (p[ua] * fa['density'] / tile, p[va] * fa['density'] / tile)
            c = fa['vcols'][k] if 'vcols' in fa else fa['color']
            m = fa['mat']
            if m == 'glow' or bake == 'flat':
                out = c
            elif bake == 'env':
                key = (vi, tuple(round(x, 3) for x in n))
                if key not in cache:
                    shade_n = (vn[vi].normalized() if fa['smooth'] and vn[vi].length > 1e-9 else n)
                    cache[key] = roof_light(geo.v[vi], shade_n, ao[vi] if fa['ao'] else 1.0, n)
                L = cache[key]
                if m == 'cutout':
                    L = L * 2.0
                out = (min(1, c[0] * L.x), min(1, c[1] * L.y), min(1, c[2] * L.z))
            else:
                s = 0.42 + 0.58 * ao[vi] ** 0.9 if fa['ao'] else 1.0
                out = (c[0] * s, c[1] * s, c[2] * s)
            col.data[li].color_srgb = (out[0], out[1], out[2], 1.0)
    mesh.color_attributes.active_color = col
    try:
        mesh.color_attributes.render_color_index = 0
    except Exception:
        pass
    ob = bpy.data.objects.new(o['name'], mesh)
    bpy.context.scene.collection.objects.link(ob)
    for k, v in o['extras'].items():
        ob[k] = v
    return ob


by_name = {o['name']: o for o in OBJECTS}
assert len(by_name) == len(OBJECTS), 'two objects share a name'
for o in OBJECTS:
    m = o.get('matrix')
    if m is None:
        continue
    if o['geo'] is not None:
        o['geo'].v = [m @ p for p in o['geo'].v]
    o['pivot'] = m @ o['pivot']
    for c in OBJECTS:
        if c['parent'] == o['name'] and c.get('matrix') is None:
            if c['geo'] is not None:
                c['geo'].v = [m @ p for p in c['geo'].v]
            c['pivot'] = m @ c['pivot']
            for cc in OBJECTS:
                if cc['parent'] == c['name'] and cc.get('matrix') is None:
                    if cc['geo'] is not None:
                        cc['geo'].v = [m @ p for p in cc['geo'].v]
                    cc['pivot'] = m @ cc['pivot']
    zx = m.to_3x3() @ Vector((0, 0, 1))
    o['extras']['facing'] = [round(zx.x, 4), round(zx.y, 4), round(zx.z, 4)]

STATIC = tree_of([by_name['roof']['geo']])
built = {}
for o in OBJECTS:
    t0 = time.time()
    built[o['name']] = build(o, by_name)
    if time.time() - t0 > 2:
        log(f"  built {o['name']} ({time.time() - t0:.1f}s)")
for o in OBJECTS:
    ob = built[o['name']]
    if o['parent']:
        ob.parent = built[o['parent']]
        ob.location = P(o['pivot'] - by_name[o['parent']]['pivot'])
    else:
        ob.location = P(o['pivot'])

os.makedirs(os.path.dirname(OUT), exist_ok=True)
kw = dict(filepath=OUT, export_format='GLB', export_yup=True, export_apply=False, export_extras=True, export_normals=True, export_texcoords=True, export_materials='EXPORT', export_animations=False, export_cameras=False, export_lights=False)
for extra in (dict(export_vertex_color='ACTIVE', export_all_vertex_colors=False), dict(export_vertex_color='ACTIVE'), dict(export_colors=True), {}):
    try:
        bpy.ops.export_scene.gltf(**kw, **extra)
        break
    except TypeError as e:
        print('export option not accepted, trying the next set:', e)


def tris(o):
    return sum(len(f) - 2 for f in o['geo'].f) if o['geo'] is not None else 0


total = sum(tris(o) for o in OBJECTS)
log(f'{len(OBJECTS)} objects, {total} triangles -> {OUT} ({os.path.getsize(OUT) / 1024:.0f} KB)')
groups = {}
for o in OBJECTS:
    if o['geo'] is None:
        continue
    root = o
    while root['parent']:
        root = by_name[root['parent']]
    key = root['name'] if root['name'] in ('momo', 'sleeper', 'watcher', 'train') or root['name'].startswith('cat_') else o['name'] if o['name'] in ('roof', 'city', 'sky', 'moon') else 'gear and moving parts'
    groups[key] = groups.get(key, 0) + tris(o)
for k, v in sorted(groups.items(), key=lambda kv: -kv[1]):
    print(f'  {k:<24} {v:6d}')
os.makedirs(os.path.join(ROOT, '.qa', 'model'), exist_ok=True)
with open(os.path.join(ROOT, '.qa', 'model', 'last_build.json'), 'w') as f:
    json.dump({'triangles': total, 'groups': groups, 'objects': {o['name']: {'tris': tris(o), 'parent': o['parent'], 'pivot': [round(x, 3) for x in o['pivot']], 'extras': {k: v for k, v in o['extras'].items()}} for o in OBJECTS}}, f, indent=1, default=str)
