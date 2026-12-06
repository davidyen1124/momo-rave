// A turntable, as far as the sound goes. It carries one record (a recording with a measured beat map,
// src/tracks/*.json) and plays it a sixteenth at a time at whatever speed its pitch fader says, eight per
// cent either way, the way vinyl does: faster is higher. The recording's own small wobbles in tempo are
// ironed out step by step (each sixteenth is played in exactly a sixteenth of the deck's tempo), so a deck's
// position in sixteenths is a straight line in time, and two decks set to the same tempo stay locked.

// a room that does not exist: noise that dies away, darker as it goes (the mixer's reverb)
export function makeIR(ctx, seconds = 2.3) {
  const sr = ctx.sampleRate
  const n = Math.floor(sr * seconds)
  const ir = ctx.createBuffer(2, n, sr)
  let seed = 9001
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < n; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0
      const x = seed / 2147483648 - 1
      const t = i / n
      const k = 0.55 - 0.45 * t // the top goes first
      lp += (x - lp) * k
      const early = i < sr * 0.012 ? i / (sr * 0.012) : 1
      d[i] = lp * early * Math.exp(-5.2 * t) * 0.9
    }
  }
  return ir
}

// two seconds of surface noise: soft hiss with the odd crackle
function dust(ctx) {
  const sr = ctx.sampleRate
  const n = sr * 2
  const b = ctx.createBuffer(1, n, sr)
  const d = b.getChannelData(0)
  let s = 77
  let lp = 0
  for (let i = 0; i < n; i++) {
    s = (s * 1664525 + 1013904223) >>> 0
    const x = s / 2147483648 - 1
    lp += (x - lp) * 0.2
    d[i] = lp * 0.25
    if ((s & 0xffff) < 9) d[i] += (x > 0 ? 1 : -1) * 0.9 // a pop
  }
  return b
}

export class Deck {
  constructor(ctx, name) {
    this.ctx = ctx
    this.name = name
    this.record = null
    this.playing = false
    this.step = 0 // the next sixteenth to be scheduled
    this.nextTime = 0 // and when it sounds
    this.pitch = 0 // -0.08 .. +0.08, as on the fader
    this.stopTime = Infinity
    this.brakeAt = Infinity // once stop is pressed, the speed belongs to the brake
    this.startedAt = 0
    this.src = null

    this.gate = ctx.createGain()
    this.gate.gain.value = 0
    this.level = ctx.createGain() // evens out how loud each recording was mastered
    this.out = ctx.createGain()
    this.out.gain.value = 0.5
    this.gate.connect(this.level).connect(this.out)

    this.dust = ctx.createGain()
    this.dust.gain.value = 0
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 1400
    const d = ctx.createBufferSource()
    d.buffer = dust(ctx)
    d.loop = true
    d.connect(hp).connect(this.dust).connect(this.out)
    d.start()
  }

  get rate() {
    return 1 + this.pitch
  }
  get bpm() {
    return this.record ? this.record.bpm * this.rate : 0
  }
  get stepDur() {
    return 15 / this.bpm
  }
  get bars() {
    return this.record ? this.record.bars : 0
  }

  // where sixteenth `step` is in the recording, in seconds (the beat map, read between its beats). Past the end
  // the count runs on while the recording goes round its last eight bars.
  songTime(step) {
    const b = this.record.beats
    const total = this.record.bars * 16
    if (step > total) step = total - 128 + ((step - total) % 128)
    const x = step / 4
    const i = Math.max(0, Math.min(b.length - 2, Math.floor(x)))
    return b[i] + (b[i + 1] - b[i]) * (x - i)
  }

  load(record) {
    if (this.record) this.unload()
    this.record = record
    this.step = 0
    this.level.gain.setValueAtTime(10 ** ((record.gain || 0) / 20), this.ctx.currentTime)
  }
  unload() {
    if (this.src) this.kill(this.ctx.currentTime)
    this.record = null
    this.playing = false
  }
  kill(t) {
    try {
      this.src.stop(t)
    } catch {}
    const s = this.src
    setTimeout(() => s.disconnect(), Math.max(0, (t - this.ctx.currentTime) * 1000) + 400)
    this.src = null
  }
  setPitch(p) {
    this.pitch = Math.max(-0.08, Math.min(0.08, p))
  }

  // let go of the record so that bar `bar` lands exactly at `time`
  startAt(time, bar = 0) {
    if (!this.record || !this.record.buffer) return
    if (this.src) this.kill(time)
    const total = this.record.bars * 16
    this.playing = true
    this.step = Math.min(bar * 16, total - 1)
    if (this.step < 0) this.step = 0
    this.nextTime = time
    this.startedAt = time
    this.stopTime = Infinity
    this.brakeAt = Infinity
    const src = this.ctx.createBufferSource()
    src.buffer = this.record.buffer
    // a record left on plays its last eight bars round and round rather than run out
    src.loop = true
    src.loopStart = this.songTime(total - 128)
    src.loopEnd = this.songTime(total)
    src.playbackRate.setValueAtTime(this.rateFor(this.step), time)
    src.connect(this.gate)
    src.start(time, this.songTime(this.step))
    this.src = src
    this.gate.gain.cancelScheduledValues(time)
    this.gate.gain.setValueAtTime(0, Math.max(0, time - 0.004))
    this.gate.gain.linearRampToValueAtTime(1, time)
    this.dust.gain.setTargetAtTime(0.03, time, 0.02)
  }
  rateFor(step) {
    const total = this.record.bars * 16
    if (step >= total) step = total - 128 + ((step - total) % 128)
    return (this.songTime(step + 1) - this.songTime(step)) / this.stepDur
  }

  // press stop. With `brake` the platter winds down audibly, the pitch sliding with it.
  stopAt(time, brake = 0) {
    if (!this.playing) return
    this.stopTime = time + brake * 0.5
    this.brakeAt = time
    const g = this.gate.gain
    g.cancelScheduledValues(time)
    if (brake > 0 && this.src) {
      const r = this.src.playbackRate
      const from = this.rateFor(this.step)
      r.cancelScheduledValues(time)
      const n = 32
      const c = new Float32Array(n)
      for (let i = 0; i < n; i++) c[i] = Math.max(0.0005, from * (1 - i / (n - 1)) ** 1.6)
      r.setValueCurveAtTime(c, time, brake)
      g.setValueAtTime(1, time + brake * 0.7)
      g.linearRampToValueAtTime(0, time + brake)
      this.kill(time + brake + 0.02)
    } else {
      g.setValueAtTime(1, time)
      g.linearRampToValueAtTime(0, time + 0.012)
      if (this.src) this.kill(time + 0.02)
    }
    this.dust.gain.setTargetAtTime(0, time + brake, 0.02)
  }

  // schedule the speed of every sixteenth that begins before `horizon`
  tick(now, horizon) {
    if (!this.playing || !this.record) return
    if (this.nextTime < now - 0.08) {
      // fell behind (a sleeping tab): the recording carried on at the last speed; keep the count with it
      const dur = this.stepDur
      const n = Math.ceil((now - this.nextTime) / dur)
      this.step += n
      this.nextTime += n * dur
    }
    while (this.nextTime < horizon) {
      if (this.nextTime >= this.stopTime) {
        this.playing = false
        return
      }
      if (this.src && this.nextTime < this.brakeAt) this.src.playbackRate.setValueAtTime(this.rateFor(this.step), this.nextTime)
      this.nextTime += this.stepDur
      this.step++
    }
  }

  // where the needle is at `time`, in sixteenths (a fraction while between two)
  posAt(time) {
    if (!this.record) return 0
    if (!this.playing) return this.step
    return this.step - (this.nextTime - time) / this.stepDur
  }
  // when sixteenth number `step` will sound, if the speed is left alone
  timeOf(step) {
    return this.nextTime + (step - this.step) * this.stepDur
  }
  // bars left before the record runs out
  barsLeft(time) {
    return this.record ? this.record.bars - this.posAt(time) / 16 : 0
  }
}
