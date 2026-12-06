// The cover, the social card and the icon, photographed in the game itself: the same roof, the same Momo, the same
// console renderer and page as the set, and the card lettered with the cover's own name. A tool page for the dev
// server (it is not part of the site): open /scripts/cover/?shot=p in a window the size of the picture, wait for
// the title to read "ready", and take a screenshot of the window (docs/DEVELOPMENT.md, "The cover").
//   shot   p (the upright cover, 1024×1536) · l (the wide cover, 1536×1024) · og (the card, 1200×630) · icon (512×512)
//   pos, look, fov   x,y,z / x,y,z / degrees: move the camera from where the shot puts it
//   focus  0..1: focus lines (集中線) round his head; sticks: which pair of glow-stick colours (src/webgl/stage.js)
import * as THREE from 'three'
import { createStage } from '../../src/webgl/stage.js'
import { createPage } from '../../src/webgl/page.js'
import { createPuppet } from '../../src/dj/puppet.js'
import { View } from '../../src/webgl/shots.js'

// where each picture's camera stands: among the second row of cats, below Momo's eyes, so he stands up over the
// decks with the lights, the lasers and the moon behind him and the crowd's paws and glow sticks along the bottom.
// The icon is his face alone, nothing of the roof behind it, the way a console drew a save icon.
const SHOTS = {
  p: { pos: [-0.4, 0.7, 6.6], look: [0, 1.8, 0.4], fov: 42, span: 2, focus: 1 },
  l: { pos: [-0.3, 0.9, 6.8], look: [0, 1.6, 0.4], fov: 30, span: 3, focus: 1 },
  og: { pos: [-0.3, 0.85, 6.6], look: [0, 1.55, 0.4], fov: 30, span: 3, focus: 1, lettered: true },
  icon: { face: [0, 0.4, 0], head: [0.05, 0.05, 3.3], fov: 30, span: 1.5, focus: 0, alone: true, bg: 0xff3d9a },
}

const q = new URLSearchParams(location.search)
const kind = q.get('shot') || 'p'
const vec = (s) => s && s.split(',').map(Number)
const spec = { ...SHOTS[kind], yaw: [0, 0], pitch: [0, 0], zoom: [1, 1], still: true }
if (q.get('pos')) spec.pos = vec(q.get('pos'))
if (q.get('look')) spec.look = vec(q.get('look'))
if (q.get('fov')) spec.fov = Number(q.get('fov'))

const canvas = document.querySelector('#canvas')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true })
const stage = await createStage(renderer)
const puppet = createPuppet(stage)
const page = createPage(renderer, stage)

// a drop, two records spinning, the meters up
const BPM = 156
const env = { beat: 0, energy: 1, section: 'drop', drop: 1.2, sticks: Number(q.get('sticks') ?? 0), gaze: 'room', tilt: 0, parapara: false, low: 0.7 }
const decks = { A: 'para-para-paws', B: 'kira-kira-kitten' }
page.show('drop', { full: 'front', instant: true })
const panel = page.panels[0]

// his right paw up in the air (the left of the picture), his left flat on the record on deck A; for the icon,
// both on the decks
const at = new THREE.Vector3()
function pose() {
  if (spec.alone) puppet.arms.r.goal.copy(stage.deckPoint('B', 'edge', at))
  else puppet.arms.r.goal.copy(puppet.air('r', 0.04, at))
  puppet.arms.r.flat = spec.alone ? 1 : -1
  puppet.arms.l.goal.copy(stage.deckPoint('A', 'edge', at))
  puppet.arms.l.flat = 1
}

// run the room long enough for the lights and lasers to come up, and stop just after a beat
const dt = 1 / 60
const end = 12.04 / (BPM / 60)
for (let t = 0; t < end; t += dt) {
  env.beat = t * (BPM / 60)
  pose()
  puppet.update(dt, env)
  for (const d of ['A', 'B']) stage.setDeck(d, { loaded: true, sleeve: decks[d], playing: true, rate: 1, progress: 0.35, needle: 1 }, dt)
  stage.setMeter('A', 0.85)
  stage.setMeter('B', 0.7)
  stage.setMeter('M', 0.9)
  stage.update(dt, env)
}
// eyes open (a blink can land on the last frame)
for (const n of [stage.nodes.eye_l, stage.nodes.eye_r]) if (n) n.scale.y = 1
const head = stage.nodes.head.getWorldPosition(new THREE.Vector3())

// the icon: Momo and nothing else, against the night the roof is drawn on; the camera in front of his face
if (spec.alone) {
  const keep = new Set()
  stage.nodes.momo.traverse((o) => keep.add(o))
  for (const a of Object.values(puppet.arms)) for (const n of [a.upper, a.fore, a.hand]) n.traverse((o) => keep.add(o))
  stage.scene.traverse((o) => {
    if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && !keep.has(o)) o.visible = false
  })
  // on the cover's pink, which holds up on a light tab bar and a dark one
  // (the roof is drawn into a picture as it is and the page shows the picture's values unconverted, so the pink is
  // given in those values)
  const pink = new THREE.Color(spec.bg)
  const bg = new THREE.Color().setRGB(...pink.clone().convertLinearToSRGB().toArray(), THREE.LinearSRGBColorSpace)
  const clear = renderer.setClearColor.bind(renderer)
  renderer.setClearColor = (c, a) => clear(bg, a)
  // (the head turns on his neck: its middle is a little above that)
  const face = head.clone().add(new THREE.Vector3(...spec.face))
  if (!q.get('look')) spec.look = face.toArray()
  if (!q.get('pos')) spec.pos = face.clone().add(new THREE.Vector3(...spec.head)).toArray()
}
panel.view = new View('cover', spec)
panel.view.shape(panel.box.w / panel.box.h)

const focus = Number(q.get('focus') ?? spec.focus)
if (focus > 0) Object.assign(panel.fx, { focus, hold: true, at: head, radius: Math.min(panel.box.w, panel.box.h) * 0.3 })
page.render(0)

// the card: the cover's name and its line under it, in the page's own lettering
if (spec.lettered) {
  await import('../../src/styles.css')
  const box = document.createElement('div')
  box.className = 'card-head'
  box.innerHTML = document.querySelector('template').innerHTML
  document.body.appendChild(box)
  await Promise.all([document.fonts.load('400 1em Bangers', 'MOMO RAVE'), document.fonts.load('400 1em "Dela Gothic One"', '屋上ねこ集会')])
  document.documentElement.classList.add('lettered')
}
document.title = 'ready'
