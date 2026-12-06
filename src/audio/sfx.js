// The little sounds on top of the music, made rather than recorded: a cat's meow (a voice gliding through the
// vowels of "mi-a-ow", the mouth opening and closing on it, as small as the cat), the bell on Momo's collar, and a
// scratch of whatever record is playing.
export function createSfx(ctx, out) {
  const bus = ctx.createGain()
  bus.gain.value = 0.55
  bus.connect(out)

  // a second of breath: noise, for the air in a meow
  const sr = ctx.sampleRate
  const noise = ctx.createBuffer(1, sr, sr)
  const d = noise.getChannelData(0)
  let s = 12345
  for (let i = 0; i < sr; i++) {
    s = (s * 1664525 + 1013904223) >>> 0
    d[i] = s / 2147483648 - 1
  }

  // the voice: a buzz rich in harmonics, a little nasal
  const real = new Float32Array(40)
  const imag = new Float32Array(40)
  for (let k = 1; k < 40; k++) imag[k] = (k % 2 ? 1 : 0.6) / k ** 1.1
  const buzz = ctx.createPeriodicWave(real, imag)

  // vowels as three formants (Hz) for a human-sized mouth; a cat's is smaller, so they are scaled up
  const V = { m: [280, 1100, 2400], i: [310, 2250, 2900], a: [760, 1250, 2600], u: [420, 850, 2300] }

  // `size`: 0 a kitten, 0.5 an ordinary cat, 1 a big chonk; `mood`: 0 asking, 1 shouting
  function meow({ when = ctx.currentTime, size = 0.5, mood = 0, length } = {}) {
    const len = length ?? 0.42 + size * 0.35 + mood * 0.25 + Math.random() * 0.15
    const f0 = (760 - size * 380) * (0.92 + Math.random() * 0.16)
    const scale = 1.75 - size * 0.4
    const t0 = when
    const t1 = t0 + len
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(buzz)
    // the pitch: up out of the "m", a peak a third of the way in, and down at the end, with a wobble
    const f = osc.frequency
    f.setValueAtTime(f0 * 0.78, t0)
    f.exponentialRampToValueAtTime(f0 * (1.18 + mood * 0.25), t0 + len * 0.32)
    f.exponentialRampToValueAtTime(f0 * 0.66, t1)
    const vib = ctx.createOscillator()
    vib.frequency.value = 6 + Math.random() * 3
    const vibAmt = ctx.createGain()
    vibAmt.gain.value = f0 * 0.018
    vib.connect(vibAmt).connect(f)
    const air = ctx.createBufferSource()
    air.buffer = noise
    air.playbackRate.value = 0.8 + Math.random() * 0.4
    const airGain = ctx.createGain()
    airGain.gain.value = 0.05 + mood * 0.05
    const src = ctx.createGain()
    osc.connect(src)
    air.connect(airGain).connect(src)
    // three formants in parallel, each gliding m → i → a → u
    const sum = ctx.createGain()
    const path = ['m', 'i', 'a', 'a', 'u']
    const at = [0, 0.1, 0.35, 0.62, 1]
    ;[0, 1, 2].forEach((k) => {
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.Q.value = [5, 9, 11][k]
      path.forEach((v, j) => {
        const hz = V[v][k] * scale
        if (j === 0) bp.frequency.setValueAtTime(hz, t0)
        else bp.frequency.linearRampToValueAtTime(hz, t0 + len * at[j])
      })
      const g = ctx.createGain()
      g.gain.value = [1, 0.55, 0.3][k]
      src.connect(bp).connect(g).connect(sum)
    })
    // the mouth: shut for the "m", open, and closing on the "ow"
    const mouth = ctx.createBiquadFilter()
    mouth.type = 'lowpass'
    mouth.Q.value = 0.7
    mouth.frequency.setValueAtTime(500, t0)
    mouth.frequency.exponentialRampToValueAtTime(7000, t0 + len * 0.18)
    mouth.frequency.setValueAtTime(7000, t0 + len * 0.6)
    mouth.frequency.exponentialRampToValueAtTime(1400, t1)
    const amp = ctx.createGain()
    const peak = 0.9 + mood * 0.4
    amp.gain.setValueAtTime(0.0001, t0)
    amp.gain.exponentialRampToValueAtTime(peak, t0 + 0.05)
    amp.gain.setValueAtTime(peak, t0 + len * 0.7)
    amp.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.04)
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
    sum.connect(mouth).connect(amp)
    if (pan) {
      pan.pan.value = (Math.random() - 0.5) * 0.8
      amp.connect(pan).connect(bus)
    } else amp.connect(bus)
    for (const n of [osc, vib, air]) {
      n.start(t0)
      n.stop(t1 + 0.1)
    }
    osc.onended = () => [osc, vib, air, src, sum, mouth, amp, pan].forEach((n) => n && n.disconnect())
    return len
  }

  // a small brass bell: a few inharmonic partials ringing down at their own rates
  function bell(when = ctx.currentTime, level = 0.35) {
    const f = 2350 * (0.97 + Math.random() * 0.06)
    const g = ctx.createGain()
    g.gain.value = level
    g.connect(bus)
    const parts = [
      [1, 1, 1.1],
      [2.32, 0.55, 0.7],
      [4.25, 0.3, 0.45],
      [6.8, 0.16, 0.25],
    ]
    for (const [r, a, decay] of parts) {
      const o = ctx.createOscillator()
      o.frequency.value = f * r
      const e = ctx.createGain()
      e.gain.setValueAtTime(0.0001, when)
      e.gain.exponentialRampToValueAtTime(a, when + 0.003)
      e.gain.exponentialRampToValueAtTime(0.0001, when + decay)
      o.connect(e).connect(g)
      o.start(when)
      o.stop(when + decay + 0.05)
      o.onended = () => e.disconnect()
    }
    // and a second, softer strike as it swings back
    if (level > 0.2) setTimeout(() => bell(ctx.currentTime + 0.01, level * 0.45), 140)
  }

  return { meow, bell, bus }
}
