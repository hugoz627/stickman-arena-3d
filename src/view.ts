import * as T from 'three'
import { Actor, weapon } from './actor'
import { Stage } from './stage'
import { Game, colors, contains, dist, type Event } from './game'
import { group, pi, box, cyl, flat, ring, clear, glow } from './art'
import { sky } from './sky'

type Effect = {
  obj: T.Object3D
  life: number
  max: number
  velocity?: T.Vector3
  kind: 'spark' | 'ring' | 'ghost' | 'line' | 'trail' | 'blade'
}
type Pickup = { obj: T.Group; model: T.Group; beam: T.Mesh; halo: T.Sprite }
export class View {
  scene = new T.Scene()
  world = group(this.scene)
  camera = new T.PerspectiveCamera(38, 1, 0.12, 125)
  renderer: T.WebGLRenderer
  actors: Actor[] = []
  roster = group(this.world)
  stage!: Stage
  background!: T.Texture
  focus = new T.Vector3()
  distance = 0
  time = 0
  shake = 0
  title = true
  effects: Effect[] = []
  pickups = new Map<object, Pickup>()
  shots = new Map<object, T.Group>()
  lastTips: (T.Vector3 | undefined)[] = []
  intro!: T.Group
  constructor(canvas: HTMLCanvasElement) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const sun = new T.DirectionalLight('#ffeedb', 2.28)
    sun.position.set(-5, 12, 7)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(1024)
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, far: 42 })
    sun.shadow.bias = -0.00032
    sun.shadow.normalBias = 0.026
    const rim = new T.DirectionalLight('#ffdfbc', 3.15)
    rim.position.set(2, 5, -9)
    this.scene.add(new T.HemisphereLight('#fffaff', '#ccb5e2', 1.72), sun, rim)
    this.resize()
  }
  resize() {
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.camera.aspect = innerWidth / innerHeight
    this.distance = 0
  }
  refreshActors(g: Game) {
    clear(this.roster)
    this.lastTips = []
    this.actors = g.players.map((a) => new Actor(this.roster, a.id))
  }
  reset(g: Game, title = false) {
    clear(this.world)
    this.effects = []
    this.pickups.clear()
    this.shots.clear()
    this.lastTips = []
    this.time = this.shake = this.distance = 0
    this.title = title
    this.background?.dispose()
    this.scene.background = this.background = sky(title ? 0 : g.cfg.map, title)
    this.stage = new Stage(this.world, g, title)
    this.roster = group(this.world)
    this.refreshActors(g)
    if (title) {
      this.intro = group(this.world)
      glow(this.intro, '#ff941c', 2.74)
      glow(this.intro, '#fffddd', 1.13)
      for (let i = 0; i < 48; i++) {
        const ray = group(this.intro)
        ray.rotation.z = i * 2.39996
        const len = 0.11 + (i % 7) ** 2 * 0.016
        box(
          ray,
          flat(i % 3 ? '#ffdf52' : '#fffced'),
          len,
          0.009 + (i % 4) * 0.005,
          0.01,
          len * 0.83 + (i % 8) * 0.079,
        )
      }
    }
  }
  private burst(e: Event) {
    if (['slash', 'smash', 'throw', 'dodge'].includes(e.type)) return
    const wood = e.type === 'wood',
      big = [
        'quake',
        'fire',
        'bolt',
        'wall',
        'rage',
        'dash',
        'ultimate',
        'critical',
        'parry',
        'ko',
        'streak',
      ].includes(e.type)
    const strong = big || wood || e.type === 'hit'
    const color = wood
      ? '#ec9442'
      : ['critical', 'wall', 'fire', 'ultimate', 'parry'].includes(e.type)
        ? '#ffcb14'
        : e.type === 'hit'
          ? '#ffb434'
          : colors[e.id]
    if (strong) this.shake = Math.max(this.shake, big ? 0.21 : 0.104)
    const y = e.type === 'ko' ? Math.max(1, e.y) : e.y
    if (e.type === 'hit' || e.type === 'parry') {
      const obj = group(this.world, e.x, y, e.z + 0.29)
      glow(obj, '#ff9a12', 2.26)
      glow(obj, '#fff7cb', 0.96)
      this.effects.push({ obj, max: 0.22, life: 0.22, kind: 'ghost' })
    }
    if (e.type === 'wall') {
      const smoke = group(this.world, e.x, Math.max(0.4, y - 0.68), e.z)
      for (let i = 0; i < 8; i++) {
        const puff = cyl(
          smoke,
          flat('#ead5be', 0.33),
          0.34,
          0.54,
          0.54 * Math.sin(i * 2.4),
          i * 0.16 - 0.35,
          0.52 * Math.cos(i * 2.4),
          0.2,
          6,
        )
        puff.rotation.z = i
      }
      this.effects.push({ obj: smoke, life: 0.42, max: 0.42, kind: 'ghost' })
    }
    if (e.type === 'fire' || e.type === 'bolt') {
      const bolt = e.type === 'bolt'
      const obj = group(this.world, e.x, 0.12, e.z)
      for (let j = 0; j < 12; j++) {
        const h = bolt ? 1 : 1.9 + Math.random() * 2
        const x = bolt ? 0.18 * Math.sin(j * 2) : Math.cos(j * 2.4) * j * 0.107
        const z = bolt ? 0 : Math.sin(j * 2.4) * j * 0.107
        cyl(
          obj,
          flat(bolt ? '#ffffee' : j % 2 ? '#ff5114' : '#ffd649', 0.86),
          bolt ? 0.11 : 0,
          h,
          x,
          bolt ? j * 0.85 : h / 2,
          z,
          bolt ? 0.08 : 0.4,
          6,
        ).rotation.z = bolt ? 0.37 * Math.cos(j * 2) : 0.12
        glow(obj, bolt ? '#a35fff' : '#ff8725', 2.3, x, bolt ? j * 0.85 : h * 0.45, z)
      }
      this.effects.push({ obj, life: 0.42, max: 0.42, kind: 'ghost' })
    }
    if (e.type === 'ultimate') {
      for (let i = 0; i < 6; i++) {
        const obj = ring(
          this.world,
          flat(i % 2 ? '#ff6714' : '#fff998', 0.96),
          6.2 - i * 0.36,
          0.18 + i * 0.062,
          e.x,
          y + i * 0.25,
          e.z,
          pi * 1.37,
        )
        obj.scale.setScalar(0.14)
        obj.rotation.z = i * 2.4
        obj.rotation.x += 0.19 * Math.sin(i * 2.4)
        this.effects.push({ obj, life: 0.59, max: 0.59, kind: 'blade' })
      }
      this.shake = 0.3
    }
    const count = big ? 43 : strong ? 21 : 9
    for (let i = 0; i < count; i++) {
      const ang = i * 2.399,
        end = Math.random() * (strong ? 8 : 3) + 1
      const velocity = new T.Vector3(
        Math.cos(ang) * end,
        (Math.random() - 0.23) * end * 1.65,
        Math.sin(ang) * end,
      )
      const obj = box(
        this.world,
        flat(i % 3 || wood ? color : '#fffde2'),
        wood ? 0.095 : 0.044,
        wood ? 0.14 : 0.037,
        wood ? 0.45 : 0.33,
        e.x,
        y,
        e.z,
      )
      obj.lookAt(velocity.clone().add(obj.position))
      const max = (wood ? 0.57 : big ? 0.41 : 0.23) + Math.random() * 0.16
      this.effects.push({ obj, max, life: max, velocity, kind: 'spark' })
    }
    if (strong || e.type === 'pulse' || e.type === 'spring') {
      const arc = e.type === 'pulse'
      const obj = ring(
        this.world,
        flat(arc ? '#77fcff' : '#fff3b0', 0.93),
        arc ? 4.8 : big ? 3.6 : 1.35,
        0.088,
        e.x,
        y,
        e.z,
        arc ? pi * 0.81 : pi * 2,
      )
      if (arc) obj.rotation.z = Math.atan2(-e.dir.z, e.dir.x)
      if (e.type === 'hit' || e.type === 'parry' || e.type === 'ko') obj.rotation.x = -0.31
      const max = big || arc ? 0.41 : 0.24
      this.effects.push({ obj, max, life: max, kind: 'ring' })
    }
  }
  private frame(g: Game, dt: number) {
    const camera = this.camera,
      ratio = camera.aspect,
      portrait = ratio < 0.89
    camera.clearViewOffset()
    const smooth = this.distance > 0 ? 1 - Math.exp(-dt * 5.6) : 1
    if (this.title) {
      this.distance = portrait ? Math.max(11.6, 6.54 / ratio) : Math.max(6.95, 10.5 / ratio)
      const target = portrait ? 0.5 : 0.69
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        innerWidth * (0.5 - target),
        innerHeight * (portrait ? 0.21 : 0),
        innerWidth,
        innerHeight,
      )
      camera.position.set(0, 1.97, this.distance)
      camera.lookAt(0, 1.81, 0)
    } else {
      const players = g.players.filter((a) => !a.dead)
      const victim = g.players[g.victim]
      if (g.ko && victim) players.push(victim)
      const bounds = new T.Box3()
      players.forEach((a) => bounds.expandByPoint(new T.Vector3(a.x, Math.max(0, a.y), a.z)))
      const mid = bounds.getCenter(new T.Vector3()),
        size = bounds.getSize(new T.Vector3())
      mid.y = (portrait ? 1.15 : g.cfg.map === 3 ? 2.49 : 1.72) + mid.y
      mid.z = mid.z * 0.87 + 0.3
      const zoom = g.ko && g.winner >= 0
      const ending = g.winner >= 0 && g.ko < 0.36
      if (zoom) mid.lerp(new T.Vector3(victim.x, Math.max(0.82, victim.y + 1), victim.z), 0.51)
      // 特写末段把胜者留在结算卡片旁，兼顾相距很远的对手。
      if (ending) {
        const winner = g.players[g.winner]
        mid.set(winner.x + (winner.id % 2 ? -1 : 1) * Math.min(3.5, ratio * 2.18), winner.y + 1.24, winner.z)
      }
      const distance = ending
        ? Math.max(10.8, 6 / ratio)
        : zoom
          ? Math.max(9.4, 7 / ratio)
          : Math.max(
              14.4 + Math.min(2.6, size.x * 0.23),
              (size.x + 3.5) / (0.624 * ratio) + size.z * 0.48,
              (size.y + size.z * 0.54 + 4.85) / 0.44,
            )
      this.distance +=
        (distance - this.distance) * (distance > this.distance ? Math.min(1, smooth * 2) : smooth)
      this.focus.lerp(mid, ending ? 1 - Math.exp(-dt * 10) : smooth)
      const a = portrait ? 0.54 : 0.352
      camera.position.set(
        this.focus.x,
        this.focus.y + this.distance * Math.sin(a),
        this.focus.z + this.distance * Math.cos(a),
      )
      camera.position.x += Math.sin(this.time * 147) * this.shake
      camera.position.y += Math.cos(this.time * 178) * this.shake
      this.shake *= Math.exp(-dt * 16)
      camera.lookAt(this.focus)
      if (portrait)
        camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.057, innerWidth, innerHeight)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const width = Math.min(1, ratio / 1.6)
    this.background.repeat.x = width
    this.background.offset.x = (this.title ? 0.71 : 0.5) * (1 - width)
  }
  private items(g: Game) {
    for (const [key, p] of this.pickups)
      if (!g.drops.includes(key as Game['drops'][number])) {
        clear(p.obj)
        p.obj.removeFromParent()
        this.pickups.delete(key)
      }
    for (const d of g.drops) {
      let p = this.pickups.get(d)
      if (!p) {
        const obj = group(this.world)
        ring(obj, flat('#fffeb5'), 0.82, 0.09)
        const beam = cyl(obj, flat('#fff272', 0.25), 0.48, 12, 0, 6)
        const halo = glow(obj, '#ffb71b', 2.4, 0, 0.69)
        const model = d.item <= 4 ? weapon(obj, d.item) : group(obj)
        if (d.item > 4) {
          const color = ['#66ff92', '#ffb219', '#ff2779'][d.item - 5]
          cyl(model, flat(color), 0.44, 0.91, 0, 0, 0, 0.44, 6)
          ring(model, flat('#fff8dc'), 0.69, 0.074).rotation.x = 0
          glow(model, color, 3)
        }
        p = { obj, beam, model, halo }
        this.pickups.set(d, p)
      }
      const { obj, beam, model, halo } = p
      obj.position.set(d.x, d.y + 0.08, d.z)
      beam.visible = d.delay > 0
      halo.material.opacity = d.delay > 0 ? 0.88 : 0.54
      model.position.y = 0.65 + 0.11 * Math.sin(this.time * 4) + Math.max(0, d.delay) ** 2 * 6
      model.scale.setScalar(0.64)
      model.rotation.set(0.1, this.time * 2, -0.76, 'YXZ')
    }
    for (const [key, o] of this.shots)
      if (!g.shots.includes(key as Game['shots'][number])) {
        clear(o)
        o.removeFromParent()
        this.shots.delete(key)
      }
    for (const s of g.shots) {
      if (!this.shots.has(s)) this.shots.set(s, weapon(this.world, 3))
      const model = this.shots.get(s)!
      model.position.set(s.x, s.y, s.z)
      model.rotation.set(-pi / 2, 0, this.time * 23)
    }
  }
  draw(g: Game, dt: number, real: number) {
    this.time += dt
    const t = this.time
    this.frame(g, real)
    this.stage.update(g, t)
    if (!this.title) this.items(g)
    for (const a of g.players) {
      const actor = this.actors[a.id]
      if (this.title) {
        a.x = a.id ? 1.57 : -1.57
        a.y = (a.id ? 0.29 : 0.67) + Math.sin(t * 2.3) * 0.06
      }
      const ground = g.platforms.find((p) => contains(p, a))
      const knockout = g.ko && a.id === g.victim ? 1 - g.ko / (g.winner >= 0 ? 1.1 : 0.42) : 0
      let clearance = Infinity
      for (const b of g.players) {
        if (a === b || b.dead || Math.abs(b.y - a.y) > 1.25) continue
        clearance = Math.min(clearance, (2 * dist(a, b)) / (a.scale + b.scale) - 1.1)
      }
      actor.update(
        a,
        t,
        dt,
        ground?.y ?? 0,
        !ground || !contains(ground, a, 1.22),
        this.title,
        knockout,
        clearance,
      )
      if (this.title) continue
      if (a.roll > 0 && !a.dead && dt) {
        const ghost = new T.Group()
        ghost.position.copy(actor.root.position)
        ghost.rotation.copy(actor.root.rotation)
        actor.hips.updateWorldMatrix(true, true)
        const inv = actor.root.matrixWorld.clone().invert()
        const mat = flat(colors[a.id], 0.24)
        for (const part of [
          actor.head,
          actor.body,
          ...actor.legs.map((l) => l.knee),
          ...actor.arms.map((l) => l.elbow),
        ]) {
          const pos = part.getWorldPosition(new T.Vector3()).applyMatrix4(inv)
          cyl(ghost, mat, part === actor.head ? 0.4 : 0.18, 0.47, pos.x, pos.y, pos.z)
        }
        this.world.add(ghost)
        this.effects.push({ obj: ghost, life: 0.15, max: 0.15, kind: 'ghost' })
      }
      const prev = this.lastTips[a.id],
        tip = actor.tip()
      if (!a.dead && a.attack > 0 && prev && tip.distanceTo(prev) > 0.01 && a.item !== 3) {
        const start = new T.Vector3(a.x, a.y + 1.21, a.z)
        const mat = flat(a.item === 1 ? '#2fdfff' : '#ffb22a', 0.48)
        mat.side = T.DoubleSide
        const geometry = new T.BufferGeometry().setFromPoints([
          prev,
          tip,
          tip.clone().lerp(start, 0.59),
          prev.clone().lerp(start, 0.59),
        ])
        geometry.setIndex([0, 1, 2, 0, 2, 3])
        const trail = new T.Mesh(geometry, mat)
        this.world.add(trail)
        this.effects.push({ obj: trail, max: 0.21, life: 0.21, kind: 'trail' })
        const line = box(
          this.world,
          flat(a.item === 1 ? '#65ffff' : '#fff1ad', 0.78),
          0.096,
          0.09,
          prev.distanceTo(tip) + 0.05,
        )
        line.position.lerpVectors(prev, tip, 0.5)
        line.lookAt(tip)
        this.effects.push({ obj: line, max: 0.15, life: 0.15, kind: 'line' })
      }
      this.lastTips[a.id] = tip
    }
    if (this.title) {
      const center = new T.Vector3(0.09, 1.76 + Math.sin(t * 2.3) * 0.06, 1.33)
      this.intro.position.copy(center)
      this.intro.position.z += 0.31
      this.intro.rotation.z = t * 0.16
      this.intro.scale.setScalar(1 + 0.09 * Math.sin(t * 7))
    }
    this.effects = this.effects.filter((f) => {
      const { obj, velocity, kind } = f
      f.life -= dt
      if (f.life <= 0) {
        clear(obj)
        obj.removeFromParent()
        return false
      }
      const p = f.life / f.max
      if (velocity) {
        obj.position.addScaledVector(velocity, dt)
        velocity.y -= dt * 16
        obj.scale.setScalar(p)
      } else if (kind === 'ring' || kind === 'blade') {
        obj.scale.setScalar(1 - p ** (kind === 'blade' ? 5 : 2))
        ;((obj as T.Mesh).material as T.Material).opacity = p
      } else if (kind === 'trail') {
        ;((obj as T.Mesh).material as T.Material).opacity = 0.56 * p
      } else if (kind === 'line') obj.scale.x = obj.scale.y = p
      else obj.scale.multiplyScalar(Math.exp(-dt * 3.8))
      return true
    })
    g.events.forEach((e) => this.burst(e))
    this.renderer.render(this.scene, this.camera)
  }
  project(x: number, y: number, z: number) {
    const pos = new T.Vector3(x, y, z).project(this.camera)
    return { x: ((pos.x + 1) / 2) * innerWidth, y: ((1 - pos.y) / 2) * innerHeight }
  }
}
