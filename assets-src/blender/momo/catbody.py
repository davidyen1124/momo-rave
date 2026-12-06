"""Momo's body (Belly Rub's cat-short.body) as numpy: mesh, 8 joint weights, masks, landmarks, coat colours.
Pure numpy, so it runs both in Blender's Python and in a plain python3.
Copied from ZoomiesOnline/blender/cats/catbody.py; here the body and the coat (coat.bin, Momo's per-vertex sRGB colours
from ZoomiesOnline/public/m/cat.bin) sit next to this file."""
import struct, json, os, numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'cat-short.body')  # from BellyRub/App/Resources/Bodies/
NAMES = ('pelvis spine1 spine2 chest neck1 neck2 head jaw earL1 earL2 earR1 earR2 browL browR lipL lipR scapL humL radL carL toeFL '
         'scapR humR radR carR toeFR femL tibL metL toeHL femR tibR metR toeHR tail1 tail2 tail3 tail4 tail5 tail6 tail7 tongue1 tongue2 tongue3').split()
JI = {n: i for i, n in enumerate(NAMES)}
# the page's rig (src/cat.ts PARENT)
PARENT = dict(pelvis=None, spine1='pelvis', spine2='spine1', chest='spine2', neck1='chest', neck2='neck1', head='neck2', jaw='head',
              earL1='head', earL2='earL1', earR1='head', earR2='earR1', browL='head', browR='head', lipL='head', lipR='head',
              scapL='chest', humL='scapL', radL='humL', carL='radL', toeFL='carL', scapR='chest', humR='scapR', radR='humR', carR='radR', toeFR='carR',
              femL='pelvis', tibL='femL', metL='tibL', toeHL='metL', femR='pelvis', tibR='femR', metR='tibR', toeHR='metR',
              tail1='pelvis', tail2='tail1', tail3='tail2', tail4='tail3', tail5='tail4', tail6='tail5', tail7='tail6',
              tongue1='jaw', tongue2='tongue1', tongue3='tongue2')
PAR = np.array([-1 if PARENT[n] is None else JI[PARENT[n]] for n in NAMES])
# the page's paw-toe grooves (src/cat.ts groove(): centre x, front z per paw, in Momo's rest space)
GROOVES = np.array([[.0305, .0135, .140], [-.0300, .0135, .136], [.0370, .0135, -.094], [-.0430, .0135, -.094]])
GROOVE_JOINT = ['toeFL', 'toeFR', 'toeHL', 'toeHR']
# the page's collar ring (src/cat.ts collar()): torus in neck1's space
COLLAR_POS = np.array([0, .0116, .0265]); COLLAR_TILT = -.686; COLLAR_R = np.array([.0445, .0535])


def ss(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


class Body:
    def __init__(self, src=SRC):
        d = open(src, 'rb').read(); l = struct.unpack('<I', d[4:8])[0]; h = json.loads(d[8:8 + l]); self.h = h
        rec = np.frombuffer(d, dtype=[('p', '<f4', 3), ('n', '<f4', 3), ('f', '<f4', 3), ('j', 'u1', 8), ('w', 'u1', 8), ('m', 'u1', 4), ('c', 'u1', 4)], count=h['verts'], offset=8 + l)
        self.F = np.frombuffer(d, dtype='<u4', offset=8 + l + h['verts'] * 60).reshape(-1, 3).astype(np.int64)
        self.P = rec['p'].astype(float); self.N = rec['n'].astype(float); self.flow = rec['f'].astype(float)
        self.J8 = rec['j'].astype(np.int64); self.W8 = rec['w'].astype(float) / 255; self.W8 /= self.W8.sum(1, keepdims=True)
        self.masks = rec['m'].astype(float) / 255; self.inner = rec['c'][:, 3] >= 128
        self.J = np.array(h['joints'], float)
        self.W = np.zeros((len(self.P), len(NAMES)))
        np.add.at(self.W, (np.repeat(np.arange(len(self.P)), 8), self.J8.ravel()), self.W8.ravel())
        E = np.concatenate([self.F[:, [0, 1]], self.F[:, [1, 2]], self.F[:, [2, 0]]]); E = np.unique(np.sort(E, 1), axis=0); self.E = E
        self.deg = np.bincount(E.ravel(), minlength=len(self.P)).astype(float)
        self.eyes = [dict(c=np.array(e['centre']), r=float(e['radius']), f=np.array(e['forward'])) for e in h['eyes']]
        self.lm = dict(nose=np.array(h['nose']), whiskerPad=np.array(h['whiskerPad']), chin=np.array(h['chin'], float), tailTip=np.array(h['tailTip']),
                       earTipL=np.array(h['earTips'][0]), earTipR=np.array(h['earTips'][1]), mouthCorner=np.array(h['mouthCorner']))
        self._page()

    def _page(self):
        """coat colours (sRGB 0..1), as Zoomies Online's page has them"""
        self.colour = np.frombuffer(open(os.path.join(HERE, 'coat.bin'), 'rb').read(), dtype=np.uint8).reshape(-1, 3).astype(float) / 255
        assert len(self.colour) == len(self.P)

    def wt(self, *names):
        return self.W[:, [JI[n] for n in names]].sum(1)

    def avg(self, X):
        """mean of each vertex's neighbours"""
        X = np.asarray(X, float); one = X.ndim == 1; X2 = X[:, None] if one else X
        out = np.zeros_like(X2)
        for k in range(X2.shape[1]):
            out[:, k] = np.bincount(self.E[:, 0], X2[self.E[:, 1], k], len(X2)) + np.bincount(self.E[:, 1], X2[self.E[:, 0], k], len(X2))
        out /= np.maximum(self.deg, 1)[:, None]
        return out[:, 0] if one else out

    def vnormals(self, P):
        e = np.cross(P[self.F[:, 1]] - P[self.F[:, 0]], P[self.F[:, 2]] - P[self.F[:, 0]]); N = np.zeros_like(P)
        for k in range(3): np.add.at(N, self.F[:, k], e)
        return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)


def eye_mask(P, eyC, eyF, eyR):
    """src/cat.ts eyeMask(): < 1 inside the eye opening (where the page discards the skin)"""
    m = np.full(len(P), 9.)
    for i in range(2):
        d = P - eyC[i]; z = d @ eyF[i]; s = 1. if i == 0 else -1.
        r = np.cross([0, 1, 0], eyF[i]); r /= np.linalg.norm(r); u = np.cross(eyF[i], r)
        x = (d @ r) * s; y = d @ u; y = y - x * .16; x = x / (eyR * .92); y = y / (eyR * .66); up = np.where(y > 0, 1., .82)
        mm = np.abs(y) / np.maximum(.02, up) + x * x; m = np.where(z >= 0, np.minimum(m, mm), m)
    return m
