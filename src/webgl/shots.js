// The cameras. Each panel on the page photographs the roof through one of these. A camera stands somewhere,
// looks at something, and may be dragged round its subject (yaw), tipped (pitch) and moved in (zoom) only as
// far as has been checked clear. `span` is how much has to fit across the picture: on a narrow panel the lens
// widens until it does. `tall` is where a camera stands instead when its panel is taller than it is wide.
import * as THREE from 'three'

export const SHOTS = {
  // the cover of the volume, live before the set: from among the second row of cats, below his eyes, so he stands
  // up over the decks with the lights and the moon behind him and the crowd's sticks along the bottom. main.js
  // sizes the lens and shifts it so that he sits between the name and the band, and drifts it a little
  cover: { pos: [-0.3, 0.9, 6.8], look: [0, 1.7, 0.2], fov: 30, span: 3, yaw: [-0.12, 0.12], pitch: [-0.04, 0.04], zoom: [0.94, 1.06], tall: { pos: [-0.4, 0.7, 6.6], look: [0, 1.75, 0.2], span: 2.6 } },
  // the camera every streamed set has: in front and a little above, wide enough for both decks
  front: { pos: [0, 2.5, 6.6], look: [0, 1.42, 0.4], fov: 35, span: 4.6, yaw: [-0.6, 0.6], pitch: [-0.08, 0.2], zoom: [0.8, 1.25] },
  // Momo from the waist up, over the desk
  momo: { pos: [0.35, 1.95, 3.1], look: [0, 1.6, 0], fov: 30, span: 2.2, yaw: [-0.5, 0.5], pitch: [-0.1, 0.15], zoom: [0.8, 1.2], tall: { pos: [0.2, 2.1, 3.4], look: [0, 1.45, 0], span: 1.9 } },
  // his face, then just his eyes: the close-ups of a build
  face: { pos: [0.18, 1.86, 1.75], look: [0, 1.8, -0.1], fov: 26, span: 1.0, yaw: [-0.3, 0.3], pitch: [-0.1, 0.1], zoom: [0.85, 1.1] },
  eyes: { pos: [0.05, 1.86, 1.2], look: [0, 1.84, -0.1], fov: 18, span: 0.62, yaw: [-0.2, 0.2], pitch: [-0.05, 0.05], zoom: [0.9, 1.05] },
  // from the floor of the roof, looking up past the edge of the desk: the hero shot on a drop
  low: { pos: [0, 0.12, 3.4], look: [0, 1.55, 0], fov: 50, span: 3.4, yaw: [-0.3, 0.3], pitch: [-0.05, 0.1], zoom: [0.85, 1.15] },
  // over his shoulder
  back: {
    pos: [2.9, 3.5, -0.3], look: [-0.25, 1.0, 1.2], fov: 46, span: 3.4, yaw: [-0.35, 0.45], pitch: [-0.22, 0.2], zoom: [0.75, 1.3],
    tall: { pos: [0.7, 5.4, -2.3], look: [0, 1.1, 0.75], span: 3.0, yaw: [-0.3, 0.3], pitch: [-0.1, 0.12], zoom: [0.8, 1.2] },
  },
  // straight down on the gear, his left on the left of the picture
  top: {
    pos: [0, 3.55, 0.99], look: [0, 1.1, 0.99], fov: 37, up: [0, 0, 1], span: 2.5, yaw: [-0.3, 0.3], pitch: [-0.3, 0.3], zoom: [0.75, 1.4], still: true,
    tall: { pos: [0, 5.1, 0.8], look: [0, 1.1, 0.8], span: 2.75, zoom: [0.8, 1.3] },
  },
  // one deck and the paw on it
  deckA: { pos: [1.3, 1.8, 2.05], look: [0.66, 1.04, 0.95], fov: 34, span: 1.35, yaw: [-0.3, 0.3], pitch: [-0.1, 0.15], zoom: [0.85, 1.2] },
  deckB: { pos: [-1.3, 1.8, 2.05], look: [-0.66, 1.04, 0.95], fov: 34, span: 1.35, yaw: [-0.3, 0.3], pitch: [-0.1, 0.15], zoom: [0.85, 1.2] },
  // low, along the line of the decks, paws crossing the frame
  side: {
    pos: [3.0, 1.75, 2.15], look: [-0.2, 1.28, 0.72], fov: 31, span: 3.2, yaw: [-0.5, 0.4], pitch: [-0.08, 0.3], zoom: [0.8, 1.2],
    tall: { pos: [3.3, 2.1, 3.3], look: [0.05, 1.3, 0.45], span: 3.5, yaw: [-0.4, 0.3], pitch: [-0.08, 0.25], zoom: [0.85, 1.15] },
  },
  // from behind him, over his ears, at the crowd
  crowd: { pos: [0.1, 2.75, -1.5], look: [0, 0.35, 6.5], fov: 52, span: 9, yaw: [-0.4, 0.4], pitch: [-0.1, 0.12], zoom: [0.85, 1.15] },
  // from the back of the roof: the whole party
  wide: { pos: [-2.7, 2.9, 9.1], look: [0.2, 1.8, 0], fov: 46, span: 9, yaw: [-0.2, 0.75], pitch: [-0.05, 0.15], zoom: [0.75, 1.1] },
  // the moon over the water tank, from among the cats
  moon: { pos: [-1.2, 0.35, 8.6], look: [5, 7, -30], fov: 40, span: 7, yaw: [-0.3, 0.3], pitch: [-0.1, 0.1], zoom: [0.9, 1.1] },
  // out over the parapet: the city, the cat on the wall
  city: { pos: [-3.2, 1.25, 7.3], look: [-7.5, 0.6, 16], fov: 44, span: 6, yaw: [-0.4, 0.4], pitch: [-0.1, 0.1], zoom: [0.9, 1.1] },
  // straight up into the lasers and the ball
  sky: { pos: [0.6, 0.5, 7.2], look: [0, 5.2, 2.2], fov: 62, span: 8, yaw: [-0.3, 0.3], pitch: [-0.1, 0.1], zoom: [0.9, 1.1] },
  // the line behind the stage, where the train goes by
  train: { pos: [3.2, 2.4, -2.6], look: [-4, -1, -22], fov: 48, span: 20, yaw: [-0.3, 0.3], pitch: [-0.1, 0.1], zoom: [0.9, 1.1] },
}

// a cat in the crowd, close: the camera stands between it and the stage, a little below its eyes
export function catShot(stage, i, out = {}) {
  const c = stage.crowd[i]
  const head = (c.head || c.node).getWorldPosition(new THREE.Vector3())
  if (!c.head) head.y += 0.8
  const toStage = new THREE.Vector3(-head.x, 0, -head.z).normalize()
  const side = new THREE.Vector3(-toStage.z, 0, toStage.x)
  out.pos = head.clone().addScaledVector(toStage, 1.25).addScaledVector(side, 0.25).toArray()
  out.pos[1] -= 0.05
  out.look = head.toArray()
  out.fov = 34
  out.span = 1.0
  out.yaw = [-0.4, 0.4]
  out.pitch = [-0.1, 0.1]
  out.zoom = [0.85, 1.15]
  return out
}

const within = (x, [lo, hi]) => Math.max(lo, Math.min(hi, x))
const OFF = new THREE.Vector3()
const RIGHT = new THREE.Vector3()

// one panel's camera: a shot, plus where the visitor has dragged it
export class View {
  constructor(name, spec) {
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.12, 400)
    this.name = name
    this.spec = spec
    this.yaw = 0
    this.pitch = 0
    this.zoom = 1
    this.shift = 0 // the lens shifted down by this much of the picture's height (the subject lower, not looked down on)
    this.seed = Math.random() * 100
    this.pos = new THREE.Vector3()
    this.look = new THREE.Vector3()
    this.up = new THREE.Vector3(0, 1, 0)
  }
  shape(aspect) {
    const s = this.spec.tall && aspect < 0.8 ? { ...this.spec, ...this.spec.tall } : this.spec
    this.s = s
    this.pos.fromArray(s.pos)
    this.look.fromArray(s.look)
    this.up.fromArray(s.up || [0, 1, 0])
    // on a narrow panel, widen the lens until the subject still fits across it
    const dist = this.pos.distanceTo(this.look)
    const need = 2 * Math.atan(s.span / (2 * dist * aspect))
    this.fov = Math.max(s.fov, Math.min(88, THREE.MathUtils.radToDeg(need)))
    this.camera.aspect = aspect
  }
  orbit(yaw, pitch) {
    this.yaw = within(yaw, this.s.yaw || [0, 0])
    this.pitch = within(pitch, this.s.pitch || [0, 0])
  }
  dolly(z) {
    this.zoom = within(z, this.s.zoom || [1, 1])
  }
  aim(time) {
    const off = OFF.subVectors(this.pos, this.look)
    const drift = this.s.still ? 0 : 1
    off.applyAxisAngle(this.up, this.yaw + Math.sin(time * 0.23 + this.seed) * 0.02 * drift)
    const right = RIGHT.crossVectors(this.up, off).normalize()
    off.applyAxisAngle(right, -this.pitch + Math.sin(time * 0.31 + this.seed) * 0.012 * drift)
    const c = this.camera
    c.position.copy(this.look).addScaledVector(off, this.zoom)
    c.up.copy(this.up)
    c.lookAt(this.look)
    c.fov = this.fov
    // (a view offset sets the camera's aspect from its full size: given in the panel's own shape, it keeps it)
    if (this.shift) c.setViewOffset(c.aspect, 1, 0, -this.shift, c.aspect, 1)
    else if (c.view) c.clearViewOffset()
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }
}
