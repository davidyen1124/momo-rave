"""Momo the DJ as rigid PS1 pieces, built inside Blender (build_rave.py calls build()).

His skin is posed by djpose.py (page units, in the `momo` group's own space: he faces +z, his left is +x, he stands
on the stage at y FLOOR) and cut into body, head, ears and hind legs (the legs stay planted while the body grooves); his front legs and tail are cut away and replaced by rigid
pieces the page moves: three tail pieces, and for each front leg an upper leg, a forearm and a paw that hang down
(-y) from their joints, the way the tomb's DJ's arms did, so src/dj/puppet.js stands them up with two-bone reach.

He is built and cut the way the crowd cats are (cats/crowd.py): the crowd's cartoon build, a few hundred triangles a
piece, thin front legs with round paws; only bigger, and standing. (David, 2026-12-06: "can you just make it look like
the crowd cat?")

His look (David's brief, kept exact): white; black patches on his LEFT shoulder and LEFT hip; a dark cap heavier over
his RIGHT ear; black tail; yellow-green eyes; pink nose with a black smudge; navy collar with a gold bell. DJ
headphones. The coat is Momo's own per-vertex colours (Zoomies' cat.bin), cut sharp along its patch edges."""
import math
import os
import sys
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'cats'))
from kit import Geo, T, RX, RY, RZ, S as SC, lathe, ellipsoid, cyl, disc, tube, box, ring, srgb, TAU  # noqa: E402
import djpose as DP  # noqa: E402
from catrig import JI, ss, unit  # noqa: E402
import parts  # noqa: E402

WHITE = 0xf2eee7
DARK = 0x2e2f36
PINK = 0xe7a0a3
NAVY = 0x1d2a4e
GOLD = 0xd9a441
GOLD_DARK = 0xa8782a
INK = 0x121218
PHONE = 0x1b1c22
PHONE_PLATE = 0xff3d9a
CUSHION = 0x2a2b33
ARM = {'upper': 0.6, 'fore': 0.6}   # long enough to reach over the decks (puppet.js); thin, as a crowd cat's are
ARM_R = 0.1                          # the upper leg's radius at the shoulder; the foreleg's is 0.085
FUR_DENSITY = 110.0


def basis(x, y, z):
    return Matrix(((x.x, y.x, z.x, 0), (x.y, y.y, z.y, 0), (x.z, y.z, z.z, 0), (0, 0, 0, 1)))


def frame(origin, normal, up=Vector((0, 1, 0))):
    """4x4 at `origin` with local +Z along `normal` and +Y as upright as it allows"""
    n = Vector(normal).normalized()
    x = Vector(up).cross(n)
    if x.length < 1e-6:
        x = Vector((1, 0, 0))
    x.normalize()
    y = n.cross(x)
    return Matrix.Translation(Vector(origin)) @ basis(x, y, n)


def momo_fields(B):
    """dark fur and pink skin as two smooth fields on the skin (MomoPrime's momo/body.py, unchanged in spirit)"""
    col = B.colour.copy()
    col[B.inner] = (0.93, 0.92, 0.9)
    lum = col.mean(1)
    dark = np.clip((0.52 - lum) / 0.16 + 0.5, 0, 1)
    warm = col[:, 0] - col[:, 2]
    pink = np.clip((warm - 0.075) / 0.06 + 0.5, 0, 1) * (lum > 0.42)
    P0 = B.P
    nose = np.linalg.norm((P0 - B.lm['nose']) / np.array([1.0, 1.15, 1.0]), axis=1)
    ears = B.wt('earL1', 'earL2', 'earR1', 'earR2')
    # pads on his hind feet only: his front legs are rigid pieces with beans of their own, and the skin where his own
    # front paws hung would otherwise leave pink down his sides
    pads = B.wt('toeHL', 'toeHR', 'metL', 'metR') * (B.N[:, 1] < -0.55)
    pink = pink * np.clip(np.maximum.reduce([1 - ss(0.0055, 0.0075, nose), ss(0.3, 0.6, ears), ss(0.3, 0.6, pads)]), 0, 1)
    # the black smudge on the lower half of his nose
    smudge = (nose < 0.0068) & (P0[:, 1] < B.lm['nose'][1] - 0.0012)
    dark = np.where(smudge, 1.0, dark)
    headw = B.wt('head', 'jaw', 'browL', 'browR', 'lipL', 'lipR', 'earL1', 'earL2', 'earR1', 'earR2')
    # the cap is heavier over his right ear, his right eye inside it
    eR = B.eyes[1]
    c = eR['c'] + np.array([-0.55, 0.85, -0.6]) * eR['r']
    d = np.linalg.norm((P0 - c) / (np.array([2.2, 1.9, 2.4]) * eR['r']), axis=1)
    dark = np.maximum(dark, (1 - ss(0.75, 1.05, d)) * (headw > .5))
    eL = B.eyes[0]
    cL = eL['c'] + np.array([0.9, 0.6, -0.9]) * eL['r']
    dL = np.linalg.norm((P0 - cL) / (np.array([1.3, 1.0, 1.5]) * eL['r']), axis=1)
    dark = np.minimum(dark, 0.2 + 0.8 * ss(0.8, 1.1, dL))
    for _ in range(2):
        dark = B.avg(dark)
        pink = B.avg(pink)
    return dark, pink


def build(log=print):
    """returns [{name, geo, pivot, parent, extras}] in the momo group's space (the caller places the group)"""
    m = DP.Momo()
    B, r = m.B, m.rig
    # the headphones, the bell and the drawn mouth were made for his old head: they go with its size
    K = DP.HEAD * m.S / (1.55 * 5.0)
    P = m.P.copy()
    F = B.F[~B.inner[B.F].any(1)]          # the mouth lining goes: his mouth is shut
    wt = B.wt
    dark, pink = momo_fields(B)

    # eyes: where they are, and the eyeball under each lid flattened into a shallow mound for the eye disc to sit on
    eyes = []
    hi = JI['head']
    for e in B.eyes:
        c = m.head_point(e['c'])
        f = unit(r.G[hi] @ e['f'])
        rad = e['r'] * DP.HEAD * m.S
        d = P - c
        dist = np.linalg.norm(d, axis=1)
        h = d @ f
        lid = rad * 0.5
        w = (1 - ss(1.05 * rad, 1.6 * rad, dist)) * (h > lid)
        P -= np.outer(w * (h - lid), f)
        eyes.append(dict(c=Vector(c), f=Vector(f), r=rad, lid=Vector(c + f * lid)))
    N = B.vnormals(P)
    skin = parts.Skin(P, F, {'dark': dark, 'pink': pink})

    def colour(p):
        if skin.at(p, 'dark') >= 0.5:
            return srgb(DARK)
        if skin.at(p, 'pink') >= 0.5:
            return srgb(PINK)
        return srgb(WHITE)

    def fur_geo(verts, tris, cols):
        g = Geo()
        g.v = [Vector(v) for v in verts]
        for t, c in zip(tris, cols):
            if len(set(t)) < 3 or (g.v[t[1]] - g.v[t[0]]).cross(g.v[t[2]] - g.v[t[0]]).length < 1e-10:
                continue
            g.f.append(tuple(t))
            g.fa.append({'mat': 'fur', 'color': c, 'smooth': True, 'uv': None, 'density': FUR_DENSITY, 'ao': True})
        return g

    headw = wt(*DP.HEADW)
    earL = wt('earL1', 'earL2')
    earR = wt('earR1', 'earR2')
    ears = earL + earR
    fore = wt('humL', 'radL', 'carL', 'toeFL', 'humR', 'radR', 'carR', 'toeFR')
    tail = wt(*[f'tail{i}' for i in range(1, 8)])
    keep_face = np.clip(wt('head', 'jaw', 'browL', 'browR', 'lipL', 'lipR') + ears, 0, 1)
    keep_face = np.maximum(keep_face, 0.4 * wt('toeHL', 'toeHR', 'metL', 'metR'))

    out = []

    def obj(name, geo, pivot, parent=None, **extras):
        out.append({'name': name, 'geo': geo, 'pivot': Vector(pivot), 'parent': parent, 'extras': extras})

    def tri_count(g):
        return sum(len(f) - 2 for f in g.f)

    hind = {'l': wt('femL', 'tibL', 'metL', 'toeHL'), 'r': wt('femR', 'tibR', 'metR', 'toeHR')}
    legs = np.maximum(hind['l'], hind['r'])

    # ── the body: trunk and haunches; no head, no legs, no tail ────────────────────────────────────
    notbody = np.maximum.reduce([headw, fore, tail])
    fw = notbody[F].mean(1)
    # it keeps the tops of the thighs, so the legs go up inside it and no gap opens as it bobs and turns
    faces = F[(fw < 0.5) & (legs[F].mean(1) < 0.75)]
    # the edges under the head and round the shoulders tuck in under what covers them
    sink = np.clip((np.maximum(fore, headw) - 0.2) / 0.3, 0, 1) * 0.03
    Q = P - N * sink[:, None]
    v, t = parts.lowpoly(Q, faces, 560, keep_face)
    v, t, c = parts.coat_cut(v, t, skin, ('dark', 'pink'), colour)
    body = fur_geo(v, t, c)
    log(f'    momo body {tri_count(body)} tris')

    # where the front legs hang from, found as a crowd cat's are: where the body is widest at shoulder height, a
    # little forward of its middle, the top of the leg sunk a quarter of its width into it
    H = DP.CROWN - DP.SEAT
    ysh = DP.SEAT + 0.84 * (float(m.X[JI['neck1'], 1]) - DP.SEAT)
    bodyv = np.array([tuple(p) for p in body.v])
    band = np.abs(bodyv[:, 1] - ysh) < 0.05 * H
    xmax = float(np.abs(bodyv[band, 0]).max())
    zs = bodyv[band & (np.abs(bodyv[:, 0]) > xmax - 0.06 * H), 2]
    shoulder = (xmax - 0.25 * ARM_R, ysh, float(np.median(zs)) + 0.02 * H)
    log(f'    momo shoulders at x +-{shoulder[0]:.3f}, y {shoulder[1]:.3f}, z {shoulder[2]:.3f}')

    # ── his collar: navy, round his neck under his chin; the bell hangs from its front ─────────────────
    chin = m.head_point(B.lm['chin'])
    neck_c = Vector((0, chin[1] + 0.005, (m.X[JI['neck1'], 2] + m.X[JI['neck2'], 2]) / 2 + 0.02))
    axis = Vector((0, math.cos(math.radians(10)), math.sin(math.radians(10))))
    cx = Vector((1, 0, 0))
    cz = cx.cross(axis).normalized()
    cx = axis.cross(cz).normalized()
    core = F[(np.maximum(fore, tail)[F].mean(1) < 0.3)]
    core_bvh = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(f) for f in core])
    NC = 16
    radii = []
    for i in range(NC):
        a = TAU * i / NC
        d = cx * math.sin(a) + cz * math.cos(a)
        loc = core_bvh.ray_cast(neck_c + d * 3, -d, 6)[0]
        radii.append((loc - neck_c).length if loc is not None else 0.3)
    CW = 0.11 * K

    def collar_pt(a, off=0.0, h=0.0):
        k = (a / TAU) * NC
        i = int(math.floor(k)) % NC
        f = k - math.floor(k)
        rr = radii[i] * (1 - f) + radii[(i + 1) % NC] * f + off
        d = cx * math.sin(a) + cz * math.cos(a)
        return neck_c + d * rr + axis * h

    cv, cf = [], []
    for i in range(NC):
        a = TAU * i / NC
        for off, h in ((-0.01, -CW / 2), (0.05 * K, -CW / 2), (0.05 * K, CW / 2), (-0.01, CW / 2)):
            cv.append(tuple(collar_pt(a, off, h)))
    for i in range(NC):
        j = (i + 1) % NC
        for k in range(4):
            k2 = (k + 1) % 4
            cf.append((i * 4 + k, j * 4 + k, j * 4 + k2, i * 4 + k2))
    body.add((cv, cf), 'fabric', NAVY, density=200.0)
    collar_front = collar_pt(0.0, 0.05 * K, -CW / 2)
    seat = Vector((0, DP.SEAT, float(m.X[JI['pelvis'], 2])))
    obj('body', body, seat, 'momo')

    # ── hind legs: each a rigid piece standing on the stage, pivoting at the floor under its hip, so the page
    #    can shorten it as he dips on the beat and lean it after his hips; its top tucks up inside his haunches
    for side, (s, w) in ((1, ('l', hind['l'])), (-1, ('r', hind['r']))):
        faces = F[(w[F].mean(1) >= 0.4) & (tail[F].mean(1) < 0.5)]
        sink = np.clip((0.75 - w) / 0.3, 0, 1) * 0.035
        Q = P - N * sink[:, None]
        v, t = parts.lowpoly(Q, faces, 110, keep_face)
        v, t, c = parts.coat_cut(v, t, skin, ('dark', 'pink'), colour)
        g = fur_geo(v, t, c)
        hip = m.X[JI['femL' if side > 0 else 'femR']]
        obj(f'leg_{s}', g, (float(hip[0]), DP.FLOOR, float(hip[2])), 'momo', kind='leg', hip=DP.SEAT - DP.FLOOR)
        log(f'    momo leg_{s} {tri_count(g)} tris, hip at x {hip[0]:.3f} z {hip[2]:.3f}')

    # ── the bell, hanging from the front of his collar: it swings about the ring it hangs from ─────────
    bell = Geo()
    ring_at = collar_front + Vector((0, -0.005, 0.02))
    bc = ring_at + Vector((0, -0.09, 0.01)) * K
    bs = T(*bc) @ SC(K, K, K)
    bell.add(ellipsoid(0.085, 0.08, 0.085, 7, 4), 'metal', GOLD, m=bs)
    bell.add(ring(0.086, 8, 0.009, 3, plane='xz'), 'metal', GOLD_DARK, m=bs @ T(0, 0.006, 0))
    bell.add(ring(0.026, 6, 0.008, 3, plane='yz'), 'metal', GOLD_DARK, m=T(*(ring_at + Vector((0, -0.01, 0)) * K)) @ SC(K, K, K))
    bell.add(disc(0.018, 6), 'plastic', 0x2a1d0c, smooth=False, m=frame(bc + Vector((0, -0.025, 0.08)) * K, Vector((0, -0.3, 1))) @ SC(K, K, K), ao=False)
    bell.add(box(0.012, 0.05, 0.006), 'plastic', 0x2a1d0c, smooth=False, m=bs @ RX(0.62) @ T(0, 0, 0.083) @ T(0, -0.026, 0), ao=False)
    obj('bell', bell, ring_at, 'body', kind='bell')

    # ── the head (no ears): it nods and turns about his neck, under the collar ─────────────────────────
    hsel = np.clip(headw - ears * 0.0, 0, 1)
    fwh = hsel[F].mean(1)
    few = ears[F].mean(1)
    faces = F[(fwh >= 0.3) & (few < 0.6)]
    sink = np.clip((0.6 - headw) / 0.3, 0, 1) * 0.04 + np.clip((ears - 0.25) / 0.3, 0, 1) * 0.03
    Q = P - N * sink[:, None]
    v, t = parts.lowpoly(Q, faces, 620, keep_face)
    v, t, c = parts.coat_cut(v, t, skin, ('dark', 'pink'), colour)
    head = fur_geo(v, t, c)
    neck_pivot = Vector((0, chin[1] + 0.02, float(m.X[JI['neck2'], 2])))

    # the closed mouth: the usual cat ω under the nose, drawn in dark line on the muzzle
    nose = Vector(m.head_point(B.lm['nose']))
    hf = Vector(unit(r.G[hi] @ np.array([0, 0, 1.0])))
    head_bvh = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(f) for f in F[(headw[F].mean(1) > 0.5)]])

    def on_face(x, dy):
        x, dy = x * K, dy * K
        o = nose + Vector((x, dy, 0)) + hf * 0.5
        loc, nrm, _, _ = head_bvh.ray_cast(o, -hf, 1.0)
        return (loc + nrm * 0.006) if loc is not None else nose + Vector((x, dy, 0))
    w_ = 0.055
    om = [on_face(x, dy) for x, dy in ((0, -0.03), (0, -0.05), (0.012, -0.068), (0.03, -0.072), (0.047, -0.062), (0.055, -0.05))]
    om_r = [on_face(-x, dy) for x, dy in ((0.012, -0.068), (0.03, -0.072), (0.047, -0.062), (0.055, -0.05))]
    head.add(tube(om, 0.0075 * K, 3), 'plastic', INK, ao=False)
    head.add(tube([om[1]] + om_r, 0.0075 * K, 3), 'plastic', INK, ao=False)
    mouth_c = on_face(0, -0.085)
    log(f'    momo head {tri_count(head)} tris; neck pivot {tuple(round(x, 3) for x in neck_pivot)}')
    obj('head', head, neck_pivot, 'body')

    # the open mouth of a meow: hidden until he meows (the page shows it)
    mo = Geo()
    mf = frame(mouth_c + hf * 0.004, hf) @ SC(K, K, K)
    pts = [(math.cos(TAU * i / 10) * 0.07, math.sin(TAU * i / 10) * 0.058 - (0.012 if math.sin(TAU * i / 10) < 0 else 0)) for i in range(10)]
    mo.add(([(x, y, 0) for x, y in pts], [tuple(range(10))]), 'plastic', 0x5a1420, smooth=False, m=mf, ao=False)
    mo.add(disc(0.042, 8, rz=0.028), 'plastic', 0xe8788a, smooth=False, m=mf @ T(0, -0.03, 0.006), ao=False)
    mo.add(([(-0.03, 0.04, 0.007), (0.03, 0.04, 0.007), (0.024, 0.026, 0.007), (-0.024, 0.026, 0.007)], [(0, 3, 2, 1)]), 'plastic', 0xf4f0ea, smooth=False, m=mf, ao=False)
    obj('mouth', mo, mouth_c, 'head', kind='mouth', hidden=True)

    # ── ears: each its own piece, pivoting at its base so it can twitch ──────────────────────────────
    for name, ew, joint in (('ear_l', earL, 'earL1'), ('ear_r', earR, 'earR1')):
        faces = F[ew[F].mean(1) >= 0.4]
        sink = np.clip((0.65 - ew) / 0.25, 0, 1) * 0.03
        Q = P - N * sink[:, None]
        v, t = parts.lowpoly(Q, faces, 50)
        v, t, c = parts.coat_cut(v, t, skin, ('dark', 'pink'), colour)
        g = fur_geo(v, t, c)
        obj(name, g, m.X[JI[joint]], 'head', kind='ear')

    # ── eyes: a yellow-green iris on each flattened lid; the pupil a child the page widens on a drop ─────
    from_atlas = DP_ATLAS['iris']
    for name, side, e in (('eye_l', 1, eyes[0]), ('eye_r', -1, eyes[1])):
        g = Geo()
        f = e['f']
        x = Vector((0, 1, 0)).cross(f).normalized()
        y = f.cross(x)
        R = e['r'] * 1.02
        pts = []
        for i in range(12):
            a = TAU * i / 12
            px, py = math.cos(a), math.sin(a)
            py *= 0.86 if py > 0 else 0.9
            if py > 0:
                py *= 0.88 + 0.12 * (1 - abs(px))
            py += 0.08 * px * side
            pts.append((px * R, py * R))
        ctr = e['lid'] + f * 0.012
        mm = Matrix.Translation(ctr) @ basis(x, y, f)
        (u0, v0), (u1, _), (_, v1), _ = from_atlas
        verts = [tuple(mm @ Vector((px, py, 0))) for px, py in pts]
        uv = [[(u0 + (u1 - u0) * (0.5 + 0.5 * px / R), v0 + (v1 - v0) * (0.5 + 0.5 * py / R)) for px, py in pts]]
        g.add((verts, [tuple(range(12))], uv), 'prop', 0xffffff, smooth=False, ao=False)
        # a dark rim round the eye, the line of the lids
        rim = [mm @ Vector((px * 1.08, py * 1.08, -0.004)) for px, py in pts]
        g.add(tube(rim, 0.009, 3, closed=True), 'plastic', INK, ao=False)
        # the highlight, in front of the pupil so a wider pupil does not stretch it
        g.add(disc(R * 0.2, 6), 'prop', 0xffffff, smooth=False, m=mm @ T(-side * R * 0.32, R * 0.36, 0.014), ao=False)
        obj(name, g, ctr, 'head', kind='eye')
        pg = Geo()
        lens = [(math.sin(TAU * i / 12) * R * 0.17 * (1 - abs(math.cos(TAU * i / 12))) ** 0.6, math.cos(TAU * i / 12) * R * 0.78) for i in range(12)]
        lens.reverse()  # counter-clockwise from the front, like the iris, or the page culls it as a back face
        pg.add(([tuple(mm @ Vector((px, py, 0.007))) for px, py in lens], [tuple(range(12))]), 'prop', 0x0a0a0e, smooth=False, ao=False)
        obj(name.replace('eye', 'pupil'), pg, ctr + f * 0.007, name, kind='pupil')

    # ── headphones: black DJ cans with pink plates, the band over the back of his crown behind his ears ──
    eye_y = (eyes[0]['c'].y + eyes[1]['c'].y) / 2
    eye_z = (eyes[0]['c'].z + eyes[1]['c'].z) / 2
    cup_y, cup_z = eye_y + 0.02 * K, eye_z - 0.3 * K
    full = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(f) for f in F[(headw[F].mean(1) > 0.3)]])
    ph = Geo()
    cups = {}
    for side in (1, -1):
        loc = full.ray_cast(Vector((side * 3, cup_y, cup_z)), Vector((-side, 0, 0)), 6)[0]
        base = Vector((loc.x + side * 0.015, cup_y, cup_z)) if loc is not None else Vector((side * 0.42 * K, cup_y, cup_z))
        mm = T(*base) @ RZ(side * -math.pi / 2) @ SC(K, K, K)     # local +Y away from his head
        ph.add(cyl(0.155, 0.155, 0.06, 10), 'leather', CUSHION, m=mm @ T(0, 0.03, 0))
        ph.add(cyl(0.165, 0.165, 0.075, 10), 'plastic', PHONE, m=mm @ T(0, 0.095, 0))
        ph.add(cyl(0.165, 0.13, 0.03, 10), 'plastic', PHONE, m=mm @ T(0, 0.147, 0))
        ph.add(disc(0.11, 10), 'plastic', PHONE_PLATE, smooth=False, m=mm @ T(0, 0.163, 0) @ RX(-math.pi / 2), ao=False)
        ph.add(disc(0.04, 6), 'plastic', 0xf4f0ea, smooth=False, m=mm @ T(0, 0.165, 0) @ RX(-math.pi / 2), ao=False)
        ph.add(box(0.045, 0.16, 0.07), 'plastic', PHONE, smooth=False, m=T(base.x + side * 0.1 * K, base.y + 0.17 * K, base.z) @ SC(K, K, K))
        cups[side] = base
    xs = max(abs(cups[1].x), abs(cups[-1].x)) + 0.1 * K
    crown = P[(wt('head', 'browL', 'browR') > 0.5) & (np.abs(P[:, 0]) < 0.05), 1].max()
    back_z = cup_z - 0.06 * K
    top_y = crown + 0.02
    pts = []
    for i in range(17):
        tt = math.pi * i / 16
        c_, s_ = math.cos(tt), max(0.0, math.sin(tt))
        pts.append(Vector((math.copysign(abs(c_) ** 0.75, c_) * xs, cup_y + 0.23 * K + s_ ** 0.5 * (top_y - cup_y - 0.23 * K), cup_z + (back_z - cup_z) * s_)))
    lean = Vector((0, 0.3, -1)).normalized()
    ph.add(tube(pts, 0.026 * K, 4, up=Vector((0, 0, 1)), scale=(2.4, 1)), 'plastic', PHONE)
    ctr_ = Vector((0, cup_y + 0.23 * K, cup_z))
    ph.add(tube([ctr_ + (p - ctr_) * 0.955 for p in pts[5:12]], 0.024 * K, 4, up=Vector((0, 0, 1)), scale=(2.0, 1)), 'leather', PHONE_PLATE)
    obj('phones', ph, Vector((0, cup_y, cup_z)), 'head', kind='phones')
    log(f'    headphones {tri_count(ph)} tris, cups at x +-{abs(cups[1].x):.3f}, band top {top_y:.3f}')

    # ── the tail: three rigid pieces, chained, black, curling up behind him ──────────────────────────
    root = Vector(m.X[JI['tail1']])
    path = [root, root + Vector((-0.04, -0.06, -0.32)), root + Vector((-0.1, 0.05, -0.62)), root + Vector((-0.14, 0.42, -0.78)), root + Vector((-0.1, 0.72, -0.66))]
    radius = [0.085, 0.078, 0.07, 0.058, 0.045]
    chain_ = [(0, 2), (2, 3), (3, 4)]
    tail_col = srgb(DARK)
    prev = 'body'
    for k, (a, b) in enumerate(chain_):
        g = Geo()
        pts = [path[i] for i in range(a, b + 1)]
        if len(pts) == 2:
            pts = [pts[0], pts[0].lerp(pts[1], 0.5), pts[1]]
        rr = lambda u, a=a, b=b: radius[a] + (radius[b] - radius[a]) * u  # noqa: E731
        g.add(tube(pts, rr, 6, caps=False), 'fur', tail_col, density=FUR_DENSITY)
        g.add(ellipsoid(radius[a], radius[a], radius[a], 6, 4), 'fur', tail_col, m=T(*pts[0]), density=FUR_DENSITY)
        if k == len(chain_) - 1:
            g.add(ellipsoid(radius[b], radius[b] * 1.3, radius[b], 6, 4), 'fur', tail_col, m=T(*pts[-1]), density=FUR_DENSITY)
        obj(f'tail_{k + 1}', g, pts[0], prev, kind='tail')
        prev = f'tail_{k + 1}'

    # ── front legs: rigid PS1 pieces, hanging down from their joints, coloured from his own legs ─────
    for side, s in ((1, 'l'), (-1, 'r')):
        S_ = 'L' if side > 0 else 'R'
        sh = Vector((side * shoulder[0], shoulder[1], shoulder[2]))
        legmask = wt(f'hum{S_}', f'rad{S_}', f'car{S_}', f'toeF{S_}') > 0.5
        chain = [m.X[JI[f'hum{S_}']], m.X[JI[f'rad{S_}']], m.X[JI[f'car{S_}']], m.X[JI[f'toeF{S_}']]]
        legr = float(np.median(np.linalg.norm(P[legmask] - np.array(chain[1]), axis=1))) * 0.5
        sampler = parts.LimbSampler(P, legmask, chain)

        def leg_colour(t, d, sampler=sampler, legr=legr):
            k = sampler.nearest(t, d, legr)
            if dark[k] >= 0.5:
                return srgb(DARK)
            return srgb(WHITE)

        def limb(profile, t0, t1, shoulder_patch=False):
            v, f, meta = parts.lathe_profile(profile, 6)
            g = Geo()
            g.v = [Vector(p) for p in v]
            for face in f:
                tt = sum(meta[i][0] for i in face) / len(face)
                angs = [meta[i][1] for i in face if meta[i][1] is not None]
                a = math.atan2(sum(math.sin(q) for q in angs), sum(math.cos(q) for q in angs)) if angs else 0
                d = (math.sin(a), 0, math.cos(a))
                col = leg_colour(t0 + (t1 - t0) * tt, d)
                # his left shoulder's black patch runs on down the top of his left upper leg, outside and behind
                if shoulder_patch and tt < 0.42 + 0.12 * math.sin(a * 3) and (math.sin(a) > -0.1 or math.cos(a) < -0.3):
                    col = srgb(DARK)
                g.f.append(tuple(face))
                g.fa.append({'mat': 'fur', 'color': col, 'smooth': True, 'uv': None, 'density': FUR_DENSITY, 'ao': True})
            return g

        L = ARM['upper']
        ra = ARM_R
        up = limb([(0, 0.55 * ra), (0.8 * ra, 0.35 * ra), (ra, 0), (0.95 * ra, -0.45 * L), (0.86 * ra, -L + 0.04), (0.55 * ra, -L - 0.05), (0, -L - 0.07)], 0.0, 0.5, shoulder_patch=(side > 0))
        up.v = [p + sh for p in up.v]   # built round its joint; the pieces are kept where they hang
        obj(f'arm_{s}_upper', up, sh, 'momo', kind='bone', length=L, shoulder=[sh.x, sh.y, sh.z])
        Lf = ARM['fore']
        fo = limb([(0, 0.07), (0.07, 0.05), (0.085, 0.0), (0.082, -0.3), (0.075, -Lf + 0.04), (0.05, -Lf - 0.02), (0, -Lf - 0.05)], 0.5, 0.85)
        fo.v = [p + sh - Vector((0, L, 0)) for p in fo.v]
        obj(f'arm_{s}_fore', fo, sh - Vector((0, L, 0)), 'momo', kind='bone', length=Lf)
        # the paw: a round white mitten, toes in front, pink beans underneath (local -z, the palm)
        pw = Geo()
        wcol = srgb(WHITE)
        pw.add(ellipsoid(0.125, 0.15, 0.112, 7, 5), 'fur', wcol, m=T(0, -0.115, 0.0), density=FUR_DENSITY)
        for k, dx in enumerate((-0.07, -0.024, 0.024, 0.07)):
            pw.add(ellipsoid(0.04, 0.045, 0.04, 5, 3), 'fur', wcol, m=T(dx, -0.235 + 0.012 * (k in (1, 2)), 0.045), density=FUR_DENSITY)
            # a bean sits on the mitten's palm, not in the air behind it
            by = -0.215 + 0.01 * (k in (1, 2))
            bz = -0.112 * math.sqrt(max(0.05, 1 - (dx * 0.95 / 0.125) ** 2 - ((by + 0.115) / 0.15) ** 2)) - 0.003
            pw.add(ellipsoid(0.028, 0.032, 0.012, 6, 3), 'skin', srgb(PINK), m=T(dx * 0.95, by, bz), ao=False)
        pw.add(ellipsoid(0.06, 0.05, 0.014, 7, 3), 'skin', srgb(PINK), m=T(0, -0.13, -0.112), ao=False)
        pw.v = [p + sh - Vector((0, L + Lf, 0)) for p in pw.v]
        obj(f'hand_{s}', pw, sh - Vector((0, L + Lf, 0)), 'momo', kind='hand', reach=0.2)

    total = sum(tri_count(o['geo']) for o in out)
    log(f'    momo: {len(out)} pieces, {total} triangles')
    return out, dict(seat=seat, neck=neck_pivot, eyes=eyes, crown=crown, momo=m)


DP_ATLAS = {}
