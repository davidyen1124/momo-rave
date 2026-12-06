"""The crowd, the sleeper and the watcher as rigid PS1 pieces, inside Blender (build_rave.py calls these).

A cat posed by poses.py (page units, seat at y 0, facing +z) is cut into a body and a head, each decimated to a few
hundred triangles; every triangle takes one flat colour from the cat's own coat (the coat's colours are first boiled
down to a small palette, so patches stay clean). Rigid pieces take the place of what moves: a crowd cat's front legs
are an arm each (hanging -y from the shoulder, a glow stick in the paw) and its tail is a tube; the watcher keeps its
own front legs and gets a tail; the sleeper is a body and a head.

Each function returns [{name, geo, pivot, parent, extras}] in the cat's own space."""
import math
import os
import sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.dirname(HERE))
from kit import Geo, T, RX, ellipsoid, tube, disc, lathe, srgb, TAU  # noqa: E402
from catrig import JI, HEADS, ss  # noqa: E402
import parts  # noqa: E402
from poses import FORE, TAILS  # noqa: E402

STRIPED = ('tabby', 'silver', 'ginger')
EYES = {'gold': 0xe8c040, 'green': 0x9ccc3c, 'blue': 0x63a8e8, 'copper': 0xdc8a36, 'amber': 0xf0a828}
INK = 0x0c0c10


def tris_of(g):
    return sum(len(f) - 2 for f in g.f)


def palette(B, k=4, smooth=0):
    """the coat boiled down to at most k colours (k-means, in sRGB): per-vertex label, and the colours"""
    C = B.colour.copy()
    C[B.inner] = C[~B.inner].mean(0)
    for _ in range(smooth):
        C = B.avg(C)
    rng = np.random.default_rng(3)
    cent = C[rng.choice(len(C), k, replace=False)]
    # start from far-apart colours: the darkest, the lightest, then the most different
    lum = C.mean(1)
    cent = [C[lum.argmin()], C[lum.argmax()]]
    while len(cent) < k:
        d = np.min([np.linalg.norm(C - c, axis=1) for c in cent], axis=0)
        if d.max() < 0.08:
            break
        cent.append(C[d.argmax()])
    cent = np.array(cent)
    for _ in range(20):
        lab = np.argmin(((C[:, None] - cent[None]) ** 2).sum(2), 1)
        for j in range(len(cent)):
            if (lab == j).any():
                cent[j] = C[lab == j].mean(0)
    # drop clusters that are nearly empty
    keep = [j for j in range(len(cent)) if (lab == j).mean() > 0.01]
    cent = cent[keep]
    lab = np.argmin(((C[:, None] - cent[None]) ** 2).sum(2), 1)
    return lab, cent


class Painter:
    """flat colours for low-poly triangles: the palette colour most of a triangle's points fall nearest to"""

    def __init__(self, P, lab, cent, mask=None):
        idx = np.arange(len(P)) if mask is None else np.nonzero(mask)[0]
        self.kd = KDTree(len(idx))
        for k, i in enumerate(idx):
            self.kd.insert(Vector(P[i]), k)
        self.kd.balance()
        self.idx, self.lab, self.cent = idx, lab, cent

    def label(self, p):
        return int(self.lab[self.idx[self.kd.find(Vector(p))[1]]])

    def tri(self, a, b, c):
        c0 = (a + b + c) / 3
        votes = [self.label(c0)] * 2 + [self.label(c0.lerp(p, 0.55)) for p in (a, b, c)]
        lab = max(set(votes), key=votes.count)
        return tuple(float(x) for x in self.cent[lab])


def skin_geo(verts, tris, painter, mat, density=110.0):
    g = Geo()
    g.v = [Vector(v) for v in verts]
    for t in tris:
        a, b, c = (g.v[k] for k in t)
        if len(set(t)) < 3 or (b - a).cross(c - a).length < 1e-10:
            continue
        g.f.append(tuple(t))
        g.fa.append({'mat': mat, 'color': painter.tri(a, b, c), 'smooth': True, 'uv': None, 'density': density, 'ao': True})
    return g


def cut_piece(P, N, F, keepw, sinkw, target, keep_face=None, sink=0.02):
    """the faces where keepw >= 0.5; the band where sinkw rises is pushed under the skin"""
    faces = F[keepw[F].mean(1) >= 0.5]
    s = np.clip((sinkw - 0.2) / 0.3, 0, 1) * sink
    return parts.lowpoly(P - N * s[:, None], faces, target, keep_face)


def face_bits(m, head_geo, eye_col, closed=False, nose_col=None):
    """eyes (an iris with a slit and a glint, or shut) and a nose, laid on the low-poly head"""
    B, r = m.B, m.rig
    bvh = BVHTree.FromPolygons([tuple(v) for v in head_geo.v], [tuple(f) for f in head_geo.f])
    hi = JI['head']
    g = Geo()
    for side, e in ((1, B.eyes[0]), (-1, B.eyes[1])):
        c = Vector(m.head_point(e['c']))
        f = Vector(r.G[hi] @ e['f']).normalized()
        rad = e['r'] * m.headk * m.S
        loc = bvh.ray_cast(c + f * rad * 4, -f, rad * 8)[0]
        at = (loc if loc is not None else c + f * rad) + f * 0.004
        x = Vector((0, 1, 0)).cross(f).normalized()
        y = f.cross(x)
        R = rad * 1.05
        if closed:
            pts = [at + x * (R * math.cos(a)) + y * (R * 0.35 * -math.sin(a)) - y * R * 0.1 for a in (0.2, 0.9, 1.6, 2.3, 2.95)]
            g.add(tube(pts, R * 0.11, 3), 'prop', INK, ao=False)
            continue
        ring = [(math.cos(TAU * i / 7), math.sin(TAU * i / 7)) for i in range(7)]
        g.add(([tuple(at + x * (px * R) + y * (py * R * 0.92)) for px, py in ring], [tuple(range(7))]), 'prop', eye_col, smooth=False, ao=False)
        at2 = at + f * 0.003
        pw = R * 0.32
        g.add(([tuple(at2 + y * (-R * 0.8)), tuple(at2 + x * pw), tuple(at2 + y * (R * 0.8)), tuple(at2 + x * -pw)], [(0, 1, 2, 3)]), 'prop', INK, smooth=False, ao=False)
        at3 = at2 + f * 0.002
        gl = R * 0.22
        g.add(([tuple(at3 + x * (-side * R * 0.35) + y * (R * 0.3)), tuple(at3 + x * (-side * R * 0.35 + gl)), tuple(at3 + x * (-side * R * 0.35) + y * (R * 0.3 + gl * 1.2))], [(0, 1, 2)]), 'prop', 0xffffff, smooth=False, ao=False)
    # the nose: a small triangle, point down
    if nose_col is not None:
        nz = Vector(m.head_point(B.lm['nose']))
        f = Vector(r.G[hi] @ np.array([0, 0, 1.0])).normalized()
        loc = bvh.ray_cast(nz + f * 0.3, -f, 0.6)[0]
        at = (loc if loc is not None else nz) + f * 0.005
        x = Vector((1, 0, 0))
        y = f.cross(x).normalized() * -1
        s = m.S * 0.0075 * m.headk
        g.add(([tuple(at + x * -s + y * (s * 0.35)), tuple(at + x * s + y * (s * 0.35)), tuple(at + y * (-s * 0.75))], [(0, 2, 1)]), 'prop', nose_col, smooth=False, ao=False)
    return g


def coat_setup(m, coat):
    B = m.B
    striped = coat in STRIPED
    lab, cent = palette(B, 3 if striped else 4, smooth=10 if striped else 1)
    return lab, cent, ('tabby' if striped else 'fur')


def nose_colour(cent, lab, B):
    near = np.linalg.norm(B.P - B.lm['nose'], axis=1) < 0.004
    c = cent[np.bincount(lab[near], minlength=len(cent)).argmax()] if near.any() else cent[0]
    return 0x3a2a2c if np.mean(c) < 0.35 else 0xd88890


def crowd_cat(m, prefix, coat, eye='gold', log=print, stick=0.28, body_t=330, head_t=265):
    """a crowd cat: body, head, two arms with glow sticks, a tail. Everything in its own space (seat at the origin)."""
    B, r, P = m.B, m.rig, m.P
    F = B.F[~B.inner[B.F].any(1)]
    N = m.N
    headw = B.wt(*HEADS)
    fore = B.wt(*FORE)
    tail = B.wt(*TAILS)
    lab, cent, mat = coat_setup(m, coat)
    paint = Painter(P, lab, cent)
    out = []

    def obj(name, geo, pivot, parent, **extras):
        out.append({'name': name, 'geo': geo, 'pivot': Vector(pivot), 'parent': parent, 'extras': extras})

    feet = np.clip(B.wt('toeHL', 'toeHR', 'metL', 'metR'), 0, 1) * 0.5
    notbody = np.maximum.reduce([headw, fore, tail])
    v, t = cut_piece(P, N, F, 1 - notbody, np.maximum(fore, headw), body_t, feet, sink=0.025)
    body = skin_geo(v, t, paint, mat)
    seat = Vector((0, 0, float(m.X[JI['pelvis'], 2])))
    obj(prefix + '_body', body, seat, prefix)

    keep_face = np.clip(B.wt('head', 'jaw', 'browL', 'browR', 'lipL', 'lipR'), 0, 1)
    v, t = cut_piece(P, N, F, np.clip(headw / 0.6, 0, 1), np.clip(1 - headw, 0, 1) * 0.0, head_t, keep_face)
    head = skin_geo(v, t, paint, mat)
    head.merge(face_bits(m, head, EYES[eye], nose_col=nose_colour(cent, lab, B)))
    chin = m.head_point(B.lm['chin'])
    neck = Vector((0, float(chin[1]) + 0.01, float(m.X[JI['neck2'], 2])))
    obj(prefix + '_head', head, neck, prefix + '_body')

    # the arms: where the body is widest at shoulder height, a little forward of its middle
    H = float(P[headw > 0.5, 1].max())
    yn = float(m.X[JI['neck1'], 1])
    ysh = yn * 0.84
    bodyv = np.array([tuple(p) for p in body.v])
    band = np.abs(bodyv[:, 1] - ysh) < 0.05 * H
    xmax = bodyv[band, 0].max() if band.any() else 0.25 * H
    zs = bodyv[band & (bodyv[:, 0] > xmax - 0.06 * H), 2]
    zsh = float(np.median(zs)) + 0.02 * H if len(zs) else 0.0
    ra = 0.072 * H * (1.15 if B.kind == 'chonk' else 1.0)
    rp = ra * 1.28
    L = ysh * 0.66
    for side, s in ((1, 'l'), (-1, 'r')):
        S_ = 'L' if side > 0 else 'R'
        mask = B.wt(*FORE[:4] if side > 0 else FORE[4:]) > 0.5
        chain = [m.X[JI[f'hum{S_}']], m.X[JI[f'rad{S_}']], m.X[JI[f'car{S_}']], m.X[JI[f'toeF{S_}']]]
        samp = parts.LimbSampler(P, mask, chain)
        legr = 0.04 * H
        sh = Vector((side * (xmax - 0.25 * ra), ysh, zsh))
        g = Geo()
        prof = [(0, 0.55 * ra), (0.8 * ra, 0.35 * ra), (ra, 0), (0.95 * ra, -0.45 * L), (0.82 * ra, -L + 0.4 * rp)]
        lv, lf = lathe(prof[::-1], 6)
        lv = [Vector(p) for p in lv]
        for fc in lf:
            ctr = sum((lv[k] for k in fc), Vector()) / len(fc)
            tt = min(1, max(0, -ctr.y / L)) * 0.85
            d = (ctr.x, 0, ctr.z)
            k = samp.nearest(tt, d, legr)
            o = len(g.v)
            g.v += [lv[i].copy() for i in fc]
            g.f.append(tuple(range(o, o + len(fc))))
            g.fa.append({'mat': mat, 'color': tuple(float(x) for x in cent[lab[k]]), 'smooth': True, 'uv': None, 'density': 110.0, 'ao': True})
        kp = samp.nearest(0.97, (0, -1, 0.3), legr)
        g.add(ellipsoid(rp, rp * 1.05, rp * 0.95, 6, 3), mat, tuple(float(x) for x in cent[lab[kp]]), m=T(0, -L, 0.15 * rp), density=110.0)
        obj(f'{prefix}_arm_{s}', g, sh, prefix + '_body', kind='arm', length=round(L + rp, 3))
        # the glow stick, held in the paw, carrying on down the line of the arm and a little forward
        st = Geo()
        d = Vector((0, -1, 0.35)).normalized()
        base = Vector((0, -L, 0.15 * rp)) + d * (rp * 0.2)
        st.add(tube([base, base + d * stick], stick * 0.1, 4), 'glow', 0xffffff, ao=False)
        # the handle, a little thicker, in the paw
        st.add(tube([base - d * rp * 0.6, base + d * rp * 0.25], stick * 0.13, 4), 'glow', 0x9a9a9a, ao=False)
        obj(f'{prefix}_stick_{s}', st, Vector((0, -L, 0.15 * rp)) + sh, f'{prefix}_arm_{s}', kind='stick')
        # stick geometry was made relative to the shoulder
        for o in out[-2:]:
            o['geo'].v = [p + sh for p in o['geo'].v]

    # the tail: a tube along the posed tail bones
    tw = B.wt(*TAILS) > 0.5
    pts = [m.X[JI[n]] for n in TAILS] + [m.page(r.tip('tail7')[None], np.zeros(1))[0]]
    pts = [Vector(p) for p in pts]
    pick = [pts[0], pts[2], pts[4], pts[6], pts[7]]
    rad0 = float(np.median(np.linalg.norm(P[tw & (B.wt('tail1', 'tail2') > 0.5)] - np.array(pts[1]), axis=1)))
    rad0 = min(max(rad0, 0.035 * H), 0.075 * H)
    tg = Geo()
    kd_mask = tw
    tp = Painter(P, lab, cent, kd_mask)
    tv, tf = tube(pick, lambda u: rad0 * (1 - 0.45 * u), 5, caps=True)
    tv = [Vector(p) for p in tv]
    tg.v = tv
    for fc in tf:
        ctr = sum((tv[k] for k in fc), Vector()) / len(fc)
        tg.f.append(tuple(fc))
        tg.fa.append({'mat': mat, 'color': tuple(float(x) for x in cent[tp.label(ctr)]), 'smooth': True, 'uv': None, 'density': 110.0, 'ao': True})
    obj(prefix + '_tail', tg, pick[0], prefix + '_body', kind='tail')
    log(f'    {prefix} {B.kind}/{coat}: ' + ', '.join(f"{o['name'].split('_', 2)[-1]} {tris_of(o['geo'])}" for o in out) + f' = {sum(tris_of(o["geo"]) for o in out)}')
    return out


def sleeper(m, log=print, coat='ginger'):
    B, r, P = m.B, m.rig, m.P
    F = B.F[~B.inner[B.F].any(1)]
    N = m.N
    headw = B.wt(*HEADS)
    lab, cent, mat = coat_setup(m, coat)
    paint = Painter(P, lab, cent)
    out = []
    v, t = cut_piece(P, N, F, 1 - headw, headw, 380, None, sink=0.02)
    body = skin_geo(v, t, paint, mat)
    out.append({'name': 'sleeper_body', 'geo': body, 'pivot': Vector((0, 0, 0)), 'parent': 'sleeper', 'extras': {}})
    keep_face = np.clip(B.wt('head', 'jaw', 'browL', 'browR', 'lipL', 'lipR'), 0, 1)
    v, t = cut_piece(P, N, F, np.clip(headw / 0.6, 0, 1), np.zeros(len(P)), 250, keep_face)
    head = skin_geo(v, t, paint, mat)
    head.merge(face_bits(m, head, None, closed=True, nose_col=nose_colour(cent, lab, B)))
    chin = m.head_point(B.lm['chin'])
    neck = Vector(m.X[JI['neck2']])
    out.append({'name': 'sleeper_head', 'geo': head, 'pivot': neck, 'parent': 'sleeper_body', 'extras': {'kind': 'head'}})
    log(f'    sleeper: body {tris_of(body)}, head {tris_of(head)}')
    return out


def watcher(m, log=print, coat='black'):
    B, r, P = m.B, m.rig, m.P
    F = B.F[~B.inner[B.F].any(1)]
    N = m.N
    headw = B.wt(*HEADS)
    tail = B.wt(*TAILS)
    lab, cent, mat = coat_setup(m, coat)
    paint = Painter(P, lab, cent)
    out = []
    feet = np.clip(B.wt('toeHL', 'toeHR', 'toeFL', 'toeFR', 'carL', 'carR'), 0, 1) * 0.5
    v, t = cut_piece(P, N, F, 1 - np.maximum(headw, tail), np.maximum(headw, tail), 400, feet, sink=0.02)
    body = skin_geo(v, t, paint, mat)
    out.append({'name': 'watcher_body', 'geo': body, 'pivot': Vector((0, 0, float(m.X[JI['pelvis'], 2]))), 'parent': 'watcher', 'extras': {}})
    keep_face = np.clip(B.wt('head', 'jaw', 'browL', 'browR', 'lipL', 'lipR'), 0, 1)
    v, t = cut_piece(P, N, F, np.clip(headw / 0.6, 0, 1), np.zeros(len(P)), 240, keep_face)
    head = skin_geo(v, t, paint, mat)
    head.merge(face_bits(m, head, EYES['gold'], nose_col=nose_colour(cent, lab, B)))
    out.append({'name': 'watcher_head', 'geo': head, 'pivot': Vector(m.X[JI['neck2']]), 'parent': 'watcher_body', 'extras': {'kind': 'head'}})
    pts = [Vector(m.X[JI[n]]) for n in TAILS] + [Vector(m.page(r.tip('tail7')[None], np.zeros(1))[0])]
    pick = [pts[0], pts[2], pts[4], pts[6], pts[7]]
    H = float(P[headw > 0.5, 1].max())
    tg = Geo()
    tg.add(tube(pick, lambda u: 0.05 * H * (1 - 0.4 * u), 5), mat, tuple(float(x) for x in cent[np.bincount(lab[tail > 0.5]).argmax()]), density=110.0)
    out.append({'name': 'watcher_tail', 'geo': tg, 'pivot': pick[0], 'parent': 'watcher_body', 'extras': {'kind': 'tail'}})
    log(f'    watcher: body {tris_of(body)}, head {tris_of(head)}, tail {tris_of(tg)}')
    return out
