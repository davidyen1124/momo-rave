// The pointer is Momo's paw: three drawings by the image model (assets-src/art/raw/cursor-*.png), open as it moves
// about, one toe out over anything that can be pressed or turned, curled while it holds. Each is cut down to 32 pixels
// square, which is as large as a browser lets a pointer be everywhere on the page, and the same again at twice the
// size for sharp screens. All three are cut with one frame, so the paw stays where it is as it opens and closes.
// Writes the pictures to public/art and the rules that use them to src/cursor.css.
// usage: node scripts/cursors.mjs   (part of npm run art)
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const RAW = path.join(ROOT, 'assets-src/art/raw')
const PUB = path.join(ROOT, 'public/art')

const PAWS = ['open', 'point', 'grab']
const SIZE = 32
const raws = []
const box = { x0: Infinity, y0: Infinity, x1: 0, y1: 0 }
for (const name of PAWS) {
  const { data, info } = await sharp(path.join(RAW, `cursor-${name}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      if (data[(y * info.width + x) * 4 + 3] > 128) {
        box.x0 = Math.min(box.x0, x)
        box.y0 = Math.min(box.y0, y)
        box.x1 = Math.max(box.x1, x)
        box.y1 = Math.max(box.y1, y)
      }
  raws.push({ name, data, info })
}
const side = Math.max(box.x1 - box.x0, box.y1 - box.y0) + 1
const INK = [11, 8, 16]
const paws = {}
for (const { name, data, info } of raws) {
  // the same square out of each, from the top left corner of all three together
  const w = Math.min(side, info.width - box.x0)
  const h = Math.min(side, info.height - box.y0)
  // (two passes: within one, sharp would pad after shrinking and the picture would come out the wrong width)
  const square = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left: box.x0, top: box.y0, width: w, height: h })
    .extend({ right: side - w, bottom: side - h, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
  const cut = await sharp(square).resize(SIZE, SIZE, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer()
  const px = new Uint8ClampedArray(cut)
  const solid = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && px[(y * SIZE + x) * 4 + 3] >= 128
  const out = new Uint8ClampedArray(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      if (!solid(x, y)) continue
      const o = (y * SIZE + x) * 4
      // a hard edge, a dark line all the way round it, and the console's fifteen-bit colour inside
      const edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)
      for (let k = 0; k < 3; k++) out[o + k] = edge ? INK[k] : Math.round((px[o + k] / 255) * 31) * (255 / 31)
      out[o + 3] = 255
    }
  paws[name] = out
  const img = () => sharp(Buffer.from(out.buffer), { raw: { width: SIZE, height: SIZE, channels: 4 } })
  await img().png({ compressionLevel: 9 }).toFile(path.join(PUB, `cursor-${name}.png`))
  await img().resize(SIZE * 2, SIZE * 2, { kernel: 'nearest' }).png({ compressionLevel: 9 }).toFile(path.join(PUB, `cursor-${name}-2x.png`))
}
// the point of the pointer: the part of the open paw nearest the top left corner (a toe)
let hot = [0, 0]
let best = Infinity
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (paws.open[(y * SIZE + x) * 4 + 3] && x + y < best) [best, hot] = [x + y, [x + 1, y + 1]]
const rule = (selector, name, fallback) => {
  const at = `${hot[0]} ${hot[1]}, ${fallback}`
  const one = `url(/art/cursor-${name}.png)`
  const set = (fn) => `${fn}(${one} 1x, url(/art/cursor-${name}-2x.png) 2x)`
  // (the question put to the browser is only whether it can read such a line, so no real picture is named in it:
  // Vite rewrites the addresses in the rules for wherever the page is served from, but not in a question)
  const can = (fn) => `(cursor: ${fn}(url(a.png) 1x, url(b.png) 2x) 0 0, auto)`
  return [
    `${selector} {\n  cursor: ${one} ${at};\n}`,
    // (on a sharp screen, the same picture at twice the size: said separately, so that a browser which does not know how keeps the line above)
    `@supports ${can('image-set')} {\n  ${selector} {\n    cursor: ${set('image-set')} ${at};\n  }\n}`,
    `@supports ${can('-webkit-image-set')} and (not ${can('image-set')}) {\n  ${selector} {\n    cursor: ${set('-webkit-image-set')} ${at};\n  }\n}`,
  ].join('\n')
}
const css = [
  '/* Written by scripts/cursors.mjs. The pointer is Momo\'s paw, drawn by the image model (assets-src/art/raw/cursor-*.png):',
  '   open as it moves about, one toe out over anything that can be pressed or turned, curled while it holds. */',
  rule('html', 'open', 'auto'),
  rule('button,\n#canvas.over,\n.wake', 'point', 'pointer'),
  rule('#canvas.held,\nbutton:active', 'grab', 'grabbing'),
  '',
].join('\n')
fs.writeFileSync(path.join(ROOT, 'src/cursor.css'), css)
console.log(`pointer: 3 paws at ${SIZE} and ${SIZE * 2} pixels, its point at ${hot.join(',')} -> public/art, src/cursor.css`)
