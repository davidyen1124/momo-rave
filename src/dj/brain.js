// What Momo knows. He chooses the next record (a visitor's pick first), and plans each mix the way the
// tutorials teach it (docs/REFERENCES.md): the new record let go eight to sixteen bars before the change, on a phrase;
// eight bars in the headphones; eight bars coming up with half its low taken out; the basses swapped on the
// one; then the old record dissolved, out by the one, or thrown into an echo. Records too far apart in tempo
// to blend are echoed out and the next one dropped clean. Between mixes: a reverb in a breakdown, a filter
// wound up through a build and let go on the drop, a paw in the air.
// Everything here is a plan in bars, against the records' beat maps. hands.js carries it out, one paw at a time.
import * as THREE from 'three'
import { CRATE, fetchRecord, release } from '../audio/tracks.js'

const BAR = 16 // sixteenths

export function createBrain({ engine, stage, puppet, hands, desk, seed = (Math.random() * 1e9) | 0 }) {
  const { decks } = engine
  let rs = seed >>> 0
  const rand = () => ((rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0) / 4294967296)
  const pick = (list) => list[Math.floor(rand() * list.length)]

  const vis = { A: { loaded: false, sleeve: null, needle: 0 }, B: { loaded: false, sleeve: null, needle: 0 } }
  const carry = { on: false, hand: 'l', sleeve: null }
  const state = { live: null, mixing: null, next: null, planned: false, requests: [], started: false, log: [], history: [], dropAt: -100, drops: 0, gaze: 'desk', tilt: 0, records: 0, style: '', cheerAt: -100 }
  const timers = []
  const other = (d) => (d === 'A' ? 'B' : 'A')
  const handFor = (d) => (d === 'A' ? 'l' : 'r') // deck A is on the DJ's left
  const say = (text, kind = 'plan') => {
    state.log.push({ text, kind, at: engine.ctx.currentTime })
    if (state.log.length > 200) state.log.shift()
  }

  // ── places a hand can go that are not controls ─────────────────────────────
  const v = new THREE.Vector3()
  const at = {
    crate: () => v.set(1.5, 1.42, -0.42),
    handover: () => v.set(0.05, 1.5, 0.7),
    edge: (d) => () => stage.deckPoint(d, 'edge', v),
    label: (d) => () => stage.deckPoint(d, 'label', v),
    rim: (d) => () => stage.deckPoint(d, 'rim', v),
    needle: (d) => () => stage.deckPoint(d, 'needle', v),
    cup: (s) => () => puppet.cup(s, v),
    air: (s) => () => {
      const beat = decks[state.live]?.posAt(engine.ctx.currentTime) / 4 || 0
      return puppet.air(s, Math.exp(-(beat % 1) * 4) * 0.12, v)
    },
  }

  // ── a plan is written against a clock: a deck, whose position in sixteenths is the time ──────────
  const wall = { t0: 0, stepDur: 1 / 16, playing: true, posAt: (t) => (t - wall.t0) * 16, timeOf: (s) => wall.t0 + s / 16 }
  function on(clock, shift = 0) {
    const S = (s) => s - shift
    return {
      lane: (ctl, s0, s1, to, o = {}) => hands.add({ clock, ctl, s0: S(s0), s1: S(s1), to: typeof to === 'function' ? null : to, toAt: typeof to === 'function' ? to : null, ...o }),
      pose: (hand, s0, s1, point, o = {}) => hands.add({ clock, hand, s0: S(s0), s1: S(s1), point, flat: 1, pri: 1, grace: 2, ...o }),
      at: (s, fn) => timers.push({ clock, s: S(s), fn }),
      ahead: (s, fn) => timers.push({ clock, s: S(s), fn, ahead: 0.45 }),
    }
  }

  // ── records ──────────────────────────────────────────────────────────────
  const blends = (a, b) => Math.abs(a.bpm / b.bpm - 1) <= 0.062
  function nextRecord(cur) {
    // what a visitor asked for comes first
    while (state.requests.length) {
      const r = state.requests.shift()
      if (r !== cur) return r
    }
    const recent = state.history.slice(-Math.min(5, CRATE.length - 2))
    let pool = CRATE.filter((r) => r !== cur && !recent.includes(r.id))
    if (!pool.length) pool = CRATE.filter((r) => r !== cur)
    if (!pool.length) return cur
    // the night starts with one of the slower records
    if (!cur) return pick([...pool].sort((a, b) => a.bpm - b.bpm).slice(0, Math.ceil(pool.length / 2)))
    const near = pool.filter((r) => blends(r, cur))
    // mostly a record that can be blended, a little faster if anything; now and then a jump, and the jump is
    // mostly up a gear: para para, denpa, J-core, then back down to the start of the night
    if (near.length && rand() > 0.2) {
      const w = near.map((r) => Math.exp(-Math.abs(r.bpm - cur.bpm - 2) / 3))
      let x = rand() * w.reduce((a, b) => a + b, 0)
      return near.find((r, i) => (x -= w[i]) <= 0) || near[0]
    }
    const far = pool.filter((r) => !near.includes(r))
    if (!far.length) return pick(pool)
    const up = far.filter((r) => r.bpm > cur.bpm).sort((a, b) => a.bpm - b.bpm)
    if (up.length && rand() < 0.8) return pick(up.filter((r) => r.bpm - up[0].bpm < 4))
    if (!up.length) return pick([...far].sort((a, b) => a.bpm - b.bpm).slice(0, 3))
    return pick(far)
  }

  // carry a record from the box to a deck: a hand to the box, across (changing hands for the far deck), down
  function fetch(p, d, rec, s) {
    const h = handFor(d)
    p.at(s - 6, () => (state.gaze = 'left'))
    p.pose('l', s, s + 12, at.crate, { tag: `pulls out "${rec.title}"`, onTouch: () => Object.assign(carry, { on: true, hand: 'l', sleeve: rec.id }), pri: 2, grace: 60 })
    let t = s + 14
    if (h === 'r') {
      p.pose('l', t, t + 8, at.handover, { pri: 2, flat: 0, grace: 60 })
      p.pose('r', t + 2, t + 8, at.handover, { pri: 2, flat: 0, grace: 60, onTouch: () => (carry.hand = 'r') })
      t += 10
    }
    p.at(t - 2, () => (state.gaze = 'desk'))
    p.pose(h, t, t + 8, at.label(d), {
      pri: 2,
      grace: 60,
      tag: `puts it on deck ${d}`,
      onTouch: () => {
        carry.on = false
        decks[d].load(rec)
        Object.assign(vis[d], { loaded: true, sleeve: rec.id })
      },
    })
    p.pose(h, t + 12, t + 20, at.needle(d), {
      pri: 2,
      grace: 60,
      flat: 0,
      tag: 'drops the needle',
      onTouch: (now) => {
        vis[d].needle = 1
        decks[d].dust.gain.setTargetAtTime(0.05, now, 0.05) // the run-in groove
      },
    })
    return t + 22
  }
  // and the other way: needle up, record off, back in the box, the channel put straight
  function clear(p, d, s) {
    const h = handFor(d)
    p.pose(h, s, s + 6, at.needle(d), { pri: 2, grace: 80, flat: 0, tag: `lifts the needle off ${d}`, onTouch: () => (vis[d].needle = 0) })
    p.pose(h, s + 10, s + 18, at.label(d), {
      pri: 2,
      grace: 80,
      onTouch: () => {
        Object.assign(carry, { on: true, hand: h, sleeve: vis[d].sleeve })
        vis[d].loaded = false
        decks[d].unload()
      },
    })
    let t = s + 20
    if (h === 'r') {
      p.pose('r', t, t + 8, at.handover, { pri: 2, flat: 0, grace: 80 })
      p.pose('l', t + 2, t + 8, at.handover, { pri: 2, flat: 0, grace: 80, onTouch: () => (carry.hand = 'l') })
      t += 10
    }
    p.at(t, () => (state.gaze = 'left'))
    p.pose('l', t + 2, t + 12, at.crate, { pri: 2, grace: 80, tag: 'files it back in the box', onTouch: () => (carry.on = false) })
    p.at(t + 14, () => (state.gaze = 'desk'))
    t += 18
    for (const k of ['filter', 'low', 'mid', 'hi', 'trim', 'pitch']) {
      if (Math.abs(desk.value[`${d}.${k}`] - 0.5) < 0.01) continue // already there: nothing to touch
      p.lane(`${d}.${k}`, t, t + 4, 0.5, { tag: `sets ${d}'s ${k} back to noon` })
      t += 7
    }
    return t + 8
  }
  const matchPitch = (pd, nd) => () => 0.5 + (decks[pd].bpm / decks[nd].record.bpm - 1) / 0.16

  // ── one record on its own: what he does with it ────────────────────────────────
  function solo(d) {
    const k = decks[d]
    const rec = k.record
    const p = on(k)
    const free = other(d)
    const now = k.posAt(engine.ctx.currentTime)
    // back to the speed the record was cut at, slowly enough that nobody notices
    if (Math.abs(k.pitch) > 0.001) p.lane(`${d}.pitch`, now + 40, now + 180, 0.5, { tag: `eases deck ${d} back to zero`, linear: true })
    const end = rec.cue.outro * BAR - 16 * BAR // the mix takes over after this
    let busyTill = now + 24
    rec.sections.forEach((sec, i) => {
      const s0 = sec.start * BAR
      if (sec.name !== 'drop' || s0 < now + 2) return
      // every drop: the room knows (the flash, the cats); whether he plays with it is up to him
      p.at(s0, (t) => {
        state.dropAt = t
        state.drops++
      })
      if (s0 > end) return
      const prev = rec.sections[i - 1]
      if (!prev || prev.name === 'drop') return
      const p0 = prev.start * BAR
      const len = s0 - p0
      const from = Math.max(p0, busyTill)
      if (prev.name === 'break' && len >= 64 && rand() < 0.6) {
        p.lane('reverb', from + 8, from + Math.min(48, len / 2), 0.42, { tag: 'opens the reverb in the breakdown' })
        p.lane('reverb', s0 - 30, s0 - 8, 0, { tag: 'dries it up before the drop' })
      }
      if ((prev.name === 'build' || prev.name === 'break') && len >= 48 && rand() < 0.75) {
        p.lane(`${d}.filter`, Math.max(from, s0 - 64), s0 - 3, 0.75, { tag: 'winds the filter up through the build' })
        p.lane(`${d}.filter`, s0 - 2, s0, 0.5, { tag: 'lets it go on the drop', pri: 3 })
      } else if (rand() < 0.4 && len >= 32) {
        p.lane('echo', s0 - 6, s0 - 2, 0.55, { tag: 'throws the last beat into the echo', pri: 3 })
        p.lane('echo', s0 + 10, s0 + 18, 0, {})
      }
      // a beat or two after the drop, a paw goes up; the other stays on the desk
      if (rand() < 0.85) {
        const h = handFor(free)
        p.at(s0 + 5, () => (state.gaze = 'room'))
        p.pose(h, s0 + 6, s0 + 62, at.air(h), { flat: -1, tag: 'one paw in the air', speed: 16, onTouch: (t) => (state.cheerAt = t) })
        p.at(s0 + 64, () => (state.gaze = 'desk'))
      }
      busyTill = s0 + 64
    })
    // and the next record: chosen (and fetched) a little before the mix has to start
    const planAt = Math.max(now + 8, end - 240)
    p.at(planAt, () => plan(d))
  }

  // choose what comes next, fetch it, and plan the mix once it is in his paw
  function plan(pd) {
    if (state.planned) return
    state.planned = true
    const rec = nextRecord(decks[pd].record)
    state.next = rec
    release([decks.A.record, decks.B.record, rec])
    fetchRecord(engine.ctx, rec)
      .then(() => {
        if (state.live !== pd || !decks[pd].playing) return (state.planned = false)
        mix(pd, rec)
      })
      .catch(() => {
        // not to be had (the network): try another in a moment; the record playing goes round its last bars meanwhile
        state.planned = false
        state.next = null
        setTimeout(() => state.live === pd && plan(pd), 3000)
      })
  }

  // ── the mix: P is playing, N is next ───────────────────────────────────────
  function mix(pd, rec) {
    const nd = other(pd)
    const P = decks[pd]
    const blend = blends(rec, P.record)
    // a long blend lets the old record run on for eight bars after the change; one whose outro is shorter, or sung
    // (map.tail), has to go
    const tail = P.record.tail ?? P.record.bars - P.record.cue.outro
    const style = !blend ? 'cut' : pick(!tail ? ['quick'] : tail < 8 ? ['quick', 'echo'] : ['long', 'long', 'quick', 'echo'])
    // two singers never sing at once: the new record is let go so many bars before the change that its first words
    // (map.voice) fall on the change: eight bars, twelve or sixteen
    const lead = Math.max(8, Math.min(16, rec.voice ?? 16))
    // the change: beat one of the outgoing record's outro, or a later phrase if that has gone by (the record
    // goes round its last eight bars meanwhile)
    let T = P.record.cue.outro * BAR
    const pos = P.posAt(engine.ctx.currentTime)
    while ((blend ? T - lead * BAR : T) - 184 < pos) T += 8 * BAR
    const p = on(P)
    const nh = handFor(nd)
    const ph = handFor(pd)
    const S = blend ? T - lead * BAR : T // where the new record is let go, in the old record's sixteenths
    // a record he has played tonight already comes back differently: let go so that its first drop lands on the change
    // instead of its first words
    const again = blend && state.history.includes(rec.id) && rec.sections.find((s) => s.name === 'drop' && s.start >= 16)
    const k0 = again ? again.start - lead : 0 // the bar of the new record that is let go at S
    const n = on(decks[nd], S - k0 * BAR) // the same plan, on the new record's clock, for everything after it has started
    p.at(S - 180, () => {
      state.mixing = { from: pd, to: nd, style, rec, S, T }
      say(`next: "${rec.title}" (${rec.family}, ${Math.round(rec.bpm)} bpm) — ${style === 'cut' ? 'too far to blend: echo out and drop it' : again ? 'again, its drop on the change' : style === 'long' ? 'a long blend' : style === 'quick' ? 'out by the one' : 'an echo out'}`)
    })
    if (again)
      n.at(T, (t) => {
        state.dropAt = t
        state.drops++
      })
    fetch(p, nd, rec, S - 176)
    if (rec.trim) p.lane(`${nd}.trim`, S - 132, S - 127, 0.5 + rec.trim / 24, { tag: rec.trim > 0 ? `turns ${nd}'s trim up: a quiet pressing` : `backs ${nd}'s trim off: a loud pressing` })

    if (blend) {
      p.lane(`${nd}.low`, S - 120, S - 114, 0.25, { tag: `takes half the low out of ${nd}` })
      // (coming back it is let go mid-song, singing: its mid stays out until the old record has stopped singing)
      p.lane(`${nd}.mid`, S - 108, S - 104, again ? 0.16 : 0.43, { tag: again ? `takes the voice out of ${nd}` : `trims ${nd}'s mid` })
      p.lane(`${nd}.hi`, S - 98, S - 94, 0.43, { tag: `and its top` })
      p.lane(`${nd}.cue`, S - 88, S - 86, 1, { tag: `cues ${nd} in the headphones`, pri: 3 })
      p.lane(`${nd}.pitch`, S - 80, S - 62, matchPitch(pd, nd), { tag: `matches deck ${nd} to ${Math.round(P.bpm)}` })
      // one hand on the record, the other on a headphone cup, listening for the one
      const listen = Math.min(92, lead * BAR - 64)
      p.pose(ph, S - 56, S + listen, at.cup(ph), { flat: 0, tag: 'one ear in the headphones' })
      p.at(S - 54, () => (state.tilt = ph === 'l' ? 1 : -1))
      p.pose(nh, S - 44, S + 1, at.edge(nd), { pri: 3, tag: `holds ${nd} on its first beat` })
      p.ahead(S, (time) => {
        desk.set(`${nd}.pitch`, matchPitch(pd, nd)()) // by the time he lets go it is matched, whatever happened on the way
        decks[nd].startAt(time, k0)
        timers.push({ clock: wall, s: wall.posAt(time), fn: () => desk.set(`${nd}.play`, 1) })
        say(`lets go of "${rec.title}" on the phrase`, 'start')
      })
      // checking it against the other, if there is time: a finger on the rim, now and then
      const up = lead * BAR - 128 // where it starts to come up: eight bars before the change
      for (const s of [24, 56, 88]) if (s + 8 < up) n.pose(nh, S + s, S + s + 5, at.rim(nd), { tag: 'a finger on the rim', grace: 1 })
      n.at(S + listen + 2, () => (state.tilt = 0))
      // eight bars of bringing it up
      n.lane(`${nd}.fader`, S + Math.max(up, 4), T - 30, 1, { tag: `brings ${nd} up underneath`, linear: true })
      // the one
      if (style === 'echo') {
        n.lane('fxsel', T - 60, T - 58, pd === 'A' ? 0 : 1, { tag: `points the echo at ${pd}` })
        n.lane(`${pd}.low`, T - 36, T - 32, 0, { tag: `cuts ${pd}'s low first`, pri: 3, lead: 1.4 })
        n.lane(`${nd}.low`, T - 36, T - 32, 0.5, { tag: `and gives ${nd} its bass`, pri: 3, lead: 1.4 })
        n.lane('echo', T - 10, T - 2, 0.6, { tag: 'turns the echo up' })
        n.lane(`${pd}.fader`, T, T + 2, 0, { tag: `shuts ${pd}: the echo carries on alone`, pri: 3, lead: 1.2 })
        n.lane('echo', T + 56, T + 72, 0, { tag: 'lets the echo die' })
        n.lane('fxsel', T + 78, T + 80, 0.5, {})
      } else {
        if (style === 'quick') {
          n.lane(`${pd}.mid`, T - 52, T - 20, 0.16, { tag: `rolls ${pd}'s mid out early` })
          n.lane(`${pd}.hi`, T - 18, T - 6, 0.3, {})
        }
        n.lane(`${pd}.low`, T - 4, T, 0, { tag: 'swaps the basses on the one', pri: 3, lead: 1.5, linear: true })
        n.lane(`${nd}.low`, T - 4, T, 0.5, { tag: 'swaps the basses on the one', pri: 3, lead: 1.5, linear: true })
        if (style === 'quick') n.lane(`${pd}.fader`, T + 1, T + 7, 0, { tag: `${pd} is gone by the one` })
        else {
          n.lane(`${pd}.hi`, T + 34, T + 50, 0.3, { tag: `takes the top off ${pd} to make room` })
          n.lane(`${pd}.filter`, T + 64, T + 116, 0.8, { tag: `sweeps ${pd} away with the filter` })
          n.lane(`${pd}.fader`, T + 106, T + 126, 0, { tag: `and takes ${pd} out` })
        }
      }
      n.lane(`${nd}.mid`, again ? T - 6 : T + 8, again ? T : T + 12, 0.5, { tag: again ? `lets ${nd} sing` : `${nd}'s mid back to noon` })
      n.lane(`${nd}.hi`, T + 16, T + 20, 0.5, { tag: `and its top` })
      n.lane(`${nd}.cue`, T + 26, T + 28, 0, {})
    } else {
      // too far apart to blend: wind the old one up, throw it into the echo, let the new one start clean
      p.lane(`${nd}.pitch`, S - 120, S - 114, 0.5, {})
      p.lane(`${nd}.cue`, S - 108, S - 106, 1, { tag: `cues ${nd} in the headphones`, pri: 3 })
      p.lane(`${nd}.fader`, S - 96, S - 84, 1, { tag: `opens ${nd}, ready` })
      p.lane('fxsel', S - 76, S - 74, pd === 'A' ? 0 : 1, { tag: `points the echo at ${pd}` })
      p.lane(`${pd}.filter`, S - 64, S - 12, 0.72, { tag: `winds ${pd} up with the filter` })
      p.pose(nh, S - 40, S + 1, at.edge(nd), { pri: 3, tag: `holds ${nd} on its first beat` })
      p.lane('echo', S - 10, S - 2, 0.62, { tag: 'turns the echo up' })
      p.ahead(S, (time) => {
        decks[nd].startAt(time, 0)
        timers.push({ clock: wall, s: wall.posAt(time), fn: () => desk.set(`${nd}.play`, 1) })
        say(`drops "${rec.title}"`, 'start')
      })
      n.lane(`${pd}.fader`, T, T + 2, 0, { tag: `shuts ${pd}: the echo carries on alone`, pri: 3, lead: 1.2 })
      n.lane('echo', T + 48, T + 64, 0, { tag: 'lets the echo die' })
      n.lane('fxsel', T + 70, T + 72, 0.5, {})
      n.lane(`${nd}.cue`, T + 26, T + 28, 0, {})
    }
    // the old record stops once nobody can hear it, and is put away; then this one is the one playing
    const out = style === 'long' ? T + 128 : T + 24
    n.ahead(out, (time) => {
      decks[pd].stopAt(time)
      timers.push({ clock: wall, s: wall.posAt(time), fn: () => desk.set(`${pd}.play`, 0) })
    })
    n.pose(ph, out - 4, out + 1, () => stage.controlPoint(`${pd}.play`, v), { flat: 0, pri: 2, tag: `stops deck ${pd}` })
    n.at(out + 2, () => {
      hands.clear((m) => m.clock !== P) // anything still waiting on the old record's clock will wait for ever
      for (let i = timers.length - 1; i >= 0; i--) if (timers[i].clock === P) timers.splice(i, 1)
      state.live = nd
      state.mixing = null
      state.next = null
      state.planned = false
      state.history.push(rec.id)
      state.records++
      state.style = style
      clear(on(decks[nd]), pd, decks[nd].posAt(engine.ctx.currentTime) + 4)
      solo(nd)
    })
  }

  // ── the first record ───────────────────────────────────────────────────────
  // chosen before anything else, so that it can be fetched while the cover is up
  const first = nextRecord(null)
  function start() {
    const now = engine.ctx.currentTime
    wall.t0 = now
    state.started = true
    // where everything on the desk is now is where it belongs, until a plan says otherwise
    for (const id in desk.value) if (!id.endsWith('.play')) hands.expect[id] ??= desk.value[id]
    const rec = first
    const p = on(wall)
    say(`first record: "${rec.title}" (${rec.family}, ${Math.round(rec.bpm)} bpm)`)
    const t = fetch(p, 'A', rec, 2)
    p.lane('A.fader', t - 12, t - 2, 1, { tag: 'opens channel A', hand: 'r' })
    p.pose('l', t, t + 9, at.edge('A'), { pri: 3, tag: 'holds it on the first beat' })
    p.ahead(t + 8, (time) => {
      decks.A.startAt(time, 0)
      say(`lets go of "${rec.title}"`, 'start')
      timers.push({
        clock: wall,
        s: wall.posAt(time),
        fn: () => {
          desk.set('A.play', 1)
          state.live = 'A'
          state.history.push(rec.id)
          state.records = 1
          solo('A')
        },
      })
    })
  }

  // a visitor's pick from the box: it is the next record, unless the next one is already in his paw
  function request(rec) {
    if (state.requests.includes(rec) || state.next === rec) return 'queued'
    const live = state.live && decks[state.live].record
    if (live === rec) return 'playing'
    state.requests.push(rec)
    say(`by request: "${rec.title}"`, 'request')
    return state.planned ? 'after' : 'next'
  }
  // Momo throws a paw up (a visitor tapped him): whichever hand is free
  function cheer() {
    const now = engine.ctx.currentTime
    const h = !hands.busy('r') ? 'r' : !hands.busy('l') ? 'l' : null
    if (!h || now - state.cheerAt < 1.5) return false
    const s = wall.posAt(now)
    hands.add({ clock: wall, hand: h, s0: s + 2, s1: s + 22, point: at.air(h), flat: -1, pri: 1, grace: 2, speed: 18, onTouch: (t) => (state.cheerAt = t) })
    return true
  }

  // put back anything that has been left where it should not be (a visitor's doing, or a job that ran out of time)
  let tidyAt = 0
  function tidy(now) {
    if (now < tidyAt || !state.live) return
    tidyAt = now + 1.5
    const clock = decks[state.live]
    const pos = clock.posAt(now)
    for (const id in hands.expect) {
      const want = hands.expect[id]
      if (typeof want !== 'number' || Math.abs(desk.value[id] - want) < 0.035) continue
      if (now - hands.heldAt(id) < 6) continue
      // (unless a hand is on it, or about to be: a job planned for later in the record does not count)
      if (hands.moves.some((m) => m.ctl === id && (m.state !== 'waiting' || (m.clock.playing !== false && m.s0 - m.clock.posAt(now) < 48)))) continue
      const c = stage.controls[id]
      hands.add({ clock, ctl: id, s0: pos + 6, s1: pos + 10, to: want, tag: `puts the ${c ? c.id.split('.').pop() : id} back where it was`, pri: 1 })
      return
    }
  }

  function update(now) {
    for (let i = timers.length - 1; i >= 0; i--) {
      const t = timers[i]
      const c = t.clock
      if (t.ahead) {
        if (!c.playing && c !== wall) continue
        const when = c.timeOf(t.s)
        if (when - now < t.ahead) {
          timers.splice(i, 1)
          t.fn(Math.max(when, now + 0.02))
        }
      } else if ((c.playing || c === wall) && c.posAt(now) >= t.s) {
        // (a stopped deck's needle is wherever it was left: its clock means nothing until it runs again)
        timers.splice(i, 1)
        t.fn(now)
      }
    }
    // the music does not stop. If the playing record has been stopped (a visitor's finger), start it again.
    if (state.started && state.live && !decks.A.playing && !decks.B.playing && !state.rescue) {
      const d = state.live
      state.rescue = true
      say('the record has stopped. He starts it again.')
      const when = now + 1.1
      const bar = Math.floor(decks[d].step / BAR) % decks[d].bars
      hands.add({ clock: wall, hand: handFor(d), s0: wall.posAt(when) - 2, s1: wall.posAt(when) + 2, point: () => stage.controlPoint(`${d}.play`, v), flat: 0, pri: 4, tag: 'presses start' })
      timers.push({
        clock: wall,
        s: wall.posAt(when) - 2,
        fn: () => {
          decks[d].startAt(when, bar)
          desk.set(`${d}.play`, 1)
          desk.set(`${d}.fader`, Math.max(desk.value[`${d}.fader`], 0.9))
          state.rescue = false
        },
      })
    }
    tidy(now)
  }

  return {
    start,
    first,
    request,
    cheer,
    update,
    state,
    vis,
    carry,
    // what the room should be doing: position in beats, how full the music is, the section, time since the last drop
    env(now) {
      const d = state.live
      if (!d || !decks[d].record) return { beat: now * 2, bar: 0, energy: 0.2, section: 'intro', phrase: -1, drop: null, sticks: 0, gaze: state.gaze, tilt: state.tilt }
      const k = decks[d]
      const rec = k.record
      const pos = k.posAt(now)
      const bar = Math.floor(pos / BAR)
      const sec = rec.sectionAt(bar)
      const e = rec.energy
      let energy = e ? e[Math.max(0, Math.min(e.length - 1, bar))] : sec.energy
      const m = state.mixing
      let blending = false
      if (m && decks[m.to].playing && decks[m.to].record) {
        const pn = engine.presence(m.to)
        const pp = engine.presence(m.from)
        blending = pn > 0.15 && pp > 0.15
        const nk = decks[m.to]
        const nb = Math.floor(nk.posAt(now) / BAR)
        const ne = nk.record.energy ? nk.record.energy[Math.max(0, Math.min(nk.record.energy.length - 1, nb))] : nk.record.sectionAt(nb).energy
        energy = Math.max(energy * (0.4 + 0.6 * pp), ne * pn)
      }
      if (!k.playing) energy = 0.15
      const index = rec.sections.indexOf(sec)
      return {
        beat: pos / 4,
        bar,
        energy,
        section: sec.name,
        blending,
        phrase: state.records * 1000 + Math.floor(bar / 8),
        sectionId: state.records * 100 + index,
        sticks: (state.records * 3 + index) % 6,
        parapara: !!rec.parapara && (sec.name === 'drop' || sec.name === 'verse'),
        drop: now - state.dropAt,
        gaze: state.gaze,
        tilt: state.tilt,
        record: rec,
        deck: d,
      }
    },
  }
}
