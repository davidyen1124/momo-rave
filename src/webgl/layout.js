// The page's koma-wari (panel layout), the way printed manga does it (References/LAYOUT.md, from Clip Studio's and
// MediBang's manga-school pages and real action pages):
//
// - A page is cut, guillotine fashion, into tiers (h: read top to bottom) and panels side by side (v: read right to
//   left). A cut can hold further cuts, so a tall panel can stand beside two stacked ones (read N-shaped).
// - Few slants, and of two kinds only: a tier line tilted a few degrees (all tilted tier lines on a page lean the
//   same way), or a vertical gutter leaned on purpose, 9-16 degrees. Everything else is level or plumb.
// - A vertical gutter never carries on as the gutter of the tier below (it reads as one broken line, or a "+"):
//   the gutters of neighbouring tiers are set well apart, or lean opposite ways (a chevron).
// - Tier gutters are wider than the gutters between panels; a slanted gutter keeps its width across.
// scripts/check.mjs lays every template out at every size the site meets and fails if any of that is broken.
//
// Pure: page.js and the check both use it.

// A split: h(...) stacks tiers from the top; v(...) sets panels side by side from the RIGHT. The arguments
// alternate: a child, the angle of the gutter after it (degrees), the next child, ... A child is a role ('momo')
// or [share, role or split]. For h, the angle is how far the gutter's right end drops (+) or rises (-); for v, how
// far the gutter's top leans right (+, '/') or left (-, '\').
function split(dir, args) {
  const kids = []
  const angles = []
  args.forEach((a, i) => (i % 2 ? angles.push(a) : kids.push(Array.isArray(a) ? { share: a[0], node: a[1] } : { share: 1, node: a })))
  return { dir, kids, angles }
}
const h = (...a) => split('h', a)
const v = (...a) => split('v', a)

// The templates, by the shape of the screen and the mood of the music. Every one is a page a manga artist could
// have drawn (the P/W numbers are the patterns in References/LAYOUT.md); a page is also laid mirrored now and then.
export const LAYOUTS = {
  // a phone upright, a Duo's inner screen upright: a tall page, 3 tiers or a tall panel beside a stack
  portrait: {
    calm: [
      // P4: a wide establishing panel, the tier line tilted, two below
      h([1.3, 'wide'], 5, [1, v([1.25, 'paws'], 0, 'cat')], 0, [0.8, 'crowd']),
      // P2: three tiers, one slant in the tier lines
      h([1, v([1.6, 'momo'], 0, 'moon')], 4, [1.3, 'front'], 0, [0.8, v('cat', 0, [1.6, 'paws'])]),
      // P7: a tall panel beside a stack, nothing slanted but the long gutter
      h([1.6, v([1.15, h('wide', 0, 'paws')], -9, [1, 'moon'])], 0, [0.85, 'crowd']),
    ],
    verse: [
      // P1: one deliberate slant at the top, the bottom tier's gutter well away from it
      h([1, v([1.5, 'momo'], 13, 'cat')], 0, [1.1, 'crowd'], 0, [0.9, v('paws', 0, [1.7, 'side'])]),
      // P6: two over one over two, the last tier under a tilted line, its gutter slanted
      h([0.9, v('cat', 0, [1.6, 'paws'])], 0, [1.2, 'front'], 5, [1, v([1.6, 'momo'], 12, 'deck')]),
      // P8: three tiers of two, one slanted, the gutters stepping across the page
      h([1, v([1.9, 'momo'], 0, 'cat')], 0, [1, v([0.8, 'paws'], -12, [1.2, 'side'])], 0, [1, v([1.9, 'crowd'], 0, 'cat')]),
      // P7 + P4: a tall crowd panel beside Momo over his paws, then the wide shot under a tilted line
      h([1.35, v([1.1, h([1.1, 'momo'], 0, 'paws')], -10, [1, 'crowd'])], 5, [1, 'front']),
    ],
    build: [
      // P11: the stair: two slanted gutters leaning the same way, far apart, then his eyes across the bottom
      h([1, v([2, 'paws'], 13, 'cat')], 0, [1, v('face', 13, [2.2, 'deck'])], 0, [0.6, 'eyes']),
      // P3: a chevron: the slants of two tiers lean opposite ways, then a quiet tier of close-ups
      h([1, v([2, 'cat'], -12, 'paws')], 0, [1, v('deck', 12, [2, 'face'])], 0, [0.75, v([1.9, 'eyes'], 0, 'cat')]),
      // P10: tier lines tilted the same way, getting tighter towards the bottom
      h([0.9, 'face'], 4, [0.85, v([1.5, 'cat'], 0, 'deck')], 4, [0.85, v('paws', 0, [1.5, 'cat'])], 0, [0.55, 'eyes']),
    ],
    drop: [
      // the focus panel on top, the tier line tilted hard, two below split by a lean
      h([1.45, 'front'], 7, [1, v([1.25, 'low'], -13, 'crowd')]),
      // P5: Momo from the floor up the whole left side, the crowd and a cat stacked beside him, one big diagonal
      v([1, h([1.15, 'crowd'], 0, [1, 'cat'])], -11, [1.2, 'low']),
      // two tiers, the top split by a slant, the crowd across the bottom under a tilted line
      h([1.1, v([1.5, 'low'], 14, 'cat')], -6, [1.2, 'crowd']),
    ],
    break: [
      // quiet: level lines, wide panels
      h([1, 'moon'], 0, [0.9, 'city'], 0, [0.65, v('cat', 0, [1.5, 'momo'])]),
      h([1.4, 'sky'], 3, [0.8, v([1.4, 'face'], 0, 'cat')]),
    ],
    mix: [
      // the page split between the two decks down one diagonal, Momo across the middle
      h([1, v('deckA', -12, 'deckB')], 0, [1, 'momo'], 0, [0.7, 'crowd']),
      // the two decks each over the top of the other side: columns whose tier lines do not meet
      v([1, h([1, 'deckA'], 0, [1.5, 'momo'])], 9, [1, h([1.5, 'top'], 0, [1, 'deckB'])]),
    ],
  },
  // a laptop, a monitor, a Duo opened sideways: a wide page, two tiers at most, panels side by side
  landscape: {
    calm: [
      // W5: a wide panel over a tilted line, three below
      h([1.1, v([1, 'paws'], 0, [2.6, 'wide'])], 3, [0.8, v([2.5, 'momo'], 0, [1.5, 'crowd'], 0, [1, 'cat'])]),
      // W2: three tall panels, one slanted gutter
      v([1.6, 'moon'], 9, [1, 'momo'], 0, [1.1, 'cat']),
    ],
    verse: [
      // W6: three over two, the lower gutter in the middle, away from both above
      h([1.15, v([1, 'cat'], 0, [2, 'front'], 12, [1, 'paws'])], 0, [0.8, v([1.5, 'crowd'], 0, [1.5, 'side'])]),
      // W4: two over three, offset gutters, one slanted
      h([1, v([1.6, 'momo'], 0, [1, 'deck'])], 0, [0.85, v('cat', -12, [1, 'cat'], 0, [2.4, 'wide'])]),
      // P7 on its side: a tall front panel beside Momo over the crowd
      v([1, h([1.1, 'momo'], 0, [1, 'crowd'])], -12, [1.7, 'front'], 0, [0.8, 'cat']),
    ],
    build: [
      // the stair on its side: two tiers, each with one slant leaning the same way, far apart
      h([0.8, v([1.45, 'face'], 13, [2.1, 'deck'], 0, [1, 'cat'])], 0, [1, v([1.4, 'crowd'], 13, [1, 'eyes'])]),
      // W3: a chevron across a single tier, close-ups between
      v([1, 'cat'], -12, [1.4, 'face'], 0, [1, 'deck'], 12, [1, 'eyes']),
    ],
    drop: [
      // one slanted gutter splits the hero shot from the crowd, a cat on the end
      v([1, 'crowd'], -14, [1.8, 'low'], 0, [0.8, 'cat']),
      // the hero over the crowd under a tilted line
      h([1.25, v([2.2, 'front'], 13, [1, 'cat'])], -3, [0.75, v([1, 'sky'], 0, [1.6, 'crowd'])]),
    ],
    break: [
      h([1, v([1, 'moon'], 0, [2.1, 'city'])], 0, [0.55, v([1.4, 'momo'], 0, 'cat')]),
      v([1, 'face'], 0, [2.4, 'sky']),
    ],
    mix: [
      // W3: the two decks either side of Momo, the gutters leaning in towards the top
      h([1, v([1, 'deckA'], 12, [1.3, 'momo'], -12, [1, 'deckB'])], 0, [0.55, 'crowd']),
      v([1, 'deckA'], -12, [1, 'top'], 0, [1, 'deckB']),
    ],
  },
  // a phone or a Duo's outer screen on its side: one strip of tall panels
  short: {
    calm: [v([1, 'paws'], 0, [1.9, 'wide'], 0, [1, 'cat'])],
    verse: [v([1, 'cat'], 12, [1.8, 'front'], 0, [1, 'paws']), v([1.4, 'momo'], 0, [1, 'deck'], -12, [1.2, 'crowd'])],
    build: [v([1, 'cat'], -11, [1, 'face'], 0, [1, 'cat'], 11, [0.9, 'eyes'])],
    drop: [v([1, 'crowd'], -14, [1.7, 'low'], 0, [0.9, 'cat'])],
    break: [v([2, 'moon'], 0, [1, 'cat'])],
    mix: [v([1, 'deckA'], 10, [1.6, 'momo'], -10, [1, 'deckB'])],
  },
}

// How a screen is set out: which templates, the margins round the page (the bars and furniture of the browser
// read from CSS), the gutters and the weight of the ink.
export function frame(W, H, safe = { top: 0, right: 0, bottom: 0, left: 0 }) {
  const s = safe
  const a = W / H
  let cls
  let margin
  let gutterH
  if (a < 0.9) {
    cls = 'portrait'
    margin = { top: s.top + 34, bottom: s.bottom + 58, left: s.left + 10, right: s.right + 10 }
    gutterH = Math.max(8, Math.min(16, W * 0.026))
  } else if (H < 460) {
    // a phone on its side: the panels to a thin paper edge all round, under the home bar and past the camera island
    // the way a film fills the screen, and the controls up in the top margin with the chapter (David, 2026-12-06: no
    // empty paper; Safari's safe areas on both sides were bands of it)
    cls = 'short'
    margin = { top: s.top + 34, bottom: 8, left: 12, right: 12 }
    gutterH = 8
  } else {
    cls = 'landscape'
    margin = { top: s.top + 40, bottom: s.bottom + 54, left: s.left + 22, right: s.right + 22 }
    gutterH = Math.max(10, Math.min(24, W * 0.012))
  }
  return { cls, margin, gutterH, gutterW: Math.round(gutterH * 0.6), border: Math.max(1.5, Math.min(3.2, Math.min(W, H) * 0.0042)) }
}

// ── the geometry ─────────────────────────────────────────────────────────────────
// A line is a point and a direction; a region is its four sides (top, right, bottom, left).
const line = (p, d) => ({ p, d })
const meet = (a, b) => {
  const den = a.d[0] * b.d[1] - a.d[1] * b.d[0]
  const t = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / den
  return [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t]
}
// the line moved sideways by s, along its normal (-d.y, d.x)
const shift = (l, s) => {
  const n = Math.hypot(l.d[0], l.d[1])
  return line([l.p[0] - (l.d[1] / n) * s, l.p[1] + (l.d[0] / n) * s], l.d)
}
const corners = (r) => [meet(r.T, r.L), meet(r.T, r.R), meet(r.B, r.R), meet(r.B, r.L)]
const RAD = Math.PI / 180

// Lay a template out in the page's box. Returns the panels in reading order ({ role, poly: [TL, TR, BR, BL] }) and
// the cuts (for the check): { dir, angle, a, b } with a and b the ends of the cut's middle line.
export function lay(tree, box, { gutterH, gutterW }, flip = false) {
  const panels = []
  const cuts = []
  const sign = flip ? -1 : 1
  const page = {
    T: line([box.x0, box.y0], [1, 0]),
    B: line([box.x0, box.y1], [1, 0]),
    L: line([box.x0, box.y0], [0, 1]),
    R: line([box.x1, box.y0], [0, 1]),
  }
  const walk = (node, r) => {
    if (typeof node === 'string') {
      panels.push({ role: node, poly: corners(r) })
      return
    }
    const c = corners(r)
    const total = node.kids.reduce((s, k) => s + k.share, 0)
    let acc = 0
    let prev = null
    node.kids.forEach((k, i) => {
      let next = null
      if (i < node.kids.length - 1) {
        acc += k.share
        const f = acc / total
        const deg = (node.angles[i] || 0) * sign
        if (node.dir === 'h') {
          // through the point f of the way down the region's middle, tilted
          const cx = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4
          const mid = line([cx, 0], [0, 1])
          const top = meet(r.T, mid)
          const bot = meet(r.B, mid)
          next = line([cx, top[1] + (bot[1] - top[1]) * f], [Math.cos(deg * RAD), Math.sin(deg * RAD)])
          cuts.push({ dir: 'h', angle: deg, a: meet(next, r.L), b: meet(next, r.R) })
        } else {
          // through the point f of the way across the region's middle from the right, leaning
          const cy = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4
          const mid = line([0, cy], [1, 0])
          const right = meet(r.R, mid)
          const left = meet(r.L, mid)
          next = line([right[0] + (left[0] - right[0]) * f, cy], [-Math.sin(deg * RAD), Math.cos(deg * RAD)])
          cuts.push({ dir: 'v', angle: deg, a: meet(next, r.T), b: meet(next, r.B) })
        }
      }
      // the child's region: between the gutters either side of it (a gutter is shifted half its width each way)
      const child = { ...r }
      if (node.dir === 'h') {
        if (prev) child.T = shift(prev, gutterH / 2)
        if (next) child.B = shift(next, -gutterH / 2)
      } else {
        // (a vertical cut's normal points left)
        if (prev) child.R = shift(prev, gutterW / 2)
        if (next) child.L = shift(next, -gutterW / 2)
      }
      walk(k.node, child)
      prev = next
    })
  }
  walk(tree, page)
  return { panels, cuts }
}
