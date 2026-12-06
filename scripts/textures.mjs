// Every texture on the rooftop, written into assets-src/blender/tex/ for assets-src/blender/build_rave.py.
// Three kinds, as in the tomb before it: small repeating grey "cloth" tiles that the model's vertex colours tint
// (fur, the cats' tabby stripes, the gear's plastic and metal); the pictures the image model drew
// (assets-src/art/raw), cut down to the size a 1996 console would have given them; and everything with lettering
// or lights on it, drawn here pixel by pixel (the mixer's faceplate, the turntables, knob caps, the record, the
// neon signs on the city's roofs). The last two share one sheet, like a console's texture page; atlas.json says
// where each picture is. A picture the image model has not drawn yet gets a flat stand-in of the same size, so
// the model always builds; run this again when it lands.
// usage: node scripts/textures.mjs
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'assets-src/blender/tex')
fs.mkdirSync(OUT, { recursive: true })

function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]

class Canvas {
  constructor(w, h, fill = [0, 0, 0, 0]) {
    this.w = w
    this.h = h
    this.d = new Uint8ClampedArray(w * h * 4)
    this.rect(0, 0, w, h, fill)
  }
  px(x, y, c) {
    x |= 0
    y |= 0
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = (y * this.w + x) * 4
    const a = c[3] === undefined ? 255 : c[3]
    if (a === 255) {
      this.d[i] = c[0]
      this.d[i + 1] = c[1]
      this.d[i + 2] = c[2]
      this.d[i + 3] = 255
    } else {
      const t = a / 255
      this.d[i] = this.d[i] * (1 - t) + c[0] * t
      this.d[i + 1] = this.d[i + 1] * (1 - t) + c[1] * t
      this.d[i + 2] = this.d[i + 2] * (1 - t) + c[2] * t
      this.d[i + 3] = Math.max(this.d[i + 3], a)
    }
  }
  get(x, y) {
    const i = (Math.min(this.h - 1, Math.max(0, y | 0)) * this.w + Math.min(this.w - 1, Math.max(0, x | 0))) * 4
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]]
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c)
  }
  frame(x, y, w, h, c) {
    this.rect(x, y, w, 1, c)
    this.rect(x, y + h - 1, w, 1, c)
    this.rect(x, y, 1, h, c)
    this.rect(x + w - 1, y, 1, h, c)
  }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
    for (let i = 0; i <= n; i++) this.px(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c)
  }
  disc(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.px(x, y, c)
  }
  blit(src, dx, dy) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const i = (y * src.w + x) * 4
        this.px(dx + x, dy + y, [src.d[i], src.d[i + 1], src.d[i + 2], src.d[i + 3]])
      }
  }
  // sprinkle: nudge every pixel a little lighter or darker, so flat areas read as printed, not as plastic
  grain(r, amount) {
    for (let i = 0; i < this.d.length; i += 4) {
      if (!this.d[i + 3]) continue
      const k = 1 + (r() - 0.5) * amount
      this.d[i] *= k
      this.d[i + 1] *= k
      this.d[i + 2] *= k
    }
    return this
  }
  // palette: a 256-colour sheet, as the console kept its textures (and a quarter of the bytes)
  save(file, { palette = false } = {}) {
    return sharp(Buffer.from(this.d.buffer), { raw: { width: this.w, height: this.h, channels: 4 } }).png(palette ? { palette: true, colours: 256, dither: 0.6, effort: 10 } : {}).toFile(path.join(OUT, file))
  }
}

// ── pixel fonts: Latin 5x7 and 3x5, and a handful of katakana at 7x7 for the neon on the city's roofs ─────
const F57 = {
  A: '.###.#...##...#######...##...##...#', B: '####.#...##...#####.#...##...#####.', C: '.###.#...##....#....#....#...#.###.', D: '####.#...##...##...##...##...#####.',
  E: '######....#....####.#....#....#####', F: '######....#....####.#....#....#....', G: '.###.#...##....#.####...##...#.###.', H: '#...##...##...#######...##...##...#',
  I: '.###...#....#....#....#....#...###.', J: '..###...#....#....#....#.#..#..##..', K: '#...##..#.#.#..##...#.#..#..#.#...#', L: '#....#....#....#....#....#....#####',
  M: '#...###.###.#.##.#.##...##...##...#', N: '#...###..##.#.##..###...##...##...#', O: '.###.#...##...##...##...##...#.###.', P: '####.#...##...#####.#....#....#....',
  Q: '.###.#...##...##...##.#.##..#..##.#', R: '####.#...##...#####.#.#..#..#.#...#', S: '.#####....#.....###.....#....#####.', T: '#####..#....#....#....#....#....#..',
  U: '#...##...##...##...##...##...#.###.', V: '#...##...##...##...##...#.#.#...#..', W: '#...##...##...##.#.##.#.###.###...#', X: '#...##...#.#.#...#...#.#.#...##...#',
  Y: '#...##...#.#.#...#....#....#....#..', Z: '#####....#...#...#...#...#....#####',
  0: '.###.#...##..###.#.###..##...#.###.', 1: '..#...##....#....#....#....#...###.', 2: '.###.#...#....#...#...#...#...#####', 3: '####.....#....#.###.....#....#####.',
  4: '...#...##..#.#.#..#.#####...#....#.', 5: '######....####.....#....##...#.###.', 6: '.###.#....#....####.#...##...#.###.', 7: '#####....#...#...#....#....#....#..',
  8: '.###.#...##...#.###.#...##...#.###.', 9: '.###.#...##...#.####....#....#.###.',
  '/': '....#....#...#...#...#...#....#....', '.': '.........................##...##...', '-': '...............#####...............', ':': '......##...##.........##...##......',
  ' ': '...................................', '!': '..#....#....#....#....#.........#..', '+': '.......#....#..#####..#....#.......',
}
const F35 = {
  A: '.#.#.#####.##.#', B: '##.#.###.#.###.', C: '.###..#..#...##', D: '##.#.##.##.###.', E: '####..##.#..###', F: '####..##.#..#..', G: '.###..#.##.#.##', H: '#.##.#####.##.#',
  I: '###.#..#..#.###', J: '..#..#..##.#.#.', K: '#.##.###.#.##.#', L: '#..#..#..#..###', M: '#.########.##.#', N: '##.#.##.##.##.#', O: '.#.#.##.##.#.#.', P: '##.#.###.#..#..',
  Q: '.#.#.##.#.#..##', R: '##.#.###.#.##.#', S: '.###...#...###.', T: '###.#..#..#..#.', U: '#.##.##.##.####', V: '#.##.##.##.#.#.', W: '#.##.#######.##', X: '#.##.#.#.#.##.#',
  Y: '#.##.#.#..#..#.', Z: '###..#.#.#..###',
  0: '####.##.##.####', 1: '.#.##..#..#.###', 2: '##...#.#.#..###', 3: '##...#.#...###.', 4: '#.##.####..#..#', 5: '####..##...###.', 6: '.###..####.####', 7: '###..#.#..#..#.',
  8: '####.#####.####', 9: '####.####..###.', '/': '..#..#.#.#..#..', '+': '....#.###.#....', '-': '......###......', '.': '.............#.', ':': '....#.....#....', ' ': '...............',
}
// katakana, 7x7, row by row
const KANA = {
  カ: ['..#....', '#######', '..#...#', '..#...#', '.#....#', '.#....#', '#...##.'],
  ラ: ['.#####.', '.......', '#######', '......#', '.....#.', '....#..', '..##...'],
  オ: ['....#..', '#######', '....#..', '...##..', '..#.#..', '.#..#..', '#..##..'],
  ケ: ['.#.....', '.######', '#...#..', '....#..', '....#..', '...#...', '..#....'],
  ー: ['.......', '.......', '.......', '#######', '.......', '.......', '.......'],
  メ: ['.....#.', '.....#.', '.#..#..', '..##...', '...##..', '..#..#.', '##.....'],
  ン: ['#......', '.#....#', '......#', '.....#.', '....#..', '..##...', '##.....'],
  ニ: ['.......', '.#####.', '.......', '.......', '.......', '#######', '.......'],
  ャ: ['.......', '.......', '.#.....', '.#####.', '.#..#..', '..#....', '..#....'],
  ホ: ['...#...', '#######', '...#...', '.#.#.#.', '#..#..#', '...#...', '..##...'],
  テ: ['.#####.', '.......', '#######', '...#...', '...#...', '..#....', '.#.....'],
  ル: ['.#..#..', '.#..#..', '.#..#..', '.#..#..', '.#..#.#', '#...##.', '#...#..'],
  ス: ['.#####.', '.....#.', '....#..', '...#...', '..#.#..', '.#...#.', '#.....#'],
  ナ: ['...#...', '#######', '...#...', '...#...', '..#....', '.#.....', '#......'],
  ッ: ['.......', '.......', '#.#..#.', '#.#..#.', '....#..', '...#...', '.##....'],
  ク: ['..#....', '.######', '#.....#', '.....#.', '....#..', '...#...', '.##....'],
}
function text(cv, str, x, y, c, { font = F57, scale = 1, spacing = 1 } = {}) {
  const [gw, gh] = font === F57 ? [5, 7] : [3, 5]
  let cx = x
  for (const ch of String(str).toUpperCase()) {
    const g = font[ch] || font[' ']
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (g[j * gw + i] === '#') cv.rect(cx + i * scale, y + j * scale, scale, scale, c)
    cx += (gw + spacing) * scale
  }
  return cx - x - spacing * scale
}
const width = (str, { font = F57, scale = 1, spacing = 1 } = {}) => String(str).length * ((font === F57 ? 5 : 3) + spacing) * scale - spacing * scale
const centred = (cv, str, cx, y, c, o = {}) => text(cv, str, Math.round(cx - width(str, o) / 2), y, c, o)
function kana(cv, ch, x, y, c, scale = 1) {
  const g = KANA[ch]
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if (g[j][i] === '#') cv.rect(x + i * scale, y + j * scale, scale, scale, c)
}

// ── tiles: grey detail around white, 32px square, repeating; the vertex colour gives each its colour ─────
const TILE = 32
function tile(name, paint) {
  const cv = new Canvas(TILE, TILE, [255, 255, 255, 255])
  paint(cv, rng(name.length * 7919 + name.charCodeAt(0) * 31))
  return cv.save(`tile_${name}.png`)
}
const grey = (v) => [v, v, v, 255]
// short soft strokes running down, the way fur lies: the cats' coats
function fur(cv, r, lo = 222) {
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) cv.px(x, y, grey(lo + 14 + Math.floor(r() * 10)))
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(r() * TILE)
    const y = Math.floor(r() * TILE)
    const len = 2 + Math.floor(r() * 3)
    const v = r() < 0.6 ? lo - 6 + Math.floor(r() * 10) : 255
    for (let k = 0; k < len; k++) cv.px((x + (k > 1 && r() < 0.3 ? 1 : 0)) % TILE, (y + k) % TILE, grey(v))
  }
}
const tiles = [
  tile('fur', (cv, r) => fur(cv, r)),
  // a tabby's mackerel stripes: dark wavy bands across the tile (round a sitting cat, as its stripes run)
  tile('tabby', (cv, r) => {
    fur(cv, r)
    for (let x = 0; x < TILE; x++) {
      const wob = Math.sin((x / TILE) * Math.PI * 2) * 1.6 + Math.sin((x / TILE) * Math.PI * 6 + 1) * 0.7
      for (const [y0, w] of [[5, 4], [21, 3]])
        for (let k = 0; k < w + (r() < 0.3 ? 1 : 0); k++) {
          const y = Math.round(y0 + wob + k)
          const v = 118 + Math.floor(r() * 26)
          cv.px(x, (y + TILE) % TILE, grey(v))
        }
    }
  }),
  tile('skin', (cv, r) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) cv.px(x, y, grey(236 + Math.floor(r() * 14)))
    for (let i = 0; i < 26; i++) cv.px(r() * TILE, r() * TILE, grey(196 + Math.floor(r() * 22)))
    for (let i = 0; i < 16; i++) cv.px(r() * TILE, r() * TILE, grey(255))
  }),
  tile('fabric', (cv, r) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) cv.px(x, y, grey(((x >> 1) + (y >> 1)) % 2 ? 236 : 212 + Math.floor(r() * 10)))
    for (let y = 0; y < TILE; y += 2) for (let x = y % 4 ? 1 : 0; x < TILE; x += 4) cv.px(x, y, grey(196))
  }),
  tile('leather', (cv, r) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) cv.px(x, y, grey(222 + Math.floor(r() * 26)))
    for (let i = 0; i < 36; i++) cv.px(r() * TILE, r() * TILE, grey(184 + Math.floor(r() * 20)))
  }),
  tile('metal', (cv, r) => {
    for (let y = 0; y < TILE; y++) {
      const row = 224 + Math.floor(r() * 26)
      for (let x = 0; x < TILE; x++) cv.px(x, y, grey(row + Math.floor(r() * 8)))
    }
    for (let i = 0; i < 7; i++) cv.rect(Math.floor(r() * TILE), Math.floor(r() * TILE), 3 + Math.floor(r() * 5), 1, grey(255))
  }),
  tile('plastic', (cv, r) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) cv.px(x, y, grey(240 + Math.floor(r() * 10)))
    for (let i = 0; i < 10; i++) cv.px(r() * TILE, r() * TILE, grey(224))
  }),
  tile('wood', (cv, r) => {
    for (let x = 0; x < TILE; x++) {
      const col = 222 + Math.floor(r() * 26)
      for (let y = 0; y < TILE; y++) cv.px(x, y, grey(col + Math.floor(r() * 8)))
    }
    for (let i = 0; i < 4; i++) cv.rect(Math.floor(r() * TILE), 0, 1, TILE, grey(190))
  }),
  tile('rubber', (cv, r) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) cv.px(x, y, grey(228 + Math.floor(r() * 22)))
    for (let y = 3; y < TILE; y += 8) cv.rect(0, y, TILE, 1, grey(204))
  }),
]

// ── the sheet: pictures and labels ────────────────────────────────────────
const LAYOUT = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/dj/layout.json'), 'utf8'))
const RAW = path.join(ROOT, 'assets-src/art/raw')
const A = (c, a = 255) => [...c, a]
const art = []
const missing = []
function label(name, w, h, paint) {
  const cv = new Canvas(w, h, [0, 0, 0, 0])
  paint(cv, rng(name.length * 131 + w * 17 + h))
  art.push({ name, cv })
  return cv
}
// one of the image model's pictures, cut down to w x h. `crop` is [left, top, width, height] as fractions, or
// 'alpha' for the box round its solid pixels. `alpha` keeps its transparency (a fence, the moon). A picture not
// drawn yet is a flat stand-in in `stand` colour.
async function picture(name, file, w, h, { crop, sat = 1.1, alpha = false, stand = 0x6a6a72 } = {}) {
  const src = path.join(RAW, file + '.png')
  if (!fs.existsSync(src)) {
    missing.push(file)
    return label(name, w, h, (cv, r) => {
      cv.rect(0, 0, w, h, A(hex(stand), alpha ? 160 : 255))
      cv.frame(0, 0, w, h, A(hex(stand).map((v) => v * 0.7)))
      cv.grain(r, 0.12)
    })
  }
  let img = sharp(src)
  if (!alpha) img = img.removeAlpha()
  const m = await img.metadata()
  if (crop === 'alpha') {
    const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    let [x0, y0, x1, y1] = [info.width, info.height, 0, 0]
    for (let y = 0; y < info.height; y++)
      for (let x = 0; x < info.width; x++)
        if (data[(y * info.width + x) * 4 + 3] > 128) {
          x0 = Math.min(x0, x)
          y0 = Math.min(y0, y)
          x1 = Math.max(x1, x)
          y1 = Math.max(y1, y)
        }
    img = img.extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
  } else if (crop) {
    img = img.extract({ left: Math.round(crop[0] * m.width), top: Math.round(crop[1] * m.height), width: Math.round(crop[2] * m.width), height: Math.round(crop[3] * m.height) })
  }
  const data = await img.resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).sharpen({ sigma: 0.7 }).modulate({ saturation: sat }).ensureAlpha().raw().toBuffer()
  const cv = new Canvas(w, h)
  cv.d.set(data)
  if (alpha) for (let i = 3; i < cv.d.length; i += 4) cv.d[i] = cv.d[i] > 128 ? 255 : 0 // hard edges, as the console had them
  art.push({ name, cv })
  return cv
}

// The rooftop. Sizes are what a console would have spent: a wall or floor block is 64 pixels.
await picture('roof-floor', 'roof-floor', 64, 64, { stand: 0x4f5e52 })
await picture('parapet', 'parapet', 64, 64, { stand: 0x7a7a78 })
await picture('fence', 'fence', 64, 64, { alpha: true, stand: 0x9a9ea4 })
await picture('tank-panel', 'tank-panel', 64, 64, { stand: 0x8aa0b4 })
await picture('crate-side', 'crate-side', 64, 40, { stand: 0xb0b0b0, sat: 0.6 })
await picture('plywood', 'plywood', 64, 64, { stand: 0xb48a58 })
await picture('ac-front', 'ac-front', 64, 64, { stand: 0xcab89a })
await picture('vending', 'vending', 64, 96, { stand: 0xc83a32 })
await picture('stair-door', 'stair-door', 64, 96, { stand: 0x6f6f70 })
await picture('stair-wall', 'stair-wall', 64, 64, { stand: 0xa48c6c })
await picture('flyers', 'flyers', 96, 64, { stand: 0xd04a90, sat: 1.15 })
await picture('shrine', 'shrine', 64, 64, { stand: 0x6a4a32 })
await picture('banner', 'banner', 192, 64, { stand: 0xe8e4da, sat: 1.0 })
await picture('city-a', 'city-a', 96, 144, { stand: 0x232a44 })
await picture('city-b', 'city-b', 96, 144, { stand: 0x262a3c })
await picture('city-c', 'city-c', 96, 144, { stand: 0x1e2440, sat: 1.25 })
await picture('sky', 'sky', 192, 128, { stand: 0x0e1638, sat: 1.0 })
await picture('moon', 'moon', 64, 64, { alpha: true, crop: 'alpha', stand: 0xeee6c8, sat: 1.0 })
await picture('train-side', 'train-side', 96, 64, { stand: 0x8a8e94 })
await picture('towel', 'towel', 48, 48, { stand: 0xe85a9a })
await picture('speaker', 'speaker', 64, 96, { stand: 0x2a2a2e })
// the tomb's wooden crate, without its painted border: the planks and the brace, for the record box
await picture('crate', 'crate', 64, 64, { crop: [0.12, 0.12, 0.76, 0.76], stand: 0x9a7448 })
// record sleeves, if any have been drawn (assets-src/art/raw/sleeve-<id>.png): a deck's label can show one
const SLEEVES = fs.existsSync(RAW) ? fs.readdirSync(RAW).filter((f) => /^sleeve-.+\.png$/.test(f)).map((f) => f.slice(7, -4)) : []
for (const id of SLEEVES) await picture(`sleeve_${id}`, `sleeve-${id}`, 32, 32, { sat: 1.2 })

const C = {
  panel: hex(0x22242b), strip: hex(0x2b2e37), edge: hex(0x14151a), line: hex(0x3d404b), ink: hex(0x0c0c10), print: hex(0xc9ccd6), dim: hex(0x7d808c),
  white: hex(0xf4f1e8), silver: hex(0xb4b7be), silverDark: hex(0x8c8f97), red: hex(0xd8382e), green: hex(0x4be06a), amber: hex(0xf2b33a), teal: hex(0x35c4b5), gold: hex(0xe0b04a), pink: hex(0xff5aa8),
}
const PXM = 200 // the gear is printed at 200 pixels to the metre

// the mixer's faceplate, as the DJ sees it from above: their left is the left, far from them is the top
{
  const M = LAYOUT.mixer
  const W = Math.round(M.w * PXM)
  const H = Math.round(M.d * PXM)
  const X = (x) => Math.round((M.w / 2 - x) * PXM)
  const Y = (z) => Math.round((M.d / 2 - z) * PXM)
  const small = { font: F35 }
  label('mixer_face', W, H, (cv, r) => {
    cv.rect(0, 0, W, H, A(C.panel))
    cv.frame(0, 0, W, H, A(C.line))
    // a scale of dots round a knob, from seven o'clock to five o'clock
    const dial = (x, y, rr, mark = C.print) => {
      for (let k = 0; k <= 10; k++) {
        const a = ((-135 + 27 * k) * Math.PI) / 180
        cv.px(Math.round(x + Math.sin(a) * rr - 0.5), Math.round(y - Math.cos(a) * rr - 0.5), A(k === 5 ? C.white : k === 0 || k === 10 ? mark : C.dim))
      }
      cv.disc(x, y, rr - 2, rr - 2, A(C.ink))
    }
    for (const ch of ['A', 'B']) {
      const x = X(LAYOUT.strip[ch])
      const out = ch === 'A' ? -1 : 1 // the side of the strip that faces away from the middle
      cv.rect(x - 17, 3, 35, H - 6, A(C.strip))
      cv.frame(x - 17, 3, 35, H - 6, A(C.edge))
      centred(cv, 'TRIM', x + 1, 1, A(C.print), small)
      for (const [row, z] of Object.entries(LAYOUT.rows)) {
        const y = Y(z)
        const big = row === 'filter'
        dial(x, y, Math.round((big ? LAYOUT.knob.big : LAYOUT.knob.r) * PXM) + 2, big ? C.teal : C.print)
        const name = { hi: 'HI', mid: 'MID', low: 'LOW', filter: 'FLT' }[row]
        if (name) text(cv, name, out < 0 ? x - 16 : x + 17 - width(name, small), y + (big ? 9 : 6), A(big ? C.teal : C.dim), small)
      }
      // the fader's slot and its scale
      const y0 = Y(LAYOUT.fader.z1)
      const y1 = Y(LAYOUT.fader.z0)
      cv.rect(x - 1, y0 - 2, 3, y1 - y0 + 5, A(C.ink))
      for (let k = 0; k <= 10; k++) {
        const y = Math.round(y0 + ((y1 - y0) * k) / 10)
        cv.rect(x - (k % 5 ? 5 : 7), y, k % 5 ? 2 : 4, 1, A(k === 0 ? C.white : C.dim))
        cv.rect(x + 4, y, k % 5 ? 2 : 4, 1, A(k === 0 ? C.white : C.dim))
      }
      text(cv, ch, out < 0 ? x - 15 : x + 13, y1 - 3, A(C.amber))
      // level meter backing
      const mx = X(Math.sign(LAYOUT.strip[ch]) * LAYOUT.meter.ch)
      cv.rect(mx - 3, Y(LAYOUT.meter.z1) - 2, 6, Y(LAYOUT.meter.z0) - Y(LAYOUT.meter.z1) + 4, A(C.ink))
      // cue button
      const cx = X(Math.sign(LAYOUT.strip[ch]) * LAYOUT.cue.x)
      centred(cv, 'CUE', cx + 1, Y(LAYOUT.cue.z) - 11, A(C.dim), small)
      cv.rect(cx - 5, Y(LAYOUT.cue.z) - 5, 10, 10, A(C.ink))
    }
    const mid = X(0)
    centred(cv, 'MASTER', mid + 1, 1, A(C.print), small)
    dial(X(LAYOUT.master.x), Y(LAYOUT.master.z), Math.round(LAYOUT.knob.r * PXM) + 2, C.red)
    cv.rect(mid - 8, Y(LAYOUT.meter.z1) - 2, 16, Y(LAYOUT.meter.z0) - Y(LAYOUT.meter.z1) + 4, A(C.ink))
    for (const [name, at] of [['ECHO', LAYOUT.echo], ['VERB', LAYOUT.reverb]]) {
      dial(X(at.x), Y(at.z), Math.round(LAYOUT.knob.r * PXM) + 2, C.amber)
      centred(cv, name, X(at.x) + 1, Y(at.z) - 14, A(C.amber), small)
    }
    // effects switch: A, both, B
    const sy = Y(LAYOUT.fxsel.z)
    centred(cv, 'FX', mid + 1, sy + 4, A(C.amber), small)
    cv.rect(mid - 9, sy - 1, 19, 3, A(C.ink))
    text(cv, 'A', mid - 15, sy - 2, A(C.dim), small)
    text(cv, 'B', mid + 13, sy - 2, A(C.dim), small)
    // crossfader
    const xy = Y(LAYOUT.xfader.z)
    const t = Math.round(LAYOUT.xfader.travel * PXM)
    cv.rect(mid - t - 3, xy - 1, t * 2 + 7, 3, A(C.ink))
    for (let k = -2; k <= 2; k++) cv.rect(mid + Math.round((k * t) / 2), xy + 3, 1, k ? 2 : 3, A(k ? C.dim : C.white))
    centred(cv, 'NYA-900', mid + 1, H - 6, A(C.pink), small)
    cv.grain(r, 0.05)
  })
}

// a turntable from above, the same way round
{
  const D = LAYOUT.deck
  const W = Math.round(D.w * PXM)
  const H = Math.round(D.d * PXM)
  const X = (x) => Math.round((D.w / 2 - x) * PXM)
  const Y = (z) => Math.round((D.d / 2 - z) * PXM)
  const small = { font: F35 }
  label('deck_top', W, H, (cv, r) => {
    for (let y = 0; y < H; y++) {
      const row = 176 + Math.floor(r() * 12)
      for (let x = 0; x < W; x++) cv.px(x, y, [row + Math.floor(r() * 6), row + 3 + Math.floor(r() * 6), row + 10 + Math.floor(r() * 6), 255])
    }
    cv.frame(0, 0, W, H, A(C.silverDark))
    cv.frame(1, 1, W - 2, H - 2, A(hex(0xd6d9df)))
    // the well the platter turns in
    const px = X(LAYOUT.platter.x)
    const py = Y(LAYOUT.platter.z)
    const pr = Math.round(LAYOUT.platter.r * PXM)
    cv.disc(px, py, pr + 3, pr + 3, A(C.silverDark))
    cv.disc(px, py, pr + 2, pr + 2, A(C.ink))
    // pitch: a long slot with the scale beside it; towards the DJ is faster
    const sx = X(LAYOUT.pitch.x)
    const sy = Y(LAYOUT.pitch.z)
    const t = Math.round(LAYOUT.pitch.travel * PXM)
    cv.rect(sx - 6, sy - t - 6, 13, t * 2 + 13, A(C.silverDark))
    cv.rect(sx - 1, sy - t - 3, 3, t * 2 + 7, A(C.ink))
    for (let k = -8; k <= 8; k += 2) {
      const y = sy + Math.round((k * t) / 8)
      cv.rect(sx - 5, y, k % 4 ? 2 : 3, 1, A(k ? C.ink : C.green))
      cv.rect(sx + 3, y, k % 4 ? 2 : 3, 1, A(k ? C.ink : C.green))
    }
    centred(cv, 'PITCH', sx - 2, sy - t - 13, A(C.ink), small)
    text(cv, '-', sx + 8, sy - t - 2, A(C.ink), small)
    text(cv, '+', sx + 8, sy + t - 3, A(C.ink), small)
    // tonearm base, and the weight for 45s in the far corner
    cv.disc(X(LAYOUT.tonearm.x), Y(LAYOUT.tonearm.z), 11, 11, A(C.silverDark))
    cv.disc(X(LAYOUT.tonearm.x), Y(LAYOUT.tonearm.z), 9, 9, A(hex(0x2a2c33)))
    cv.disc(X(0.33), Y(0.25), 7, 7, A(hex(0xdadde3)))
    cv.disc(X(0.33), Y(0.25), 2, 2, A(C.ink))
    // start/stop, 33 and 45, the power dial with its red lamp
    const bx = X(LAYOUT.start.x)
    const by = Y(LAYOUT.start.z)
    cv.rect(bx - 10, by - 10, 20, 20, A(C.ink))
    text(cv, 'START', bx - 9, by - 17, A(C.ink), small)
    for (const [n, dx] of [['33', 0.11], ['45', 0.18]]) {
      const x = X(LAYOUT.start.x - dx)
      cv.rect(x - 5, by - 1, 10, 9, A(C.ink))
      centred(cv, n, x + 1, by - 8, A(C.ink), small)
    }
    cv.disc(X(0.33), Y(-0.12), 8, 8, A(C.silverDark))
    cv.disc(X(0.33), Y(-0.12), 6, 6, A(hex(0x2a2c33)))
    cv.rect(X(0.33) + 8, Y(-0.12) - 2, 3, 4, A(C.red))
    centred(cv, 'QUARTZ SL-1996', X(-0.05), H - 8, A(C.silverDark), small)
  })
}

// a record: grooves, the gaps between tracks, the run-out. The label is another picture, laid on top.
label('vinyl', 64, 64, (cv, r) => {
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32)
      if (d > 32) continue
      const gap = Math.abs(d - 17) < 0.6 || Math.abs(d - 23.5) < 0.6 || Math.abs(d - 28) < 0.5
      let v = gap ? 52 : d > 30.5 ? 44 : d < 12 ? 30 : 17 + (Math.floor(d * 2) % 2) * 9 + Math.floor(r() * 5)
      // a scuff, so that it can be seen to turn
      if (Math.abs(Math.atan2(y - 32, x - 32) - 0.6) < 0.05 && d > 14 && d < 22) v += 34
      cv.px(x, y, [v, v, v + 3, 255])
    }
})
// the label on a record until a sleeve is chosen: pink paper, a black paw print, the spindle hole
label('sleeve_blank', 32, 32, (cv) => {
  cv.disc(16, 16, 16, 16, A(hex(0xf06aa8)))
  cv.disc(16, 16, 14.5, 14.5, A(hex(0xff8cc0)))
  cv.disc(16, 19, 5.2, 4.4, A(C.ink))
  for (const [x, y] of [[10, 12.5], [14, 9.5], [18, 9.5], [22, 12.5]]) cv.disc(x, y, 1.9, 2.3, A(C.ink))
  cv.disc(16, 16, 1.3, 1.3, A(hex(0x2a1420)))
})
// knob caps from above: a pointer line that points away from the DJ at noon
for (const [name, cap, rim] of [['knob_dark', 0x33353d, 0x15161a], ['knob_teal', 0x2aa79a, 0x12534d], ['knob_red', 0xb5372f, 0x561712], ['knob_amber', 0xd09a2c, 0x62440c]])
  label(name, 16, 16, (cv) => {
    cv.disc(8, 8, 8, 8, A(hex(rim)))
    cv.disc(8, 8, 6.5, 6.5, A(hex(cap)))
    cv.rect(7, 0, 2, 8, A(C.white))
  })
// a woofer, straight on
label('cone', 32, 32, (cv, r) => {
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16) / 16
      if (d > 1) continue
      const v = d > 0.86 ? 22 : d < 0.3 ? 30 + (d < 0.16 ? 26 : 0) : 150 - (1 - d) * 70 + Math.floor(r() * 12) - (Math.floor(d * 22) % 3 === 0 ? 14 : 0)
      cv.px(x, y, [v, v, v, 255])
    }
})
// the cloth on the front of the table
label('table_sign', 96, 20, (cv, r) => {
  cv.rect(0, 0, 96, 20, A(hex(0x16131c)))
  cv.frame(1, 1, 94, 18, A(C.pink))
  centred(cv, 'DJ MOMO', 48, 6, A(hex(0xfff2f8)))
  for (const x of [8, 88]) {
    cv.disc(x, 11, 3, 2.6, A(C.pink))
    for (const dx of [-3, -1, 1, 3]) cv.px(x + dx, 6 + (Math.abs(dx) === 3 ? 1 : 0), A(C.pink))
  }
  cv.grain(r, 0.1)
})
// a cat's eye, its iris: yellow-green, lighter round the middle, a dark rim, fine streaks out from the centre
label('iris', 32, 32, (cv, r) => {
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16
      const dy = y + 0.5 - 16
      const d = Math.hypot(dx, dy) / 16
      if (d > 1) continue
      const a = Math.atan2(dy, dx)
      const streak = 0.06 * Math.sin(a * 23 + Math.sin(a * 7) * 2) + (r() - 0.5) * 0.05
      const t = Math.min(1, d)
      // centre a warm yellow, out to green, the edge nearly black
      let c = [212 - 60 * t, 226 - 14 * t, 70 - 30 * t]
      if (d > 0.84) c = c.map((v) => v * 0.35)
      cv.px(x, y, A(c.map((v) => Math.max(0, Math.min(255, v * (1 + streak))))))
    }
  cv.disc(16, 16, 4.5, 4.5, A([236, 236, 128], 120)) // a lighter ring round the pupil
})
// a beer crate from above: the rim and the grid of bottle cells (grey: the vertex colour makes it yellow, red or blue)
label('crate-top', 40, 32, (cv, r) => {
  cv.rect(0, 0, 40, 32, A([196, 196, 196]))
  cv.frame(0, 0, 40, 32, A([236, 236, 236]))
  cv.frame(1, 1, 38, 30, A([224, 224, 224]))
  for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) cv.rect(3 + i * 7 + 1, 3 + j * 7 + 1, 5, 5, A([58, 58, 62]))
  cv.grain(r, 0.08)
})
// a mirror ball's facets: small squares of glass in different greys
label('mirror', 32, 32, (cv, r) => {
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const v = 70 + Math.floor(r() * 170)
      const tint = r() < 0.15 ? [v * 0.8, v * 0.9, v] : [v, v, v]
      cv.rect(i * 4, j * 4, 4, 4, A(tint))
      cv.rect(i * 4, j * 4, 4, 1, A([40, 40, 46]))
      cv.rect(i * 4, j * 4, 1, 4, A([40, 40, 46]))
      if (r() < 0.1) cv.px(i * 4 + 2, j * 4 + 2, A([255, 255, 255]))
    }
})
// a lattice tower's face: two legs, a horizontal at the top and the bottom, an X between; transparent elsewhere
label('lattice', 32, 32, (cv) => {
  const c = A([236, 236, 236])
  cv.rect(0, 0, 3, 32, c)
  cv.rect(29, 0, 3, 32, c)
  cv.rect(0, 0, 32, 2, c)
  cv.rect(0, 30, 32, 2, c)
  for (let k = 0; k < 32; k++) {
    cv.rect(k, k, 2, 1, c)
    cv.rect(31 - k, k, 2, 1, c)
  }
})
// neon on the city's roofs, in katakana: a bright core, a coloured glow round it, on a dark board
function neon(name, chars, col, { scale = 1, latin = false } = {}) {
  const g = 7 * scale
  const n = [...chars].length
  const w = latin ? width(chars, { scale }) + 8 : n * (g + scale) - scale + 8
  const h = g + 8
  label(name, w, h, (cv) => {
    cv.rect(0, 0, w, h, A(hex(0x0b0a12)))
    cv.frame(0, 0, w, h, A(hex(0x24222e)))
    const core = new Canvas(w, h)
    if (latin) text(core, chars, 4, 4, A([255, 255, 255]), { scale })
    else [...chars].forEach((ch, i) => kana(core, ch, 4 + i * (g + scale), 4, A([255, 255, 255]), scale))
    const lit = (x, y) => core.get(x, y)[3] > 0
    const c = hex(col)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (lit(x, y)) cv.px(x, y, A(c.map((v) => Math.min(255, v * 0.35 + 175))))
        else if (lit(x - 1, y) || lit(x + 1, y) || lit(x, y - 1) || lit(x, y + 1)) cv.px(x, y, A(c))
        else if (lit(x - 2, y) || lit(x + 2, y) || lit(x, y - 2) || lit(x, y + 2) || lit(x - 1, y - 1) || lit(x + 1, y + 1) || lit(x - 1, y + 1) || lit(x + 1, y - 1)) cv.px(x, y, A(c.map((v) => v * 0.4)))
      }
  })
}
neon('sign-karaoke', 'カラオケ', 0x36e0e0, { scale: 2 })
neon('sign-ramen', 'ラーメン', 0xffc23a, { scale: 2 })
neon('sign-nya', 'ニャー', 0xff3d9a, { scale: 2 })
neon('sign-hotel', 'ホテル', 0xff4a4a, { scale: 2 })
neon('sign-snack', 'スナック', 0xc86bff, { scale: 2 })
neon('sign-24h', '24H', 0x49e06a, { scale: 2, latin: true })
neon('sign-bar', 'BAR', 0x36a0ff, { scale: 2, latin: true })
label('white', 8, 8, (cv) => cv.rect(0, 0, 8, 8, [255, 255, 255, 255]))

// shelf-pack everything into one sheet, with a gutter, and bleed each picture's own edge into the gutter
const SW = 1024
let SH = 512
const pack = (H) => {
  const labels = {}
  let x = 2
  let y = 2
  let rowH = 0
  for (const { name, cv } of art) {
    if (x + cv.w + 2 > SW) {
      x = 2
      y += rowH + 4
      rowH = 0
    }
    labels[name] = { x, y, w: cv.w, h: cv.h }
    x += cv.w + 4
    rowH = Math.max(rowH, cv.h)
  }
  return { labels, used: y + rowH, fits: y + rowH + 2 <= H }
}
art.sort((a, b) => b.cv.h - a.cv.h || b.cv.w - a.cv.w)
let packed = pack(SH)
if (!packed.fits) packed = pack((SH = 1024))
if (!packed.fits) throw new Error('the sheet is full')
const sheet = new Canvas(SW, SH, [0, 0, 0, 0])
const CLEAR = ['fence', 'moon', 'lattice'] // a picture with see-through parts keeps a see-through edge
for (const { name, cv } of art) {
  const { x, y } = packed.labels[name]
  if (!CLEAR.includes(name)) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) sheet.blit(cv, x + dx, y + dy)
  for (let j = 0; j < cv.h; j++) for (let i = 0; i < cv.w; i++) sheet.d.set(cv.d.subarray((j * cv.w + i) * 4, (j * cv.w + i) * 4 + 4), ((y + j) * SW + x + i) * 4)
}
await Promise.all([...tiles, sheet.save('sheet.png', { palette: true })])
fs.writeFileSync(path.join(OUT, 'atlas.json'), JSON.stringify({ w: SW, h: SH, tile: TILE, labels: packed.labels }, null, 1))
fs.writeFileSync(path.join(ROOT, 'src/webgl/atlas.json'), JSON.stringify({ w: SW, h: SH, labels: packed.labels }))
console.log(`tiles: ${tiles.length}, pictures and labels: ${art.length}, sheet ${SW}x${SH} used down to y=${packed.used}`)
if (missing.length) console.log(`not drawn yet, stand-ins used: ${missing.join(', ')}`)
