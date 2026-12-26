import type { Effect } from './game'

// 所有音色由包络、振荡器和短噪声现场合成。
export class Sound {
  ctx?: AudioContext
  master?: GainNode
  noise?: AudioBuffer
  volume = 0.48
  muted = false
  beat = 0
  next = 0
  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      this.master = c.createGain()
      this.master.connect(c.destination)
      this.noise = c.createBuffer(1, c.sampleRate * 0.55, c.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.mix()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
  }
  mix() {
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.012)
  }
  private note(
    freq: number,
    end: number,
    len: number,
    vol: number,
    type: OscillatorType | 'noise' = 'sine',
    delay = 0,
  ) {
    const c = this.ctx
    if (!c || !this.master || this.muted) return
    const time = c.currentTime + delay
    const env = c.createGain()
    env.gain.setValueAtTime(0.0001, time)
    env.gain.exponentialRampToValueAtTime(vol, time + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, time + len)
    env.connect(this.master)
    const pitch = (p: AudioParam) => {
      p.setValueAtTime(freq, time)
      p.exponentialRampToValueAtTime(end, time + len)
    }
    if (type === 'noise') {
      const src = c.createBufferSource()
      src.buffer = this.noise!
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 0.83
      pitch(filter.frequency)
      src.connect(filter)
      filter.connect(env)
      src.start(time)
      src.stop(time + len)
    } else {
      const osc = c.createOscillator()
      osc.type = type
      pitch(osc.frequency)
      osc.connect(env)
      osc.start(time)
      osc.stop(time + len)
    }
  }
  play(type: Effect | 'ui') {
    const n = this.note.bind(this)
    switch (type) {
      case 'ui':
        n(520, 800, 0.095, 0.22)
        break
      case 'jump':
      case 'recover':
        n(180, 530, 0.16, 0.14, 'triangle')
        break
      case 'spring':
        n(197, 1450, 0.39, 0.31, 'triangle')
        break
      case 'slash':
      case 'dodge':
      case 'throw':
        n(400, 3800, 0.22, 0.46, 'noise')
        break
      case 'smash':
      case 'pulse':
        n(1100, 100, 0.35, 0.77, 'noise')
        n(143, 41, 0.22, 0.51)
        break
      case 'wall':
        n(222, 38, 0.31, 0.86, 'triangle')
        n(1500, 58, 0.44, 0.92, 'noise')
        n(770, 260, 0.19, 0.26, 'square', 0.045)
        break
      case 'critical':
      case 'hit':
      case 'wood':
        n(132, 43, 0.21, 0.8)
        n(2305, 314, 0.23, 0.78, 'noise')
        break
      case 'ultimate':
      case 'rage':
      case 'fire':
      case 'bolt':
      case 'dash':
      case 'quake':
      case 'ko':
        n(159, 32, 0.62, 0.9)
        n(700, 61, 0.53, 1, 'noise')
        n(75, 37, 0.45, 0.7, 'triangle', 0.12)
        break
      case 'block':
      case 'break':
      case 'parry':
        for (const f of [884, 1469, 2263]) n(f, f * 0.93, type === 'parry' ? 0.59 : 0.17, 0.22)
        n(4400, 930, 0.17, 0.38, 'noise')
        break
      case 'streak':
      case 'pick':
        n(744, 744, 0.19, 0.24)
        n(1116, 1116, 0.29, 0.23, 'sine', 0.082)
        break
    }
  }
  drums() {
    if (!this.ctx || this.muted) return
    if (this.ctx.currentTime < this.next) return
    this.next = this.ctx.currentTime + 0.235
    if (this.beat % 2 === 0) this.note(141, 41, 0.2, 0.24)
    if (this.beat % 4 === 2) this.note(1250, 620, 0.16, 0.16, 'noise')
    this.note(7500, 4100, 0.08, this.beat % 2 ? 0.085 : 0.048, 'noise')
    if (this.beat === 7) this.note(230, 112, 0.11, 0.17, 'triangle', 0.112)
    this.beat = (this.beat + 1) % 8
  }
}
