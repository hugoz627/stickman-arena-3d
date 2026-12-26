import * as T from 'three'
import { group, mesh, ball, cyl, ring, box, ink, flat, glow, batch, pi, type Parent } from './art'
import { colors, Fighter, clamp, field } from './game'
const dark = '#111730',
  gold = '#ffb837',
  light = '#fffce0'
const v = new T.Vector3()
function limb(p: Parent, m: T.Material, r: number, h: number) {
  mesh(p, new T.CapsuleGeometry(r, h, 6, 14), m, 0, -h / 2)
}
export function weapon(parent: Parent, item: number) {
  const g = group(parent)
  const neon = flat(['#ffffff', '#67ffff', '#ffcf41', '#ff52d3', '#35faff'][item])
  if (item === 1 || item === 2) {
    cyl(g, dark, 0.073, 1, 0, 0.06)
    for (let j = 0; j < 5; j++) cyl(g, gold, 0.078, 0.04, 0, j * 0.14 - 0.38)
    cyl(g, gold, 0.11, 0.14, 0, -0.42)
    if (item === 1) {
      box(g, dark, 0.63, 0.115, 0.18, 0, 0.32)
      box(g, gold, 0.58, 0.06, 0.19, 0, 0.38)
      cyl(g, neon, 0.15, 1.58, 0, 1.2, 0, 0.157, 4).scale.z = 0.64
      cyl(g, neon, 0, 0.33, 0, 2.15, 0, 0.15, 4).scale.z = 0.64
      box(g, flat('#ffffff'), 0.102, 1.59, 0.16, 0, 1.2)
      glow(g, '#14deff', 0.9, 0, 0.48)
    } else {
      cyl(g, dark, 0.09, 0.85, 0, 0.87)
      box(g, dark, 1.12, 0.64, 0.68, 0, 1.21)
      for (const s of [-1, 1]) {
        box(g, gold, 0.27, 0.74, 0.75, 0.5 * s, 1.21)
        box(g, neon, 0.08, 0.77, 0.78, 0.42 * s, 1.21)
        box(g, neon, 0.29, 0.29, 0.714, 0, 1.21).rotation.z = 0.785
      }
    }
  } else if (item === 3) {
    for (const s of [-1, 1]) {
      const blade = group(g)
      blade.rotation.z = s * 0.83
      box(blade, dark, 0.24, 0.83, 0.119, 0, 0.36)
      box(blade, neon, 0.081, 0.85, 0.147, s * 0.109, 0.37)
      cyl(blade, neon, 0, 0.25, 0, 0.89, 0, 0.13, 4)
    }
    ball(g, neon, 0.17)
  } else if (item === 4) {
    for (const [r, x, d, m] of [
      [0.62, 0, 0.15, dark],
      [0.58, 0.09, 0.05, neon],
      [0.5, 0.13, 0.1, '#4351b6'],
      [0.26, 0.19, 0.1, gold],
    ] as const) {
      cyl(g, m, r, d, x, 0, 0, r, 8).rotation.z = -pi / 2
    }
  }
  batch(g)
  return g
}
// 双飘带用头部挂点的世界位置驱动，每节约束长度，避免转身时瞬移。
class Ribbon {
  nodes = Array.from({ length: 10 }, () => new T.Vector3())
  strip: T.Mesh
  constructor(parent: Parent, color: string) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(60), 3))
    const indices: number[] = []
    for (let i = 0; i < 18; i += 2) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
    geo.setIndex(indices)
    this.strip = mesh(parent, geo, new T.MeshBasicMaterial({ color, side: T.DoubleSide }))
    this.strip.frustumCulled = false
  }
  update(head: T.Group, t: number, dt: number, index: number) {
    const tail = this.nodes,
      attr = this.strip.geometry.getAttribute('position')
    const origin = head.localToWorld(new T.Vector3(-0.45, 0.07, 0))
    const snap = tail[0].distanceTo(origin) > 1.7
    tail[0].copy(origin)
    for (let i = 0; i < tail.length; i++) {
      const pt = tail[i]
      if (i) {
        const offset = v.set(
          -1,
          -0.21 - index * 0.46 + 0.52 * Math.cos(6 * t - i * 0.78 + index * 2),
          index ? 0.36 : -0.24,
        )
        offset.applyQuaternion(head.getWorldQuaternion(new T.Quaternion()))
        const dest = offset.multiplyScalar(0.165 - index * 0.044).add(tail[i - 1])
        pt.lerp(dest, snap ? 1 : 1 - Math.exp(-dt * 42))
        pt.sub(tail[i - 1])
          .setLength(0.165 - index * 0.044)
          .add(tail[i - 1])
      }
      const w = 0.091 * (1 - i * 0.055)
      attr.setXYZ(i * 2, pt.x, pt.y + w, pt.z)
      attr.setXYZ(i * 2 + 1, pt.x, pt.y - w, pt.z)
    }
    attr.needsUpdate = true
  }
}
export class Actor {
  root: T.Group
  hips: T.Group
  body: T.Group
  head: T.Group
  mark: T.Group
  ribbons: Ribbon[]
  gear: T.Group[]
  arms: { shoulder: T.Group; elbow: T.Group; hand: T.Group }[] = []
  legs: { thigh: T.Group; knee: T.Group; foot: T.Group }[] = []
  paints: T.MeshStandardMaterial[] = []
  barrier: T.Mesh
  pointer: T.Mesh
  equipped = 0
  armor: T.Group
  aura: T.Sprite
  constructor(
    parent: T.Group,
    public id: number,
  ) {
    const color = colors[id],
      shell = ink(color, 0.28, 0.13),
      rubber = ink(dark, 0.46),
      trim = ink(color, 0.38)
    trim.color.multiplyScalar(0.6)
    this.paints = [shell, trim, rubber]
    this.root = group(parent)
    this.hips = group(this.root, 0, 1.08)
    this.body = group(this.hips)
    const core = group(this.body)
    ball(core, rubber, 0.238).scale.z = 1.14
    cyl(core, shell, 0.222, 0.68, 0, 0.39, 0, 0.168).scale.z = 1.17
    ball(core, shell, 0.218, 0, 0.65).scale.z = 1.28
    cyl(core, rubber, 0.215, 0.106, 0, 0.108).scale.z = 1.21
    box(core, gold, 0.067, 0.095, 0.18, 0.202, 0.1)
    box(core, flat(light), 0.08, 0.122, 0.122, 0.19, 0.58).rotation.x = 0.785
    cyl(core, rubber, 0.13, 0.24, 0, 0.85)
    batch(core)
    this.head = group(this.body, 0, 1.185)
    const head = this.head
    ball(head, shell, 0.475).scale.y = 1.04
    cyl(head, trim, 0.488, 0.136, 0, 0.151, 0, 0.484, 40)
    cyl(head, rubber, 0.493, 0.054, 0, 0.197, 0, 0.49, 40)
    ball(head, rubber, 0.456, 0.094, -0.017).scale.set(1, 0.59, 1.016)
    for (const s of [-1, 1]) {
      const eye = group(head, 0.478, 0.006, s * 0.192)
      eye.rotation.y = -s * 0.43
      const lens = ball(eye, flat('#fffde9'), 0.1)
      lens.scale.set(0.48, 0.598, 1.53)
      lens.rotation.x = -s * 0.285
      glow(eye, color, 0.42, 0.01)
      const badge = cyl(head, rubber, 0.097, 0.048, 0, 0.064, s * 0.462)
      badge.rotation.x = pi / 2
      cyl(head, gold, 0.045, 0.06, 0, 0.064, s * 0.469).rotation.x = pi / 2
    }
    ball(head, trim, 0.14, -0.429, 0.1)
    batch(head)
    this.armor = group(this.body)
    for (const s of [-1, 1]) {
      const shoulder = group(this.armor, 0, 0.68, s * 0.4)
      shoulder.rotation.x = -s * 0.28
      cyl(shoulder, dark, 0.28, 0.32, 0, 0, 0, 0.34, 8)
      cyl(shoulder, gold, 0.35, 0.064, 0, -0.124, 0, 0.35, 8)
      cyl(shoulder, gold, 0, 0.27, 0, 0.23, 0, 0.14, 6)
      cyl(this.armor, gold, 0, 0.52, 0, 1.64, s * 0.35, 0.12, 6).rotation.x = s * 0.52
    }
    cyl(this.armor, dark, 0.29, 0.45, 0, 0.42, 0, 0.25, 8)
    cyl(this.armor, gold, 0.49, 0.08, 0, 1.37)
    box(this.armor, flat('#ffba34'), 0.13, 0.22, 0.22, 0.27, 0.49).rotation.x = 0.785
    this.aura = glow(this.root, '#ff6922', 3.8, 0, 1)
    this.ribbons = [new Ribbon(parent, color), new Ribbon(parent, color)]
    for (const s of [-1, 1]) {
      const shoulder = group(this.body, 0, 0.675, s * 0.292)
      limb(shoulder, shell, 0.112, 0.435)
      ball(shoulder, shell, 0.155)
      const elbow = group(shoulder, 0, -0.435)
      limb(elbow, shell, 0.112, 0.433)
      ball(elbow, trim, 0.119)
      cyl(elbow, rubber, 0.132, 0.155, 0, -0.29, 0, 0.158)
      cyl(elbow, gold, 0.154, 0.034, 0, -0.24)
      const hand = group(elbow, 0, -0.456)
      ball(hand, rubber, 0.182).scale.set(1.02, 1.12, 0.95)
      ball(hand, shell, 0.154, 0.027, -0.05, 0.04 * s)
      ball(hand, rubber, 0.084, 0.084, 0.014, -0.116 * s)
      this.arms.push({ shoulder, elbow, hand })
      const thigh = group(this.hips, 0, 0, s * 0.15)
      limb(thigh, shell, 0.143, 0.524)
      const knee = group(thigh, 0, -0.524)
      limb(knee, shell, 0.123, 0.536)
      ball(knee, trim, 0.145)
      cyl(knee, rubber, 0.152, 0.21, 0, -0.384, 0, 0.167)
      cyl(knee, shell, 0.168, 0.062, 0, -0.34)
      const foot = group(knee, 0, -0.536)
      ball(foot, rubber, 0.193, 0.076).scale.set(1.43, 0.806, 1)
      ball(foot, trim, 0.161, 0.087, -0.078).scale.set(1.61, 0.48, 1.16)
      this.legs.push({ thigh, knee, foot })
    }
    this.gear = Array.from({ length: 5 }, (_, i) => weapon(this.arms[id % 2 ? 0 : 1].hand, i))
    this.barrier = ball(this.root, flat('#82edff', 0.28), 0.93, 0.72, 1.34)
    this.barrier.scale.x = 0.34
    this.mark = group(parent)
    ring(this.mark, flat(dark, 0.72), 0.955, 0.145)
    this.pointer = ring(this.mark, flat(color), 0.91, 0.077, 0, 0.008)
    ring(this.mark, flat('#fffcea', 0.91), 0.81, 0.023, 0, 0.013)
    cyl(this.mark, flat(color), 0.22, 0.037, 1.06, 0.012, 0, 0.22, 3).rotation.y = -pi / 6
  }
  update(
    a: Fighter,
    t: number,
    dt: number,
    floor: number,
    danger: boolean,
    title = false,
    knockout = 0,
    clearance = Infinity,
  ) {
    const active = title || !a.dead || (knockout > 0 && a.y > -1)
    this.root.visible = active
    this.mark.visible = !title && !a.dead
    for (const r of this.ribbons) r.strip.visible = active && knockout < 0.72
    if (!active) return
    this.root.position.set(a.x, a.y, a.z)
    this.armor.visible = !!a.maxShield
    this.aura.visible = !!(a.burn || a.frenzy || a.casting || a.phase === 2 || a.rage >= 100)
    this.aura.material.opacity = 0.46 + 0.16 * Math.sin(t * 12)
    this.paints[0].color.set(a.color)
    this.root.scale.setScalar(a.scale * clamp((1 - knockout) * 4, 0.02, 1))
    if (knockout) this.root.position.y += 1.52 * Math.sin(knockout * pi)
    const sign = this.id % 2 ? -1 : 1
    const yaw = title ? (sign < 0 ? pi + 0.47 : -0.39) : Math.atan2(-a.face.z, a.face.x)
    this.root.rotation.y +=
      Math.atan2(Math.sin(yaw - this.root.rotation.y), Math.cos(yaw - this.root.rotation.y)) *
      (title || !dt ? 1 : 1 - Math.exp(-27 * dt))
    this.mark.rotation.y = yaw
    this.mark.position.set(a.x, floor + 0.056, a.z)
    ;(this.pointer.material as T.MeshBasicMaterial).color.set(
      danger && Math.sin(t * 17) > 0 ? '#ffe352' : a.color,
    )
    this.paints.forEach((m) =>
      m.emissive.setScalar(
        knockout ? 0.06 : a.flash > 0 ? (0.36 * a.flash) / 0.105 : a.immune > 0 ? 0.17 : 0,
      ),
    )
    const run = Math.min(1, a.speed / 5),
      air = a.floor < 0,
      phase = a.stride
    const swing = a.attack ? 1 - a.attack / a.duration : 0,
      wind = a.casting ? 1 : Math.min(1, a.charge * 4)
    const cut = Math.sin(pi * swing),
      follow = Math.sin(pi * clamp((swing - 0.12) * 1.5, 0, 1))
    const heavy = a.power && a.attack ? 1 : 0
    const breath = Math.cos(3.8 * t + this.id) * 0.035
    const tuck = a.roll
      ? Math.sin((pi * a.roll) / 0.39)
      : air && a.jumps === 2
        ? Math.sin(pi * Math.min(1, a.airTime * 1.88))
        : 0
    this.hips.position.y = title
      ? 0.97
      : 1.044 + breath + Math.abs(Math.sin(phase)) * 0.07 * run + tuck * 0.31 - wind * 0.19
    this.hips.rotation.z = knockout
      ? knockout * 5.1
      : a.roll
        ? -2 * pi * (1 - a.roll / 0.39)
        : air && a.jumps === 2
          ? -2 * pi * Math.min(1, a.airTime * 1.88)
          : a.stun && a.airTime > 0.08
            ? Math.min(2.2, a.airTime * 5)
            : 0
    this.body.rotation.z = title ? -0.4 : a.stun ? 0.61 : -0.155 - 0.22 * run + 0.21 * wind - 0.26 * follow
    // 翻转时收腿屈身，让头部沿身体重心外侧划弧。
    if (!air && !a.roll && !title && !knockout) {
      // 贴身出拳时减小前倾，头部保持间距，手臂仍能伸到目标。
      this.body.rotation.z = Math.max(this.body.rotation.z, -Math.max(-0.12, clearance) * 0.39)
    }
    this.body.rotation.z -= tuck * 0.81
    this.head.position.y = 1.185 - tuck * 0.15
    this.body.rotation.y = title ? -0.28 * sign : sign * (0.16 + 0.37 * wind - 0.54 * follow)
    this.head.rotation.z = title ? 0.12 : breath + 0.075 - tuck * 0.6
    this.head.rotation.y = title ? 0.12 * sign : -0.8 * sign
    this.barrier.visible = a.guarding
    this.equipped = title ? (this.id ? 2 : 1) : a.item
    this.gear.forEach((w, i) => (w.visible = i === this.equipped))
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        front = s === sign
      const { thigh, knee, foot } = this.legs[i]
      let up = front ? 0.8 : -0.31,
        bend = front ? -0.92 : -0.39
      if (run && !air) {
        up += run * (0.44 + 0.93 * s * Math.sin(phase) - up)
        bend += run * (-0.61 + 0.52 * s * Math.cos(phase) - bend)
      }
      if (air || title) {
        up = front ? 1.38 : -0.38
        bend = front ? -1.45 : -0.83
      }
      if (tuck) {
        up += (1.65 - up) * tuck
        bend += (-2.5 - bend) * tuck
      }
      thigh.rotation.z = up + wind * 0.3
      knee.rotation.z = bend - wind * 0.44
      thigh.rotation.x = -s * 0.19
      foot.rotation.z = air || title ? -0.42 : -up - bend
      const { shoulder, elbow, hand } = this.arms[i]
      const using = front || (!a.item && a.combo === 2)
      let arm = front ? -0.47 : 0.39,
        fore = front ? 1.41 : 1.45,
        spread = 0.29
      let angle = front ? 1.68 : 0
      if (run) {
        arm -= s * run * 0.89 * Math.sin(phase)
        fore -= run * 0.41
      }
      if (a.item && front) {
        arm = 0.23
        fore = 1.04
        angle = 1.01
      }
      if (a.guarding) {
        arm = 0.41
        fore = 1.94
        angle = 0.63
      }
      if (using && (wind || cut)) {
        const raise = wind + cut * (heavy ? 1 : 0.58)
        arm += raise * 2.39 - follow * (heavy ? 1.56 : 0.64)
        fore += 0.5 * raise - 1.3 * follow
        angle += raise * 0.71 - follow * 1.87
        spread += cut * 0.76
        if (!a.item) {
          arm = front === (a.combo !== 2) ? -0.39 + follow * 1.98 : -0.46
          fore = 1.38 - 1.32 * follow
        }
      }
      if (a.stun) {
        arm = -1.19
        fore = 0.38
      }
      if (a.roll) {
        arm = 1.1
        fore = 1.16
      }
      if (air && !cut && !wind) arm += front ? 0.63 : -1.15
      if (title) {
        arm = front ? 0.68 : -1.06
        fore = front ? 0.94 : 0.46
        spread = front ? 0.32 : 0.57
        angle = front ? 0.46 : 0
      }
      shoulder.rotation.set(-s * spread, 0, arm, 'ZXY')
      elbow.rotation.z = fore
      hand.rotation.z = angle
      if (front && a.item === 4 && !title) hand.rotation.z = -this.body.rotation.z - arm - fore
    }
    // 武器以握柄为原点。按挥砍进度在角色坐标中控制刃向，避免手腕叠加旋转。
    if (this.equipped === 1 || this.equipped === 2) {
      const model = this.gear[this.equipped],
        hand = model.parent!
      const orientation = hand.getWorldQuaternion(new T.Quaternion()).invert()
      if (title) {
        const target = new T.Vector3(0.09, 1.76 + Math.sin(t * 2.3) * 0.06, 1.33)
        const delta = target.sub(hand.getWorldPosition(new T.Vector3()))
        model.scale.setScalar(delta.length() / (this.id ? 1.52 : 1.94))
        if (this.id) model.scale.x *= 0.8
        orientation.multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()))
      } else {
        const pitch = 0.81 + wind * 1.26 + cut * 0.51 - follow * 1.56
        orientation
          .multiply(this.root.quaternion)
          .multiply(new T.Quaternion().setFromEuler(new T.Euler(0, 0, pitch - pi / 2)))
      }
      model.quaternion.copy(orientation)
    }
    // 击飞时的旋转以髋部为轴。约束头部与双脚的包围球，避免躯干翻出围墙。
    if (!title && (a.stun || knockout || a.roll || air)) {
      const keepInside = (part: T.Group, radius: number) => {
        const p = part.getWorldPosition(v)
        const r = radius * this.root.scale.x
        this.root.position.x += clamp(p.x, -field.w / 2 + r, field.w / 2 - r) - p.x
        this.root.position.z += clamp(p.z, -field.d / 2 + r, field.d / 2 - r) - p.z
        this.root.position.y += Math.max(0, r - p.y)
      }
      keepInside(this.head, 0.55)
      for (const leg of this.legs) keepInside(leg.foot, 0.18)
    }
    this.ribbons.forEach((r, i) => r.update(this.head, t, dt, i))
  }
  tip() {
    const hand = this.arms[this.id % 2 ? 0 : 1].hand
    return (this.equipped ? this.gear[this.equipped] : hand).localToWorld(
      new T.Vector3(0, [0, 2.18, 1.32, 0.76, 0.38][this.equipped], 0),
    )
  }
}
