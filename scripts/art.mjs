// Page art: the cover in two shapes, from the game's own renders in assets-src/art/raw (keyart-p.png, keyart-l.png,
// made by scripts/cover), and a sleeve for every record, cut down from its painting to the console label that sits
// on the deck (32 pixels, 15-bit colour, dithered), so the box and the header show what Momo holds.
// usage: node scripts/art.mjs
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const RAW = path.join(ROOT, 'assets-src/art/raw')
const OUT = path.join(ROOT, 'public/art')
fs.mkdirSync(OUT, { recursive: true })

// the cover: an upright picture for a phone held upright, a wide one for everything else
for (const k of ['keyart-p', 'keyart-l']) {
  await sharp(path.join(RAW, `${k}.png`)).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, `${k}.jpg`))
  await sharp(path.join(RAW, `${k}.png`)).resize({ width: k.endsWith('p') ? 512 : 768 }).jpeg({ quality: 70, mozjpeg: true }).toFile(path.join(OUT, `${k}-small.jpg`))
}

// the record sleeves: one label per record, the size and colour the console gave the one on the deck (a second
// version of a song, "<id>-<more>", without a painting of its own wears its first version's label in other colours)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
async function label(src, hue, file) {
  const N = 32
  const { data } = await sharp(src).removeAlpha().resize(N, N, { fit: 'cover', kernel: 'lanczos3' }).sharpen({ sigma: 0.7 }).modulate({ saturation: 1.2, hue }).raw().toBuffer({ resolveWithObject: true })
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      for (let c = 0; c < 3; c++) {
        const i = (y * N + x) * 3 + c
        const d = (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 8
        data[i] = Math.max(0, Math.min(255, Math.round((data[i] + d) / 8) * 8))
      }
  await sharp(data, { raw: { width: N, height: N, channels: 3 } }).png({ compressionLevel: 9 }).toFile(file)
}
{
  const sleeves = fs.readdirSync(RAW).filter((f) => /^sleeve-.+\.png$/.test(f)).map((f) => f.slice(7, -4))
  const tracks = fs.readdirSync(path.join(ROOT, 'src/tracks')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
  for (const old of fs.readdirSync(OUT).filter((f) => f.startsWith('sleeve-'))) fs.rmSync(path.join(OUT, old))
  for (const id of tracks) {
    const base = sleeves.includes(id) ? id : sleeves.filter((s) => id.startsWith(s + '-')).sort((a, b) => b.length - a.length)[0]
    if (base) await label(path.join(RAW, `sleeve-${base}.png`), base === id ? 0 : 150, path.join(OUT, `sleeve-${id}.png`))
    else console.log(`no sleeve for ${id}`)
  }
  console.log(`sleeves: ${tracks.length} records`)
}
