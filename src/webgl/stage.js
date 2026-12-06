// The rooftop, drawn the way a 1996 console would draw it (few lines, vertex lighting, vertices snapped to
// whole pixels, textures stretched flat across each triangle, fifteen-bit colour with an ordered dither,
// darkness a little way off). It owns every moving part of the model: the knobs and faders, the platters and
// tonearms, the meters, the cats, the fans, the bulbs, the train. It decides nothing: it is told where things
// are and how the music is going, and it can be photographed through any number of cameras a frame (one per
// manga panel: src/webgl/page.js), each into its own small picture.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import ATLAS from './atlas.json'
import { asset } from '../asset.js'

const NL = 6 // lights that move: two washes, the bulbs, the neon, the ball, a flash
const SHEET = ['env', 'prop', 'cutout', 'glow']

const BAYER = /* glsl */ `
  float bayer(vec2 p) {
    int x = int(mod(p.x, 4.0));
    int y = int(mod(p.y, 4.0));
    int i = x + y * 4;
    float m = 0.0;
    if (i == 0) m = 0.0; else if (i == 1) m = 8.0; else if (i == 2) m = 2.0; else if (i == 3) m = 10.0;
    else if (i == 4) m = 12.0; else if (i == 5) m = 4.0; else if (i == 6) m = 14.0; else if (i == 7) m = 6.0;
    else if (i == 8) m = 3.0; else if (i == 9) m = 11.0; else if (i == 10) m = 1.0; else if (i == 11) m = 9.0;
    else if (i == 12) m = 15.0; else if (i == 13) m = 7.0; else if (i == 14) m = 13.0; else m = 5.0;
    return m / 16.0;
  }`
const vertexShader = /* glsl */ `
  uniform vec2 uGrid;
  uniform float uMode;   // 0: lit here, per vertex. 1: light was baked into the vertex colours. 2: gives off its own light
  uniform vec3 uAmbient;
  uniform vec3 uKey;
  uniform vec3 uKeyCol;
  uniform vec3 uFill;
  uniform vec3 uFillCol;
  uniform vec3 uTint;
  uniform vec3 uLightPos[${NL}];
  uniform vec3 uLightCol[${NL}];
  uniform float uLightRange[${NL}];
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uExposure;
  varying vec2 vUv;
  varying vec3 vAff;
  varying vec3 vShade;
  varying float vFog;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * world;
    vec4 clip = projectionMatrix * mv;
    // old hardware had no sub-pixel precision: every vertex lands on a whole pixel
    if (clip.w > 0.05) clip.xy = floor(clip.xy / clip.w * uGrid + 0.5) / uGrid * clip.w;
    gl_Position = clip;
    // nor any sense of depth when it filled a triangle: carry the texture coordinate so that the
    // fragment shader can undo the perspective correction, which is what makes textures swim
    vUv = uv;
    vAff = vec3(uv * clip.w, clip.w);
    vec3 base = pow(color.rgb, vec3(1.0 / 2.2));
    vec3 light = vec3(1.0);
    if (uMode < 1.5) {
      vec3 n = normalize(mat3(modelMatrix) * normal);
      if (uMode < 0.5) light = uAmbient + uKeyCol * max(dot(n, uKey), 0.0) + uFillCol * max(dot(n, uFill), 0.0);
      else light = vec3(2.0 * uExposure);
      for (int i = 0; i < ${NL}; i++) {
        vec3 d = uLightPos[i] - world.xyz;
        float dist = length(d);
        float a = max(0.0, 1.0 - dist / uLightRange[i]);
        light += uLightCol[i] * a * a * (0.3 + 0.7 * max(dot(n, d / max(dist, 0.001)), 0.0));
      }
    }
    vShade = base * light * uTint;
    vFog = smoothstep(uFogNear, uFogFar, -mv.z);
  }`
const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  uniform float uAffine;
  uniform float uAlphaTest;
  uniform float uFogged;
  uniform vec3 uFogCol;
  varying vec2 vUv;
  varying vec3 vAff;
  varying vec3 vShade;
  varying float vFog;
  ${BAYER}
  void main() {
    vec2 uv = mix(vUv, vAff.xy / vAff.z, uAffine);
    vec4 t = texture2D(map, uv);
    if (t.a < uAlphaTest) discard;
    vec3 c = mix(t.rgb * vShade, uFogCol, vFog * uFogged);
    // five bits a channel, ordered dither in between
    c = floor(min(c, 1.0) * 31.0 + bayer(gl_FragCoord.xy)) / 31.0;
    gl_FragColor = vec4(c, 1.0);
  }`
// light in the air: added to what is behind it, coarsened the same way
const beamVertex = /* glsl */ `
  attribute vec4 tint;
  varying vec4 vTint;
  void main() {
    vTint = tint;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const beamFragment = /* glsl */ `
  varying vec4 vTint;
  ${BAYER}
  void main() {
    vec3 c = floor(vTint.rgb * vTint.a * 31.0 + bayer(gl_FragCoord.xy)) / 31.0;
    gl_FragColor = vec4(c, 1.0);
  }`

// glow-stick colours, a pair per section of a track (fans switch penlights together, on the change)
export const STICKS = [
  [0xff3d9a, 0x36e0e0],
  [0xffe14a, 0xff6a2a],
  [0x7dff6a, 0x36e0e0],
  [0xc070ff, 0xff3d9a],
  [0xffffff, 0x4f8bff],
  [0xff6a2a, 0xffe14a],
]
const WASH = [0x2fd0c0, 0xff3d9a, 0xf2b33a, 0x4f7bff, 0xc94bff, 0x49e06a]

export async function createStage(renderer, { onProgress = () => {}, model = asset('models/rave.glb') } = {}) {
  const FOG = new THREE.Color(0.03, 0.035, 0.075)
  const scene = new THREE.Scene()

  const shared = {
    uGrid: { value: new THREE.Vector2(320, 240) },
    uAmbient: { value: new THREE.Vector3(0.3, 0.32, 0.42) },
    uKey: { value: new THREE.Vector3(0.35, 0.75, -0.55).normalize() }, // the moon, behind him to his left
    uKeyCol: { value: new THREE.Vector3(0.36, 0.42, 0.62) },
    uFill: { value: new THREE.Vector3(0.2, 0.5, 0.85).normalize() }, // the bulbs over the crowd
    uFillCol: { value: new THREE.Vector3(0.42, 0.34, 0.26) },
    uLightPos: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
    uLightCol: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
    uLightRange: { value: new Array(NL).fill(1) },
    uFogNear: { value: 16 },
    uFogFar: { value: 80 },
    uFogCol: { value: new THREE.Vector3(FOG.r, FOG.g, FOG.b) },
    uExposure: { value: 1 },
  }
  const lights = Array.from({ length: NL }, (_, i) => ({ pos: shared.uLightPos.value[i], col: shared.uLightCol.value[i], set range(r) { shared.uLightRange.value[i] = r } }))

  // ── materials: one per kind of surface, all sharing the uniforms above ──────
  const maps = {}
  function material(name, { tint = [1, 1, 1], key = name, fogged } = {}) {
    const mode = name === 'env' ? 1 : name === 'cutout' || name === 'glow' ? 2 : 0
    const m = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      vertexColors: true,
      uniforms: {
        ...shared,
        map: { value: maps[SHEET.includes(name) ? 'sheet' : name] || maps.sheet },
        uMode: { value: mode },
        uAffine: { value: name === 'env' ? 0.6 : mode === 2 ? 0 : 1 },
        uAlphaTest: { value: name === 'cutout' ? 0.5 : 0 },
        uFogged: { value: fogged ?? (mode === 2 ? 0.5 : 1) },
        uTint: { value: new THREE.Vector3(...tint) },
      },
    })
    m.name = key
    return m
  }
  const materials = {}

  const gltf = await new GLTFLoader().loadAsync(model, (e) => e.total && onProgress(e.loaded / e.total))
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return
    const src = o.material
    const k = SHEET.includes(src.name) ? 'sheet' : src.name
    if (!maps[k] && src.map) {
      const map = src.map
      map.magFilter = map.minFilter = THREE.NearestFilter
      map.generateMipmaps = false
      map.colorSpace = THREE.NoColorSpace
      map.needsUpdate = true
      maps[k] = map
    }
  })
  const world = new THREE.Group()
  world.add(...gltf.scene.children.slice())
  scene.add(world)
  const nodes = {}
  world.traverse((o) => {
    if (o.name) nodes[o.name] = o
    if (o.isMesh) {
      const n = o.material.name
      o.material = materials[n] || (materials[n] = material(n))
    }
  })
  scene.updateMatrixWorld(true)
  const own = (mesh, tint = [1, 1, 1], o = {}) => (mesh.material = material(mesh.material.name, { tint, ...o }))
  const tintOf = (mesh) => mesh.material.uniforms.uTint.value
  // the sky and the moon are not in the fog
  for (const n of ['sky', 'moon']) nodes[n]?.traverse((m) => m.isMesh && own(m, [1, 1, 1], { fogged: 0 }))

  // ── pictures on the sheet: a mesh that shows one can be made to show another ──
  function rect(name) {
    const a = ATLAS.labels[name] || ATLAS.labels.white || { x: 0, y: 0, w: 1, h: 1 }
    const e = 0.06
    return { u0: (a.x + e) / ATLAS.w, u1: (a.x + a.w - e) / ATLAS.w, v0: 1 - (a.y + a.h - e) / ATLAS.h, v1: 1 - (a.y + e) / ATLAS.h }
  }
  function pictured(mesh, from) {
    mesh.geometry = mesh.geometry.clone()
    const uv = mesh.geometry.attributes.uv
    const r = rect(from)
    const rel = new Float32Array(uv.count * 2)
    for (let i = 0; i < uv.count; i++) {
      rel[i * 2] = (uv.getX(i) - r.u0) / (r.u1 - r.u0)
      rel[i * 2 + 1] = (uv.getY(i) - r.v0) / (r.v1 - r.v0)
    }
    return {
      show(name, sub = [0, 0, 1, 1]) {
        // a second version of a record without a sleeve of its own wears its first version's
        if (!ATLAS.labels[name]) name = Object.keys(ATLAS.labels).filter((k) => name.startsWith(k + '-')).sort((a, b) => b.length - a.length)[0] || 'sleeve_blank'
        if (!ATLAS.labels[name]) return
        const t = rect(name)
        for (let i = 0; i < uv.count; i++) uv.setXY(i, t.u0 + (t.u1 - t.u0) * (sub[0] + rel[i * 2] * (sub[2] - sub[0])), t.v0 + (t.v1 - t.v0) * (sub[1] + rel[i * 2 + 1] * (sub[3] - sub[1])))
        uv.needsUpdate = true
      },
    }
  }
  const firstLabel = Object.keys(ATLAS.labels).find((k) => k.startsWith('sleeve_')) || 'white'

  // ── the desk ───────────────────────────────────────────────────────────
  const controls = {}
  const tmp = new THREE.Vector3()
  world.traverse((o) => {
    const id = o.userData.ctl
    if (!id) return
    const c = { id, node: o, kind: o.userData.kind, home: o.position.clone(), axis: o.userData.axis ? new THREE.Vector3(...o.userData.axis) : null, travel: o.userData.travel || 0, value: 0, press: 0 }
    if (c.kind === 'button') {
      o.traverse((m) => {
        if (m.isMesh && m.material.name === 'glow') c.lamp = tintOf(Object.assign(m, { material: own(m) }))
      })
      if (!c.lamp && o.isMesh && o.material.name === 'glow') c.lamp = tintOf(Object.assign(o, { material: own(o) }))
    }
    controls[id] = c
  })
  function setControl(id, v, pressed = 0) {
    const c = controls[id]
    if (!c) return
    c.value = v
    if (c.kind === 'knob') c.node.rotation.y = -(v - 0.5) * 1.5 * Math.PI
    else if (c.kind === 'fader' || c.kind === 'switch' || c.kind === 'xfader') c.node.position.copy(c.home).addScaledVector(c.axis, c.travel * v)
    else if (c.kind === 'button') {
      c.node.position.y = c.home.y - 0.007 * pressed
      if (c.lamp) c.lamp.setScalar(v > 0.5 ? 3.4 : 0.8)
    }
  }
  // where a fingertip goes to work a control, in the world
  function controlPoint(id, out = new THREE.Vector3()) {
    const c = controls[id]
    c.node.getWorldPosition(out)
    out.y += c.kind === 'knob' ? 0.055 : c.kind === 'button' ? 0.022 : 0.04
    return out
  }

  // level meters: ten lamps a column, green then amber then red
  const meters = {}
  for (const name of ['A', 'B', 'M']) {
    const mesh = nodes['meter_' + name]
    if (!mesh) continue
    const n = mesh.userData.leds
    const cols = mesh.userData.columns
    const attr = new THREE.BufferAttribute(new Float32Array(n * cols * 4 * 3), 3)
    mesh.geometry = mesh.geometry.clone()
    mesh.geometry.setAttribute('color', attr)
    mesh.material = own(mesh)
    meters[name] = { attr, n, cols, shown: -1 }
  }
  const LAMP = (k, n) => (k >= n - 2 ? [1, 0.12, 0.08] : k >= n - 4 ? [1, 0.75, 0.1] : [0.2, 1, 0.3])
  function setMeter(name, level) {
    const m = meters[name]
    if (!m) return
    const lit = Math.round(Math.max(0, Math.min(1, level)) * m.n)
    if (lit === m.shown) return
    m.shown = lit
    for (let c = 0; c < m.cols; c++)
      for (let k = 0; k < m.n; k++) {
        const col = LAMP(k, m.n)
        const b = k < lit ? 1 : 0.1
        for (let v = 0; v < 4; v++) m.attr.setXYZ((c * m.n + k) * 4 + v, (col[0] * b) ** 2.2, (col[1] * b) ** 2.2, (col[2] * b) ** 2.2)
      }
    m.attr.needsUpdate = true
  }

  // ── the decks ──────────────────────────────────────────────────────────
  const decks = {}
  for (const d of ['A', 'B']) {
    const platter = nodes['platter_' + d]
    const arm = nodes['tonearm_' + d]
    const record = nodes['record_' + d]
    const label = pictured(nodes['label_' + d], firstLabel)
    const centre = platter.getWorldPosition(new THREE.Vector3())
    const pivot = arm.getWorldPosition(new THREE.Vector3())
    const tip = new THREE.Vector3(0.05, 0, -(arm.userData.length + 0.022))
    const swingFor = (r) => {
      let best = 0
      let err = 1e9
      for (let a = 0; a >= -1.4; a -= 0.004) {
        tmp.copy(tip).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a).add(pivot)
        const e = Math.abs(Math.hypot(tmp.x - centre.x, tmp.z - centre.z) - r)
        if (e < err) {
          err = e
          best = a
        }
      }
      return best
    }
    record.visible = false
    decks[d] = { platter, arm, record, label, centre, pivot, outer: swingFor(0.245), inner: swingFor(0.125), angle: 0, speed: 0, swing: 0, lift: 0, loaded: false }
  }
  const carry = nodes.carry
  const carryLabel = pictured(nodes.carry_label, firstLabel)
  scene.attach(carry)
  carry.visible = false
  // d: 'A' | 'B'. state: { loaded, sleeve, playing, rate, progress (0..1 through the side), needle (0 lifted .. 1 down) }
  function setDeck(d, s, dt) {
    const k = decks[d]
    if (s.sleeve && s.sleeve !== k.sleeve) {
      k.sleeve = s.sleeve
      k.label.show('sleeve_' + s.sleeve)
    }
    k.record.visible = !!s.loaded
    const want = s.playing ? s.rate : 0
    k.speed += (want - k.speed) * Math.min(1, dt * (want > k.speed ? 14 : 5))
    k.angle -= k.speed * 3.49 * dt
    k.platter.rotation.y = k.angle
    const down = s.needle ?? 0
    const to = down > 0 ? k.outer + (k.inner - k.outer) * Math.min(1, Math.max(0, s.progress || 0)) : 0
    k.swing += (to - k.swing) * Math.min(1, dt * 7)
    k.lift += ((down > 0.5 && Math.abs(k.swing - to) < 0.03 ? 0 : down > 0 || Math.abs(k.swing) > 0.02 ? 1 : 0) - k.lift) * Math.min(1, dt * 10)
    k.arm.rotation.set(-0.05 * k.lift, k.swing, 0, 'YXZ')
  }
  const tip0 = new THREE.Vector3(0.05, 0, -(nodes.tonearm_A.userData.length + 0.022))
  function deckPoint(d, what, out = new THREE.Vector3()) {
    const k = decks[d]
    if (what === 'needle') return out.copy(tip0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, k.swing).add(k.pivot).setY(k.pivot.y + 0.06)
    if (what === 'rim') return out.set(k.centre.x - 0.02, k.centre.y + 0.05, k.centre.z - 0.26)
    return out.set(k.centre.x + (what === 'label' ? 0 : 0.03), k.centre.y + 0.05, k.centre.z - (what === 'label' ? 0.03 : 0.19))
  }

  // ── woofers, fans, bulbs, the ball, the door, the train, the tower ────────────────
  const woofers = []
  const fans = []
  const bulbs = []
  const towerLights = []
  world.traverse((o) => {
    if (o.userData.kind === 'woofer') woofers.push({ node: o, home: o.position.clone(), facing: new THREE.Vector3(...o.userData.facing) })
    if (/^fan_\d+$/.test(o.name)) fans.push({ node: o, axis: new THREE.Vector3(...(o.userData.axis || [1, 0, 0])).normalize(), angle: Math.random() * 6, speed: 0 })
    if (/^bulb_\d+$/.test(o.name)) bulbs.push(o)
    if (/^tower_light_\d+$/.test(o.name)) towerLights.push(o)
  })
  bulbs.sort((a, b) => Number(a.name.slice(5)) - Number(b.name.slice(5)))
  const bulbTint = bulbs.map((b) => {
    let t = null
    b.traverse((m) => m.isMesh && !t && (t = tintOf(Object.assign(m, { material: own(m) }))))
    return t
  })
  const towerTint = towerLights.map((b) => {
    let t = null
    b.traverse((m) => m.isMesh && !t && (t = tintOf(Object.assign(m, { material: own(m) }))))
    return t
  })
  for (const f of fans) f.base = f.node.quaternion.clone()
  const ball = nodes.mirrorball
  const door = nodes.door
  const doorHome = door ? door.rotation.y : 0
  const train = nodes.train
  const trainHome = train ? train.position.clone() : null

  // ── the crowd: copies of the prototype cats, sitting up on the roof facing the stage ───────
  const STICK = [material('glow', { key: 'stickA' }), material('glow', { key: 'stickB' })]
  const protos = Object.values(nodes).filter((o) => o.userData.kind === 'crowd')
  const part = (root, suffix) => {
    let found = null
    root.traverse((o) => {
      if (!found && o.name && o.name.endsWith(suffix)) found = o
    })
    return found
  }
  const crowd = []
  // spots on the roof (y −0.5) in front of the stage, three on the AC units, two on the tank frame
  const SPOTS = [
    [-1.2, 3.7], [0.9, 3.9], [2.5, 4.1], [-2.9, 4.2], [4.0, 4.6], [-4.3, 4.8],
    [0.0, 5.0], [-1.7, 5.5], [1.7, 5.4], [3.3, 5.9], [-3.4, 6.1], [5.0, 6.4], [-5.1, 6.6],
    [0.6, 6.5], [2.4, 7.0], [-2.6, 7.6], [4.1, 7.8], [-4.2, 8.3],
    [1.2, 8.2], [-0.4, 8.9], [3.0, 9.0], [-2.0, 9.4], [5.4, 9.3], [-5.6, 9.6], [1.8, 9.8],
  ]
  const PERCH = (nodes.ac_top_0 && [0, 1, 2].map((i) => nodes['ac_top_' + i]).filter(Boolean).map((n) => n.getWorldPosition(new THREE.Vector3()))) || []
  if (protos.length) {
    let k = 0
    const place = (x, y, z, i) => {
      const proto = protos[(i * 5 + 3) % protos.length]
      const m = k++ < protos.length ? proto : proto.clone(true)
      world.add(m)
      m.position.set(x, y, z)
      // face the booth, roughly
      m.rotation.set(0, Math.atan2(-x * 0.9, -z) + Math.PI * 0 + (((i * 53) % 9) - 4) * 0.04, 0)
      const c = {
        node: m,
        body: part(m, '_body'),
        head: part(m, '_head'),
        arms: [part(m, '_arm_l'), part(m, '_arm_r')],
        tail: part(m, '_tail'),
        phase: (i * 0.37) % 1,
        keen: 0.45 + ((i * 29) % 10) / 18,
        up: 0,
        hop: 0,
        jump: 0, // a jump asked for (a tap)
        y0: y,
        lean: 0,
      }
      for (const s of ['l', 'r']) {
        const st = part(m, '_stick_' + s)
        if (st) st.traverse((o) => o.isMesh && (o.material = STICK[(i + (s === 'l' ? 0 : 1)) % 2]))
      }
      for (const a of c.arms) if (a) a.userData.home = a.quaternion.clone()
      if (c.head) c.head.userData.home = c.head.quaternion.clone()
      crowd.push(c)
    }
    SPOTS.forEach(([x, z], i) => place(x, -0.5, z, i))
    PERCH.forEach((p, i) => place(p.x, p.y, p.z, 40 + i))
  }
  const sleeper = nodes.sleeper
  const sleeperHead = nodes.sleeper_head
  const sleeperHome = sleeperHead ? sleeperHead.rotation.x : 0
  const watcher = nodes.watcher
  const watcherTail = watcher && part(watcher, 'tail')

  // flat shadows under everybody, the way old games did it
  const blobs = []
  {
    const g = new THREE.CircleGeometry(1, 8)
    g.rotateX(-Math.PI / 2)
    const mat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false })
    const add = (x, y, z, r) => {
      const b = new THREE.Mesh(g, mat)
      b.position.set(x, y + 0.012, z)
      b.scale.set(r, 1, r * 0.9)
      b.renderOrder = 1
      scene.add(b)
      blobs.push(b)
      return b
    }
    add(0, 0, 0.2, 0.52) // Momo, under his feet
    for (const c of crowd) c.blob = add(c.node.position.x, c.y0, c.node.position.z, 0.42)
  }

  // ── light in the air: PAR cans from the tank frame, and a fan of lasers from the top of the tank ────
  const beamMat = new THREE.ShaderMaterial({ vertexShader: beamVertex, fragmentShader: beamFragment, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, transparent: true })
  const parNodes = [0, 1, 2, 3].map((i) => nodes['par_' + i]).filter(Boolean)
  const cones = (parNodes.length ? parNodes.map((n) => n.getWorldPosition(new THREE.Vector3())) : [new THREE.Vector3(-2.6, 4.4, -3.4), new THREE.Vector3(2.6, 4.4, -3.4)]).map((apex, i) => {
    const n = 10
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 9), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(n * 12), 4).setUsage(THREE.DynamicDrawUsage))
    const mesh = new THREE.Mesh(g, beamMat)
    mesh.frustumCulled = false
    mesh.renderOrder = 5
    scene.add(mesh)
    return { g, n, side: apex.x < 0 ? -1 : 1, i, apex, aim: new THREE.Vector3(), color: new THREE.Color(), level: 0 }
  })
  const laserNode = nodes.laser
  const lasers = (() => {
    const n = 10
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 18), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(n * 24), 4).setUsage(THREE.DynamicDrawUsage))
    const mesh = new THREE.Mesh(g, beamMat)
    mesh.frustumCulled = false
    mesh.renderOrder = 6
    scene.add(mesh)
    return { g, n, origin: laserNode ? laserNode.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 4.3, -4.3), level: 0, color: new THREE.Color() }
  })()
  const a3 = new THREE.Vector3()
  const b3 = new THREE.Vector3()
  const c3 = new THREE.Vector3()
  function drawBeams(time) {
    for (const k of cones) {
      const pos = k.g.attributes.position
      const tint = k.g.attributes.tint
      a3.subVectors(k.aim, k.apex).normalize()
      b3.set(1, 0, 0).cross(a3).normalize()
      c3.crossVectors(a3, b3)
      const len = k.apex.distanceTo(k.aim)
      for (let i = 0; i < k.n; i++) {
        for (let j = 0; j < 2; j++) {
          const a = ((i + j) / k.n) * Math.PI * 2
          tmp.copy(k.aim).addScaledVector(b3, Math.cos(a) * len * 0.12).addScaledVector(c3, Math.sin(a) * len * 0.12)
          pos.setXYZ(i * 3 + 1 + j, tmp.x, tmp.y, tmp.z)
          tint.setXYZW(i * 3 + 1 + j, k.color.r, k.color.g, k.color.b, 0)
        }
        pos.setXYZ(i * 3, k.apex.x, k.apex.y, k.apex.z)
        tint.setXYZW(i * 3, k.color.r, k.color.g, k.color.b, 0.24 * k.level)
      }
      pos.needsUpdate = tint.needsUpdate = true
    }
    const pos = lasers.g.attributes.position
    const tint = lasers.g.attributes.tint
    for (let i = 0; i < lasers.n; i++) {
      const spread = (i / (lasers.n - 1) - 0.5) * 1.7
      const a = spread + Math.sin(time * 0.6 + i) * 0.18
      const drop = 0.18 + 0.16 * Math.sin(time * 0.9 + i * 1.7)
      a3.set(Math.sin(a) * 22, -drop * 22, Math.cos(a) * 22).add(lasers.origin)
      const o = lasers.origin
      const w = 0.02
      const quad = [[o.x, o.y - w, o.z], [o.x, o.y + w, o.z], [a3.x, a3.y + w, a3.z], [o.x, o.y - w, o.z], [a3.x, a3.y + w, a3.z], [a3.x, a3.y - w, a3.z]]
      const on = lasers.level * (0.6 + 0.4 * Math.sin(time * 7 + i * 2.1))
      quad.forEach((p, j) => {
        pos.setXYZ(i * 6 + j, p[0], p[1], p[2])
        tint.setXYZW(i * 6 + j, lasers.color.r, lasers.color.g, lasers.color.b, on)
      })
    }
    pos.needsUpdate = tint.needsUpdate = true
  }

  // ── fireworks, far over the city, on the biggest drop of a record ─────────────────────────────────
  // Each burst is a ring of sparks thrown out from a point, falling a little and going out; drawn as small
  // crosses of light so that they keep their size in a PS1-sized picture.
  const SPARKS = 48
  const BURSTS = 6
  const fw = (() => {
    const n = SPARKS * BURSTS * 12
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage))
    const mesh = new THREE.Mesh(g, beamMat)
    mesh.frustumCulled = false
    mesh.renderOrder = 4
    mesh.visible = false
    scene.add(mesh)
    return { g, mesh, bursts: [] }
  })()
  const FW_COLORS = [0xff3d9a, 0xffe14a, 0x36e0e0, 0x7dff6a, 0xffffff, 0xff6a2a, 0xc070ff]
  function fireworks(count = 4) {
    for (let k = 0; k < count; k++) {
      const at = new THREE.Vector3(-36 + Math.random() * 72, 12 + Math.random() * 14, -70 - Math.random() * 25)
      fw.bursts.push({ at, t: -k * (0.35 + Math.random() * 0.4), color: new THREE.Color(FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)]), size: 9 + Math.random() * 6, seed: Math.random() * 100 })
    }
    while (fw.bursts.length > BURSTS) fw.bursts.shift()
  }
  function drawFireworks(dt) {
    const pos = fw.g.attributes.position
    const tint = fw.g.attributes.tint
    let v = 0
    for (let b = fw.bursts.length - 1; b >= 0; b--) {
      const f = fw.bursts[b]
      f.t += dt
      if (f.t > 2.6) fw.bursts.splice(b, 1)
    }
    fw.mesh.visible = fw.bursts.length > 0
    for (const f of fw.bursts) {
      if (f.t < 0) continue
      const r = f.size * (1 - Math.exp(-f.t * 2.6))
      const fall = f.t * f.t * 1.2
      const fade = Math.max(0, 1 - f.t / 2.6) ** 1.4 * (f.t < 0.05 ? f.t / 0.05 : 1)
      const w = 0.45
      for (let i = 0; i < SPARKS; i++) {
        const a = (i / SPARKS) * Math.PI * 2 + f.seed
        const e = Math.sin(i * 12.9898 + f.seed) * 0.5 // a little off the ring: a sphere seen from afar
        a3.set(Math.cos(a) * r * (1 - Math.abs(e) * 0.5), Math.sin(a) * r * (1 - Math.abs(e) * 0.5) - fall, e * r).add(f.at)
        const twinkle = f.t > 1.4 ? 0.5 + 0.5 * Math.sin(f.t * 40 + i) : 1
        // a little cross of two quads, facing roughly towards the roof
        const quads = [
          [[-w, 0], [w, 0], [w, w * 0.25], [-w, 0], [w, w * 0.25], [-w, w * 0.25]],
          [[0, -w], [w * 0.25, -w], [w * 0.25, w], [0, -w], [w * 0.25, w], [0, w]],
        ]
        for (const quad of quads)
          for (const [x, y] of quad) {
            if (v >= SPARKS * BURSTS * 12) break
            pos.setXYZ(v, a3.x + x, a3.y + y, a3.z)
            tint.setXYZW(v, f.color.r, f.color.g, f.color.b, fade * twinkle * 1.6)
            v++
          }
      }
    }
    for (; v < SPARKS * BURSTS * 12; v++) tint.setW(v, 0)
    pos.needsUpdate = tint.needsUpdate = true
  }

  // ── the crowd's moves ───────────────────────────────────────────────────────────────
  // Every move gives each arm a sideways raise (z, out from the body; π is straight up) and a forward
  // raise (x; negative is forward), from the beat. Para para is danced in unison: no cat's own phase.
  const pulse = (x) => Math.max(0, 1 - (((x % 1) + 1) % 1) * 2.6)
  const smooth = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)))
  const ROUTINE = [
    // 8 counts each: point to the right, point to the left, roll, both up and wave, the cross, the swim, ...
    (b, s) => ({ z: s < 0 ? 2.2 + 0.5 * pulse(b) : 0.6, x: s < 0 ? -0.6 : -0.9 - 0.4 * pulse(b) }),
    (b, s) => ({ z: s > 0 ? 2.2 + 0.5 * pulse(b) : 0.6, x: s > 0 ? -0.6 : -0.9 - 0.4 * pulse(b) }),
    (b, s) => ({ z: 0.9 + 0.5 * Math.sin(b * Math.PI + (s > 0 ? 0 : Math.PI)), x: -1.4 + 0.6 * Math.cos(b * Math.PI + (s > 0 ? 0 : Math.PI)) }),
    (b) => ({ z: 2.7 + 0.25 * Math.sin(b * Math.PI), x: -0.2 }),
    (b, s) => ({ z: 1.4 + 0.9 * smooth((b % 2) / 2) * (Math.floor(b / 2) % 2 ? 1 : -0.4), x: -1.2 + s * 0.1 }),
    (b, s) => ({ z: 0.5 + 1.6 * pulse(b + (s > 0 ? 0 : 0.5)), x: -1.6 }),
    (b) => ({ z: 2.9, x: -0.2 - 0.3 * pulse(b) }),
    (b, s) => ({ z: 1.2 + 1.2 * pulse(b / 2 + (s > 0 ? 0 : 0.5)), x: -0.9 }),
  ]
  function armPose(c, s, beat, env, i) {
    const sec = env.section || 'verse'
    const keen = Math.min(1, (env.energy ?? 0.5) * (0.6 + c.keen * 0.6))
    if (env.parapara && (sec === 'verse' || sec === 'drop' || sec === 'chorus')) {
      const move = ROUTINE[Math.floor(beat / 8) % ROUTINE.length]
      return move(beat % 8, s)
    }
    if (sec === 'break') {
      // sticks held up and swayed slowly together, like a ballad
      return { z: 2.5 + 0.22 * Math.sin((beat / 2 + c.phase * 0.3) * Math.PI) * s, x: -0.3 }
    }
    if (sec === 'intro' || sec === 'outro') {
      // sticks held out in front, waved side to side in time; the keen ones have them up already
      const wave = Math.sin((beat / 2 + c.phase) * Math.PI) * s
      if (keen > 0.7) return { z: 2.4 + 0.25 * wave, x: -0.35 }
      return { z: 0.35 + 0.3 * wave, x: -1.15 - 0.15 * pulse(beat + (s > 0 ? 0 : 0.5)) }
    }
    if (sec === 'build') {
      // overhead, waving on the eighths, faster as it builds
      return { z: 2.5 + 0.35 * Math.sin((beat * 2 + c.phase * 0.2) * Math.PI) * s, x: -0.4 }
    }
    if (sec === 'drop' || keen > 0.85) return { z: 2.85 + 0.15 * pulse(beat), x: -0.25 - 0.4 * pulse(beat * 2 + c.phase * 0.1) }
    // verse: pump one arm forward on each beat, the other on the next
    const mine = (Math.floor(beat) + (s > 0 ? 0 : 1)) % 2 === 0
    return { z: 0.9 + (mine ? 1.2 * pulse(beat) : 0.2), x: -0.9 - (mine ? 0.9 * pulse(beat) : 0) }
  }

  // ── every frame ──────────────────────────────────────────────────────────
  // env: { beat (position in beats, fractional), energy 0..1, low 0..1, section, parapara, sticks (index), drop (seconds since the last one), build 0..1 }
  let time = 0
  const wash = [new THREE.Color(), new THREE.Color()]
  const sticks = [new THREE.Color(), new THREE.Color()]
  const q = new THREE.Quaternion()
  const e3 = new THREE.Euler()
  // an arm: swung forward (x) first, then out to the side (z); the other way round, an arm already out level
  // to the side would only roll about itself and every punch would be a T
  const swing = new THREE.Euler(0, 0, 0, 'ZYX')
  let trainAt = 40 + Math.random() * 30 // seconds until the next train
  let trainT = -1
  let doorT = -1
  const events = [] // things that just happened, for the page to letter (train, door)
  function update(dt, env = {}) {
    time += dt
    const beat = env.beat || 0
    const p = pulse(beat)
    const energy = env.energy ?? 0.5
    const low = env.low || 0
    const flash = env.drop != null ? Math.max(0, 1 - env.drop * 1.6) : 0
    const sec = env.section || 'verse'

    // two washes of colour that change with the phrase and throb with the kick
    const phrase = Math.floor(beat / 32)
    wash[0].setHex(WASH[phrase % WASH.length])
    wash[1].setHex(WASH[(phrase + 2) % WASH.length])
    const throb = (0.25 + 0.75 * p) * (0.25 + energy * 0.95)
    lights[0].pos.set(-3.2 + Math.sin(time * 0.4) * 1.2, 3.6, 1.5)
    lights[1].pos.set(3.0 + Math.cos(time * 0.33) * 1.5, 3.4, 6.2)
    lights[0].col.set(wash[0].r, wash[0].g, wash[0].b).multiplyScalar(1.4 * throb)
    lights[1].col.set(wash[1].r, wash[1].g, wash[1].b).multiplyScalar(1.6 * throb)
    lights[0].range = 8
    lights[1].range = 9
    // the bulbs over the crowd, warm; they chase in a build
    const flick = 0.92 + 0.08 * Math.sin(time * 9.3) * Math.sin(time * 6.1)
    lights[2].pos.set(0, 3.2, 5.5)
    lights[2].col.set(1.0, 0.72, 0.38).multiplyScalar(0.55 * flick)
    lights[2].range = 9
    // neon from the street, below the parapet
    lights[3].pos.set(-7.5, -1.5, 4)
    lights[3].col.set(0.9, 0.2, 0.7).multiplyScalar(0.55 + 0.1 * Math.sin(time * 0.7))
    lights[3].range = 9
    // the mirror ball throws a little light about when it is lit
    const ballOn = sec === 'break' || sec === 'drop' ? 1 : 0.3
    lights[4].pos.set(Math.sin(time * 1.3) * 3, 1.2, 5 + Math.cos(time * 1.1) * 3)
    lights[4].col.setScalar(0.5 * ballOn * (0.5 + 0.5 * Math.sin(time * 13)))
    lights[4].range = 3.5
    // a white flash when a drop lands
    lights[5].pos.set(0, 6.5, 3)
    lights[5].col.setScalar(1.6 * flash)
    lights[5].range = 18

    for (const w of woofers) w.node.position.copy(w.home).addScaledVector(w.facing, Math.min(0.09, low * 0.11) * (0.4 + 0.6 * p))
    // the AC fans: the subwoofers of the roof
    for (const f of fans) {
      f.speed += (2 + low * 26 - f.speed) * Math.min(1, dt * 2)
      f.angle += f.speed * dt
      f.node.quaternion.copy(f.base).multiply(q.setFromAxisAngle(f.axis, f.angle))
    }
    if (ball) ball.rotation.y = time * 0.7
    // bulbs: steady, a chase on the eighths through a build, all bright on the drop
    bulbTint.forEach((t, i) => {
      if (!t) return
      let v = 1.4
      if (sec === 'build') v = (Math.floor(beat * 2) % bulbs.length) === i % bulbs.length || (Math.floor(beat * 2) + i) % 4 === 0 ? 3 : 0.6
      else if (flash > 0) v = 1.4 + 2.5 * flash
      else v = 1.2 + 0.4 * Math.sin(time * 2 + i)
      t.setScalar(v)
    })
    // the tower blinks, about forty times a minute
    towerTint.forEach((t, i) => t && t.set(1, 0.15, 0.1).multiplyScalar(Math.sin(time * 4.2 + i * 0.3) > 0.6 ? 3.5 : 0.25))

    // the train: every few minutes, along the line behind the stage
    if (train) {
      trainAt -= dt
      if (trainAt < 0 && trainT < 0) {
        trainT = 0
        events.push({ kind: 'train', at: time })
      }
      if (trainT >= 0) {
        trainT += dt
        const x = -160 + trainT * 14
        train.position.set(trainHome.x + x, trainHome.y, trainHome.z)
        if (x > 160) {
          trainT = -1
          trainAt = 150 + Math.random() * 120
        }
      } else train.position.set(trainHome.x - 400, trainHome.y, trainHome.z)
    }
    // the stairwell door: opens now and then, someone looks out, it shuts
    if (door) {
      if (doorT >= 0) {
        doorT += dt
        const o = doorT < 0.5 ? smooth(doorT / 0.5) : doorT < 3.2 ? 1 : 1 - smooth((doorT - 3.2) / 0.4)
        door.rotation.y = doorHome + o * 1.3
        if (doorT > 3.7) doorT = -1
      } else door.rotation.y = doorHome
    }

    // the crowd
    const colors = STICKS[(env.sticks || 0) % STICKS.length]
    sticks[0].setHex(colors[0])
    sticks[1].setHex(colors[1])
    STICK[0].uniforms.uTint.value.set(sticks[0].r, sticks[0].g, sticks[0].b).multiplyScalar(2.2)
    STICK[1].uniforms.uTint.value.set(sticks[1].r, sticks[1].g, sticks[1].b).multiplyScalar(2.2)
    crowd.forEach((c, i) => {
      const keen = Math.min(1, energy * (0.55 + c.keen))
      const together = env.parapara ? 0 : c.phase * 0.12
      const ph = (beat + together) % 1
      const big = sec === 'drop' || flash > 0.1 ? 1 : keen
      let hop = Math.abs(Math.sin(ph * Math.PI)) * (0.02 + 0.22 * big * big)
      if (sec === 'break') hop *= 0.2
      if (c.jump > 0) {
        c.jump = Math.max(0, c.jump - dt * 1.6)
        hop = Math.max(hop, Math.sin((1 - c.jump) * Math.PI) * 0.5)
      }
      c.node.position.y = c.y0 + hop
      if (c.body) c.body.rotation.z = Math.sin((beat + c.phase) * Math.PI) * 0.06 * (0.4 + keen)
      if (c.head && c.head.userData.home) {
        const nod = sec === 'break' ? 0.05 * Math.sin(beat * Math.PI * 0.5 + c.phase * 6) : 0.16 * pulse(beat + together * 0.5) * (0.4 + keen)
        e3.set(nod, Math.sin(time * 0.3 + i) * 0.1, Math.sin((beat / 2 + c.phase) * Math.PI) * 0.08)
        c.head.quaternion.copy(c.head.userData.home).multiply(q.setFromEuler(e3))
      }
      c.arms.forEach((a, k) => {
        if (!a) return
        const s = k === 0 ? 1 : -1
        const w = armPose(c, s, beat + together, env, i)
        swing.set(w.x, 0, s * w.z)
        a.quaternion.copy(a.userData.home).multiply(q.setFromEuler(swing))
      })
      if (c.tail) c.tail.rotation.y = Math.sin(beat * Math.PI + c.phase * 5) * 0.35
      if (c.blob) c.blob.scale.setScalar(0.42 - hop * 0.3)
    })
    if (sleeperHead) {
      // asleep through everything but a drop; then up for a look, and down again
      const awake = flash > 0 || sec === 'drop' ? 1 : 0
      sleeperHead.rotation.x = sleeperHome + (awake ? -0.5 : 0.03 * Math.sin(time * 1.4))
    }
    if (watcherTail) watcherTail.rotation.y = Math.sin(time * 0.8) * 0.3

    // light in the air comes on with the energy
    const show = Math.max(0, (energy - 0.5) / 0.5)
    cones.forEach((k, i) => {
      k.level += (show * (0.5 + 0.5 * p) - k.level) * Math.min(1, dt * 8)
      k.color.copy(wash[i % 2])
      k.aim.set(k.side * (0.8 + Math.sin(time * 0.5 + i) * 2.6), -0.5, 5.6 + Math.cos(time * 0.37 + i * 2) * 2.6)
    })
    lasers.level += ((sec === 'drop' || energy > 0.9 ? 0.55 : sec === 'build' ? 0.15 : 0) - lasers.level) * Math.min(1, dt * 6)
    lasers.color.copy(sticks[0])
    drawBeams(time)
    drawFireworks(dt)
  }

  // ── a photograph through one camera, into a picture `w` × `h` pixels big ───────────────
  function draw(camera, target, w, h) {
    shared.uGrid.value.set(w / 2, h / 2)
    renderer.setRenderTarget(target)
    renderer.setClearColor(FOG, 1)
    renderer.clear()
    renderer.render(scene, camera)
  }

  // ── where things are on the screen, for a camera drawing into a box (CSS px) ─────────────────
  const v = new THREE.Vector3()
  function toScreen(p, camera, box, out = { x: 0, y: 0, z: 0 }) {
    v.copy(p).project(camera)
    out.x = box.x + (v.x * 0.5 + 0.5) * box.w
    out.y = box.y + (-v.y * 0.5 + 0.5) * box.h
    out.z = v.z
    return out
  }
  // what is under a point on the screen, if anything: a control, a platter, a cat, or the DJ
  const sp = { x: 0, y: 0, z: 0 }
  const head = new THREE.Vector3()
  function pick(x, y, camera, box) {
    let best = null
    let bestD = Infinity
    const metre = box.h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
    const test = (id, p, size, min = 14) => {
      toScreen(p, camera, box, sp)
      if (sp.z > 1 || sp.z < -1) return
      const reach = Math.max(min, (size * metre) / camera.position.distanceTo(p))
      const d = Math.hypot(sp.x - x, sp.y - y) / reach
      if (d < 1 && d < bestD) {
        bestD = d
        best = id
      }
    }
    for (const id in controls) test(id, controlPoint(id, a3), controls[id].kind === 'knob' ? 0.05 : 0.045)
    for (const d of ['A', 'B']) test(d + '.platter', decks[d].centre, 0.2)
    if (best) return best
    crowd.forEach((c, i) => {
      if (!c.node.visible) return
      ;(c.head || c.node).getWorldPosition(head)
      test('cat:' + i, head, 0.45, 10)
    })
    if (nodes.head || nodes.momo) {
      ;(nodes.head || nodes.momo).getWorldPosition(head)
      if (!nodes.head) head.y += 1.6
      test('momo', head, 0.6, 18)
    }
    return best
  }

  return {
    renderer,
    scene,
    nodes,
    controls,
    decks,
    crowd,
    carry,
    carryLabel,
    events,
    setControl,
    controlPoint,
    setMeter,
    setDeck,
    deckPoint,
    update,
    draw,
    toScreen,
    pick,
    material,
    openDoor: () => door && doorT < 0 && (doorT = 0),
    fireworks,
    get time() {
      return time
    },
    fog: FOG,
  }
}
