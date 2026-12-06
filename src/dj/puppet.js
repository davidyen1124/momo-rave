// Momo's body. The model is rigid pieces, as characters were on that console: a cat standing up at the decks on
// two hind legs that stay planted on the stage, and for each front leg an upper leg, a foreleg and a paw. Every frame this is told where each paw wants to
// be and how lively the music is; it works out the elbows (two-bone reach, with a little rubber in it for the
// far corners of the table), leans and turns the body after the paws, nods his head on the beat, and keeps
// his ears, eyes, bell and tail alive.
//
// A leg never goes through the gear. The shoulders are above the tops of the decks, the elbows hang down and
// a little out, the way a cat's do (not a man's, out to the side), the wrist arrives above whatever the paw is
// on, and a paw that rests on something lies on it, a pad's thickness up.
import * as THREE from 'three'

const DOWN = new THREE.Vector3(0, -1, 0)
const UP = new THREE.Vector3(0, 1, 0)
const HAND = 0.235 // wrist to the end of the mitten
const PALM = 0.11 // half a mitten's thickness: how far above a surface its middle is when it lies there
const lerp = (a, b, t) => a + (b - a) * t
export const ELBOW = new THREE.Vector3(0.45, -0.8, -0.35) // where the elbow points with the arm folded
export const REACH = new THREE.Vector3(0.55, -0.35, -0.5) // and with it reaching

export function createPuppet(stage) {
  const { nodes, scene } = stage
  const body = nodes.body
  body.rotation.order = 'YXZ'
  const bodyHome = body.position.clone()
  scene.updateMatrixWorld(true)

  const arms = {}
  for (const [s, side] of [['l', 1], ['r', -1]]) {
    const upper = nodes[`arm_${s}_upper`]
    const fore = nodes[`arm_${s}_fore`]
    const hand = nodes[`hand_${s}`]
    // the shoulder is a point on the body; the pieces themselves are set down in the world each frame
    const shoulder = body.worldToLocal(upper.getWorldPosition(new THREE.Vector3()))
    for (const n of [upper, fore, hand]) scene.attach(n)
    const rest = new THREE.Vector3(side * 0.62, 1.3, 0.5)
    arms[s] = {
      side,
      upper,
      fore,
      hand,
      shoulder,
      a: upper.userData.length,
      b: fore.userData.length,
      tip: rest.clone(), // where the fingertips are
      goal: rest.clone(), // where they are going
      speed: 13, // how briskly
      // how the hand is held: 0, fingers come down on it from above (a knob); 1, the hand lies flat on it
      // (a record, the table); -1, the hand is above the wrist (an arm in the air)
      flat: 0,
      S: new THREE.Vector3(),
      E: new THREE.Vector3(),
      Wr: new THREE.Vector3(),
      end: new THREE.Vector3(),
    }
  }

  const v1 = new THREE.Vector3()
  const v2 = new THREE.Vector3()
  const pole = new THREE.Vector3()
  const q = new THREE.Quaternion()
  function reach(arm, dt) {
    // fingertips go to their goal quickly but not instantly, and lift on the way over, clear of the knobs
    const d = v1.subVectors(arm.goal, arm.tip)
    const far = d.length()
    arm.tip.addScaledVector(d, 1 - Math.exp(-dt * arm.speed))
    const hop = Math.min(0.12, far * 0.5)
    const tip = v2.copy(arm.tip)
    tip.y += hop
    arm.S.copy(arm.shoulder)
    body.localToWorld(arm.S)
    const back = v1.subVectors(arm.S, tip).setY(0).normalize()
    // Where the wrist goes, and where the far end of the mitten goes, for the point the fingers are on.
    //   from above: the wrist a hand's length over it, a little towards the body; the mitten's end on it
    //   flat: the wrist low and well back; the mitten level, a palm's thickness above it
    //   raised: the wrist below it, the mitten pointing up
    const f = arm.flat
    const lift = f >= 0 ? lerp(0.225, 0.15, f) : lerp(0.225, -0.225, -f)
    const behind = f >= 0 ? lerp(0.07, 0.23, f) : lerp(0.07, 0, -f)
    arm.Wr.copy(tip).addScaledVector(UP, lift).addScaledVector(back, behind)
    arm.end.copy(tip).addScaledVector(UP, PALM * Math.max(f, 0))

    const dir = v1.subVectors(arm.Wr, arm.S)
    let len = dir.length()
    dir.divideScalar(len || 1)
    const max = (arm.a + arm.b) * 0.995
    const stretch = len > max ? len / max : 1
    const a = arm.a * stretch
    const b = arm.b * stretch
    len = Math.max(len, Math.abs(a - b) + 0.02)
    const cosA = THREE.MathUtils.clamp((a * a + len * len - b * b) / (2 * a * len), -1, 1)
    const sinA = Math.sqrt(1 - cosA * cosA)
    // Which way the elbow goes. With the hand close in, the leg is folded and the elbow hangs down beside
    // the chest, short of the table. As the paw goes further over the desk the elbow comes up and out a
    // little, so that the leg goes over the decks, never down through them.
    const straight = THREE.MathUtils.smoothstep(len / (arm.a + arm.b), 0.5, 0.88)
    pole.set(arm.side * ELBOW.x, lerp(ELBOW.y, REACH.y, straight), lerp(ELBOW.z, REACH.z, straight))
    pole.addScaledVector(dir, -pole.dot(dir)).normalize()
    arm.E.copy(arm.S).addScaledVector(dir, a * cosA).addScaledVector(pole, a * sinA)

    arm.upper.position.copy(arm.S)
    arm.upper.quaternion.setFromUnitVectors(DOWN, v1.subVectors(arm.E, arm.S).normalize())
    arm.upper.scale.set(1, stretch, 1)
    arm.fore.position.copy(arm.E)
    arm.fore.quaternion.setFromUnitVectors(DOWN, v1.subVectors(arm.Wr, arm.E).normalize())
    arm.fore.scale.set(1, stretch, 1)
    arm.hand.position.copy(arm.Wr)
    arm.hand.quaternion.setFromUnitVectors(DOWN, v1.subVectors(arm.end, arm.Wr).normalize())
    // turn the mitten about its own length so the thumb stays on the inside
    q.setFromAxisAngle(DOWN, arm.side * 0.4)
    arm.hand.quaternion.multiply(q)
  }

  // the head and everything on it
  const head = nodes.head
  const headHome = head ? head.quaternion.clone() : null
  const ears = ['l', 'r'].map((s) => nodes[`ear_${s}`]).filter(Boolean).map((n) => ({ n, home: n.quaternion.clone(), twitch: 0 }))
  const eyes = [nodes.eye_l, nodes.eye_r].filter(Boolean)
  const pupils = [nodes.pupil_l, nodes.pupil_r].filter(Boolean)
  const mouth = nodes.mouth
  if (mouth) mouth.visible = false
  const bell = nodes.bell
  const bellHome = bell ? bell.quaternion.clone() : null
  const tail = [nodes.tail_1, nodes.tail_2, nodes.tail_3].filter(Boolean).map((n) => ({ n, home: n.quaternion.clone() }))
  // his hind legs stand on the stage: each pivots at the floor under its hip and goes up inside his haunches
  const legs = [nodes.leg_l, nodes.leg_r].filter(Boolean).map((n) => ({ n, hip: n.userData.hip || 0.52 }))
  // where the headphone cups are, in the body's space (a paw goes to one to listen)
  const cups = { l: new THREE.Vector3(0.3, 1.95, 0.05), r: new THREE.Vector3(-0.3, 1.95, 0.05) }
  if (nodes.phones) {
    const box = new THREE.Box3().setFromObject(nodes.phones)
    const inv = body.matrixWorld.clone().invert()
    const c = box.getCenter(new THREE.Vector3())
    const l = new THREE.Vector3(box.max.x + 0.04, c.y - 0.02, c.z).applyMatrix4(inv)
    const r = new THREE.Vector3(box.min.x - 0.04, c.y - 0.02, c.z).applyMatrix4(inv)
    cups.l.copy(l)
    cups.r.copy(r)
  }
  let blinkAt = 2
  let blink = 0
  let time = 0
  let meowT = -1
  let wide = 0 // pupils: wide on a drop, the way an excited cat's are
  let bellV = 0
  let bellA = 0
  let lastSway = 0
  const pose = { lean: 0.06, twist: 0, roll: 0, bob: 0, sway: 0, look: 0, nod: 0 }
  const e3 = new THREE.Euler()
  const q2 = new THREE.Quaternion()

  // m: { beat (fractional beats), energy 0..1, gaze: 'desk' | 'room' | 'left' | 'right', tilt (-1..1, head to one side for the headphones) }
  function update(dt, m = {}) {
    time += dt
    const beat = m.beat || 0
    const energy = m.energy ?? 0.5
    const ph = beat % 1
    // down on the beat, up between: a dip that is deeper on the one
    const one = Math.floor(beat) % 4 === 0 ? 1.25 : 1
    const dip = Math.exp(-ph * 5) * one
    const groove = 0.35 + energy * 0.9
    // the body follows the hands: turned towards wherever they are working, further forward the further they reach
    const l = arms.l.goal
    const r = arms.r.goal
    const mid = (l.x + r.x) / 2
    const far = Math.max(l.z, r.z)
    const wantTwist = THREE.MathUtils.clamp(mid * 0.42, -0.5, 0.5) + (m.gaze === 'left' ? 0.5 : m.gaze === 'right' ? -0.5 : 0)
    const wantLean = m.gaze === 'room' ? 0.0 : 0.06 + THREE.MathUtils.clamp((far - 0.95) * 0.16, 0, 0.06)
    const k = Math.min(1, dt * 6)
    pose.twist += (wantTwist - pose.twist) * k
    pose.lean += (wantLean - pose.lean) * k
    pose.roll += ((m.tilt || 0) * 0.16 - pose.roll) * k
    pose.bob = -0.05 * dip * groove
    pose.sway = Math.sin(beat * Math.PI) * 0.035 * groove
    body.position.set(bodyHome.x + pose.sway, bodyHome.y + pose.bob, bodyHome.z)
    body.rotation.set(pose.lean + 0.035 * dip * groove, pose.twist, pose.roll + Math.sin(beat * Math.PI) * 0.03 * groove)
    // squash a little as it lands
    const sq = 1 - 0.022 * dip * groove
    body.scale.set(1 + (1 - sq) * 0.6, sq, 1 + (1 - sq) * 0.6)
    body.updateWorldMatrix(true, false)
    // the knees give as he dips, the legs lean after his hips, and his feet turn a little with him
    for (const g of legs) {
      g.n.scale.y = 1 + pose.bob / g.hip
      g.n.rotation.set(-pose.lean * 0.4, pose.twist * 0.45, -Math.asin(THREE.MathUtils.clamp(pose.sway / g.hip, -0.5, 0.5)))
    }
    reach(arms.l, dt)
    reach(arms.r, dt)

    // the head: a nod on every beat (deeper with the music), turned a little further than the body to
    // wherever he is looking, down at the desk while he works
    const drop = m.drop != null && m.drop < 3 ? 1 - m.drop / 3 : 0
    const look = m.gaze === 'room' ? -0.12 : m.gaze === 'left' ? 0.05 : 0.16
    pose.look += (look - pose.look) * k
    const nod = (0.05 + 0.1 * energy) * Math.exp(-ph * 4.5) * one
    const turn = m.gaze === 'left' ? 0.35 : m.gaze === 'right' ? -0.35 : 0
    if (head && headHome) {
      e3.set(pose.look + nod, turn * 0.6 + Math.sin(time * 0.37) * 0.04, (m.tilt || 0) * 0.12 + Math.sin(beat * Math.PI) * 0.04 * groove)
      head.quaternion.copy(headHome).multiply(q2.setFromEuler(e3))
    }
    // ears: a flick now and then, pricked up on a drop
    for (const [i, ear] of ears.entries()) {
      if (Math.random() < dt * 0.25) ear.twitch = 1
      ear.twitch = Math.max(0, ear.twitch - dt * 6)
      const side = i === 0 ? 1 : -1
      e3.set(-0.15 * drop, 0, side * (Math.sin(ear.twitch * Math.PI) * 0.35 - 0.08 * drop))
      ear.n.quaternion.copy(ear.home).multiply(q2.setFromEuler(e3))
    }
    // eyes
    if (time > blinkAt) {
      blink = 1
      blinkAt = time + 2.4 + Math.random() * 3.6
    }
    blink = Math.max(0, blink - dt * 7)
    const lid = 1 - Math.sin(Math.min(blink, 1) * Math.PI) * 0.92
    for (const e of eyes) e.scale.y = lid
    wide = Math.max(drop, wide - dt * 0.4)
    for (const p of pupils) p.scale.x = 1 + 1.6 * wide
    // the meow
    if (meowT >= 0) {
      meowT += dt
      if (mouth) mouth.visible = meowT < 0.55
      if (meowT > 0.6) meowT = -1
    }
    // the bell swings with him: a pendulum pushed by his sway
    if (bell && bellHome) {
      const push = (pose.sway - lastSway) / Math.max(dt, 1e-3)
      lastSway = pose.sway
      bellV += (-bellA * 60 - bellV * 4 - push * 9) * dt
      bellA = THREE.MathUtils.clamp(bellA + bellV * dt, -0.7, 0.7)
      e3.set(Math.exp(-ph * 4) * 0.08 * groove, 0, bellA)
      bell.quaternion.copy(bellHome).multiply(q2.setFromEuler(e3))
    }
    // the tail keeps time: a slow sweep at the base, the tip a little behind it
    tail.forEach((t, i) => {
      const a = Math.sin(beat * Math.PI * 0.5 - i * 0.7) * (0.25 + 0.15 * energy) + (i === 2 ? Math.sin(time * 3) * 0.1 : 0)
      e3.set(0.05 * Math.sin(beat * Math.PI - i), a, 0)
      t.n.quaternion.copy(t.home).multiply(q2.setFromEuler(e3))
    })
  }

  // a jolt to the bell (an arm thrown up): it rings
  function ring(strength = 1) {
    bellV += (Math.random() < 0.5 ? -1 : 1) * 6 * strength
  }

  return {
    arms,
    body,
    update,
    ring,
    meow() {
      meowT = 0
      wide = Math.max(wide, 0.6)
    },
    // the headphone cup on that side, as a point in the room
    cup(s, out = new THREE.Vector3()) {
      return body.localToWorld(out.copy(cups[s]))
    },
    // a paw up in the air on that side, `lift` higher on the beat
    air(s, lift = 0, out = new THREE.Vector3()) {
      const a = arms[s]
      return body.localToWorld(out.set(a.shoulder.x * 1.25, a.shoulder.y + (a.a + a.b) * 0.86 + lift, a.shoulder.z + 0.22))
    },
    // a point given in the body's own space (it leans, bounces and turns), as a point in the room
    onBody(x, y, z, out = new THREE.Vector3()) {
      return body.localToWorld(out.set(x, y - bodyHome.y, z))
    },
  }
}
