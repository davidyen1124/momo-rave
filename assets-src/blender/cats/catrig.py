"""Cats posed on their own skeletons: forward kinematics on the 44-joint rig of Belly Rub's cat body, then linear-blend
skinning with its own 8 weights (MomoPrime's momo/pose.py, generalised to every Zoomies kind and to the poses this
rooftop needs). Pure numpy: runs in Blender's Python and in a bare python3.

Cat space: metres, x = the cat's left, y up, z = the way it faces. A bone is posed by the direction it should point in
the world (`aim`) or by its world rotation (`set`); everything below it turns along.

    rig = Rig(cat('chonk'))         # a kind (cats/<kind>.npz) on Momo's body, or cat('momo')
    sit_up(rig)                      # the crowd: up on its haunches, front paws free
    P = rig.skin()                   # posed vertices; rig.X the joints
"""
import os
import sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MOMO = os.path.join(os.path.dirname(HERE), 'momo')
sys.path.insert(0, MOMO)
from catbody import Body, NAMES, JI, PAR, ss  # noqa: E402

CHILD = dict(pelvis='spine1', spine1='spine2', spine2='chest', chest='neck1', neck1='neck2', neck2='head',
             humL='radL', radL='carL', carL='toeFL', humR='radR', radR='carR', carR='toeFR',
             femL='tibL', tibL='metL', metL='toeHL', femR='tibR', tibR='metR', metR='toeHR',
             tail1='tail2', tail2='tail3', tail3='tail4', tail4='tail5', tail5='tail6', tail6='tail7',
             earL1='earL2', earR1='earR2')
HEADS = ('head', 'jaw', 'earL1', 'earL2', 'earR1', 'earR2', 'browL', 'browR', 'lipL', 'lipR', 'tongue1', 'tongue2', 'tongue3')
EARS = ('earL1', 'earL2', 'earR1', 'earR2')
TAIL = tuple(f'tail{i}' for i in range(1, 8))
FORE = {'L': ('humL', 'radL', 'carL', 'toeFL'), 'R': ('humR', 'radR', 'carR', 'toeFR')}
KINDS = ('short', 'chonk', 'floof', 'noodle', 'kitten', 'fold')
COATS = ('black', 'calico', 'cream', 'ginger', 'grey', 'points', 'silver', 'tabby', 'tortie', 'tuxedo', 'white')


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def rx(a):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def ry(a):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rz(a):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def between(a, b):
    """smallest rotation taking direction a to direction b"""
    a, b = unit(a), unit(b)
    v = np.cross(a, b)
    c = float(a @ b)
    if np.linalg.norm(v) < 1e-9:
        if c > 0:
            return np.eye(3)
        p = unit(np.cross(a, [1, 0, 0]) if abs(a[0]) < .9 else np.cross(a, [0, 1, 0]))
        return 2 * np.outer(p, p) - np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K * (1 / (1 + c))


def twist(d, deg):
    d = unit(d)
    K = np.array([[0, -d[2], d[1]], [d[2], 0, -d[0]], [-d[1], d[0], 0]])
    a = np.radians(deg)
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def cat(kind='momo', build=0.0, coat=None):
    """Momo's body moved to a Zoomies kind (same vertices, faces, joints and weights), with a coat. kind 'momo' is
    Momo himself, `build` of the way towards chonk (his fuller sitting build in MomoPrime), ears kept his own."""
    B = Body()
    src = 'chonk' if kind == 'momo' else kind
    c = np.load(os.path.join(HERE, f'{src}.npz'))
    t_all = build if kind == 'momo' else 1.0
    ear = ss(.25, .7, B.wt(*EARS))
    t = (t_all + ((0.1 * t_all if kind == 'momo' else 1.0) - t_all) * ear)[:, None]
    B.P = B.P + (c['P'] - B.P) * t
    B.J = B.J + (c['J'] - B.J) * t_all
    for k in ('nose', 'chin', 'tailTip', 'whiskerPad', 'mouthCorner'):
        B.lm[k] = B.lm[k] + (c[k] - B.lm[k]) * t_all
    for k, i in (('earTipL', 0), ('earTipR', 1)):
        B.lm[k] = B.lm[k] + (c['earTips'][i] - B.lm[k]) * (0.1 * t_all if kind == 'momo' else 1.0)
    for i, e in enumerate(B.eyes):
        e['c'] = e['c'] + (c['eyeC'][i] - e['c']) * t_all
        e['f'] = unit(e['f'] + (c['eyeF'][i] - e['f']) * t_all)
        e['r'] = e['r'] + (float(c['eyeR'][0]) - e['r']) * t_all
    if coat and coat != 'momo':
        B.colour = np.frombuffer(open(os.path.join(HERE, 'coats', f'{coat}.bin'), 'rb').read(), dtype=np.uint8).reshape(-1, 3).astype(float) / 255
    B.kind = kind
    B.N = B.vnormals(B.P)
    return B


class Rig:
    def __init__(self, body):
        self.B = body
        self.J = body.J
        n = len(NAMES)
        self.G = np.tile(np.eye(3), (n, 1, 1))  # world rotation of every joint (rest = identity)
        self.K = np.ones(n)                      # stretch along the bone
        self.U = np.ones(n)                      # uniform scale of the bone's flesh (the head)
        self.X = self.J.copy()
        self.root = self.J[JI['pelvis']].copy()

    def bone(self, name):
        c = CHILD.get(name)
        if c:
            return self.J[JI[c]] - self.J[JI[name]]
        if name == 'tail7':
            return self.B.lm['tailTip'] - self.J[JI['tail7']]
        return np.array([0, 0, .01])

    def A(self, i):
        d = unit(self.bone(NAMES[i]))
        return self.G[i] @ (np.eye(3) + (self.K[i] - 1) * np.outer(d, d)) * self.U[i]

    def solve(self):
        for i in range(len(NAMES)):
            p = PAR[i]
            self.X[i] = self.root if p < 0 else self.X[p] + self.A(p) @ (self.J[i] - self.J[p])
        return self

    def below(self, k, i):
        p = PAR[k]
        while p >= 0:
            if p == i:
                return True
            p = PAR[p]
        return False

    def set(self, name, R):
        i = JI[name]
        dR = R @ self.G[i].T
        self.G[i] = R
        for k in range(len(NAMES)):
            if self.below(k, i):
                self.G[k] = dR @ self.G[k]
        return self

    def aim(self, name, direction, roll=0.0):
        R = twist(direction, roll) @ between(self.bone(name), direction)
        return self.set(name, R)

    def tip(self, name):
        self.solve()
        i = JI[name]
        return self.X[i] + self.A(i) @ self.bone(name)

    def skin(self, smooth=12):
        """linear blend, rest to pose, with the 8 weights; the displacement is smoothed where a vertex's bones disagree"""
        B = self.B
        self.solve()
        A = np.stack([self.A(i) for i in range(len(NAMES))])
        W = B.W8 * (B.W8 >= .03)
        W = W / W.sum(1, keepdims=True)
        P = np.zeros_like(B.P)
        for k in range(8):
            j = B.J8[:, k]
            P += W[:, k:k + 1] * (self.X[j] + np.einsum('nij,nj->ni', A[j], B.P - self.J[j]))
        D = P - B.P
        Ab = np.einsum('nk,nkij->nij', W, A[B.J8])
        mix = np.einsum('nk,nk->n', W, np.linalg.norm(A[B.J8] - Ab[:, None], axis=(2, 3)))
        lam = .5 * ss(.05, .5, mix)[:, None]
        for _ in range(smooth):
            D = D + lam * (B.avg(D) - D)
        self.P = B.P + D
        self.Amat = A
        return self.P

    def head_point(self, q):
        """a point of the rest head (an eye, the nose) carried into the pose"""
        hi = JI['head']
        return self.X[hi] + self.A(hi) @ (np.asarray(q) - self.B.J[hi])


def trunk(r, T, pelvis=16, spine=(8, -2, -8), neck=(-14, -4), head=4.0):
    """tip the trunk up from standing by T degrees (90 = upright), the neck curving the head back to level"""
    r.set('pelvis', rx(-T - pelvis))
    r.set('spine1', rx(-T - spine[0]))
    r.set('spine2', rx(-T - spine[1]))
    r.set('chest', rx(-T - spine[2]))
    r.set('neck1', rx(-T - neck[0]))
    r.set('neck2', rx(-T - neck[1]))
    r.set('head', rx(head))


def hang_forelegs(r, out=0.12, fwd=0.12):
    """both front legs straight down the sides of the chest: the skin there is cut away and rigid legs take its place,
    so the body only needs a cat's shoulder"""
    for s, side in ((1, 'L'), (-1, 'R')):
        r.aim(f'hum{side}', (s * out, -1, fwd))
        r.aim(f'rad{side}', (s * out * 0.5, -1, fwd * 0.5))
        r.aim(f'car{side}', (0, -1, 0.1))
        r.aim(f'toeF{side}', (0, -0.6, 1))


def scale_head(r, k, ears=1.0):
    for n in HEADS:
        r.U[JI[n]] = k * (ears if n in EARS else 1)


def tail_path(r, pts):
    """lay the tail along a list of points (cat space), each bone turned from the one before it"""
    r.solve()
    p = r.X[JI['tail1']]
    prev = None
    for n, target in zip(TAIL, pts):
        d = np.asarray(target) - p
        if prev is None:
            r.aim(n, d)
        else:
            Gp = r.G[JI[prev]]
            r.set(n, between(Gp @ r.bone(n), d) @ Gp)
        prev = n
        p = r.tip(n)


def tail_lengths(r):
    return [np.linalg.norm(r.bone(n)) * r.K[JI[n]] for n in TAIL]


def tail_curve(r, start, f):
    """the tail along a curve f(s) (s = distance from the root), from `start`"""
    lens = tail_lengths(r)
    pts = []
    s = 0.0
    for L in lens:
        s += L
        pts.append(f(s))
    tail_path(r, pts)


def floor_feet(r, legs, key, lo, hi, P_fn, mask, steps=18, sign=1):
    """bisect one pose parameter until the masked vertices just touch y = 0"""
    for _ in range(steps):
        k = (lo + hi) / 2
        legs[key] = k
        P = P_fn()
        if (P[mask, 1].min() > 0.002) == (sign > 0):
            hi = k
        else:
            lo = k
    return legs[key]
