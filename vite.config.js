import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'

const ROOT = import.meta.dirname
const SONGS = path.join(ROOT, 'local/songs')
const SONG_FILE = /^[a-z0-9-]+\.mp3$/

// An MP3 without its ID3 tags (the generator's title, artist and lyrics): the audio frames byte for byte.
function stripTags(b) {
  let start = 0
  while (b.length - start > 10 && b.toString('latin1', start, start + 3) === 'ID3') {
    const s = b.subarray(start + 6, start + 10)
    start += 10 + ((s[0] << 21) | (s[1] << 14) | (s[2] << 7) | s[3]) + (b[start + 5] & 0x10 ? 10 : 0)
  }
  let end = b.length
  if (end - start >= 128 && b.toString('latin1', end - 128, end - 125) === 'TAG') end -= 128
  return b.subarray(start, end)
}

// The records live in local/songs, out of git (docs/MUSIC.md). The dev server serves them at songs/<id>.mp3; a
// build copies one for every beat map in src/tracks (tags stripped) and fails if one is missing, so a deploy never
// goes out without its music.
function songs() {
  const serve = (req, res, next) => {
    const m = /^\/songs\/([^/]+)$/.exec((req.url || '').split('?')[0])
    if (!m || !SONG_FILE.test(m[1])) return next()
    const file = path.join(SONGS, m[1])
    if (!fs.existsSync(file)) {
      res.statusCode = 404
      return res.end()
    }
    const body = stripTags(fs.readFileSync(file))
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('Content-Length', String(body.length))
    res.setHeader('Cache-Control', 'no-store')
    res.end(body)
  }
  return {
    name: 'songs',
    configureServer: (s) => void s.middlewares.use(serve),
    configurePreviewServer: (s) => void s.middlewares.use(serve),
    generateBundle() {
      const ids = fs.readdirSync(path.join(ROOT, 'src/tracks')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
      for (const id of ids) {
        const file = path.join(SONGS, `${id}.mp3`)
        if (!fs.existsSync(file)) this.error(`missing local/songs/${id}.mp3`)
        this.emitFile({ type: 'asset', fileName: `songs/${id}.mp3`, source: stripTags(fs.readFileSync(file)) })
      }
    },
  }
}

export default defineConfig({
  base: './', // GitHub Pages serves it from /momo-rave/
  plugins: [songs()],
  build: { target: 'es2022', assetsInlineLimit: 0, sourcemap: false },
  server: { host: true },
})
