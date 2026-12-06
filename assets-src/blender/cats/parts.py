"""Cutting a posed cat into rigid PS1 pieces, inside Blender (needs bpy for the decimator). From MomoPrime's
momo/body.py: each piece is cut out of the 16,928-vertex skin by joint weights with a band of overlap that is sunk
under the neighbouring piece, its holes are filled, and it is decimated (quadric collapse, the face kept finer). The
coat: smooth colour fields on the full skin are sampled on the low mesh, every triangle a field's 0.5 line runs
through is split along that line (so patch edges stay sharp at any polygon count), and each triangle takes one flat
colour. Rigid limbs that replace cut-away legs are lathes coloured by sampling the cat's own leg along its bones."""
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree


def lin2srgb(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, None), 1 / 2.4) - 0.055)


def bary(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d00, d01, d11 = v0.dot(v0), v0.dot(v1), v1.dot(v1)
    d20, d21 = v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01
    if abs(den) < 1e-18:
        return (1.0, 0.0, 0.0)
    v = (d11 * d20 - d01 * d21) / den
    w = (d00 * d21 - d01 * d20) / den
    return (1 - v - w, v, w)


def lowpoly(P, faces, target, keep=None):
    """fill the holes of a piece of skin, then decimate it to about `target` triangles"""
    used = np.unique(faces)
    remap = -np.ones(len(P), int)
    remap[used] = np.arange(len(used))
    bm = bmesh.new()
    vs = [bm.verts.new(tuple(P[i])) for i in used]
    bm.verts.ensure_lookup_table()
    for f in faces:
        try:
            bm.faces.new([vs[remap[k]] for k in f])
        except ValueError:
            pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    edges = [e for e in bm.edges if e.is_boundary]
    if edges:
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new('tmp')
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('tmp', me)
    bpy.context.scene.collection.objects.link(ob)
    mod = ob.modifiers.new('dec', 'DECIMATE')
    mod.decimate_type = 'COLLAPSE'
    mod.use_collapse_triangulate = True
    if keep is not None:
        kd = {tuple(np.round(P[i], 6)): float(keep[i]) for i in used}
        vg = ob.vertex_groups.new(name='keep')
        for v in me.vertices:
            vg.add([v.index], kd.get(tuple(np.round(np.array(v.co), 6)), 0.0), 'REPLACE')
        mod.vertex_group = 'keep'
        mod.vertex_group_factor = 4.0
        mod.invert_vertex_group = True
    lo, hi = 0.0, 1.0
    res = None
    for _ in range(16):
        mod.ratio = (lo + hi) / 2
        dg = bpy.context.evaluated_depsgraph_get()
        em = ob.evaluated_get(dg).to_mesh()
        n = len(em.polygons)
        if res is None or abs(n - target) < abs(res[0] - target):
            res = (n, [tuple(v.co) for v in em.vertices], [tuple(p.vertices) for p in em.polygons])
        ob.evaluated_get(dg).to_mesh_clear()
        if n > target:
            hi = mod.ratio
        else:
            lo = mod.ratio
        if abs(n - target) < max(4, target * 0.01):
            break
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    _, verts, tris = res
    out = []
    for t in tris:
        if len(t) == 3:
            out.append(t)
        else:
            for k in range(1, len(t) - 1):
                out.append((t[0], t[k], t[k + 1]))
    return verts, out


def cut(verts, tris, field, iters=9):
    """split every triangle the field's 0.5 line runs through along that line (edge points shared, the mesh stays closed)"""
    val = [field(v) for v in verts]
    on = {}

    def crossing(a, b):
        key = (min(a, b), max(a, b))
        if key in on:
            return on[key]
        lo, hi = 0.0, 1.0
        sa = val[a] >= 0.5
        for _ in range(iters):
            m = (lo + hi) / 2
            if (field(verts[a].lerp(verts[b], m)) >= 0.5) == sa:
                lo = m
            else:
                hi = m
        t = min(0.94, max(0.06, (lo + hi) / 2))
        verts.append(verts[a].lerp(verts[b], t))
        val.append(0.5)
        on[key] = len(verts) - 1
        return on[key]

    out = []
    for t in tris:
        s = [val[k] >= 0.5 for k in t]
        if s[0] == s[1] == s[2]:
            out.append(t)
            continue
        lone = next(k for k in range(3) if s[k] != s[(k + 1) % 3] and s[k] != s[(k + 2) % 3])
        i0, i1, i2 = t[lone], t[(lone + 1) % 3], t[(lone + 2) % 3]
        a, b = crossing(i0, i1), crossing(i0, i2)
        out += [(i0, a, b), (a, i1, i2), (a, i2, b)]
    return verts, out


class Skin:
    """the posed full-resolution skin (page units) with named scalar fields on it, for sampling at any point"""

    def __init__(self, P, F, fields):
        self.P = np.asarray(P, float)
        self.F = np.asarray(F)
        self.fields = fields      # name -> per-vertex array
        self.bvh = BVHTree.FromPolygons([tuple(p) for p in self.P], [tuple(f) for f in self.F])

    def at(self, p, name):
        loc, _, idx, _ = self.bvh.find_nearest(Vector(p))
        if idx is None:
            return 0.0
        f = self.F[idx]
        a, b, c = (Vector(self.P[k]) for k in f)
        w = bary(loc, a, b, c)
        vals = self.fields[name]
        return float(w[0] * vals[f[0]] + w[1] * vals[f[1]] + w[2] * vals[f[2]])


def piece(P, N, F, w, lo, hi, sink=0.03, target=300, keep=None):
    """the part of the skin where weight w >= lo, the band up to hi sunk under the skin; decimated"""
    fw = w[F].mean(1)
    faces = F[fw >= lo]
    s = np.clip((hi - w) / max(hi - lo, 1e-6), 0, 1)
    Q = P - N * (s * sink)[:, None]
    return lowpoly(Q, faces, target, keep)


def coat_cut(verts, tris, skin, cuts, colour):
    """cut along each named field's 0.5 line, then colour each triangle: colour(centre) -> sRGB tuple"""
    verts = [Vector(v) for v in verts]
    for name in cuts:
        verts, tris = cut(verts, tris, lambda p, n=name: skin.at(p, n))
    cols = []
    for t in tris:
        ctr = (verts[t[0]] + verts[t[1]] + verts[t[2]]) / 3
        cols.append(colour(ctr))
    return verts, tris, cols


def lathe_profile(points, segs):
    """(r, y) from the top down: verts, quads and the (t, angle) of every vertex (t = 0 at the top, 1 at the bottom)"""
    verts, faces, meta = [], [], []
    rows = []
    n = len(points)
    for j, (r, y) in enumerate(points):
        if r < 1e-6:
            rows.append([len(verts)])
            verts.append((0, y, 0))
            meta.append((j / (n - 1), None))
        else:
            row = []
            for i in range(segs):
                a = math.tau * i / segs
                row.append(len(verts))
                verts.append((math.sin(a) * r, y, math.cos(a) * r))
                meta.append((j / (n - 1), a))
            rows.append(row)
    for j in range(n - 1):
        up, dn = rows[j], rows[j + 1]
        for i in range(segs):
            i2 = (i + 1) % segs
            if len(up) == 1:
                faces.append((up[0], dn[i], dn[i2]))
            elif len(dn) == 1:
                faces.append((up[i2], up[i], dn[0]))
            else:
                faces.append((up[i2], up[i], dn[i], dn[i2]))
    return verts, faces, meta


class LimbSampler:
    """colours for a rigid limb from the cat's own leg: a point t of the way down the chain, on the side facing `d`"""

    def __init__(self, P, mask, chain):
        self.P = np.asarray(P, float)
        idx = np.nonzero(mask)[0]
        self.idx = idx
        self.kd = KDTree(len(idx))
        for k, i in enumerate(idx):
            self.kd.insert(Vector(self.P[i]), k)
        self.kd.balance()
        self.chain = [np.asarray(c, float) for c in chain]
        segs = [np.linalg.norm(self.chain[i + 1] - self.chain[i]) for i in range(len(self.chain) - 1)]
        self.cum = np.concatenate([[0], np.cumsum(segs)])

    def point(self, t, d, r):
        s = t * self.cum[-1]
        i = min(int(np.searchsorted(self.cum, s, side='right')) - 1, len(self.chain) - 2)
        i = max(i, 0)
        k = (s - self.cum[i]) / max(self.cum[i + 1] - self.cum[i], 1e-9)
        c = self.chain[i] + (self.chain[i + 1] - self.chain[i]) * k
        return c + np.asarray(d) * r

    def nearest(self, t, d, r):
        p = self.point(t, d, r)
        _, k, _ = self.kd.find(Vector(p))
        return int(self.idx[k])
