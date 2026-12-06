// The record box. Each record is a recording (made in Suno, see docs/MUSIC.md) and its beat map
// (src/tracks/<id>.json, written by Tools/songmap.py): where every beat falls in the recording, how many whole
// bars it has, its sections and how full each one is. The sound itself is fetched and decoded only when the DJ
// reaches for the record, and let go again once it is back in the box: a decoded song is tens of megabytes.
import { asset } from '../asset.js'

const MAPS = import.meta.glob('../tracks/*.json', { eager: true, import: 'default' })

export const FAMILY = {
  A: 'city-pop house',
  B: 'anisong trance',
  C: 'para para · future bass',
  D: 'J-core',
}

function press(map) {
  const sections = map.sections.map((s) => ({ ...s }))
  const find = (...names) => sections.find((s) => names.includes(s.name))
  const last = sections[sections.length - 1]
  const record = {
    ...map,
    sections,
    buffer: null,
    trim: 0,
    // the cues a DJ marks on a record: where the intro ends, the first big drop, the breakdown, the outro
    cue: {
      intro: (find('verse', 'build', 'drop') || sections[1] || last).start,
      drop: (find('drop') || last).start,
      breakdown: (find('break') || last).start,
      outro: (last.name === 'outro' ? last : { start: Math.max(8, map.bars - 8) }).start,
    },
    sectionAt(b) {
      for (const s of sections) if (b < s.end) return s
      return last
    },
  }
  return record
}

export const CRATE = Object.values(MAPS)
  .map(press)
  .sort((a, b) => a.bpm - b.bpm)
export const byId = (id) => CRATE.find((r) => r.id === id)

// ── the sound ──────────────────────────────────────────────────────────────────────────────────
const loading = new Map() // id → a promise of the decoded recording

export function fetchRecord(ctx, rec) {
  if (rec.buffer) return Promise.resolve(rec)
  if (!loading.has(rec.id)) {
    const p = fetch(asset(`songs/${rec.id}.mp3`))
      .then((r) => {
        if (!r.ok) throw new Error(`${rec.id}: ${r.status}`)
        return r.arrayBuffer()
      })
      .then((data) => new Promise((res, rej) => ctx.decodeAudioData(data, res, rej)))
      .then((buffer) => {
        rec.buffer = buffer
        return rec
      })
      .catch((e) => {
        loading.delete(rec.id)
        throw e
      })
    loading.set(rec.id, p)
  }
  return loading.get(rec.id)
}

// let go of the recordings nobody needs (the ones on the decks and the next one are kept)
export function release(keep) {
  const want = new Set(keep.filter(Boolean).map((r) => r.id))
  for (const r of CRATE) {
    if (want.has(r.id) || !loading.has(r.id)) continue
    r.buffer = null
    loading.delete(r.id)
  }
}
