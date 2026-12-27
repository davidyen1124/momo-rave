// npm run check: the logic that has no picture.
// 1. The record box: every beat map has its song (without tags) and its sleeve, no song is left without a map, the
//    beats run evenly, the sections cover the record, and every record has another one it can be blended with.
// 2. Plays the set's records (and a mix that flickers) through the director bar by bar and fails if any page is
//    turned sooner than it should be.
// 3. Lays out every page template, both ways round, at every size the site meets, and fails on anything a manga
//    page would not do (References/LAYOUT.md): a vertical gutter carrying on into the tier below, tier lines
//    meeting across a gutter, too many slants, slants of the wrong size, tier lines leaning both ways, slivers.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createDirector, holdAt, SPLASH } from '../src/director.js'
import { LAYOUTS, frame, lay } from '../src/webgl/layout.js'

const at = (file) => new URL(`../${file}`, import.meta.url)
const RECS = readdirSync(at('src/tracks')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(at(`src/tracks/${f}`))))
const sectionAt = (rec, b) => rec.sections.find((s) => b < s.end) || rec.sections.at(-1)
let failed = 0
const fail = (m) => {
  failed++
  console.log('FAIL', m)
}

// ── the record box ────────────────────────────────────────────────────────────────
for (const rec of RECS) {
  const song = at(`public/songs/${rec.id}.mp3`)
  if (!existsSync(song)) fail(`${rec.id}: no public/songs/${rec.id}.mp3`)
  else {
    const b = readFileSync(song)
    if (b.toString('latin1', 0, 3) === 'ID3' || b.toString('latin1', b.length - 128, b.length - 125) === 'TAG') fail(`${rec.id}: the MP3 has tags`)
  }
  if (!existsSync(at(`public/art/sleeve-${rec.id}.png`))) fail(`${rec.id}: no sleeve`)
  if (rec.beats.length !== rec.bars * 4 + 1) fail(`${rec.id}: ${rec.beats.length} beats for ${rec.bars} bars`)
  const beat = 60 / rec.bpm
  const off = Math.max(...rec.beats.slice(1).map((t, i) => Math.abs(t - rec.beats[i] - beat)))
  if (off > beat * 0.12) fail(`${rec.id}: a beat ${Math.round(off * 1000)} ms out of step`)
  if (rec.beats.at(-1) > rec.duration + 0.05) fail(`${rec.id}: the last bar runs past the end of the song`)
  rec.sections.forEach((s, i) => {
    if (s.start !== (i ? rec.sections[i - 1].end : 0) || s.end <= s.start) fail(`${rec.id}: section ${i} (${s.name}) does not follow the one before`)
  })
  if (rec.sections.at(-1).end !== rec.bars) fail(`${rec.id}: the sections end before the record`)
  if (!(rec.voice >= 8 && rec.voice < rec.sections.at(-1).start)) fail(`${rec.id}: no bar for where the words start (voice)`)
  if (rec.tail !== undefined && !(rec.tail >= 0 && rec.tail <= rec.bars - rec.sections.at(-1).start)) fail(`${rec.id}: a tail longer than the outro`)
  if (rec.sections.at(-1).name !== 'outro' || rec.bars - rec.sections.at(-1).start < 4) fail(`${rec.id}: no outro to mix out of`)
  const mates = RECS.filter((r) => r !== rec && Math.abs(r.bpm / rec.bpm - 1) <= 0.062)
  if (!mates.length) fail(`${rec.id}: no other record within reach of ${rec.bpm} BPM`)
}
for (const f of existsSync(at('public/songs')) ? readdirSync(at('public/songs')) : []) if (!RECS.some((r) => `${r.id}.mp3` === f)) fail(`public/songs/${f} has no beat map`)
if (!failed) console.log(`record box: ok (${RECS.length} records, ${RECS.map((r) => Math.round(r.bpm)).sort((a, b) => a - b).join(' ')} BPM)`)

// one record after another, each from `from` (a returning record is let go mid-way), mixing over `mix` bars,
// with `flicker` making the blend switch on and off every bar the way a fader riding the threshold would
function play({ reduced = false, flicker = false, startsAt = [0, 0, 16, 0], mix = 16, lead = 3.3 }) {
  const d = createDirector()
  const turns = []
  let t = lead // the first page is laid a few seconds before the first record starts
  d.laid(0, 'calm')
  turns.push({ t: 0, splash: false, mood: 'calm' })
  let k = 0
  for (const from of startsAt) {
    const rec = RECS[k++ % RECS.length]
    const bar = 240 / rec.bpm
    const end = rec.bars - (k < startsAt.length ? mix : 0)
    for (let b = from; b < end; b++) {
      const sec = sectionAt(rec, b)
      const blending = b >= end - mix && k < startsAt.length && b >= rec.bars - mix ? (flicker ? b % 2 === 0 : true) : from > 0 && b < from + 4 && (!flicker || b % 2 === 1)
      const env = { record: rec, bar: b, section: sec.name, sectionId: k * 100 + rec.sections.indexOf(sec), blending }
      // several frames a bar: only the first may turn
      for (let f = 0; f < 3; f++) {
        const r = d.step(env, t + f * 0.016, reduced)
        if (r) turns.push({ t: t + f * 0.016, bar: b, rec: rec.id, bpm: rec.bpm, ...r })
      }
      t += bar
    }
  }
  return turns
}

const boxed = failed
for (const opts of [{}, { flicker: true }, { reduced: true }, { startsAt: [0, 40, 0, 70] }, { startsAt: RECS.map(() => 0) }]) {
  const turns = play(opts)
  const name = JSON.stringify(opts)
  const gaps = []
  for (let i = 1; i < turns.length; i++) {
    const prev = turns[i - 1]
    const gap = turns[i].t - prev.t
    // (a page that went up on a slower record may come down on a faster one: its bars are counted at the new tempo)
    const bpm = turns[i].bpm
    const need = ((prev.splash ? SPLASH : holdAt(bpm) * (opts.reduced ? 2 : 1)) * 240) / bpm - 0.3
    gaps.push(gap)
    if (gap < need) fail(`${name}: page ${i} (${turns[i].rec} bar ${turns[i].bar}, ${turns[i].mood}) turned ${gap.toFixed(1)} s after the last (${prev.mood}), needs ${need.toFixed(1)} s`)
  }
  const splashes = turns.filter((x) => x.splash).length
  console.log(`${name}: ${turns.length} pages, shortest ${Math.min(...gaps).toFixed(1)} s, longest ${Math.max(...gaps).toFixed(1)} s, ${splashes} splashes`)
}
if (failed === boxed) console.log('director: ok')

// ── the layouts ───────────────────────────────────────────────────────────────────
const SIZES = { phone: [402, 712], 'duo-out': [382, 580], 'duo-in': [669, 866], 'phone-l': [874, 340], 'duo-out-l': [594, 368], 'duo-in-l': [951, 584], laptop: [1512, 826], short: [1280, 640], narrow: [1024, 768], wide: [1920, 1080], tall: [1440, 900] }
const before = failed
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
let pages = 0
for (const [size, [W, H]] of Object.entries(SIZES)) {
  const f = frame(W, H)
  const m = f.margin
  const box = { x0: m.left, y0: m.top, x1: W - m.right, y1: H - m.bottom }
  const PW = box.x1 - box.x0
  const PH = box.y1 - box.y0
  for (const [mood, list] of Object.entries(LAYOUTS[f.cls])) {
    list.forEach((tree, k) => {
      for (const flip of [false, true]) {
        pages++
        const { panels, cuts } = lay(tree, box, f, flip)
        const name = `${size} ${f.cls}.${mood}[${k}]${flip ? ' flipped' : ''}`
        const bad = (why) => fail(`${name}: ${why}`)
        // slants: how many, and of which sizes
        const slants = cuts.filter((c) => Math.abs(c.angle) > 0.5)
        const most = panels.length <= 4 ? 2 : 3
        if (slants.length > most) bad(`${slants.length} slanted gutters on a page of ${panels.length} (at most ${most})`)
        for (const c of cuts) {
          const a = Math.abs(c.angle)
          if (c.dir === 'h' && a > 0.5 && (a < 2.5 || a > 8)) bad(`a tier line tilted ${a} degrees (level, or 2.5-8)`)
          if (c.dir === 'v' && a > 0.5 && (a < 8 || a > 16)) bad(`a gutter leaning ${a} degrees (plumb, or 8-16)`)
        }
        const tilts = cuts.filter((c) => c.dir === 'h' && Math.abs(c.angle) > 0.5).map((c) => Math.sign(c.angle))
        if (new Set(tilts).size > 1) bad('tier lines tilted both ways')
        // a vertical gutter must not carry on as the one below it, nor cross a tier line to make a +
        const vs = cuts.filter((c) => c.dir === 'v')
        for (const p of vs)
          for (const q of vs) {
            if (p === q) continue
            const [low, high] = p.b[1] < q.a[1] + 1 ? [p.b, q.a] : [null, null]
            if (!low || high[1] - low[1] > f.gutterH * 1.6) continue
            const dx = Math.abs(low[0] - high[0])
            if (dx < PW * 0.15) bad(`a vertical gutter carries on into the tier below (${Math.round(dx)} px apart, less than 15% of the page)`)
          }
        // tier lines on either side of a vertical gutter must not meet across it
        const hs = cuts.filter((c) => c.dir === 'h')
        for (const p of hs)
          for (const q of hs) {
            if (p === q) continue
            if (Math.abs(q.a[0] - p.b[0]) > f.gutterW * 1.6) continue
            const dy = Math.abs(q.a[1] - p.b[1])
            if (dy < PH * 0.1) bad(`tier lines meet across a gutter (${Math.round(dy)} px apart)`)
          }
        // every panel: a real shape, big enough for a picture, not a sliver
        for (const [i, pn] of panels.entries()) {
          const [TL, TR, BR, BL] = pn.poly
          const top = dist(TL, TR)
          const bottom = dist(BL, BR)
          const left = dist(TL, BL)
          const right = dist(TR, BR)
          const crossOk = (TR[0] - TL[0]) > 0 && (BR[0] - BL[0]) > 0 && (BL[1] - TL[1]) > 0 && (BR[1] - TR[1]) > 0
          if (!crossOk) bad(`panel ${i} (${pn.role}) is turned inside out`)
          const minSide = Math.min(top, bottom, left, right)
          const floor = Math.min(70, Math.min(PW, PH) * 0.16)
          if (minSide < floor) bad(`panel ${i} (${pn.role}) has a side of ${Math.round(minSide)} px (at least ${Math.round(floor)})`)
          if (Math.min(top, bottom) / Math.max(top, bottom) < 0.5) bad(`panel ${i} (${pn.role}) narrows to ${Math.round((100 * Math.min(top, bottom)) / Math.max(top, bottom))}% of its width`)
          if (Math.min(left, right) / Math.max(left, right) < 0.5) bad(`panel ${i} (${pn.role}) is ${Math.round((100 * Math.min(left, right)) / Math.max(left, right))}% as tall at one side`)
        }
      }
    })
  }
}
if (failed === before) console.log(`layouts: ok (${pages} pages)`)
if (failed) {
  console.log(`${failed} failed`)
  process.exit(1)
}
