"""A quick look at a posed cat without Blender: the skin's vertices splatted with a depth buffer, coat colour x a
simple light, written as a PNG. Pure numpy + zlib (Blender's Python has both). For iterating on poses only."""
import struct
import zlib
import numpy as np


def png(path, img):
    img = np.clip(img, 0, 255).astype(np.uint8)
    h, w, _ = img.shape
    raw = b''.join(b'\x00' + img[y].tobytes() for y in range(h))

    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def view(P, N, C, yaw, size=320, centre=None, span=None, light=(-0.4, 0.6, 0.7), r=1, marks=()):
    """orthographic view from yaw degrees (0 = from the front, +z), y up"""
    a = np.radians(yaw)
    R = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]])
    Q = (P - (centre if centre is not None else P.mean(0))) @ R.T
    Nq = N @ R.T
    span = span or (np.ptp(P, 0).max() * 1.1)
    s = size / span
    x = (Q[:, 0] * s + size / 2).astype(int)
    y = (size / 2 - Q[:, 1] * s).astype(int)
    L = np.array(light, float)
    L /= np.linalg.norm(L)
    shade = 0.55 + 0.45 * np.clip(Nq @ L, 0, 1)
    col = C * shade[:, None] * 255
    img = np.full((size, size, 3), 236.0)
    zb = np.full((size, size), -1e9)
    order = np.argsort(Q[:, 2])
    for dx in range(-r, r + 1):
        for dy in range(-r, r + 1):
            xx = x[order] + dx
            yy = y[order] + dy
            ok = (xx >= 0) & (xx < size) & (yy >= 0) & (yy < size)
            idx = order[ok]
            xx, yy = xx[ok], yy[ok]
            z = Q[idx, 2]
            # later (nearer) points overwrite earlier ones; keep only where nearer than what is there
            front = z > zb[yy, xx]
            img[yy[front], xx[front]] = col[idx[front]]
            zb[yy[front], xx[front]] = z[front]
    for p, c in marks:
        q = (np.asarray(p) - (centre if centre is not None else P.mean(0))) @ R.T
        px, py = int(q[0] * s + size / 2), int(size / 2 - q[1] * s)
        img[max(0, py - 2):py + 3, max(0, px - 2):px + 3] = c
    return img


def sheet(path, P, N, C, yaws=(0, 90, 180, 270, 35), **kw):
    imgs = [view(P, N, C, y, **kw) for y in yaws]
    png(path, np.concatenate(imgs, 1))
