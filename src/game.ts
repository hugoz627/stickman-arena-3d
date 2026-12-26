// 战斗层只使用秒和世界坐标。相机、粒子和输入设备不参与判定。
import { campaign, missions, drawCards, Progress, score, type Save } from './campaign'
export const modes = ['宿命决斗', '四人大乱斗', '无尽擂台', '主线闯关']
export const weapons = ['空手', '光刃长剑', '雷霆重锤', '等离子回旋镖', '脉冲冲击盾']
export const levels = ['入门', '进阶', '宗师']
export const colors = ['#ff393a', '#00d8f4', '#ffb519', '#b259ff']
export const names = ['炽焰', '极光', '雷霆', '幽影']
export const stock = [0, 12, 7, 6, 10]
export const tick = 1 / 120
export type Settings = { map: number; mode: number; level: number; local: boolean; mission?: number }
export type Command = {
  x?: number
  z?: number
  jump?: boolean
  light?: boolean
  heavy?: boolean
  release?: boolean
  block?: boolean
  roll?: boolean
  pick?: boolean
  ultimate?: boolean
}
export type Point = { x: number; z: number }
export type Pos = Point & { y: number }
export type Platform = Pos & { w: number; d: number }
type Drop = Pos & { item: number; ammo: number; delay: number; owner: number; lock: number }
type Shot = Pos & { id: number; dir: Point; time: number; back: boolean; hits: Set<number> }
export type Effect =
  | 'wall'
  | 'ultimate'
  | 'critical'
  | 'rage'
  | 'fire'
  | 'bolt'
  | 'dash'
  | 'slash'
  | 'smash'
  | 'quake'
  | 'parry'
  | 'block'
  | 'spring'
  | 'wood'
  | 'ko'
  | 'pick'
  | 'throw'
  | 'pulse'
  | 'hit'
  | 'dodge'
  | 'jump'
  | 'streak'
  | 'recover'
  | 'break'
export type Event = Pos & { type: Effect; id: number; dir: Point }
export type Scores = { wave: number; points: number }

const key = 'stickman-arena-records-v1'
export function records(store?: Save, update?: Scores): Scores {
  let best = { wave: 0, points: 0 }
  try {
    const saved = JSON.parse(store?.getItem(key) ?? '{}')
    for (const k of ['wave', 'points'] as const)
      if (Number.isSafeInteger(saved[k]) && saved[k] > 0) best[k] = saved[k]
  } catch {
    /* 隐私模式或旧存档损坏时保留本局记录 */
  }
  if (update) {
    best = { wave: Math.max(best.wave, update.wave), points: Math.max(best.points, update.points) }
    try {
      store?.setItem(key, JSON.stringify(best))
    } catch {
      /* 空间不足时仅在内存中计分 */
    }
  }
  return best
}

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
function toward(a: Point, b: Point) {
  const d = dist(a, b) || 1
  return { x: (b.x - a.x) / d, z: (b.z - a.z) / d }
}
const corners = (x: number, z: number) => [1, -1].flatMap((i) => [1, -1].map((j) => ({ x: i * x, z: j * z })))
export const field: Platform = { x: 0, y: 0, z: 0, w: 16, d: 10 }
export const belts = [
  { x: -2.8, z: 2.6 },
  { x: 2.8, z: -2.6 },
]
export const vents = [
  { x: -2.6, z: -0.9 },
  { x: 2.6, z: 0.9 },
  { x: 0, z: 0 },
]
export type Hazard = Point & {
  kind: 'fire' | 'bolt' | 'slam' | 'dash' | 'cut'
  radius: number
  left: number
  duration: number
  owner: number
  dir: Point
}
export type Crate = Point & { item: number }
export const supply = ['', '', '', '', '', '回血包', '怒气核心', '狂暴']
export const contains = (p: Platform, a: Point, margin = 0) =>
  Math.abs(a.x - p.x) <= p.w / 2 - margin && Math.abs(a.z - p.z) <= p.d / 2 - margin
export function pads(map: number) {
  return !map ? corners(6.55, 3.65) : []
}
export class Fighter {
  name = ''
  get color() {
    return this.phase === 2 ? '#ff2478' : this.name === '墨渊' ? '#9d5bff' : colors[this.id]
  }
  shield = 0
  maxShield = 0
  scale = 1
  pace = 1
  phase = 1
  skillTime = 0.95
  skills = 0
  casting = false
  rage = 0
  frenzy = 0
  burn = 0
  burnSource = -1
  launched = false
  perks: number[] = []
  gain(points: number) {
    this.rage = Math.min(100, this.rage + points * (this.perks.includes(5) ? 1.5 : 1))
  }
  x = 0
  z = 0
  y = 0
  vy = 0
  vx = 0
  vz = 0
  face = { x: 1, z: 0 }
  speed = 0
  stride = 0
  maxHp = 100
  hp = 100
  stamina = 100
  damage = 0
  jumps = 0
  floor = 0
  airTime = 0
  boost = 0
  roll = 0
  cooldown = 0
  immune = 0
  stun = 0
  flash = 0
  charge = 0
  guard = 0
  combo = 0
  chain = 0
  attack = 0
  duration = 0
  power = 0
  strike = false
  queue = 0
  item = 0
  ammo = 0
  lives = 1
  wins = 0
  streak = 0
  kills = 0
  dead = false
  respawn = 0
  last = -1
  credit = 0
  decision = 0
  ai: Command = {}
  defense = 0
  constructor(
    public id: number,
    public level: number,
    public bot: boolean,
  ) {}
  get factor() {
    return 1 + Math.min(this.damage, 140) / 70
  }
  get vulnerable() {
    return !this.dead && this.roll <= 0.14 && this.immune <= 0
  }
  get guarding() {
    return this.guard > 0
  }
  get perfect() {
    return this.guard > 0 && this.guard <= (this.item === 4 ? 0.24 : 0.145)
  }
}

export class Game {
  players: Fighter[] = []
  drops: Drop[] = []
  shots: Shot[] = []
  events: Event[] = []
  feed: { text: string; time: number }[] = []
  posts: Point[] = []
  pads: Point[] = []
  platforms = [field]
  covers: Point[] = []
  crates: Crate[] = []
  hazards: Hazard[] = []
  hazardTime = 0.9
  cycle = 0
  crateTime = 10
  build: number[] = []
  cards: number[] = []
  stars: boolean[] = []
  pendingWave = false
  get index() {
    return this.cfg.mission ?? 0
  }
  get mission() {
    return this.cfg.mode === campaign ? missions[this.index] : undefined
  }
  t = 0
  stop = 0
  slow = 0
  ko = 0
  victim = -1
  winner = -1
  round = 1
  wave = 1
  points = 0
  dropTime = 1.9
  over = false
  result = false
  best: Scores
  constructor(
    public cfg: Settings,
    private store?: Save,
    private random = Math.random,
    public progress = new Progress(store),
    build: number[] = [],
  ) {
    this.build = [...build]
    this.best = records(store)
    this.begin()
  }
  get humanCount() {
    return this.cfg.mode === 0 && this.cfg.local ? 2 : 1
  }
  begin() {
    if (this.mission) this.cfg.map = this.mission.map
    this.cards = []
    this.stars = []
    this.pendingWave = false
    this.cycle = 0
    this.hazards = []
    this.hazardTime = 0.9
    this.crateTime = this.cfg.map === 2 ? 5 : 10
    this.covers =
      this.cfg.map === 2
        ? [
            { x: -4.3, z: -2.2 },
            { x: 4.3, z: 2.2 },
          ]
        : []
    this.crates = [
      { x: -2.75, z: 3.28, item: 6 },
      { x: 3.1, z: -3.35, item: 5 },
    ]
    if (this.cfg.map === 2) this.crates[0].x = -5.9
    if (!this.cfg.map && !this.mission) this.crates[0].x = -1.42
    this.feed = []
    this.shots = []
    this.drops = []
    this.events = []
    this.t = 0
    this.stop = this.slow = this.ko = 0
    this.winner = this.victim = -1
    this.result = false
    this.dropTime = this.mission && this.index === 1 ? 0.6 : 1.9
    this.posts = this.cfg.map === 0 ? corners(4.95, 2.65) : []
    this.pads = pads(this.cfg.map)

    const count = this.mission
      ? 1
      : this.cfg.mode === 1
        ? 4
        : this.cfg.mode === 2
          ? Math.min(4, 2 + Math.floor((this.wave - 1) / 3))
          : 2
    this.players = Array.from({ length: count }, (_, id) => {
      const level = this.cfg.mode === 2 ? Math.min(2, Math.floor((this.wave - 1) / 2)) : this.cfg.level
      const a = new Fighter(id, level, id >= this.humanCount)
      a.wins = this.players[id]?.wins ?? 0
      a.lives = this.cfg.mode === 1 ? 3 : 1
      this.spawn(a, this.mission ? 2 : count)
      if (this.mission) {
        a.perks = this.build
        a.maxHp = a.hp = this.build.includes(6) ? 125 : 100
      }
      return a
    })
    if (this.mission) this.reinforce()
  }
  private reinforce() {
    const wave = this.mission!.waves[this.wave - 1]
    const hero = this.players[0]
    this.shots = []
    this.players = [
      hero,
      ...wave.map((enemy, i) => {
        const a = new Fighter(i + 1, enemy.level, true)
        a.name = enemy.name
        a.scale = enemy.scale ?? 1
        a.pace = enemy.speed ?? 1
        a.hp = a.maxHp = enemy.hp
        a.item = enemy.item
        a.ammo = stock[a.item]
        a.shield = a.maxShield = enemy.shield ?? 0
        a.x = (hero.x <= 0 ? 1 : -1) * (wave.length === 1 ? 3.15 : 3.75 - i * 1.4)
        a.z = wave.length === 1 ? 0 : [0.6, -1.4, 2][i]
        a.face = toward(a, hero)
        a.decision = 0.25 + i * 0.23
        return a
      }),
    ]
    this.pendingWave = false
    if (this.wave > 1) this.announce('增援 · 第 ' + this.wave + ' 波')
  }
  choose(index: number) {
    const choice = this.cards[index]
    if (!this.mission || choice === undefined || !this.result || this.over) return false
    this.build.push(choice)
    this.cfg.mission = this.index + 1
    this.wave = 1
    this.begin()
    return true
  }
  private spawn(a: Fighter, count: number) {
    a.x = (a.id % 2 ? 1 : -1) * (count === 2 ? 3.15 : a.id < 2 ? 4.42 : 1.61)
    a.z = count === 2 ? 0 : a.id < 2 ? 1.02 : -1.64
    a.face = toward(a, { x: 0, z: 0 })
    if (a.bot && this.cfg.mode === 2) a.hp += Math.min(80, (this.wave - 1) * 6)
    a.maxHp = a.hp
  }
  next() {
    if (!this.result || this.over || this.mission) return
    if (this.cfg.mode === 0) this.round++
    else this.wave++
    this.begin()
  }
  emit(type: Effect, a: Fighter, at: Point = a, y = a.y + 1.25) {
    this.events.push({ type, id: a.id, x: at.x, z: at.z, y, dir: { ...a.face } })
  }
  private announce(text: string) {
    this.feed.unshift({ text, time: 3 })
    this.feed.length = Math.min(3, this.feed.length)
  }
  private finish(id: number) {
    this.winner = id
    if (this.cfg.mode === 0) this.over = ++this.players[id].wins >= 3
    else if (this.cfg.mode === 1) this.over = true
    else if (this.mission) {
      this.over = id !== 0 || this.index === missions.length - 1
      const hero = this.players[0]
      this.stars = score(!id, hero.hp, hero.maxHp, this.t, this.mission.limit)
      this.progress.record(this.index, this.stars)
      if (!this.over) this.cards = drawCards(this.build, this.random)
    } else {
      this.over = id !== 0
      const won = this.wave - (this.over ? 1 : 0)
      if (!this.over) this.points += 500 + this.wave * 100 + Math.ceil(this.players[0].hp) * 2
      this.best = records(this.store, {
        wave: Math.max(won, this.best.wave),
        points: Math.max(this.points, this.best.points),
      })
    }
  }
  private knockout(a: Fighter) {
    if (a.dead || this.winner >= 0) return
    a.dead = true
    this.hazards = this.hazards.filter((h) => h.owner !== a.id)
    a.lives--
    a.streak = 0
    const b = this.players[a.last]
    if (b && a.credit > 0) {
      b.streak++
      b.kills++
      if (this.cfg.mode === 2 && b.id === 0) this.points += 100
      if (b.streak >= 2) this.emit('streak', b)
      this.announce(
        (b.name || names[b.id]) +
          ' 击倒 ' +
          (a.name || names[a.id]) +
          (b.streak >= 2 ? ' · ' + b.streak + ' 连杀' : ''),
      )
    } else this.announce((a.name || names[a.id]) + ' 倒下了')
    this.victim = a.id
    this.emit('ko', a, a, Math.max(a.y + 1, 0))
    const left = this.players.filter((p) => p.lives > 0)
    if (this.cfg.mode === 2 || this.mission) {
      if (a.id === 0) this.finish(left[0]?.id ?? 1)
      else if (left.length === 1) {
        if (this.mission && this.wave < this.mission.waves.length) this.pendingWave = true
        else this.finish(0)
      }
    } else if (left.length === 1) this.finish(left[0].id)
    if (a.lives > 0) a.respawn = 1.6
    this.ko = this.winner >= 0 ? 1.1 : 0.42
  }
  private use(a: Fighter) {
    if (a.maxShield) return
    if (a.item && --a.ammo <= 0) {
      a.item = 0
      this.emit('break', a)
    }
  }
  private pickup(a: Fighter, requested: boolean) {
    if (a.item && requested && !a.attack && !a.charge) {
      this.drops.push({
        x: a.x,
        z: a.z,
        y: a.y,
        item: a.item,
        ammo: a.ammo,
        owner: a.id,
        delay: 0,
        lock: 1.2,
      })
      a.item = a.ammo = 0
      return
    }
    if (a.attack > 0 || a.charge > 0) return
    const i = this.drops.findIndex(
      (p) =>
        (!a.item || p.item > 4) &&
        p.delay <= 0 &&
        (p.lock <= 0 || p.owner !== a.id) &&
        dist(p, a) < (requested ? 2 : 1.12) &&
        Math.abs(a.y - p.y) < 1.2,
    )
    if (i === -1) return
    const [d] = this.drops.splice(i, 1)
    if (d.item > 4) {
      if (d.item === 5) a.hp = Math.min(a.maxHp, a.hp + 32)
      if (d.item === 6) a.gain(54)
      if (d.item === 7) a.frenzy = 7
      this.announce((a.name || names[a.id]) + ' · ' + supply[d.item])
    } else {
      a.item = d.item
      a.ammo = d.ammo + (d.owner < 0 && a.perks.includes(7) ? Math.ceil(d.ammo / 2) : 0)
    }
    this.emit('pick', a)
  }
  private startAttack(a: Fighter, power: number) {
    const heavy = power > 0
    if (a.stamina < (heavy ? 20 : 7)) return
    a.stamina -= heavy ? 20 : 7
    a.power = power
    a.strike = false
    a.combo = heavy ? 0 : a.chain > 0 ? (a.combo % 3) + 1 : 1
    a.duration =
      (heavy ? 0.56 : a.combo === 3 ? 0.43 : 0.31) * (a.item === 2 ? 1.32 : a.item === 1 ? 0.82 : 1)
    if (a.item && a.perks.includes(7)) a.duration *= 0.8
    a.gain(5)
    a.attack = a.duration
    a.chain = 0.84
    a.guard = a.queue = 0
    this.emit(heavy ? 'smash' : 'slash', a)
  }
  opponents(a: Fighter) {
    return this.players.filter((b) => a !== b && !b.dead && (this.cfg.mode < 2 || !a.bot || !b.bot))
  }
  private hit(a: Fighter, b: Fighter, power: number, item: number, dir: Point) {
    if (!b.vulnerable) return
    if (b.perfect) {
      b.gain(25)
      a.stun = 0.52
      a.launched = true
      a.vx = -dir.x * 9
      a.vz = -dir.z * 9
      a.attack = a.charge = a.guard = 0
      b.immune = 0.24
      b.stamina = 100
      this.stop = 0.06
      this.slow = 0.33
      this.emit('parry', b)
      if (b.item === 4) this.use(b)
      return
    }
    let amount = power ? 16 + power * 12 : a.combo === 3 ? 13 : 8
    if (item === 2) amount += 6
    if (item === 1) amount += 2
    if (item === 3) amount = 11
    if (a.bot && this.cfg.mode === 2) amount *= 1 + Math.min(0.7, (this.wave - 1) * 0.055)
    let force =
      (power ? 8 + power * 6 : a.combo === 3 ? 7 : 3.1) + (item === 2 ? 3 : item === 4 && power ? 5 : 0)
    if (b.guarding) {
      b.gain(10)
      const shield = b.item === 4
      b.stamina = Math.max(0, b.stamina - (shield ? 6 : item === 2 && power ? 110 : power ? 42 : 16))
      if (shield) this.use(b)
      if (b.stamina > 0) {
        b.vx = dir.x * force * (shield ? 0.08 : 0.25)
        b.vz = dir.z * force * (shield ? 0.08 : 0.25)
        this.emit('block', b)
        this.stop = 0.032
        return
      }
      this.emit('break', b)
    }
    if (a.perks.includes(3) && this.random() < 0.25) {
      amount *= 1.8
      this.emit('critical', b)
    }
    if (a.frenzy) amount *= 1.5
    if (a.phase === 2) amount *= 1.18
    a.gain(12)
    if (a.perks.includes(2)) {
      b.burn = 2
      b.burnSource = a.id
    }
    this.impact(b, amount, dir, force, a, power ? 5.4 : a.combo === 3 ? 2.9 : 0, power ? 0.38 : 0.2)
    this.stop = power ? 0.09 : 0.047
  }
  private impact(
    b: Fighter,
    amount: number,
    dir: Point,
    force: number,
    a?: Fighter,
    lift = 0,
    stun = 0.26,
    shieldDamage = amount,
  ) {
    if (b.dead || this.winner >= 0) return
    const armored = b.shield > 0
    b.shield = Math.max(0, b.shield - shieldDamage)
    const broken = armored && !b.shield
    if (armored) amount *= 0.48
    if (a) {
      b.last = a.id
      b.credit = 5
      if (a.perks.includes(0) && !a.dead) a.hp = Math.min(a.maxHp, a.hp + Math.min(b.hp, amount) * 0.15)
    }
    b.hp = Math.max(0, b.hp - amount)
    b.damage += amount
    b.flash = 0.105
    b.gain(7 + amount * 0.46)
    this.emit('hit', b)
    if (broken) {
      this.hazards = this.hazards.filter((h) => h.owner !== b.id)
      b.casting = false
      b.skillTime = 3
      this.emit('break', b)
      this.announce(b.name + ' · 破盾')
      stun = 1.55
    }
    if (!b.shield || !b.casting) {
      const push = Math.min(48, force * b.factor) * (b.shield ? 0.32 : 1)
      b.stun = Math.max(b.stun, b.shield ? 0.08 : stun)
      b.attack = b.charge = b.guard = b.queue = 0
      b.vx = dir.x * push
      b.vz = dir.z * push
      b.launched = push >= 6
      if (lift && !b.shield) {
        b.vy = lift
        b.floor = -1
      }
    }
    if (!b.hp) this.knockout(b)
  }
  private blast(a: Fighter, ultimate: boolean) {
    const enhanced = a.perks.includes(5)
    const radius = ultimate ? 6.2 : 2.6
    if (ultimate) {
      a.rage = 0
      a.immune = 0.82
      a.attack = a.charge = a.queue = a.guard = 0
      this.slow = 0.34
      this.stop = 0.075
    }
    this.emit(ultimate ? 'ultimate' : 'quake', a, a, a.y + 0.36)
    for (const b of this.opponents(a)) {
      if (dist(a, b) > radius || !b.vulnerable) continue
      this.impact(
        b,
        ultimate ? (enhanced ? 56 : 40) : 10,
        toward(a, b),
        ultimate ? 32 : 10,
        a,
        4.4,
        0.55,
        ultimate ? 80 : 12,
      )
    }
  }
  private breakCrates(a: Fighter, test: (p: Point) => boolean) {
    this.crates = this.crates.filter((p) => {
      if (!test(p)) return true
      this.emit('wood', a, p, 0.55)
      this.drops.push({ ...p, y: 0, delay: 0, owner: -1, lock: 0, ammo: stock[p.item] ?? 0 })
      return false
    })
  }
  private strike(a: Fighter) {
    a.strike = true
    const { item, power } = a
    this.use(a)
    if (item === 3) {
      this.shots.push({
        id: a.id,
        x: a.x,
        y: a.y + 1.2,
        z: a.z,
        dir: { ...a.face },
        time: 0,
        back: false,
        hits: new Set(),
      })
      this.emit('throw', a)
      return
    }
    const quake = item === 2 && power > 0,
      pulse = item === 4 && power > 0
    const reach = quake
      ? 3.9
      : pulse
        ? 4.8
        : (item === 1 ? 3.45 : item === 2 ? 2.9 : 2.05) + (power ? 0.5 : 0)
    if (hasLunge(a)) {
      a.vx = a.face.x * 3
      a.vz = a.face.z * 3
    }
    if (quake || pulse) this.emit(quake ? 'quake' : 'pulse', a, a, a.y + 0.15)
    const inRange = (b: Point) => {
      const u = toward(a, b)
      return dist(a, b) < reach && (quake || u.x * a.face.x + u.z * a.face.z > (item === 1 ? -0.2 : 0.23))
    }
    if (a.y < 2) this.breakCrates(a, (p) => dist(p, a) < reach)
    if (power && a.y < 3)
      this.posts = this.posts.filter((p) => {
        if (!inRange(p)) return true
        this.emit('wood', a, p, 1.6)
        return false
      })
    for (const b of this.opponents(a)) {
      if (Math.abs(b.y - a.y) > 1.85 || !inRange(b)) continue
      this.hit(a, b, power, item, toward(a, b))
      if (a.stun > 0) break
    }
  }
  private fly(dt: number) {
    this.shots = this.shots.filter((s) => {
      const a = this.players[s.id]
      s.time += dt
      if (!s.back && s.time > 0.51) {
        s.back = true
        s.hits.clear()
      }
      if (s.back) {
        s.dir = toward(s, a)
        s.y += (a.y + 1.2 - s.y) * dt * 7
        if (dist(s, a) < 0.35) return false
      }
      const v = dt * (s.back ? 21 : 16)
      s.x += s.dir.x * v
      s.z += s.dir.z * v
      if (s.y < 2) this.breakCrates(a, (p) => dist(p, s) < 0.85)
      for (const b of this.opponents(a))
        if (b.vulnerable && !s.hits.has(b.id) && dist(s, b) < 0.86 && Math.abs(b.y + 1.2 - s.y) < 1.55) {
          s.hits.add(b.id)
          this.hit(a, b, 0, 3, s.dir)
        }
      return s.time < 2 && !a.dead
    })
  }
  private move(a: Fighter, c: Command, dt: number) {
    for (const k of [
      'roll',
      'frenzy',
      'cooldown',
      'stun',
      'flash',
      'chain',
      'immune',
      'queue',
      'boost',
      'credit',
      'defense',
    ] as const)
      a[k] = Math.max(0, a[k] - dt)
    const input = { x: c.x ?? 0, z: c.z ?? 0 },
      motion = toward({ x: 0, z: 0 }, input)
    const target = this.opponents(a).sort((b, d) => dist(b, a) - dist(d, a))[0]
    // 满怒也能打断自身受击硬直，给被多人围攻的玩家一次反打机会。
    if (c.ultimate && a.rage >= 100 && !a.roll && !a.casting) {
      a.stun = 0
      a.launched = false
      a.vx = a.vz = 0
      this.blast(a, true)
      c = {}
    }
    if (c.light) a.queue = 0.135
    if (a.stun > 0 && a.floor < 0 && c.jump && a.stamina >= 18) {
      a.stun = 0
      a.launched = false
      a.vx *= 0.37
      a.vz *= 0.37
      a.stamina -= 18
      a.vy = 3.8
      a.immune = 0.14
      this.emit('recover', a)
    } else if (a.stun <= 0 && a.attack <= 0 && a.roll <= 0 && !a.casting) {
      if (
        target &&
        (dist(a, target) < 3.9 ||
          (!motion.x && !motion.z) ||
          c.heavy ||
          c.light ||
          a.charge > 0 ||
          a.item === 3)
      )
        a.face = toward(a, target)
      else if (motion.x || motion.z) a.face = motion
      if (c.roll && a.cooldown <= 0 && a.stamina >= 22) {
        const dir = motion.x || motion.z ? motion : a.face
        a.launched = false
        a.roll = 0.39
        a.cooldown = a.perks.includes(10) ? 0.72 : 1.12
        if (a.perks.includes(4)) this.blast(a, false)
        a.stamina -= 22
        a.vx = dir.x * 12
        a.vz = dir.z * 12
        a.charge = a.guard = 0
        this.emit('dodge', a)
      } else {
        if (c.jump && a.jumps < 2) {
          a.jumps++
          a.vy = a.jumps === 1 ? 9 : 8
          a.floor = -1
          a.airTime = 0
          this.emit('jump', a, a, a.y)
        }
        a.guard = c.block && a.stamina > 0 && !a.charge ? a.guard + dt : 0
        if (!a.guard) {
          if (c.heavy && a.stamina >= 20) a.charge = Math.min(0.93, a.charge + dt)
          if ((a.charge && (!c.heavy || c.release || a.charge >= 0.93)) || (c.release && a.charge === 0)) {
            this.startAttack(a, 0.25 + (0.75 * a.charge) / 0.93)
            a.charge = 0
          } else if (a.queue && !a.charge) this.startAttack(a, 0)
        }
      }
    }
    if (a.attack > 0) {
      a.attack = Math.max(0, a.attack - dt)
      if (!a.strike && a.attack <= a.duration * (a.power ? 0.53 : 0.64)) this.strike(a)
    }
    if (!a.attack && !a.charge && !a.roll && !a.stun)
      a.stamina = Math.min(100, a.stamina + dt * (a.guard ? 4 : 23) * (a.perks.includes(9) ? 2 : 1))
    const speed =
      (a.boost > 0 ? 9 : 5.9) *
      a.pace *
      (a.perks.includes(8) ? 1.2 : 1) *
      (a.bot && a.level === 0 ? 0.64 : 1) *
      (a.stun || a.roll ? 0 : a.guard || a.charge ? 0.34 : a.attack ? 0.58 : 1)
    a.speed = Math.hypot(motion.x, motion.z) * speed
    a.stride += dt * a.speed * 2.35
    a.x += (motion.x * speed + a.vx) * dt
    a.z += (motion.z * speed + a.vz) * dt
    const damping = Math.exp(-dt * (a.roll ? 1.9 : a.floor < 0 ? 3.25 : 7.6))
    a.vx *= damping
    a.vz *= damping
    if (Math.hypot(a.vx, a.vz) < 5.5) a.launched = false
    for (const b of this.players) {
      if (b === a || b.dead || a.roll > 0.14 || b.roll > 0.14 || Math.abs(b.y - a.y) > 2.25) continue
      const d = dist(b, a),
        limit = 0.44 * (a.scale + b.scale)
      if (d < limit) {
        const u = d ? toward(b, a) : { x: 1, z: 0 }
        a.x += (limit - d) * u.x
        a.z += (limit - d) * u.z
      }
    }
    for (const p of this.posts) this.obstacle(a, p, 0, 0.36)
    for (const p of this.covers) this.obstacle(a, p, 0.72, 0.31)
    for (const p of this.crates) this.obstacle(a, p, 0.12, 0.5)
    for (const axis of ['x', 'z'] as const) {
      const limit = (axis === 'x' ? field.w : field.d) / 2 - 0.48 * a.scale
      if (Math.abs(a[axis]) > limit) {
        a[axis] = Math.sign(a[axis]) * limit
        this.wall(a, axis === 'x' ? { x: -Math.sign(a.x), z: 0 } : { x: 0, z: -Math.sign(a.z) })
      }
    }
    a.vy -= 23 * dt
    a.y = Math.max(0, a.y + a.vy * dt)
    a.airTime += dt
    if (!a.y) {
      a.floor = 0
      a.vy = a.jumps = a.airTime = 0
      if (this.pads.some((p) => dist(a, p) < 0.97)) {
        a.vy = 12.9
        a.jumps = 1
        a.floor = -1
        this.emit('spring', a, a, 0)
      }
      if (this.cfg.map === 2 && belts.some((p) => Math.abs(a.x - p.x) < 1.75 && Math.abs(a.z - p.z) < 0.58))
        a.boost = 1.1
    }
    if (a.hp <= 0) this.knockout(a)
  }
  private obstacle(a: Fighter, p: Point, span: number, radius: number) {
    const nearest = { x: clamp(a.x, p.x - span, p.x + span), z: p.z }
    const d = dist(a, nearest),
      limit = 0.45 * a.scale + radius
    if (d >= limit) return
    const normal = d ? toward(nearest, a) : { x: 0, z: 1 }
    a.x += normal.x * (limit - d)
    a.z += normal.z * (limit - d)
    this.wall(a, normal)
  }
  // 只反射法线方向的速度。一次击飞只结算一次撞墙伤害。
  private wall(a: Fighter, n: Point) {
    const speed = -(a.vx * n.x + a.vz * n.z)
    if (speed <= 0) return
    const bounce = a.launched && speed >= 5.5 && !a.dead
    const impulse = speed + (bounce ? Math.min(15, speed * 0.62) : 0)
    a.vx += n.x * impulse
    a.vz += n.z * impulse
    if (!bounce) return
    const extra = a.credit > 0 && this.players[a.last]?.perks.includes(1)
    const damage = extra ? 16 : 8
    a.launched = false
    a.stun = Math.max(a.stun, extra ? 0.86 : 0.56)
    a.hp = Math.max(0, a.hp - damage)
    a.damage += damage
    a.gain(8)
    a.flash = 0.09
    this.stop = 0.075
    this.emit('wall', a, { x: a.x - n.x * 0.5, z: a.z - n.z * 0.5 })
    this.announce('壁咚！ −' + damage)
    if (!a.hp) this.knockout(a)
  }
  private warn(
    kind: Hazard['kind'],
    p: Point,
    radius: number,
    duration: number,
    owner = -1,
    dir = { x: 1, z: 0 },
  ) {
    this.hazards.push({ kind, x: p.x, z: p.z, radius, left: duration, duration, owner, dir })
  }
  private mechanics(dt: number) {
    if ((this.hazardTime -= dt) <= 0) {
      if (this.cfg.map === 1) {
        this.warn('fire', vents[this.cycle % 3], 1.72, 1.55)
        if (this.cycle % 3 === 0) this.warn('fire', vents[1], 1.72, 1.55)
      } else if (this.cfg.map === 3) {
        const targets = this.players.filter((a) => !a.dead)
        if (targets.length) this.warn('bolt', targets[this.cycle % targets.length], 2, 1.35)
      }
      this.cycle++
      this.hazardTime = this.mission && this.index === 4 ? 2.7 : 4.4
    }
    for (const a of this.players) {
      if (a.dead) continue
      if (a.burn > 0) {
        const amount = Math.min(dt, a.burn) * 5
        a.burn = Math.max(0, a.burn - dt)
        a.hp = Math.max(0, a.hp - amount)
        if (!a.hp) {
          a.last = a.burnSource
          a.credit = 1
          this.knockout(a)
          return
        }
      }
      if (!a.maxShield) continue
      if (this.index === 9 && a.phase === 1 && a.hp <= a.maxHp * 0.5) {
        a.phase = 2
        a.pace = 1.3
        a.shield = a.maxShield
        this.emit('rage', a)
        this.announce('墨渊 · 狂暴二阶段')
      }
      if (a.casting || (a.skillTime -= dt) > 0 || a.stun || a.roll || a.attack || a.charge) continue
      const hero = this.players[0]
      a.casting = true
      a.guard = a.queue = 0
      a.face = toward(a, hero)
      a.ai = {}
      if (this.index === 9) {
        if (a.skills++ % 2 === 0) this.warn('dash', hero, 2.4, a.phase === 2 ? 0.58 : 0.86, a.id, a.face)
        else this.warn('cut', a, 6, a.phase === 2 ? 0.74 : 1.1, a.id, a.face)
      } else this.warn('slam', a, a.item === 3 ? 3.4 : 4.5, 1.14, a.id)
    }
    for (const h of [...this.hazards]) {
      if ((h.left -= dt) > 0 || !this.hazards.includes(h)) continue
      this.hazards.splice(this.hazards.indexOf(h), 1)
      const a = this.players[h.owner]
      if (a) {
        a.casting = false
        a.skillTime = a.phase === 2 ? 1.45 : 2.4
        if (h.kind === 'dash') {
          const d = toward(a, h)
          a.vx = d.x * Math.min(58, dist(a, h) * 7.25)
          a.vz = d.z * Math.min(58, dist(a, h) * 7.25)
          a.stun = 0.24
        }
      }
      this.emit(
        h.kind === 'slam' ? 'quake' : h.kind === 'cut' ? 'pulse' : h.kind,
        a ?? this.players[0],
        h,
        0.15,
      )
      for (const b of a ? this.opponents(a) : this.players) {
        if (!b.vulnerable || dist(h, b) > h.radius || b.y > 1.6) continue
        const n = dist(h, b) > 0.01 ? toward(h, b) : h.dir
        if (h.kind === 'cut' && n.x * h.dir.x + n.z * h.dir.z < 0) continue
        this.impact(
          b,
          a ? (a.phase === 2 ? 25 : 20) : h.kind === 'bolt' ? 15 : 12,
          n,
          a ? 13 : 6,
          a,
          a ? 4 : 2,
        )
        if (this.winner >= 0) return
      }
    }
  }
  step(commands: Command[], dt = tick) {
    if (this.result) return 0
    if (this.stop > 0) {
      this.stop -= dt
      return 0
    }
    if (this.ko > 0) {
      this.ko = Math.max(0, this.ko - dt)
      if (!this.ko && this.winner >= 0) this.result = true
      if (!this.ko && this.pendingWave) {
        this.wave++
        this.reinforce()
      }
      return dt * 0.2
    }
    if (this.slow > 0) {
      this.slow -= dt
      dt *= 0.36
    }
    this.t += dt
    this.mechanics(dt)
    if (this.ko) return dt
    if ((this.crateTime -= dt) <= 0) {
      this.crateTime = this.cfg.map === 2 ? 5 : 10
      const slot = corners(2.4, 3.6).find((p) =>
        [...this.crates, ...this.players, ...this.covers].every((b) => dist(p, b) > 1.75),
      )
      if (slot && this.crates.length < 3)
        this.crates.push({ ...slot, item: [5, 6, 7, 1, 2][Math.floor(this.random() * 5)] })
    }
    this.dropTime -= dt
    if (this.dropTime <= 0) {
      this.dropTime = this.cfg.map === 2 ? 3.8 : this.mission && this.index === 1 ? 4.8 : 8
      const item = 1 + Math.floor(this.random() * 4)
      if (this.drops.length >= 4) this.drops.shift()
      this.drops.push({
        x: this.t < 3 ? 0 : (this.random() - 0.5) * 10,
        z: this.t < 3 ? 0 : (this.random() - 0.5) * 3,
        y: 0,
        item,
        ammo: stock[item],
        delay: 1.28,
        owner: -1,
        lock: 0,
      })
    }
    for (const p of this.drops) {
      p.delay -= dt
      p.lock -= dt
      p.y = this.platforms.find((s) => contains(s, p))?.y ?? 0
    }
    this.feed = this.feed.filter((f) => (f.time -= dt) > 0)
    this.fly(dt)
    if (this.winner >= 0) return dt
    for (const a of this.players) {
      if (a.dead) {
        if (a.lives > 0 && (a.respawn -= dt) <= 0) {
          const fresh = new Fighter(a.id, a.level, a.bot)
          this.spawn(fresh, this.players.length)
          fresh.immune = 1.25
          fresh.kills = a.kills
          fresh.lives = a.lives
          this.players[a.id] = fresh
        }
        continue
      }
      let c = commands[a.id] ?? {}
      if (a.casting) c = {}
      else if (a.bot) {
        if ((a.decision -= dt) <= 0) {
          a.ai = decide(this, a)
          a.decision = [0.27, 0.14, 0.075][a.level]
          if (a.ai.roll || a.ai.block) a.defense = this.mission && a.level === 1 ? 1.55 : 0.85
        }
        c = a.ai
        a.ai = { ...c, roll: false, jump: false, light: false, release: false, ultimate: false }
      }
      this.pickup(a, !!c.pick)
      this.move(a, c, dt)
      if (this.winner >= 0) break
    }
    return dt
  }
}

function hasLunge(a: Fighter) {
  return a.combo === 3 || a.power > 0
}

export function decide(g: Game, a: Fighter): Command {
  const b = g.opponents(a).sort((p, q) => dist(a, p) - dist(a, q))[0]
  if (!b) return {}
  const advanced = a.level >= 1,
    master = a.level === 2,
    range = dist(a, b)
  const center = { x: 0, z: 0 },
    main = g.platforms[0]
  if (a.rage >= 100 && range < 5 && !a.maxShield && !g.mission) return { ultimate: true }
  if (a.item === 4 && range < 3.5 && a.defense <= 0) return { block: true }
  if (advanced && !contains(main, a, 0.45)) {
    const safe = toward(a, center)
    return { ...safe, jump: false }
  }
  if (advanced && ((b.attack > 0 && !b.strike) || b.charge > 0.25) && range < 3.35 && a.defense <= 0) {
    if (master && a.cooldown <= 0 && a.stamina > 24 && contains(main, a, 1.4))
      return { ...toward(a, b), roll: true }
    return { block: true }
  }
  if (a.charge) return { heavy: a.charge < (master ? 0.48 : 0.2) && range < 2.8 }
  const loot = g.drops
    .filter((p) => p.delay < 0.45 && contains(main, p, 0.55))
    .sort((p, q) => dist(a, p) - dist(a, q))[0]
  if (advanced && !a.item && loot && dist(a, loot) < range + 2 && range > 1.7) return toward(a, loot)
  if (master && range > 6) {
    const pad = g.pads.find((p) => dist(a, p) < 2.1)
    if (pad && a.floor === 0) return toward(a, pad)
  }
  // 镖师等上一发折返后再进攻，避免数枚回旋镖交叠造成持续硬直。
  if (g.mission && a.item === 3 && g.shots.some((s) => s.id === a.id)) return range < 2.5 ? toward(b, a) : {}
  if ((master || g.mission) && a.item === 3 && range < 7.6)
    return { ...(range < 3 ? toward(b, a) : {}), light: true }
  const reach = a.item === 1 ? 3 : a.item === 3 ? 6 : 1.88
  if (range < reach && Math.abs(a.y - b.y) < 1.7) {
    if (a.attack > 0) return {}
    if (a.level === 0 && Math.sin(g.t * 5) < -0.25) return {}
    if ((master && !contains(main, b, 2)) || a.item === 2 || Math.cos(g.t * 2 + a.id) > 0.68)
      return { heavy: true }
    return { light: true }
  }
  const goal = master && range > 3 && contains(main, b, 1.6) ? { x: b.x * 0.74, z: b.z * 0.74 } : b
  const direction = toward(a, goal)
  for (const p of [...g.posts, ...g.covers, ...g.crates]) {
    const rel = toward(a, p)
    if (dist(a, p) < 1.72 && rel.x * direction.x + rel.z * direction.z > 0.56) {
      if (g.crates.includes(p as Crate)) return { light: true }
      const side = rel.x * direction.z - rel.z * direction.x < 0 ? -1 : 1
      return { x: -side * rel.z, z: side * rel.x }
    }
  }
  return { ...direction, jump: advanced && b.y - a.y > 0.85 && a.floor >= 0 }
}
