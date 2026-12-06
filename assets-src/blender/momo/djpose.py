"""Momo sits up on his stool like a person at the decks: trunk upright, haunches on the seat, thighs forward over its
edge and his hind feet hanging, front legs down his sides (they are cut away: rigid PS1 legs take their place), head
level. Then he is brought into page units and given the build of a boss cat in a cartoon: a short, round, wide
trunk (a bell, widest at the haunches), and a big head, so that his shoulders come out under his cheeks the way a
person's do, high enough over the decks for the arms to go over them.

    from djpose import Momo
    m = Momo()     # m.P posed skin (page units, momo-group space), m.X joints, m.rig, m.B (body, coat)
Pure numpy."""
import os
import sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'cats'))
from catrig import Rig, cat, trunk, hang_forelegs, scale_head, tail_curve, JI, ss, unit  # noqa: E402

BUILD = 0.9        # how far towards chonk (MomoPrime's Momo)
T = 86             # trunk up from standing, degrees
HEAD = 1.55        # his head, bigger than life (about the head joint)
EARS = 0.95
NECK_K = 1.25      # the neck a little longer, so the collar shows
FEM = (0.18, 0.1, 1)      # thighs: forward over the seat's edge, knees a little apart
TIB = (0.1, -1, 0.1)      # shins: hanging
MET = (0.05, -0.8, 1)     # hind feet: forward and down
NECK = (-46, -61)         # neck1, neck2 world tilt (relative to -T): rx(-40), rx(-25), straight up out of the chest
HEAD_PITCH = 4.0
BULK = {'femL': 1.2, 'femR': 1.2, 'pelvis': 1.1}
HEADW = ('head', 'jaw', 'earL1', 'earL2', 'earR1', 'earR2', 'browL', 'browR', 'lipL', 'lipR', 'tongue1', 'tongue2', 'tongue3')

# page units
SEAT = 0.52        # the top of his stool (page y)
S = 5.0            # page units per metre of cat
SQUASH = 0.62      # the trunk's height below his neck, kept
# width of his trunk (x) and depth (z) by height above the seat, page units: (height, x scale, z scale)
WIDTH = [(-0.6, 1.25, 1.05), (0.0, 1.5, 1.15), (0.2, 1.62, 1.22), (0.45, 1.62, 1.2), (0.7, 1.7, 1.12), (0.85, 1.55, 1.0), (0.98, 1.1, 1.0)]
SHOULDER = (0.52, 1.30)   # where the rigid legs hang from (x, page y)
SHOULDER_Z = 0.12         # and how far forward of the middle of his trunk (page z, the momo group's space)


def interp(table, h, col):
    hs = np.array([t[0] for t in table])
    vs = np.array([t[col] for t in table])
    return np.interp(h, hs, vs)


class Momo:
    def __init__(self, coat='momo'):
        B = self.B = cat('momo', BUILD, coat)
        r = self.rig = Rig(B)
        trunk(r, T, pelvis=12, spine=(6, 0, -6), neck=NECK, head=HEAD_PITCH)
        scale_head(r, HEAD, EARS)
        r.K[JI['neck1']] = r.K[JI['neck2']] = NECK_K
        for n, u in BULK.items():
            r.U[JI[n]] = u
        hang_forelegs(r, out=0.18, fwd=0.05)
        for s, side in ((1, 'L'), (-1, 'R')):
            r.aim(f'fem{side}', (s * FEM[0], FEM[1], FEM[2]))
            r.aim(f'tib{side}', (s * TIB[0], TIB[1], TIB[2]))
            r.aim(f'met{side}', (s * MET[0], MET[1], MET[2]))
            r.aim(f'toeH{side}', (s * 0.02, -0.3, 1))
        r.solve()
        root = r.X[JI['tail1']].copy()
        tail_curve(r, root, lambda s: root + np.array([0, -0.6 * s, -0.8 * s]))
        Pc = r.skin()
        self.Pc = Pc
        # where he sits: the lowest point of his haunches
        seatw = B.wt('pelvis', 'spine1', 'femL', 'femR', 'tail1')
        self.seat_c = Pc[seatw > 0.6, 1].min()
        self.neck_c = r.X[JI['neck1'], 1]
        # the head's share of each vertex: it is not widened or squashed, only carried down with the neck
        self.hw = np.clip(ss(0.3, 0.8, B.wt(*HEADW)), 0, 1)
        self.zc = float(r.X[JI['spine2'], 2])
        self.P = self.page(Pc, self.hw)
        self.X = self.page(r.X, np.array([1.0 if n in HEADW else 0.0 for n in JI]))
        self.N = B.vnormals(self.P)

    def page(self, Q, head):
        """cat space (metres) -> page units: scaled, seat on SEAT, the trunk squashed and widened, the head kept"""
        Q = np.asarray(Q, float)
        head = np.asarray(head, float)
        y = (Q[:, 1] - self.seat_c) * S                # height above the seat, page units
        yn = (self.neck_c - self.seat_c) * S
        # below the neck the trunk keeps SQUASH of its height; above, everything comes down by what that took off
        y2 = np.where(y < yn, y * SQUASH, y - (1 - SQUASH) * yn)
        sx = interp(WIDTH, y2, 1)
        sz = interp(WIDTH, y2, 2)
        sx = sx + (1 - sx) * head
        sz = sz + (1 - sz) * head
        x = Q[:, 0] * S * sx
        z = (Q[:, 2] - self.zc) * S * sz
        return np.stack([x, y2 + SEAT, z], 1)

    def head_point(self, q):
        """a landmark of the rest head (eye centre, nose) in page units"""
        return self.page(self.rig.head_point(q)[None], np.ones(1))[0]


if __name__ == '__main__':
    import splat
    m = Momo()
    B = m.B
    P = m.P
    crown = P[(B.wt('head', 'browL', 'browR') > 0.5) & (np.abs(P[:, 0]) < 0.03), 1].max()
    ear = P[B.wt('earL2', 'earR2') > 0.5, 1].max()
    chin = m.head_point(B.lm['chin'])
    limbs = B.wt('femL', 'femR', 'tibL', 'tibR', 'metL', 'metR', 'toeHL', 'toeHR', *[f'tail{i}' for i in range(1, 8)], 'humL', 'radL', 'carL', 'toeFL', 'humR', 'radR', 'carR', 'toeFR')
    body = (m.hw < 0.2) & (limbs < 0.3)

    def half_width(yy):
        sel = body & (np.abs(P[:, 1] - yy) < 0.04)
        return P[sel, 0].max() if sel.any() else 0
    print(f'crown {crown:.3f}  ears {ear:.3f}  chin {chin[1]:.3f}  neck joint {m.X[JI["neck1"], 1]:.3f}  head joint {m.X[JI["head"], 1]:.3f}')
    print('humL joint', np.round(m.X[JI['humL']], 3), ' bounds', np.round(P.min(0), 2), np.round(P.max(0), 2))
    print('half widths:', ', '.join(f'{yy:.1f}:{half_width(yy):.2f}' for yy in (0.6, 0.8, 1.0, 1.2, 1.3, 1.4, 1.5)))
    head = m.hw > 0.5
    print('head half width', P[head, 0].max().round(3), 'head depth', np.ptp(P[head, 2]).round(3))
    out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/dj.png'
    sh = [((s * SHOULDER[0], SHOULDER[1], m.X[JI['humL'], 2]), (255, 0, 0)) for s in (1, -1)]
    splat.sheet(out, P, m.N, B.colour, centre=np.array([0, 1.25, 0]), span=2.8, marks=sh + [((0, SEAT, 0), (0, 0, 255)), ((0, 2.15, 0), (0, 160, 0))])
