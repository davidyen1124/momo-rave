// The page: the screen is a page of manga, and every panel on it is a live photograph of the roof through its
// own camera, drawn at the console's resolution (about 360 lines for the whole screen, whatever the panel's
// size) and pasted onto paper in crisp ink. Pages are laid out from templates (rows top to bottom, panels in a
// row right to left, the way manga reads), re-cut whenever the director says, and drawn in panel by panel.
import * as THREE from 'three'
import { SHOTS, View, catShot } from './shots.js'

const LINES = 360

// ── templates ─────────────────────────────────────────────────────────────────
// A row: { h: share of the height, tilt: how far the gutter under it drops from right to left (share of the
// page's height), cells }. A cell: { w: share of the row, role, tilt: how far the gutter on its left leans
// (bottom against top, share of the page's width) }. Cells are listed right to left.
const T = {
  portrait: {
    calm: [
      [{ h: 1.3, cells: [{ role: 'wide' }] }, { h: 1, cells: [{ role: 'paws' }, { role: 'cat' }] }, { h: 0.8, cells: [{ role: 'crowd' }] }],
      [{ h: 1, cells: [{ w: 1.2, role: 'momo' }, { role: 'moon' }] }, { h: 1.3, tilt: 0.03, cells: [{ role: 'front' }] }, { h: 0.8, cells: [{ role: 'cat' }, { role: 'paws' }] }],
    ],
    verse: [
      [{ h: 1, cells: [{ w: 1.3, role: 'momo', tilt: 0.06 }, { role: 'cat' }] }, { h: 1.1, tilt: 0.04, cells: [{ role: 'crowd' }] }, { h: 0.9, cells: [{ role: 'paws' }, { w: 1.2, role: 'side' }] }],
      [{ h: 1.4, tilt: -0.05, cells: [{ role: 'front' }] }, { h: 1, cells: [{ role: 'cat', tilt: -0.08 }, { w: 1.1, role: 'paws' }] }],
      [{ h: 0.9, cells: [{ role: 'wide' }] }, { h: 1.2, tilt: 0.05, cells: [{ role: 'deck' }, { w: 1.2, role: 'momo' }] }, { h: 0.9, cells: [{ role: 'cat' }, { role: 'cat' }, { role: 'cat' }] }],
    ],
    build: [
      [{ h: 0.8, cells: [{ role: 'paws' }, { role: 'cat' }] }, { h: 0.6, tilt: 0.05, cells: [{ role: 'face' }] }, { h: 0.8, tilt: -0.05, cells: [{ role: 'cat' }, { role: 'deck' }, { role: 'cat' }] }, { h: 0.5, cells: [{ role: 'eyes' }] }],
      [{ h: 1, cells: [{ role: 'cat', tilt: 0.1 }, { role: 'cat', tilt: -0.1 }, { role: 'cat' }] }, { h: 0.7, tilt: 0.06, cells: [{ role: 'paws' }] }, { h: 0.6, cells: [{ role: 'eyes' }] }],
    ],
    drop: [
      [{ h: 1.3, tilt: 0.08, cells: [{ role: 'front' }] }, { h: 1, tilt: -0.06, cells: [{ role: 'crowd', tilt: -0.1 }, { role: 'cat' }] }],
      [{ h: 1, tilt: -0.07, cells: [{ role: 'cat' }, { w: 1.3, role: 'low', tilt: 0.1 }] }, { h: 1.2, cells: [{ role: 'crowd' }] }],
    ],
    break: [
      [{ h: 1, cells: [{ role: 'moon' }] }, { h: 0.9, cells: [{ role: 'city' }] }, { h: 0.6, cells: [{ role: 'cat' }, { w: 1.4, role: 'momo' }] }],
      [{ h: 1.4, cells: [{ role: 'sky' }] }, { h: 0.8, cells: [{ role: 'cat' }, { role: 'face' }] }],
    ],
    mix: [
      [{ h: 1, cells: [{ role: 'deckA', tilt: 0.08 }, { role: 'deckB' }] }, { h: 1, tilt: 0.05, cells: [{ role: 'momo' }] }, { h: 0.7, cells: [{ role: 'crowd' }] }],
      [{ h: 1.2, cells: [{ role: 'deckA' }, { w: 1.2, role: 'top', tilt: -0.06 }, { role: 'deckB' }] }, { h: 1, cells: [{ role: 'front' }] }],
    ],
  },
  landscape: {
    calm: [
      [{ h: 1, cells: [{ role: 'paws' }, { w: 2.2, role: 'wide' }] }, { h: 0.75, cells: [{ role: 'cat' }, { w: 1.3, role: 'crowd' }, { role: 'momo' }] }],
      [{ h: 1, cells: [{ w: 1.6, role: 'moon' }, { role: 'momo' }, { role: 'cat' }] }],
    ],
    verse: [
      [{ h: 1.15, cells: [{ role: 'cat' }, { w: 2, role: 'front', tilt: 0.05 }, { role: 'paws' }] }, { h: 0.8, tilt: 0.03, cells: [{ w: 1.5, role: 'crowd' }, { role: 'side' }] }],
      [{ h: 1, cells: [{ w: 1.4, role: 'momo', tilt: -0.06 }, { role: 'deck' }] }, { h: 0.85, tilt: -0.03, cells: [{ role: 'cat' }, { role: 'cat' }, { w: 1.6, role: 'wide' }] }],
      [{ h: 1, cells: [{ role: 'cat' }, { w: 1.2, role: 'back' }, { w: 1.6, role: 'front' }] }],
    ],
    build: [
      [{ h: 0.55, cells: [{ role: 'face' }] }, { h: 0.7, tilt: 0.04, cells: [{ role: 'cat' }, { role: 'paws' }, { role: 'cat' }, { role: 'deck' }] }, { h: 0.55, tilt: -0.04, cells: [{ w: 1.5, role: 'crowd' }, { role: 'eyes' }] }],
      [{ h: 1, cells: [{ role: 'cat', tilt: 0.12 }, { role: 'cat', tilt: -0.12 }, { role: 'cat', tilt: 0.12 }, { role: 'cat', tilt: -0.12 }, { role: 'eyes' }] }],
    ],
    drop: [
      [{ h: 1, cells: [{ role: 'crowd', tilt: 0.1 }, { w: 1.6, role: 'low', tilt: -0.08 }, { role: 'cat' }] }],
      [{ h: 1.2, tilt: 0.06, cells: [{ w: 2, role: 'front' }, { role: 'cat' }] }, { h: 0.7, cells: [{ role: 'sky' }, { role: 'crowd' }] }],
    ],
    break: [
      [{ h: 1, cells: [{ w: 2, role: 'city' }, { role: 'moon' }] }, { h: 0.55, cells: [{ role: 'cat' }, { w: 1.4, role: 'momo' }] }],
      [{ h: 1, cells: [{ role: 'face' }, { w: 2.4, role: 'sky' }] }],
    ],
    mix: [
      [{ h: 1, cells: [{ role: 'deckA' }, { w: 1.2, role: 'momo', tilt: 0.06 }, { role: 'deckB' }] }, { h: 0.6, cells: [{ role: 'crowd' }] }],
      [{ h: 1, cells: [{ role: 'deckA', tilt: 0.08 }, { role: 'top' }, { role: 'deckB', tilt: -0.08 }] }],
    ],
  },
  short: {
    calm: [[{ h: 1, cells: [{ role: 'paws' }, { w: 1.8, role: 'wide' }, { role: 'cat' }] }]],
    verse: [
      [{ h: 1, cells: [{ role: 'cat' }, { w: 1.8, role: 'front', tilt: 0.08 }, { role: 'paws' }] }],
      [{ h: 1, cells: [{ w: 1.4, role: 'momo' }, { role: 'deck' }, { w: 1.2, role: 'crowd' }] }],
    ],
    build: [[{ h: 1, cells: [{ role: 'cat', tilt: 0.1 }, { role: 'face', tilt: -0.1 }, { role: 'cat', tilt: 0.1 }, { role: 'eyes' }] }]],
    drop: [[{ h: 1, cells: [{ role: 'crowd', tilt: 0.12 }, { w: 1.7, role: 'low', tilt: -0.1 }, { role: 'cat' }] }]],
    break: [[{ h: 1, cells: [{ w: 2, role: 'moon' }, { role: 'cat' }] }]],
    mix: [[{ h: 1, cells: [{ role: 'deckA' }, { w: 1.3, role: 'momo' }, { role: 'deckB' }] }]],
  },
}
export const MOODS = Object.keys(T.portrait)

const ROLES = {
  wide: ['wide', 'front'],
  front: ['front'],
  momo: ['momo'],
  face: ['face'],
  eyes: ['eyes'],
  paws: ['top', 'deckA', 'deckB', 'back'],
  side: ['side', 'back'],
  back: ['back'],
  top: ['top'],
  deckA: ['deckA'],
  deckB: ['deckB'],
  crowd: ['crowd'],
  low: ['low'],
  sky: ['sky'],
  city: ['city', 'train'],
  moon: ['moon'],
}

// ── the ink ───────────────────────────────────────────────────────────────────
const quadVertex = /* glsl */ `
  varying vec2 vPx;
  void main() {
    vPx = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const COMMON = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // screentone: round dots on a 45-degree grid, \`period\` px apart, covering \`amount\` of the area
  float tone(vec2 px, float period, float amount) {
    vec2 r = vec2(px.x + px.y, px.x - px.y) * 0.70710678 / period;
    vec2 g = fract(r) - 0.5;
    float rad = sqrt(clamp(amount, 0.0, 1.0) / 3.14159) ;
    return 1.0 - smoothstep(rad - 0.08, rad + 0.08, length(g));
  }`
const paperFragment = /* glsl */ `
  uniform vec3 uPaper;
  uniform float uNight;
  uniform float uPr;
  varying vec2 vPx;
  ${COMMON}
  void main() {
    vec2 p = floor(vPx * uPr);
    float grain = (hash(p) - 0.5) * 0.035 + (hash(floor(vPx / 3.0)) - 0.5) * 0.02;
    vec3 c = uPaper + grain;
    vec3 night = vec3(0.035, 0.035, 0.045) + grain * 0.5;
    gl_FragColor = vec4(mix(c, night, uNight), 1.0);
  }`
const panelFragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec4 uBox;        // the picture's box on the screen, px: x, y, w, h
  uniform vec3 uE[4];       // the panel's four edges: inward normal (xy) and offset (z); top, right, bottom, left
  uniform vec4 uInkEdge;    // which edges carry a border
  uniform float uBorder;    // px
  uniform float uPr;
  uniform float uWipe;      // 0..1: how much of the panel has been drawn, from the right
  uniform float uFocus;     // focus lines (集中線)
  uniform vec2 uFocusC;
  uniform float uFocusR;
  uniform float uFlow;      // speed lines (流線)
  uniform float uFlowAng;
  uniform float uTone;      // a gradient of screentone from the top
  uniform float uFlash;
  uniform float uDim;       // the room going grey while the sound is held back
  uniform float uTime;
  uniform float uSeed;
  uniform vec3 uPaper;
  uniform float uNight;
  varying vec2 vPx;
  ${COMMON}
  void main() {
    float d[4];
    float inside = 1e9;
    float rim = 1e9;
    for (int i = 0; i < 4; i++) {
      d[i] = dot(vPx, uE[i].xy) - uE[i].z;
      inside = min(inside, d[i]);
    }
    if (uInkEdge.x > 0.5) rim = min(rim, d[0]);
    if (uInkEdge.y > 0.5) rim = min(rim, d[1]);
    if (uInkEdge.z > 0.5) rim = min(rim, d[2]);
    if (uInkEdge.w > 0.5) rim = min(rim, d[3]);
    float aa = 0.75 / uPr;
    if (inside < -aa) discard;
    float cover = smoothstep(-aa, aa, inside);
    vec2 uv = (vPx - uBox.xy) / uBox.zw;
    // drawn in from the right edge, with a slight slant, the way a hand would ink it
    float w = (1.0 - uv.x) * 0.85 + uv.y * 0.15;
    float drawn = step(w, uWipe * 1.2 - 0.05);
    vec3 col = texture2D(uTex, vec2(uv.x, 1.0 - uv.y)).rgb;
    col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))) * 0.55, uDim);
    float ink = 0.0;
    // screentone from the top: the night air, a weight on a quiet panel
    if (uTone > 0.0) {
      float t = uTone * (1.0 - smoothstep(0.0, 0.75, uv.y));
      col *= 1.0 - 0.8 * tone(vPx, 4.2, t * 0.55);
    }
    // focus lines: wedges from the edge of the panel towards a point, stopping short of it
    if (uFocus > 0.0) {
      vec2 q = vPx - uFocusC;
      float r = length(q);
      float a = atan(q.y, q.x) / 6.2831853 + 0.5;
      float n = 240.0;
      float k = floor(a * n);
      float jitter = floor(uTime * 12.0);
      float h1 = hash(vec2(k, uSeed + jitter));
      float h2 = hash(vec2(k * 1.7, uSeed + 3.1 + jitter));
      float r0 = uFocusR * (0.85 + 1.1 * h2);
      float f = abs(fract(a * n) - 0.5);
      float width = (0.06 + 0.5 * h1 * h1) * smoothstep(r0, r0 + uFocusR * 2.5, r);
      float line = (1.0 - smoothstep(width * 0.5 - 0.04, width * 0.5 + 0.04, f)) * step(0.3, h1);
      ink = max(ink, line * uFocus);
    }
    // speed lines across the panel
    if (uFlow > 0.0) {
      vec2 dir = vec2(cos(uFlowAng), sin(uFlowAng));
      vec2 q = vec2(dot(vPx, dir), dot(vPx, vec2(-dir.y, dir.x)));
      float row = floor(q.y / 3.0);
      float h = hash(vec2(row, uSeed));
      float s = fract(q.x / 520.0 + h * 7.0 - uTime * (0.6 + h * 1.4));
      float line = step(0.55, h) * step(s, 0.18 + 0.4 * h) * (1.0 - step(0.98, fract(q.y / 3.0) + 0.6));
      ink = max(ink, line * uFlow * 0.85);
    }
    col = mix(col, vec3(0.06), ink);
    col = mix(col, vec3(1.0), uFlash);
    // the border
    float border = 1.0 - smoothstep(uBorder - aa, uBorder + aa, rim);
    float paperShows = 1.0 - drawn;
    vec3 paper = mix(uPaper, vec3(0.035, 0.035, 0.045), uNight);
    vec3 c = mix(col, paper, paperShows);
    float borderDrawn = step(w, uWipe * 1.2 + 0.25);
    c = mix(c, vec3(0.05, 0.05, 0.06), border * borderDrawn);
    gl_FragColor = vec4(c, cover);
  }`

export function createPage(renderer, stage) {
  const comp = new THREE.Scene()
  const ortho = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10)
  const unit = () => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3))
    return g
  }
  const setRect = (g, x, y, w, h) => {
    const p = g.attributes.position
    const v = [x, y, x + w, y, x + w, y + h, x, y, x + w, y + h, x, y + h]
    for (let i = 0; i < 6; i++) p.setXYZ(i, v[i * 2], v[i * 2 + 1], 0)
    p.needsUpdate = true
    g.computeBoundingSphere()
  }
  const PAPER = new THREE.Color(0.955, 0.94, 0.905)
  const paperMat = new THREE.ShaderMaterial({ vertexShader: quadVertex, fragmentShader: paperFragment, uniforms: { uPaper: { value: PAPER }, uNight: { value: 0 }, uPr: { value: 1 } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false })
  const paper = new THREE.Mesh(unit(), paperMat)
  paper.frustumCulled = false
  comp.add(paper)

  let W = 2
  let H = 2
  let pr = 1
  let pixel = 2 // CSS px per console pixel
  let cls = 'landscape'
  const margin = { top: 0, right: 0, bottom: 0, left: 0 }
  let gutterH = 12
  let gutterW = 7
  let border = 2
  let night = 0
  let nightTo = 0
  let dim = 0
  const pool = []
  let panels = []
  let current = null // { mood, index, opts }
  let full = null // a camera name when one view fills the screen
  let last = {} // the last template index used per mood

  // where the browser keeps its furniture: read from CSS, which knows the safe areas
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;inset:0;pointer-events:none;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
  document.body.appendChild(probe)
  const safe = () => {
    const s = getComputedStyle(probe)
    return { top: parseFloat(s.paddingTop) || 0, right: parseFloat(s.paddingRight) || 0, bottom: parseFloat(s.paddingBottom) || 0, left: parseFloat(s.paddingLeft) || 0 }
  }

  function resize() {
    W = window.innerWidth
    H = window.innerHeight
    pr = Math.min(window.devicePixelRatio || 1, 2)
    renderer.setPixelRatio(pr)
    renderer.setSize(W, H, false)
    renderer.domElement.style.width = W + 'px'
    renderer.domElement.style.height = H + 'px'
    pixel = Math.max(1, Math.round((H * pr) / LINES)) / pr
    const a = W / H
    const s = safe()
    if (a < 0.9) {
      cls = 'portrait'
      Object.assign(margin, { top: s.top + 34, bottom: s.bottom + 58, left: s.left + 10, right: s.right + 10 })
      gutterH = Math.max(8, Math.min(16, W * 0.026))
    } else if (H < 460) {
      cls = 'short'
      Object.assign(margin, { top: s.top + 26, bottom: s.bottom + 8, left: s.left + 10, right: s.right + 70 })
      gutterH = 8
    } else {
      cls = 'landscape'
      Object.assign(margin, { top: s.top + 40, bottom: s.bottom + 54, left: s.left + 22, right: s.right + 22 })
      gutterH = Math.max(10, Math.min(24, W * 0.012))
    }
    gutterW = Math.round(gutterH * 0.6)
    border = Math.max(1.5, Math.min(3.2, Math.min(W, H) * 0.0042))
    ortho.left = 0
    ortho.right = W
    ortho.top = 0
    ortho.bottom = H
    ortho.updateProjectionMatrix()
    setRect(paper.geometry, 0, 0, W, H)
    paperMat.uniforms.uPr.value = pr
    if (current) relayout()
  }

  // ── building a page ─────────────────────────────────────────────────────────────
  const box = () => ({ x0: margin.left, y0: margin.top, x1: W - margin.right, y1: H - margin.bottom })
  function geometry(rows, b) {
    const PW = b.x1 - b.x0
    const PH = b.y1 - b.y0
    const sumH = rows.reduce((s, r) => s + (r.h || 1), 0)
    const ys = [b.y0]
    let acc = 0
    for (const r of rows) ys.push(b.y0 + (PH * (acc += r.h || 1)) / sumH)
    const hline = (k) => {
      const tilt = k > 0 && k < rows.length ? rows[k - 1].tilt || 0 : 0
      return (x) => ys[k] + tilt * PH * ((b.x1 - x) / PW - 0.5)
    }
    const out = []
    rows.forEach((row, r) => {
      const top = hline(r)
      const bot = hline(r + 1)
      const tOff = r === 0 ? 0 : gutterH / 2
      const bOff = r === rows.length - 1 ? 0 : gutterH / 2
      const mid = (ys[r] + ys[r + 1]) / 2
      const rh = ys[r + 1] - ys[r]
      const sumW = row.cells.reduce((s, c) => s + (c.w || 1), 0)
      const xs = [b.x1]
      let a = 0
      for (const c of row.cells) xs.push(b.x1 - (PW * (a += c.w || 1)) / sumW)
      const vline = (j) => {
        const tilt = j > 0 && j < row.cells.length ? row.cells[j - 1].tilt || 0 : 0
        return (y) => xs[j] + tilt * PW * ((y - mid) / rh)
      }
      row.cells.forEach((cell, j) => {
        const R = vline(j)
        const L = vline(j + 1)
        const rOff = j === 0 ? 0 : gutterW / 2
        const lOff = j === row.cells.length - 1 ? 0 : gutterW / 2
        const meet = (hx, hoff, vx, voff) => {
          let x = vx(mid) + voff
          let y = hx(x) + hoff
          for (let i = 0; i < 4; i++) {
            x = vx(y) + voff
            y = hx(x) + hoff
          }
          return [x, y]
        }
        const TL = meet(top, tOff, L, lOff)
        const TR = meet(top, tOff, R, -rOff)
        const BR = meet(bot, -bOff, R, -rOff)
        const BL = meet(bot, -bOff, L, lOff)
        out.push({ cell, poly: [TL, TR, BR, BL] })
      })
    })
    return out
  }

  function take() {
    return (
      pool.pop() ||
      (() => {
        const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true })
        const mat = new THREE.ShaderMaterial({
          vertexShader: quadVertex,
          fragmentShader: panelFragment,
          transparent: true,
          side: THREE.DoubleSide,
          depthTest: false,
          depthWrite: false,
          uniforms: {
            uTex: { value: rt.texture },
            uBox: { value: new THREE.Vector4() },
            uE: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
            uInkEdge: { value: new THREE.Vector4(1, 1, 1, 1) },
            uBorder: { value: 2 },
            uPr: { value: 1 },
            uWipe: { value: 0 },
            uFocus: { value: 0 },
            uFocusC: { value: new THREE.Vector2() },
            uFocusR: { value: 60 },
            uFlow: { value: 0 },
            uFlowAng: { value: 0 },
            uTone: { value: 0 },
            uFlash: { value: 0 },
            uDim: { value: 0 },
            uTime: { value: 0 },
            uSeed: { value: 0 },
            uPaper: { value: PAPER },
            uNight: { value: 0 },
          },
        })
        const mesh = new THREE.Mesh(unit(), mat)
        mesh.frustumCulled = false
        return { rt, mat, mesh }
      })()
    )
  }
  function give(p) {
    comp.remove(p.res.mesh)
    pool.push(p.res)
  }

  // which camera a role means, given what is going on (and not the same twice on a page where it can help it)
  function cast(role, ctx, used) {
    if (role === 'cat') {
      const n = stage.crowd.length
      if (!n) return { name: 'crowd', spec: SHOTS.crowd }
      // a front-row cat, mostly; not one already on this page
      for (let t = 0; t < 12; t++) {
        const i = Math.floor(Math.random() * Math.min(n, t < 6 ? 14 : n))
        if (!used.has('cat:' + i)) {
          used.add('cat:' + i)
          return { name: 'cat:' + i, cat: i, spec: catShot(stage, i) }
        }
      }
      return { name: 'crowd', spec: SHOTS.crowd }
    }
    if (role === 'deck') role = ctx.deck === 'B' ? 'deckB' : 'deckA'
    const options = ROLES[role] || ['front']
    const name = options.find((o) => !used.has(o)) || options[0]
    used.add(name)
    return { name, spec: SHOTS[name] }
  }

  function place(p, poly, edges = [1, 1, 1, 1]) {
    p.poly = poly
    const xs = poly.map((q) => q[0])
    const ys = poly.map((q) => q[1])
    // the picture's box sits on the console's pixel grid
    const x0 = Math.floor(Math.min(...xs) / pixel) * pixel
    const y0 = Math.floor(Math.min(...ys) / pixel) * pixel
    const w = Math.max(pixel * 4, Math.ceil((Math.max(...xs) - x0) / pixel) * pixel)
    const h = Math.max(pixel * 4, Math.ceil((Math.max(...ys) - y0) / pixel) * pixel)
    p.box = { x: x0, y: y0, w, h }
    p.rw = Math.max(4, Math.round(w / pixel))
    p.rh = Math.max(4, Math.round(h / pixel))
    p.res.rt.setSize(p.rw, p.rh)
    const u = p.res.mat.uniforms
    u.uBox.value.set(x0, y0, w, h)
    for (let i = 0; i < 4; i++) {
      const a = poly[i]
      const b = poly[(i + 1) % 4]
      let nx = -(b[1] - a[1])
      let ny = b[0] - a[0]
      const l = Math.hypot(nx, ny) || 1
      nx /= l
      ny /= l
      u.uE.value[i].set(nx, ny, nx * a[0] + ny * a[1])
    }
    u.uInkEdge.value.fromArray(edges)
    u.uBorder.value = border
    u.uPr.value = pr
    setRect(p.res.mesh.geometry, x0 - 2, y0 - 2, w + 4, h + 4)
    p.view.shape(w / h)
    p.cx = xs.reduce((s, x) => s + x, 0) / 4
    p.cy = ys.reduce((s, y) => s + y, 0) / 4
  }

  // lay out a page. mood: one of MOODS; opts: { ctx: { deck }, instant, night, splash: role, full: name }
  function show(mood, opts = {}) {
    for (const p of panels) give(p)
    panels = []
    const ctx = opts.ctx || {}
    const used = new Set()
    const now = stage.time
    full = opts.full || null
    if (full || opts.splash) {
      const role = full || opts.splash
      const c = full ? { name: full, spec: SHOTS[full] } : cast(role, ctx, used)
      const res = take()
      const p = { res, role, name: c.name, cat: c.cat, view: new View(c.name, c.spec), born: now, delay: 0, fx: {}, index: 0 }
      comp.add(res.mesh)
      place(p, [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, 0, 0])
      p.wipe = 1
      panels.push(p)
      current = { mood, opts, rows: null }
      nightTo = opts.night ? 1 : 0
      if (opts.instant) night = nightTo
      return panels
    }
    const list = T[cls][mood] || T[cls].verse
    let k = opts.index ?? Math.floor(Math.random() * list.length)
    if (opts.index == null && list.length > 1 && k === last[mood]) k = (k + 1) % list.length
    last[mood] = k
    // a mirror image now and then, so the same template does not always lean the same way
    const flip = opts.flip ?? Math.random() < 0.5
    const rows = list[k].map((r) => ({ ...r, tilt: (r.tilt || 0) * (flip ? -1 : 1), cells: r.cells.map((c) => ({ ...c, tilt: (c.tilt || 0) * (flip ? -1 : 1) })) }))
    const geo = geometry(rows, box())
    geo.forEach((g, i) => {
      const c = cast(g.cell.role, ctx, used)
      const res = take()
      const p = { res, role: g.cell.role, name: c.name, cat: c.cat, view: new View(c.name, c.spec), born: now, delay: opts.instant ? 0 : i * 0.07, fx: {}, index: i }
      comp.add(res.mesh)
      place(p, g.poly)
      p.wipe = opts.instant ? 1 : 0
      panels.push(p)
    })
    current = { mood, opts, rows }
    nightTo = opts.night ? 1 : 0
    if (opts.instant) night = nightTo
    return panels
  }
  // one panel blown up to the whole screen, its camera as it was (a visitor's tap)
  function focus(p) {
    for (const q of panels) if (q !== p) give(q)
    panels = [p]
    full = p.name
    p.index = 0
    p.delay = 0
    place(p, [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, 0, 0])
    p.wipe = 1
    current = { mood: current?.mood || 'verse', opts: { ...(current?.opts || {}), focused: true }, rows: null }
    return p
  }
  // after a resize: the same page, the same cameras, laid out again
  function relayout() {
    if (full || !current.rows) {
      for (const p of panels) place(p, [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, 0, 0])
      return
    }
    const geo = geometry(current.rows, box())
    if (geo.length !== panels.length) return show(current.mood, { ...current.opts, instant: true })
    geo.forEach((g, i) => place(panels[i], g.poly))
  }

  // ── drawing ───────────────────────────────────────────────────────────────────
  const tmp = new THREE.Vector3()
  const sp = { x: 0, y: 0, z: 0 }
  function render(dt) {
    const time = stage.time
    night += (nightTo - night) * Math.min(1, dt * 3)
    paperMat.uniforms.uNight.value = night
    for (const p of panels) {
      p.wipe = Math.min(1, Math.max(p.wipe, (time - p.born - p.delay) / 0.22))
      if (p.wipe <= 0) {
        p.res.mesh.visible = false
        continue
      }
      p.res.mesh.visible = true
      p.view.aim(time)
      stage.draw(p.view.camera, p.res.rt, p.rw, p.rh)
      const u = p.res.mat.uniforms
      const fx = p.fx
      u.uWipe.value = p.wipe
      u.uTime.value = time
      u.uSeed.value = p.index * 13.1
      u.uNight.value = night
      u.uDim.value = dim
      // effects decay unless they are kept topped up
      fx.focus = Math.max(0, (fx.focus || 0) - dt * (fx.hold ? 0 : 0.8))
      fx.flash = Math.max(0, (fx.flash || 0) - dt * 3)
      u.uFocus.value = fx.focus
      u.uFlow.value = fx.flow || 0
      u.uFlowAng.value = fx.flowAng || 0
      u.uTone.value = fx.tone || 0
      u.uFlash.value = fx.flash
      if (fx.focus > 0) {
        const at = fx.at ? stage.toScreen(fx.at, p.view.camera, p.box, sp) : { x: p.cx, y: p.cy }
        u.uFocusC.value.set(at.x, at.y)
        u.uFocusR.value = fx.radius || Math.min(p.box.w, p.box.h) * 0.16
      }
    }
    renderer.setRenderTarget(null)
    renderer.setViewport(0, 0, W, H)
    renderer.setScissorTest(false)
    renderer.render(comp, ortho)
  }

  // ── asking where things are ──────────────────────────────────────────────────────
  function panelAt(x, y) {
    for (let i = panels.length - 1; i >= 0; i--) {
      const p = panels[i]
      const e = p.res.mat.uniforms.uE.value
      if (e.every((q) => x * q.x + y * q.y - q.z >= 0)) return p
    }
    return null
  }

  window.addEventListener('resize', resize)
  resize()
  return {
    show,
    focus,
    render,
    resize,
    panelAt,
    get panels() {
      return panels
    },
    get current() {
      return current
    },
    get full() {
      return full
    },
    get size() {
      return { W, H, pixel, pr, cls, margin, border }
    },
    set dim(v) {
      dim = v
    },
    // where a point in the room is on the screen, through a panel's camera
    project(p, panel, out = { x: 0, y: 0, z: 0 }) {
      return stage.toScreen(p, panel.view.camera, panel.box, out)
    },
    tmp,
  }
}
