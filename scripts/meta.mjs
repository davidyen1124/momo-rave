// Favicon, app icons and the social card, cut from the cover painting (assets-src/art/raw/keyart-*.png): the icons
// are Momo's face in his headphones, the card is the wide cover with the logo on it.
// usage: node scripts/meta.mjs   (after node scripts/art.mjs, which makes public/art/logo.png)
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const RAW = path.join(ROOT, 'assets-src/art/raw')
const PUB = path.join(ROOT, 'public')

// head, headphones and collar
const head = await sharp(path.join(RAW, 'keyart-p.png')).extract({ left: 250, top: 330, width: 430, height: 430 }).png().toBuffer()
for (const [file, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]])
  await sharp(head).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(path.join(PUB, file))

// browser-tab sizes: closer on the face so it still reads at 16 px, corners rounded
const face = await sharp(path.join(RAW, 'keyart-p.png')).extract({ left: 318, top: 420, width: 300, height: 300 }).png().toBuffer()
async function tab(size) {
  const r = Math.round(size * 0.22)
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}"/></svg>`)
  return sharp(face).resize(size, size, { kernel: 'lanczos3' }).composite([{ input: mask, blend: 'dest-in' }]).png({ compressionLevel: 9 }).toBuffer()
}
const sizes = [16, 32, 48]
const pngs = {}
for (const s of sizes) pngs[s] = await tab(s)
fs.writeFileSync(path.join(PUB, 'favicon-32.png'), pngs[32])
// favicon.ico with PNG entries
const header = Buffer.alloc(6)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
let offset = 6 + 16 * sizes.length
const entries = sizes.map((s) => {
  const e = Buffer.alloc(16)
  e.writeUInt8(s, 0)
  e.writeUInt8(s, 1)
  e.writeUInt16LE(1, 4)
  e.writeUInt16LE(32, 6)
  e.writeUInt32LE(pngs[s].length, 8)
  e.writeUInt32LE(offset, 12)
  offset += pngs[s].length
  return e
})
fs.writeFileSync(path.join(PUB, 'favicon.ico'), Buffer.concat([header, ...entries, ...sizes.map((s) => pngs[s])]))

// the card: the wide cover, the logo across the sky
const card = await sharp(path.join(RAW, 'keyart-l.png')).resize(1200, 630, { fit: 'cover', position: 'top' }).png().toBuffer()
const logo = await sharp(path.join(PUB, 'art/logo.png')).resize({ width: 620 }).png().toBuffer()
const lm = await sharp(logo).metadata()
await sharp(card)
  .composite([{ input: logo, left: Math.round((1200 - 620) / 2), top: 26 }])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(path.join(PUB, 'og.jpg'))
console.log('icons, favicon, og.jpg', lm.height)
