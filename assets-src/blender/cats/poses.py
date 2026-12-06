"""The other cats on the roof, posed on their own skeletons and brought into page units (pure numpy; build_rave.py cuts
them into rigid pieces with crowd.py):

    up    the crowd: sat up on its haunches like a person on the floor, hind feet flat in front, the front legs cut away
          for rigid arms that wave glow sticks
    loaf  the sleeper on the air conditioner: legs folded under, front paws tucked, chin down
    sit   the watcher on the wall: an ordinary sitting cat, front legs straight, tail along the wall

Each comes out with its seat (the lowest point it rests on) at y = 0 and its face towards +z. Like Momo they get a
cartoon build: the head bigger, the trunk a little shorter and wider, so they read as cats from across the roof."""
import os
import sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from catrig import Rig, cat, trunk, hang_forelegs, scale_head, tail_curve, JI, ss, unit, rx, HEADS  # noqa: E402

FORE = ('humL', 'radL', 'carL', 'toeFL', 'humR', 'radR', 'carR', 'toeFR')
TAILS = tuple(f'tail{i}' for i in range(1, 8))


def interp(xs, ys, x):
    return np.interp(x, xs, ys)


class Posed:
    def __init__(self, kind, coat, pose='up', height=1.1, head=1.35, squash=0.82, widen=0.3, ears=1.0, lean=0.0):
        B = self.B = cat(kind, 1.0, coat)
        r = self.rig = Rig(B)
        self.pose = pose
        if pose == 'up':
            trunk(r, 80 + lean, pelvis=12, spine=(6, 0, -6), neck=(-46, -61), head=4.0)
            hang_forelegs(r, out=0.18, fwd=0.05)
            for s, side in ((1, 'L'), (-1, 'R')):
                r.aim(f'fem{side}', (s * 0.32, -0.32, 1))
                r.aim(f'tib{side}', (s * 0.06, -0.75, -0.65))
                r.aim(f'met{side}', (s * 0.08, -0.06, 1))
                r.aim(f'toeH{side}', (s * 0.05, -0.25, 1))
        elif pose == 'sit':
            trunk(r, 52, pelvis=14, spine=(6, 0, -8), neck=(-30, -55), head=6.0)
            for s, side in ((1, 'L'), (-1, 'R')):
                r.aim(f'hum{side}', (s * 0.05, -1, 0.12))
                r.aim(f'rad{side}', (s * 0.02, -1, 0.02))
                r.aim(f'car{side}', (0, -1, 0.15))
                r.aim(f'toeF{side}', (0, -0.15, 1))
                r.aim(f'fem{side}', (s * 0.25, -0.35, 1))
                r.aim(f'tib{side}', (s * 0.05, -0.5, -1))
                r.aim(f'met{side}', (s * 0.05, -0.05, 1))
                r.aim(f'toeH{side}', (0, -0.2, 1))
        elif pose == 'loaf':
            trunk(r, 4, pelvis=2, spine=(2, 0, -2), neck=(14, 26), head=24.0)
            for s, side in ((1, 'L'), (-1, 'R')):
                r.aim(f'hum{side}', (s * 0.05, -0.75, -0.6))
                r.aim(f'rad{side}', (s * -0.05, -0.1, 1))
                r.aim(f'car{side}', (s * -0.25, -0.2, -1))
                r.aim(f'toeF{side}', (s * -0.3, -0.1, -1))
                r.aim(f'fem{side}', (s * 0.15, -0.55, 1))
                r.aim(f'tib{side}', (s * 0.05, -0.15, -1))
                r.aim(f'met{side}', (s * 0.1, -0.05, 1))
                r.aim(f'toeH{side}', (0, -0.1, 1))
        scale_head(r, head, ears)
        r.solve()
        root = r.X[JI['tail1']].copy()
        if pose == 'up':
            # down to the floor behind, then round to its left, along the floor
            tail_curve(r, root, lambda s: root + np.array([0.55 * max(0, s - 0.06) ** 1.3, -min(s, 0.08) * 1.5, -0.06 - 0.12 * min(s, 0.12) / 0.12 + 0.6 * max(0, s - 0.16) ** 1.2]))
        elif pose == 'sit':
            tail_curve(r, root, lambda s: root + np.array([0.7 * max(0, s - 0.1), -min(s, 0.1) * 1.0, -0.05]))
        else:
            tail_curve(r, root, lambda s: root + np.array([0.12 * min(s, 0.1) / 0.1 + 0.25 * max(0, s - 0.1) ** 1.1, -0.04, -0.04 + 0.85 * max(0, s - 0.1)]))
        Pc = r.skin()
        tailw = B.wt(*TAILS)
        fore = B.wt(*FORE)
        rest = Pc[(tailw < 0.5) & ((fore < 0.5) if pose == 'up' else np.ones(len(Pc), bool))]
        self.seat_c = rest[:, 1].min()
        self.neck_c = r.X[JI['neck1'], 1]
        self.hw = np.clip(ss(0.3, 0.8, B.wt(*HEADS)), 0, 1)
        self.zc = float(r.X[JI['spine2'], 2])
        self.squash, self.widen, self.headk = squash, widen, head
        # page units per metre: the crowd and the watcher are sized by how tall they sit (crown, not ears)
        crown = (Pc[(B.wt('head', 'browL', 'browR') > 0.5), 1].max() - self.seat_c)
        yn = (self.neck_c - self.seat_c)
        if pose == 'loaf':
            self.S = height / np.ptp(rest[:, 2])       # the loaf by its length
        else:
            self.S = height / (crown - (1 - squash) * yn)
        self.P = self.page(Pc, self.hw)
        self.X = self.page(r.X, np.array([1.0 if n in HEADS else 0.0 for n in JI]))
        self.N = B.vnormals(self.P)

    def page(self, Q, head):
        Q = np.asarray(Q, float)
        head = np.asarray(head, float)
        S = self.S
        y = (Q[:, 1] - self.seat_c) * S
        yn = (self.neck_c - self.seat_c) * S
        if self.pose == 'loaf':
            y2 = y * self.squash
            sx = np.full(len(Q), 1 + self.widen * 0.5)
            sz = np.ones(len(Q))
        else:
            y2 = np.where(y < yn, y * self.squash, y - (1 - self.squash) * yn)
            h = y2 / max(yn * self.squash, 1e-6)
            shape = interp([-0.6, 0.0, 0.25, 0.55, 0.8, 0.95, 1.1], [0.5, 1.0, 1.2, 1.2, 1.1, 0.7, 0.0], h)
            sx = 1 + self.widen * shape
            sz = 1 + 0.4 * self.widen * shape
        sx = sx + (1 - sx) * head
        sz = sz + (1 - sz) * head
        return np.stack([Q[:, 0] * S * sx, y2, (Q[:, 2] - self.zc) * S * sz], 1)

    def head_point(self, q):
        return self.page(self.rig.head_point(q)[None], np.ones(1))[0]


if __name__ == '__main__':
    import splat
    out = sys.argv[1]
    rows = []
    for kind, coat, pose, h in (('short', 'tabby', 'up', 1.1), ('chonk', 'ginger', 'up', 1.2), ('kitten', 'calico', 'up', 0.65), ('fold', 'grey', 'up', 1.0),
                                ('short', 'ginger', 'loaf', 0.85), ('short', 'black', 'sit', 0.9)):
        m = Posed(kind, coat, pose, h)
        print(kind, pose, 'S %.2f' % m.S, 'bounds', np.round(m.P.min(0), 2), np.round(m.P.max(0), 2))
        rows.append(np.concatenate([splat.view(m.P, m.N, m.B.colour, y, size=200, centre=np.array([0, 0.6, 0]), span=1.8) for y in (0, 90, 180, 35)], 1))
    splat.png(out, np.concatenate(rows, 0))
