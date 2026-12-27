// When the page turns. A page goes up on a bar line, in the shape the music is in, and stays up for at least HOLD
// bars and about twelve seconds (nine bars on a record faster than 165): a new section or a mix waits for that, and a phrase line turns the page only
// when it has been up that long. A drop is the exception that is planned for: the page before it is left up rather
// than turned a few bars short of it, and the drop opens on one borderless splash for SPLASH bars, then its page.
// Pure: main.js asks it on every frame and lays out what it says.
export const HOLD = 8
export const SECONDS = 11.7
export const SPLASH = 4
const PHRASE = 8
// how many bars a page stays up at this tempo
export const holdAt = (bpm) => Math.max(HOLD, Math.ceil(SECONDS / (240 / bpm) - 0.02))

export function moodOf(e) {
  if (e.blending) return 'mix'
  const s = e.section
  if (s === 'intro' || s === 'outro') return 'calm'
  if (s === 'build' || s === 'break' || s === 'drop' || s === 'verse') return s
  return 'verse'
}

// bars from `bar` to the start of the next drop of the record, Infinity if there is none
function toDrop(rec, bar) {
  for (const x of rec.sections) if (x.name === 'drop' && x.start > bar) return x.start - bar
  return Infinity
}

export function createDirector() {
  const s = { at: -Infinity, line: '', mood: '', dropId: -1, splashBar: -1 }
  return {
    state: s,
    // a page someone else laid (the first page, a tap, the controls): the clock starts again from it
    laid(now, mood) {
      s.at = now
      s.mood = mood
    },
    // what to lay now, if anything: null, or { mood, splash }
    step(env, now, reduced = false) {
      if (!env.record || env.bar < 0) return null
      const line = `${env.record.id}:${env.bar}`
      if (line === s.line) return null
      s.line = line
      // how long the page has been up, in bars of the record playing (a bar line is seen a frame either side)
      const bars = (now - s.at) / (240 / (env.record.bpm || 156)) + 0.25
      const hold = holdAt(env.record.bpm || 156) * (reduced ? 2 : 1)
      const mood = moodOf(env)
      const turn = (m, splash = false) => {
        s.at = now
        s.mood = splash ? 'splash' : m
        return { mood: m, splash }
      }
      // the splash stays its time, whatever the music does meanwhile, then the drop gets its page
      if (s.mood === 'splash') return bars >= SPLASH ? turn(mood) : null
      if (env.section === 'drop' && !env.blending && env.sectionId !== s.dropId) {
        s.dropId = env.sectionId
        if (!reduced && bars >= hold) {
          s.splashBar = env.bar
          return turn('drop', true)
        }
      }
      if (bars < hold) return null
      if (mood === s.mood && env.bar % (reduced ? PHRASE * 2 : PHRASE) !== 0) return null
      // a drop is close: leave this page up and let the drop turn it
      if (toDrop(env.record, env.bar) < hold) return null
      return turn(mood)
    },
  }
}
