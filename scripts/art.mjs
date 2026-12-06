// Page art from the paintings in assets-src/art/raw (made with Codex image_gen, scripts/gen.mjs): the cover in
// two shapes, the logo with its paper taken away, and a sleeve for every record.
// usage: node scripts/art.mjs
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const RAW = path.join(ROOT, 'assets-src/art/raw')
const OUT = path.join(ROOT, 'public/art')
fs.mkdirSync(OUT, { recursive: true })

// the cover: an upright painting for a phone held upright, a wide one for everything else
for (const k of ['keyart-p', 'keyart-l']) {
  await sharp(path.join(RAW, `${k}.png`)).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, `${k}.jpg`))
  await sharp(path.join(RAW, `${k}.png`)).resize({ width: k.endsWith('p') ? 512 : 768 }).jpeg({ quality: 70, mozjpeg: true }).toFile(path.join(OUT, `${k}-small.jpg`))
}

// the logo was painted on white paper: flood the paper away from the edges (the letters are closed by their black
// outline, so their own white stays), feather the outline's grey edge, and keep only MOMO RAVE (the line under it
// is set in type on the page)
{
  const { data, info } = await sharp(path.join(RAW, 'logo.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width
  const H = info.height
  const light = (i) => Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
  const gone = new Uint8Array(W * H)
  const stack = []
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x)
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1)
  while (stack.length) {
    const i = stack.pop()
    if (gone[i] || light(i) < 228) continue
    gone[i] = 1
    const x = i % W
    if (x > 0) stack.push(i - 1)
    if (x < W - 1) stack.push(i + 1)
    if (i >= W) stack.push(i - W)
    if (i < W * (H - 1)) stack.push(i + W)
  }
  for (let i = 0; i < W * H; i++) {
    if (gone[i]) data[i * 4 + 3] = 0
    else {
      // a grey pixel touching the paper is half paper: let it through in proportion
      const x = i % W
      const edge = (x > 0 && gone[i - 1]) || (x < W - 1 && gone[i + 1]) || (i >= W && gone[i - W]) || (i < W * (H - 1) && gone[i + W])
      if (edge) data[i * 4 + 3] = Math.round(255 * Math.min(1, (255 - light(i)) / 150))
    }
  }
  // keep MOMO RAVE: every piece of ink that reaches into the top half of the painting (the line under it is set in
  // type on the page, so its pieces, all lower down, go)
  const seen = new Uint8Array(W * H)
  let cut = 0
  for (let i0 = 0; i0 < W * H; i0++) {
    if (seen[i0] || data[i0 * 4 + 3] <= 20) continue
    const part = []
    let top = H
    stack.push(i0)
    seen[i0] = 1
    while (stack.length) {
      const i = stack.pop()
      part.push(i)
      top = Math.min(top, (i / W) | 0)
      const x = i % W
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= W * H || seen[j] || data[j * 4 + 3] <= 20) continue
        seen[j] = 1
        stack.push(j)
      }
    }
    if (top < H * 0.5) for (const i of part) cut = Math.max(cut, ((i / W) | 0) + 1)
    else for (const i of part) data[i * 4 + 3] = 0
  }
  // (the line's top strokes touch the shadow of the middle letters: clear the strip under them)
  for (let y = Math.round(H * 0.6); y < H; y++) for (let x = Math.round(W * 0.36); x < W * 0.68; x++) data[(y * W + x) * 4 + 3] = 0
  const head = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left: 0, top: 0, width: W, height: cut }).png().toBuffer()
  // (anything of the line under it that reaches above the cut is too small to matter; it is cleared anyway)
  await sharp(head).trim({ threshold: 1 }).resize({ width: 1100 }).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'logo.png'))
  console.log('logo: MOMO RAVE ends at row', cut, 'of', H)
}

// the record sleeves: one thumbnail per painting, and one per record (a second version of a song, "<id>-<more>",
// without a painting of its own wears its first version's sleeve in other colours)
{
  const sleeves = fs.readdirSync(RAW).filter((f) => /^sleeve-.+\.png$/.test(f)).map((f) => f.slice(7, -4))
  const tracks = fs.readdirSync(path.join(ROOT, 'src/tracks')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
  for (const old of fs.readdirSync(OUT).filter((f) => f.startsWith('sleeve-'))) fs.rmSync(path.join(OUT, old))
  const out = (id, src, hue = 0) => sharp(path.join(RAW, `sleeve-${src}.png`)).resize(160, 160).modulate({ hue }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(OUT, `sleeve-${id}.jpg`))
  for (const id of sleeves) await out(id, id)
  for (const id of tracks) {
    if (sleeves.includes(id)) continue
    const base = sleeves.filter((s) => id.startsWith(s + '-')).sort((a, b) => b.length - a.length)[0]
    if (base) await out(id, base, 150)
    else console.log(`no sleeve for ${id}`)
  }
  console.log(`sleeves: ${sleeves.length} paintings, ${tracks.length} records`)
}
