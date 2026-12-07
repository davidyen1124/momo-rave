// Boot, the cover, the loop, the page's director, the lettering, and what a visitor can touch.
import './styles.css'
import './cursor.css'
import * as THREE from 'three'
import { createStage } from './webgl/stage.js'
import { createPage } from './webgl/page.js'
import { createPuppet } from './dj/puppet.js'
import { createEngine } from './audio/engine.js'
import { createDesk } from './dj/desk.js'
import { createHands } from './dj/hands.js'
import { createBrain } from './dj/brain.js'
import { CRATE, FAMILY, fetchRecord } from './audio/tracks.js'
import { createSfx } from './audio/sfx.js'
import { createInk } from './ink.js'
import { createDirector, moodOf } from './director.js'
import { asset } from './asset.js'

const $ = (s) => document.querySelector(s)
const html = document.documentElement
const canvas = $('#canvas')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const coarse = matchMedia('(pointer: coarse)')
const pick = (list) => list[Math.floor(Math.random() * list.length)]
// the name on the cover is lettered in the page's own typeface: it comes in once that has loaded (or soon anyway)
Promise.race([document.fonts.load('400 1em Bangers', 'MOMO RAVE'), new Promise((r) => setTimeout(r, 1500))])
  .catch(() => {})
  .then(() => html.classList.add('lettered'))

// ── loading, behind the cover ──────────────────────────────────────────────────────────────────
// The cover is in the page itself. A bar runs along the top of its band while the roof and the first record
// load; then the button says what it does.
const bootBar = $('[data-boot-bar]')
const startButton = $('[data-start]')
const startLabel = $('[data-start-label]')
let loaded = { roof: 0, record: 0 }
const progress = () => (bootBar.style.width = Math.round((loaded.roof * 0.6 + loaded.record * 0.4) * 100) + '%')

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
renderer.setClearColor(0xf3efe6, 1)
const stage = await createStage(renderer, {
  onProgress: (p) => {
    loaded.roof = p
    progress()
  },
})
loaded.roof = 1
progress()
const puppet = createPuppet(stage)
const page = createPage(renderer, stage)
const ink = createInk($('[data-ink]'), page)

// The sound is made ready now and allowed to start only on the press of the button (no page may make a sound
// before it has been touched), so the first record can be fetched and decoded while the cover is up.
const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })
const engine = createEngine(ctx)
const desk = createDesk(engine, stage)
const hands = createHands({ stage, puppet, desk })
const brain = createBrain({ engine, stage, puppet, hands, desk })
const sfx = createSfx(ctx, engine.mixer.out)

async function firstRecord() {
  startButton.disabled = true
  startLabel.textContent = 'Loading the music…'
  try {
    await fetchRecord(ctx, brain.first)
    loaded.record = 1
    progress()
    startButton.disabled = false
    startLabel.textContent = 'Start the set'
    bootBar.style.opacity = '0'
  } catch {
    startButton.disabled = false
    startLabel.textContent = 'Try again'
    retry = true
  }
}
let retry = false
// (the lettering's typeface first, or soon anyway: the cover goes on moving meanwhile)
Promise.race([document.fonts.load('400 1em "Dela Gothic One"', 'ドン'), new Promise((r) => setTimeout(r, 2500))])
  .catch(() => {})
  .then(firstRecord)

// ── the cover, alive ───────────────────────────────────────────────────────────────────────
// The cover is the game itself, running before the music does (David, 2026-12-06, after Momo Daiko's opening):
// Momo at the decks with the first record in his headphones, nodding to it at half time with a paw up, and every
// few bars a paw to the cup to listen; the cats with their sticks up, swaying; the lights, the lasers and the moon;
// the camera drifting a little. The still on the cover is there only until the first live picture is drawn, and
// the picture is frozen onto the cover when it turns.
const coverEl = $('[data-cover]')
const coverHead = $('.cover-head')
const coverLine = $('.cover-line')
const cover = { live: false, t: 0, beat: 0, bpm: (brain.first?.bpm || 156) / 2, at: new THREE.Vector3(), drawn: 0 }
const coverDecks = { A: brain.first.id, B: (CRATE.find((r) => r.id !== brain.first.id) || brain.first).id }
const kick = (b) => Math.exp(-(b % 1) * 5)
page.show('calm', { full: 'cover', instant: true })
function coverStep(dt) {
  cover.t += dt
  cover.beat += dt * (cover.bpm / 60)
  const beat = cover.beat
  const p = kick(beat)
  // six bars with his paw up, two listening
  const listen = Math.floor(beat / 4) % 8 >= 6
  const { l, r } = puppet.arms
  if (listen) puppet.cup('r', r.goal)
  else puppet.air('r', 0.03 + 0.05 * p, r.goal)
  stage.deckPoint('A', 'edge', l.goal)
  const ease = Math.min(1, dt * 8)
  r.flat += ((listen ? 0 : -1) - r.flat) * ease
  l.flat += (1 - l.flat) * ease
  r.speed = l.speed = 7
  puppet.update(dt, { beat, energy: 0.35, gaze: listen ? 'desk' : 'room', tilt: listen ? -1 : 0 })
  for (const d of ['A', 'B']) stage.setDeck(d, { loaded: true, sleeve: coverDecks[d], playing: true, rate: 1, progress: 0.3, needle: 1 }, dt)
  stage.setMeter('A', 0.5 + 0.3 * p)
  stage.setMeter('B', 0.35 + 0.25 * p)
  stage.setMeter('M', 0.55 + 0.3 * p)
  // the room as in a breakdown with the lights up: sticks held high and swayed together, the lasers on
  stage.update(dt, { beat, energy: 0.92, section: 'break', sticks: 0, low: 0.1 + 0.2 * p })
}
function coverDraw(dt) {
  const pn = page.panels[0]
  if (!pn) return
  const v = pn.view
  // the lens: Momo from his raised paw to the crowd's sticks (about two metres) fills the clear band between the name and
  // the line over the bottom, at least as wide as the shot needs, and his face a little below the middle of it
  const H = window.innerHeight
  const top = coverHead.getBoundingClientRect().bottom
  const line = coverLine.getBoundingClientRect()
  const clear = Math.max(80, (line.height ? line.top : startButton.getBoundingClientRect().top) - top - 8)
  const dist = v.pos.distanceTo(v.look)
  const tall = 2 * Math.atan((2.1 * H) / clear / (2 * dist))
  const wide = 2 * Math.atan(v.s.span / (2 * dist * (pn.box.w / pn.box.h)))
  v.fov = THREE.MathUtils.radToDeg(Math.max(tall, wide))
  v.shift = (top + clear * 0.47) / H - 0.5
  if (!reduced.matches) {
    v.orbit(Math.sin(cover.t * 0.21) * 0.08, Math.sin(cover.t * 0.13 + 1) * 0.025)
    v.dolly(1 + 0.025 * Math.sin(cover.t * 0.15))
  }
  // focus lines round his head, redrawn a few times a second
  Object.assign(pn.fx, { focus: 0.85, hold: true, boil: 3, at: momoAt(pn), radius: Math.min(pn.box.w, pn.box.h) * 0.3 })
  page.render(dt)
  // the first live picture: the still goes
  if (!cover.live && ++cover.drawn > 1) {
    cover.live = true
    coverEl.classList.add('live')
  }
}
// let the lights come up and the paws find their places before the first picture
for (let i = 0; i < 90; i++) coverStep(1 / 30)
// the frame on the screen now, kept on the cover as it turns
function freezeCover() {
  if (!cover.live) return
  coverDraw(0)
  // (at the page's size in points: a phone's three pixels to a point would make it nine times the work, for a
  // picture that is about to turn away)
  const still = document.createElement('canvas')
  still.width = window.innerWidth
  still.height = window.innerHeight
  still.className = 'cover-still'
  still.getContext('2d').drawImage(canvas, 0, 0, still.width, still.height)
  coverEl.prepend(still)
}

// ── margins ────────────────────────────────────────────────────────────────────────────────
function margins() {
  const s = page.size
  const m = s.margin
  html.dataset.shape = s.cls
  const set = (k, v) => html.style.setProperty(k, Math.round(v) + 'px')
  // on its side the page runs into the safe areas, but the lettering in its top margin keeps clear of the screen's
  // round corners, and the controls sit at its right end with the record's name stopping short of them
  const short = s.cls === 'short'
  const ml = short ? Math.max(m.left, s.insets.left * 0.6) : m.left
  const mr = short ? Math.max(m.right, s.insets.right * 0.6) : m.right
  set('--ml', ml)
  set('--mr', mr)
  set('--hh', short ? 28 : 24)
  set('--ht', Math.max(2, m.top - (short ? 31 : 31)))
  set('--hr', mr + (short ? $('[data-controls]').offsetWidth + 12 : 0))
  set('--cb', Math.max(4, m.bottom - (s.cls === 'portrait' ? 50 : 44)))
  set('--fb', Math.max(4, m.bottom - 30))
  set('--fl', m.left)
}
margins()
window.addEventListener('resize', () => {
  margins()
  ink.repage()
})

// ── the set ───────────────────────────────────────────────────────────────────────────────
let started = false
let begunAt = 0
let muted = false

// A phone's silent switch silences sound a page makes, unless the page says it is music: a newer iPhone can be
// told so; an older one is told by a silent <audio> element looping alongside. Either needs a touch.
let hush = null
function unsilence() {
  if (navigator.audioSession) {
    try {
      navigator.audioSession.type = 'playback'
    } catch {}
    return
  }
  const iphone = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (!iphone) return
  if (!hush) {
    const rate = ctx.sampleRate || 44100
    const n = Math.floor(rate / 2)
    const wav = new DataView(new ArrayBuffer(44 + n * 4))
    const text = (at, t) => [...t].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)))
    text(0, 'RIFF')
    wav.setUint32(4, 36 + n * 4, true)
    text(8, 'WAVEfmt ')
    wav.setUint32(16, 16, true)
    wav.setUint16(20, 1, true)
    wav.setUint16(22, 2, true)
    wav.setUint32(24, rate, true)
    wav.setUint32(28, rate * 4, true)
    wav.setUint16(32, 4, true)
    wav.setUint16(34, 16, true)
    text(36, 'data')
    wav.setUint32(40, n * 4, true)
    hush = new Audio(URL.createObjectURL(new Blob([wav.buffer], { type: 'audio/wav' })))
    hush.loop = true
    hush.setAttribute('x-webkit-airplay', 'deny')
    hush.addEventListener('ended', () => hush.play().catch(() => {}))
  }
  if (hush.paused) hush.play().catch(() => {})
}

function begin() {
  if (retry) {
    retry = false
    return firstRecord()
  }
  if (started || startButton.disabled) return
  freezeCover()
  started = true
  stage.events.length = 0
  unsilence()
  ctx.resume().catch(() => {})
  begunAt = performance.now()
  $('#app').hidden = false
  margins() // (the controls have a width now, for the top margin on a phone on its side)
  page.show('calm', { instant: true, index: 0, flip: false })
  director.laid(ctx.currentTime, 'calm')
  ink.repage()
  brain.start()
  // the cover turns like a manga page, and is gone
  const wrap = $('[data-cover-wrap]')
  wrap.classList.add('turning')
  setTimeout(() => {
    wrap.classList.add('gone')
    wrap.remove()
  }, reduced.matches ? 450 : 900)
  canvas.focus({ preventScroll: true })
}
startButton.addEventListener('click', begin)

// the scheduler runs off a worker's timer, which a background tab does not slow to a crawl
const ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 25)'], { type: 'text/javascript' })))
ticker.onmessage = () => {
  if (!started) return
  engine.lookahead = document.hidden ? 1.6 : 0.18
  if (document.hidden) sim(0.025, true)
  engine.tick()
}

let env = brain.env(0)
const v3 = new THREE.Vector3()
function sim(dt, blind = false) {
  const now = ctx.currentTime
  brain.update(now)
  env = brain.env(now - (ctx.outputLatency || 0.02))
  hands.update(now, dt, env.beat)
  if (blind) {
    for (const a of Object.values(puppet.arms)) a.tip.lerp(a.goal, 1 - Math.exp(-dt * a.speed))
    return
  }
  puppet.update(dt, env)
  for (const d of ['A', 'B']) {
    const k = engine.decks[d]
    const v = brain.vis[d]
    stage.setDeck(d, { loaded: v.loaded, sleeve: v.sleeve, playing: k.playing && now >= k.startedAt, rate: k.rate, progress: k.record ? Math.min(1, k.posAt(now) / (k.bars * 16)) : 0, needle: v.needle }, dt)
  }
  const c = brain.carry
  stage.carry.visible = c.on
  if (c.on) {
    if (c.sleeve !== c.shown) stage.carryLabel.show('sleeve_' + (c.shown = c.sleeve))
    stage.carry.position.copy(puppet.arms[c.hand].tip)
    stage.carry.position.y -= 0.02
  }
  const dbl = (x) => Math.max(0, Math.min(1, (20 * Math.log10(x + 1e-5) + 30) / 30))
  stage.setMeter('A', dbl(engine.mixer.level('A').peak * 1.9))
  stage.setMeter('B', dbl(engine.mixer.level('B').peak * 1.9))
  stage.setMeter('M', dbl(engine.mixer.level('M').peak))
}

// ── the director: lays out a new page when src/director.js says, in the shape the music is in ─────────
let mode = 'auto' // 'auto': pages; 'full': one camera on the whole screen
let fullCam = 'front'
const cut = { page: 0, bar: -1, beat: -1 }
const director = createDirector()
function lay(mood, opts = {}) {
  page.show(mood, { ctx: { deck: env.deck }, night: mood === 'break', ...opts })
  cut.page++
  html.classList.toggle('night', mood === 'break')
  ink.repage()
  // the first panel of a page gets a narration box if there is something to say
  narrated = 0
}
// a page laid for a visitor (a tap, the controls): now, and the page after it waits its full time
function layNow() {
  const mood = moodOf(env)
  lay(mood)
  director.laid(ctx.currentTime, mood)
}
function direct() {
  if (!started || mode === 'full') return
  const next = director.step(env, ctx.currentTime, reduced.matches)
  if (!next) return
  if (next.splash) lay('drop', { splash: biggest(env) ? 'wide' : pick(['low', 'front', 'crowd']) })
  else lay(next.mood)
}
function setMode(m, cam) {
  mode = m
  if (cam) fullCam = cam
  html.classList.toggle('full', mode === 'full')
  margins()
  $('[data-auto]').setAttribute('aria-pressed', String(mode === 'auto'))
  $('[data-full]').setAttribute('aria-pressed', String(mode === 'full'))
  for (const b of document.querySelectorAll('[data-cam]')) b.setAttribute('aria-pressed', String(mode === 'full' && b.dataset.cam === fullCam))
  if (!started) return
  if (mode === 'full') {
    page.show(moodOf(env), { full: fullCam, night: env.section === 'break' })
    ink.repage()
  } else layNow()
}
$('[data-auto]').addEventListener('click', () => setMode('auto'))
$('[data-full]').addEventListener('click', () => setMode(mode === 'full' ? 'auto' : 'full'))
for (const b of document.querySelectorAll('[data-cam]')) b.addEventListener('click', () => setMode('full', b.dataset.cam))

// ── the lettering, on the beat ────────────────────────────────────────────────────────────────
const panelsWith = (...names) => page.panels.filter((p) => names.some((n) => p.name === n || p.name.startsWith(n)))
const anyPanel = () => pick(page.panels)
let narrated = 0
function letter() {
  if (!env.record) return
  const bar = env.bar
  const beat = Math.floor(env.beat)
  const newBar = bar !== cut.bar
  const newBeat = beat !== cut.beat
  cut.bar = bar
  cut.beat = beat
  if (!newBeat) return
  const one = beat % 4 === 0
  const sec = env.section
  const calm = reduced.matches
  for (const p of page.panels) {
    // the effects on a panel follow the section: focus lines on a drop, speed lines in a build, tone in a break
    p.fx.flow = sec === 'build' && !calm ? Math.min(1, 0.35 + (bar % 8) / 10) : 0
    p.fx.flowAng = p.fx.flowAng || (Math.random() < 0.5 ? 0 : Math.PI / 2) + (Math.random() - 0.5) * 0.4
    p.fx.tone = sec === 'break' || sec === 'intro' || sec === 'outro' ? 0.55 : 0
  }
  if (sec === 'drop' && one && !calm) {
    const p = page.full ? page.panels[0] : pick(page.panels)
    p.fx.focus = 1
    p.fx.at = momoAt(p)
    // the first beat of a splash gets the one big ドドン (BA-BOOM) and nothing else; after that, a plain ドン every
    // other bar, so the ドドン is said once a drop
    if (director.state.mood === 'splash' && bar === director.state.splashBar) {
      page.panels[0].fx.flash = 0.8
      ink.sfx(page.panels[0], 'dodon', { size: 2, x: 0.3, y: 0.3, life: 1.8 })
    } else if (newBar && bar % 2 === 0) ink.sfx(p, 'don', { size: page.full ? 1.5 : 1.25 })
  } else if (sec === 'build' && one && newBar) {
    const p = pick(page.panels)
    ink.sfx(p, 'gogogo', { size: 0.8 + (bar % 8) * 0.12, dark: true, rotate: -4 })
  } else if (sec === 'break' && newBar && bar % 8 === 0) {
    ink.sfx(pick(page.panels), 'shiin', { size: 0.9, dark: true, rotate: 0, life: 2.4 })
  } else if (sec === 'verse' && one && newBar && bar % 4 === 2) {
    const p = pick(page.panels)
    ink.sfx(p, pick(['zunzun', 'noridori', 'zun', 'nyanya']), { size: 0.8 })
  }
  // now and then a cat in a close-up says something
  if (one && newBar && bar % 4 === 1 && Math.random() < 0.5) {
    const cats = page.panels.filter((p) => p.cat != null)
    if (cats.length) {
      const p = pick(cats)
      const c = stage.crowd[p.cat]
      if (c) {
        const at = stage.toScreen((c.head || c.node).getWorldPosition(v3), p.view.camera, p.box)
        const loud = sec === 'drop'
        ink.balloon(p, at.x, at.y - p.box.h * 0.1, loud ? pick(['NYAAA!', 'MEOW!!', 'NYA NYA!']) : pick(['nya~', 'mrrp?', 'nyan!', 'meow', '♪']), { shout: loud })
      }
    }
  }
}
// the drop with the most in it, of the record playing
function biggest(e) {
  const rec = e.record
  if (!rec || e.section !== 'drop') return false
  const drops = rec.sections.filter((x) => x.name === 'drop')
  const top = drops.reduce((a, b) => (b.energy > a.energy ? b : a), drops[0])
  return top && rec.sectionAt(e.bar) === top
}
const momoHead = new THREE.Vector3()
function momoAt(p) {
  const n = stage.nodes.head || stage.nodes.body
  if (!n) return null
  return n.getWorldPosition(momoHead)
}

// what he is doing, said in a box: the jobs his paws are on, and what the brain decides
let shownTouch = null
let spoken = 0
const said = (t) => t[0].toUpperCase() + t.slice(1) + (/[.!?…]$/.test(t) ? '' : '.')
function narrate() {
  const t = hands.lastTouch
  if (t && t !== shownTouch && t.tag && t.tag !== shownTouch?.tag && performance.now() - begunAt > 1500) {
    shownTouch = t
    if (t.tag === 'request') ink.narrate(`By request: ${nameOf(t.ctl)}`, { asked: true, seconds: 2 })
    else ink.narrate(said(t.tag))
  }
  const log = brain.state.log
  while (spoken < log.length) {
    const l = log[spoken++]
    $('[data-live]').textContent = l.text
    if (l.kind === 'request') ink.narrate(said(l.text), { asked: true })
  }
}

// the first moments, and the room's own events, lettered as they happen
const seen = { carry: false, needleA: 0, needleB: 0, cheer: -100, drop: 0, train: 0, startA: false, startB: false, sticks: -1 }
function happenings() {
  const c = brain.carry
  if (c.on && !seen.carry) ink.sfx(pick(panelsWith('momo', 'top', 'deck', 'back', 'side').concat(page.panels.slice(0, 1))), 'shu', { size: 0.9 })
  seen.carry = c.on
  for (const d of ['A', 'B']) {
    const n = brain.vis[d].needle
    if (n && !seen['needle' + d]) ink.sfx(pick(panelsWith('deck', 'top').concat(page.panels.slice(-1))), 'poto', { size: 0.8 })
    seen['needle' + d] = n
    const playing = engine.decks[d].playing && ctx.currentTime >= engine.decks[d].startedAt
    if (playing && !seen['start' + d]) {
      // the first beat of a record: the page knows it
      const p = anyPanel()
      if (p) {
        ink.sfx(p, 'don', { size: 1.3 })
        p.fx.flash = reduced.matches ? 0 : 0.5
      }
      const cats = page.panels.filter((x) => x.cat != null)
      if (cats.length) ink.sfx(pick(cats), 'piku', { size: 0.7 })
    }
    seen['start' + d] = playing
  }
  // a paw in the air: the bell on his collar rings
  if (brain.state.cheerAt !== seen.cheer) {
    seen.cheer = brain.state.cheerAt
    puppet.ring()
    sfx.bell(ctx.currentTime + 0.02)
    const p = panelsWith('momo', 'face', 'front', 'low')[0]
    if (p) ink.sfx(p, 'chirin', { size: 0.7, x: 0.75, y: 0.25 })
  }
  // the crowd on a drop; on the biggest drop of a record, fireworks far over the city
  // (the plan knows of a drop a moment before the room hears it: wait for the section to arrive)
  if (brain.state.drops !== seen.drop && env.section === 'drop') {
    seen.drop = brain.state.drops
    const p = panelsWith('crowd', 'cat')[0]
    if (p) setTimeout(() => ink.sfx(p, 'waa', { size: 1 }), 400)
    if (biggest(env)) {
      stage.fireworks(reduced.matches ? 2 : 5)
      const q = panelsWith('wide', 'moon', 'sky', 'city')[0] || page.panels[0]
      if (q) {
        ink.sfx(q, 'hyuu', { size: 0.7, x: 0.3, y: 0.15 })
        setTimeout(() => ink.sfx(q, 'doon', { size: 1.1, x: 0.65, y: 0.2 }), 700)
      }
    }
  }
  // the glow sticks change colour together on a new section
  if (env.sticks !== seen.sticks) {
    if (seen.sticks >= 0 && Math.random() < 0.5) {
      const p = panelsWith('crowd', 'wide', 'cat')[0]
      if (p) ink.sfx(p, 'kirakira', { size: 0.7 })
    }
    seen.sticks = env.sticks
  }
  // the room: a train behind the stage, the stair door
  while (stage.events.length) {
    const e = stage.events.shift()
    if (e.kind === 'train') {
      const p = panelsWith('city', 'train', 'back', 'moon', 'wide')[0] || anyPanel()
      if (p) setTimeout(() => ink.sfx(p, 'gatan', { size: 0.8, dark: true }), 2500)
    }
  }
  if (started && Math.random() < 1 / (30 * 140)) {
    stage.openDoor()
    const p = panelsWith('wide', 'crowd')[0]
    if (p) ink.sfx(p, 'gacha', { size: 0.7 })
  }
}

// ── the margins: chapter, record, page ─────────────────────────────────────────────────────────
const chapter = $('[data-chapter]')
const track = $('[data-track]')
const folio = $('[data-folio]')
// each part is rewritten only when what it shows has changed: the page number turns every few bars, the record
// only on a mix (and the sleeve picture is not fetched again with every page)
let shownPage = ''
let shownTrack = ''
function hud() {
  const rec = env.record
  const page = `${brain.state.records}|${cut.page}`
  if (page !== shownPage) {
    shownPage = page
    chapter.innerHTML = `第${Math.max(1, brain.state.records)}話<small>p.${cut.page + 1}</small>`
    folio.textContent = cut.page + 1
    renderRecords() // (the next record is chosen between mixes: its tag in the box is checked with each page)
  }
  const k = rec && engine.decks[env.deck]
  const now = rec ? `${rec.id}|${env.deck}|${Math.round(k.bpm)}` : ''
  if (now === shownTrack) return
  shownTrack = now
  if (rec) track.innerHTML = `<img src="${asset(`art/sleeve-${rec.id}.png`)}" alt="" /><span>${rec.title}</span><i>${FAMILY[rec.family]} · ${Math.round(k.bpm)} BPM · DECK ${env.deck}</i>`
  else track.textContent = 'Momo is choosing a record…'
  renderRecords()
}

// ── the loop: the room moves every frame and is drawn at thirty a second, as it was ─────────────
let last = performance.now()
let odd = false
let shownBleed = false
let marginsFor = -1
function frame(t) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.1, (t - last) / 1000)
  last = t
  page.fit()
  if (page.resizes !== marginsFor) {
    marginsFor = page.resizes
    margins()
    ink.repage()
  }
  if (!started) {
    coverStep(dt)
    odd = !odd
    if (!odd) coverDraw(dt * 2)
    return
  }
  prompt()
  if (ctx.state === 'running' && ctx.currentTime < 0.05 && performance.now() - begunAt > 3500) ink.narrate('Waiting for a sound device to answer…', { seconds: 4 })
  sim(dt)
  stage.update(dt, { ...env, low: engine.mixer.bands().low })
  direct()
  letter()
  happenings()
  narrate()
  ink.update()
  // a picture running to the edge of the screen puts paper behind the lettering in the margins
  const bleed = page.bleed
  if (bleed !== shownBleed) html.classList.toggle('bleed', (shownBleed = bleed))
  odd = !odd
  if (odd) return
  page.render(dt * 2)
  hud()
}
requestAnimationFrame(frame)

// ── touching the page ────────────────────────────────────────────────────────────────────────
const LABEL = { trim: 'TRIM', hi: 'HI', mid: 'MID', low: 'LOW', filter: 'FILTER', fader: 'FADER', cue: 'CUE', pitch: 'PITCH', play: 'START / STOP' }
const WHOLE = { xfader: 'CROSSFADER', master: 'MASTER', echo: 'ECHO', reverb: 'REVERB', fxsel: 'FX: A / BOTH / B' }
const nameOf = (id) => WHOLE[id] || `${LABEL[id.split('.')[1]]} ${id[0]}`
const tip = $('[data-tip]')
let drag = null
function pressPlay(id) {
  const d = id[0]
  const k = engine.decks[d]
  const m = hands.grab(id)
  m.onTouch = (now) => {
    if (engine.decks.A.playing && engine.decks.B.playing) return ink.narrate('Not now: two records are running.')
    if (k.playing) {
      k.stopAt(now + 0.03, 0.7)
      desk.set(id, 0)
      ink.narrate('You stop the record!', { asked: true })
      const p = anyPanel()
      if (p) ink.sfx(p, 'kyu', { size: 1 })
    }
  }
  setTimeout(() => hands.user === m && hands.release(), 900)
}
const BREED_SIZE = { kitten: 0, short: 0.45, fold: 0.4, noodle: 0.5, floof: 0.6, chonk: 0.95 }
function tapCat(p, i) {
  const c = stage.crowd[i]
  if (!c) return
  c.jump = 1
  const size = BREED_SIZE[c.node.userData.breed] ?? 0.5
  sfx.meow({ size, mood: Math.random() < 0.3 ? 1 : 0 })
  const at = stage.toScreen((c.head || c.node).getWorldPosition(v3), p.view.camera, p.box)
  ink.balloon(p, at.x, at.y, pick(['Nya!', 'Meow!', 'Nyan!', 'Mrrp!', 'Mew!', 'ニャッ!']), { shout: Math.random() < 0.25 })
  ink.sfx(p, size < 0.2 ? 'nyan' : 'nya', { size: 0.75, x: at.x > p.box.x + p.box.w / 2 ? 0.25 : 0.75 })
}
function tapMomo(p) {
  sfx.meow({ size: 0.75, mood: 0.6 })
  puppet.meow()
  brain.cheer()
  const at = stage.toScreen(momoAt(p) || v3.set(0, 2, 0), p.view.camera, p.box)
  ink.balloon(p, at.x, at.y - p.box.h * 0.05, pick(['Nyaa~!', 'MEOW!', 'Nya nya!', 'Thank you!']), { shout: true })
}
const point = (e) => ({ x: e.clientX, y: e.clientY })
canvas.addEventListener('pointerdown', (e) => {
  if (!started) return
  const at = point(e)
  const p = page.panelAt(at.x, at.y)
  if (!p) return
  canvas.setPointerCapture(e.pointerId)
  const id = stage.pick(at.x, at.y, p.view.camera, p.box)
  const c = id && stage.controls[id]
  if (c) {
    if (id.endsWith('.play')) return pressPlay(id)
    hands.grab(id)
    if (c.kind === 'button') {
      hands.turn(desk.value[id] > 0.5 ? 0 : 1)
      const m = hands.user
      setTimeout(() => hands.user === m && hands.release(), 900)
      return
    }
    // a fader is dragged along itself as it lies on the screen; a knob, up or to the right for more
    let axis = null
    if (c.axis) {
      const a = stage.toScreen(c.node.parent.localToWorld(c.home.clone()), p.view.camera, p.box)
      const b = stage.toScreen(c.node.parent.localToWorld(c.home.clone().addScaledVector(c.axis, c.travel)), p.view.camera, p.box)
      const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
      if (len2 > 60) axis = { x: (b.x - a.x) / len2, y: (b.y - a.y) / len2 }
    }
    drag = { id, at, v0: desk.value[id], axis, snap: c.kind === 'switch' }
    canvas.classList.add('held')
    return
  }
  if (id && id.startsWith('cat:')) return tapCat(p, Number(id.slice(4)))
  if (id === 'momo') return tapMomo(p)
  drag = { orbit: true, panel: p, at, yaw: p.view.yaw, pitch: p.view.pitch, t: performance.now(), moved: 0 }
  canvas.classList.add('held')
})
canvas.addEventListener('pointermove', (e) => {
  const at = point(e)
  if (drag?.orbit) {
    drag.moved = Math.max(drag.moved, Math.hypot(at.x - drag.at.x, at.y - drag.at.y))
    drag.panel.view.orbit(drag.yaw - (at.x - drag.at.x) * 0.005, drag.pitch + (at.y - drag.at.y) * 0.004)
    return
  }
  if (drag) {
    const dx = at.x - drag.at.x
    const dy = at.y - drag.at.y
    let v = drag.v0 + (drag.axis ? dx * drag.axis.x + dy * drag.axis.y : (dx - dy) / 180)
    if (drag.snap) v = Math.round(v * 2) / 2
    hands.turn(v)
    return
  }
  if (!started || e.pointerType === 'touch') return
  const p = page.panelAt(at.x, at.y)
  const id = p && stage.pick(at.x, at.y, p.view.camera, p.box)
  canvas.classList.toggle('over', !!id)
  if (id && !id.endsWith('.platter')) {
    tip.textContent = id === 'momo' ? 'MOMO' : id.startsWith('cat:') ? 'A CAT' : nameOf(id)
    tip.style.transform = `translate(${Math.min(at.x + 14, innerWidth - 150)}px, ${at.y + 16}px)`
    tip.classList.add('on')
  } else tip.classList.remove('on')
})
const letGo = () => {
  if (drag?.orbit && drag.moved < 8 && performance.now() - drag.t < 350 && mode === 'auto') {
    // a tap on a panel: it fills the page for a page's time; a tap on the filled page puts a page back
    if (page.current?.opts?.focused) layNow()
    else if (page.panels.length > 1) {
      page.focus(drag.panel)
      ink.repage()
      director.laid(ctx.currentTime, 'focus')
    }
  }
  if (drag && !drag.orbit) hands.release()
  drag = null
  canvas.classList.remove('held')
}
canvas.addEventListener('pointerup', letGo)
canvas.addEventListener('pointercancel', letGo)
canvas.addEventListener('pointerleave', () => tip.classList.remove('on'))
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    const p = page.panelAt(e.clientX, e.clientY)
    if (p) p.view.dolly(p.view.zoom * (1 + e.deltaY * 0.0012))
  },
  { passive: false },
)

// ── the record box ────────────────────────────────────────────────────────────────────────────
const sheet = $('[data-records-sheet]')
const list = $('[data-records-list]')
const recordsButton = $('[data-records]')
list.innerHTML = CRATE.map(
  (r) => `<li><button data-id="${r.id}"><img src="${asset(`art/sleeve-${r.id}.png`)}" alt="" loading="lazy" /><span><b>${r.title}</b><small>${FAMILY[r.family]} · ${Math.round(r.bpm)} BPM</small></span><em></em></button></li>`,
).join('')
function renderRecords() {
  if (sheet.hidden) return
  const live = env.record
  for (const b of list.querySelectorAll('button')) {
    const r = CRATE.find((x) => x.id === b.dataset.id)
    const em = b.querySelector('em')
    const now = r === live
    const next = brain.state.next === r || brain.state.requests[0] === r
    em.textContent = now ? 'NOW' : next ? 'NEXT' : brain.state.requests.includes(r) ? 'ASKED' : ''
    em.className = now ? 'now' : ''
  }
}
function records(open) {
  sheet.hidden = !open
  recordsButton.setAttribute('aria-expanded', String(open))
  if (open) {
    renderRecords()
    list.querySelector('button')?.focus({ preventScroll: true })
  }
}
recordsButton.addEventListener('click', () => records(sheet.hidden))
$('[data-records-close]').addEventListener('click', () => records(false))
list.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]')
  if (!b) return
  const r = CRATE.find((x) => x.id === b.dataset.id)
  const said = brain.request(r)
  const text = said === 'playing' ? `"${r.title}" is playing now.` : said === 'after' ? `Requested: "${r.title}", after the next one.` : said === 'queued' ? `"${r.title}" is already coming up.` : `Requested: "${r.title}". He nods: next!`
  ink.narrate(text, { asked: true, seconds: 3.6 })
  fetchRecord(ctx, r).catch(() => {})
  renderRecords()
  if (said === 'next' && !brain.state.planned) {
    const p = panelsWith('momo', 'face')[0]
    if (p) ink.sfx(p, 'pikon', { size: 0.6 })
  }
  setTimeout(() => records(false), 450)
})

// ── the browser's say in the matter ───────────────────────────────────────────────────────────
// No page may make a sound until it has been touched, and a phone can take the sound away again. Whenever the
// set is under way and the sound is not, there is one thing on screen to press; pressing anything brings it back.
const wake = $('[data-wake]')
const wakeButton = $('[data-wake-button]')
wakeButton.textContent = coarse.matches ? 'Tap for sound' : 'Click for sound'
const asleep = () => started && ctx.state !== 'running'
let asleepSince = 0
function rouse() {
  if (!asleep()) return
  unsilence()
  ctx.resume().catch(() => {})
}
for (const type of ['click', 'mousedown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(type, rouse, { capture: true, passive: true })
for (const type of ['pageshow', 'focus']) window.addEventListener(type, rouse)
function prompt() {
  if (!asleep()) asleepSince = 0
  else if (!asleepSince) asleepSince = performance.now()
  const show = asleepSince > 0 && performance.now() - asleepSince > 500
  if (show !== wake.hidden) return
  wake.hidden = !show
  page.dim = show ? 0.8 : 0
  if (show) wakeButton.focus({ preventScroll: true })
}

// ── mute, keys ──────────────────────────────────────────────────────────────────────────────
function mute(on) {
  muted = on
  engine.mixer.out.gain.setTargetAtTime(on ? 0 : 0.9, ctx.currentTime, 0.03)
  $('[data-mute]').setAttribute('aria-pressed', String(on))
}
$('[data-mute]').addEventListener('click', () => mute(!muted))
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (!started) {
    if (e.key === 'Enter' || e.key === ' ') begin()
    return
  }
  const k = e.key.toLowerCase()
  const cams = { 1: 'front', 2: 'momo', 3: 'top', 4: 'crowd', 5: 'wide' }
  if (cams[k]) setMode('full', cams[k])
  else if (k === 'a') setMode('auto')
  else if (k === 'f') setMode(mode === 'full' ? 'auto' : 'full')
  else if (k === 'm') mute(!muted)
  else if (k === 'r') records(sheet.hidden)
  else if (k === 'escape') records(false)
})
document.addEventListener('visibilitychange', () => {
  last = performance.now()
  if (!document.hidden) rouse()
})
