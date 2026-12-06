// npm run layouts: every page template drawn as bare panels (ink on paper, role in each), at a phone upright, a
// phone on its side and a laptop, so the koma-wari can be looked at without the music: .qa/layouts.png
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'
import { LAYOUTS, frame, lay } from '../src/webgl/layout.js'

const SIZES = [
  ['phone', 402, 712],
  ['phone-l', 874, 340],
  ['laptop', 1512, 826],
]
const S = 0.42 // scale of each page on the sheet
const tiles = []
for (const [size, W, H] of SIZES) {
  const f = frame(W, H)
  const m = f.margin
  const box = { x0: m.left, y0: m.top, x1: W - m.right, y1: H - m.bottom }
  for (const [mood, list] of Object.entries(LAYOUTS[f.cls]))
    list.forEach((tree, k) => {
      for (const flip of [false, true]) {
        const { panels } = lay(tree, box, f, flip)
        const polys = panels
          .map((p, i) => {
            const pts = p.poly.map((q) => q.map((n) => n.toFixed(1)).join(',')).join(' ')
            const cx = p.poly.reduce((s, q) => s + q[0], 0) / 4
            const cy = p.poly.reduce((s, q) => s + q[1], 0) / 4
            return `<polygon points="${pts}" fill="#d9d4ca" stroke="#111" stroke-width="${f.border * 1.6}"/><text x="${cx}" y="${cy}" font-size="${Math.min(W, H) * 0.05}" text-anchor="middle" font-family="Helvetica" fill="#333">${i + 1} ${p.role}</text>`
          })
          .join('')
        const label = `<text x="8" y="${m.top * 0.7}" font-size="${Math.max(16, m.top * 0.5)}" font-family="Helvetica" fill="#c03">${size} ${mood}[${k}]${flip ? ' flip' : ''}</text>`
        tiles.push({ W, H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#f4f0e7"/>${polys}${label}</svg>` })
      }
    })
}
// pack the tiles in rows of the same size
const rows = []
let row = null
for (const t of tiles) {
  if (!row || row.H !== t.H || row.w + t.W * S > 3600) rows.push((row = { H: t.H, w: 0, tiles: [] }))
  row.tiles.push({ ...t, x: row.w })
  row.w += t.W * S + 12
}
const width = Math.ceil(Math.max(...rows.map((r) => r.w)))
const height = Math.ceil(rows.reduce((s, r) => s + r.H * S + 12, 0))
const comps = []
let y = 0
for (const r of rows) {
  for (const t of r.tiles) comps.push({ input: await sharp(Buffer.from(t.svg)).resize(Math.round(t.W * S), Math.round(t.H * S)).png().toBuffer(), left: Math.round(t.x), top: Math.round(y) })
  y += r.H * S + 12
}
mkdirSync('.qa', { recursive: true })
await sharp({ create: { width, height, channels: 3, background: '#555' } }).composite(comps).png().toFile('.qa/layouts.png')
console.log(`.qa/layouts.png ${width} x ${height}, ${tiles.length} pages`)
