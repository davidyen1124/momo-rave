// Favicon, app icons and the social card, from the game's own renders (scripts/cover): the icons are Momo's face
// in his headphones on the cover's pink (assets-src/art/raw/icon.png), the card is the roof with the cover's name
// lettered over it (assets-src/art/raw/og.png).
// usage: node scripts/meta.mjs
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const RAW = path.join(ROOT, 'assets-src/art/raw')
const PUB = path.join(ROOT, 'public')

// head, headphones and collar
const icon = path.join(RAW, 'icon.png')
for (const [file, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]])
  await sharp(icon).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(path.join(PUB, file))

// browser-tab sizes: closer on the face so it still reads at 16 px, corners rounded
const face = await sharp(icon).extract({ left: 86, top: 80, width: 340, height: 340 }).png().toBuffer()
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

// the card
await sharp(path.join(RAW, 'og.png')).removeAlpha().jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(PUB, 'og.jpg'))
console.log('icons, favicon, og.jpg')
