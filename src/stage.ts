import * as T from 'three'
import {
  group,
  clear,
  pi,
  box,
  cyl,
  flat,
  plane,
  glow,
  ring,
  batch,
  paint,
  rng,
  poly,
  ball,
  type Pen,
} from './art'
import { Game, belts, vents, type Crate, type Hazard, type Platform } from './game'

const navy = '#222741',
  brass = '#efa944'
function crest(c: Pen, s: number) {
  c.save()
  c.scale(s, s)
  for (const i of [-1, 1]) {
    c.save()
    c.rotate(0.77 * i)
    poly(c, [-12, -114, 12, -145, 12, 73, -12, 73])
    c.fillRect(-37, 68, 74, 14)
    c.fillRect(-9, 72, 18, 65)
    c.fillRect(-14, 125, 28, 15)
    c.restore()
  }
  c.restore()
}
function deck(map: number, p: Platform, main: boolean) {
  const rand = rng(86)
  return paint(2048, Math.round((2048 * p.d) / p.w), (c) => {
    const w = c.canvas.width,
      h = c.canvas.height
    c.fillStyle = ['#586787', '#272236', '#161c39', '#262541'][map]
    c.fillRect(0, 0, w, h)
    const step = 160
    for (let y = 0; y < h; y += step) {
      for (let x = (y / step) % 2 && !map ? -128 : 0; x < w; x += 256) {
        c.fillStyle = [
          ['#909fbb', '#a4b1bf', '#9bafbc', '#9ca7bc'],
          ['#565970', '#4a4f66', '#53576c', '#53576c'],
          ['#2d3658', '#2b3355', '#31395a', '#2b3355'],
          ['#535679', '#636183', '#535879', '#555377'],
        ][map][~~(rand() * 4)]
        c.fillRect(x + 2, y + 2, 252, 156)
        c.fillStyle = '#fffadc54'
        c.fillRect(x + 3, y + 2, 250, 3)
        c.fillRect(x + 3, y + 2, 2, 156)
        if (map === 1) {
          c.fillStyle = '#181c338c'
          for (let j = 30; j < 240; j += 14) c.fillRect(x + j, y + 24, 4, 112)
          for (const xx of [12, 244])
            for (const yy of [12, 148]) {
              c.fillRect(x + xx - 4, y + yy - 4, 8, 8)
            }
        }
      }
    }
    for (let j = 0; j < 37000; j++) {
      c.fillStyle = rand() > 0.5 ? '#fff4cc22' : '#0f163022'
      c.fillRect(rand() * w, rand() * h, rand() * 9, rand() * 4)
    }
    if (map === 2) {
      for (const [i, color] of ['#ff26c6', '#28bfff', '#a542ff', '#26eaff', '#e63dff'].entries()) {
        const x = 170 + i * 425
        const reflection = c.createLinearGradient(x, 0, x, h)
        reflection.addColorStop(0, color + 'c0')
        reflection.addColorStop(1, color + '00')
        c.fillStyle = reflection
        for (let j = 0; j < 630; j++) {
          c.globalAlpha = 0.19 + rand() * 0.44
          c.fillRect(x + (rand() + rand() - 1) * 176, rand() * h, 5 + rand() * 102, 1 + rand() * 8)
        }
      }
    }
    c.globalAlpha = 1
    c.save()
    c.translate(w / 2, h / 2)
    const mark = ['#fff3cc', '#ffe7bc', '#72faff', '#ffbe6c'][map]
    if (main) {
      c.fillStyle = map ? '#12172f66' : '#6f2a172b'
      const r = h * 0.375
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * pi)
      c.fill()
      c.strokeStyle = c.fillStyle = mark
      c.globalAlpha = 0.68
      for (const [radius, width] of [
        [1, 9],
        [0.96, 3],
        [0.55, 6],
        [0.5, 2],
      ]) {
        c.lineWidth = width
        c.beginPath()
        c.arc(0, 0, r * radius, 0, pi * 2)
        c.stroke()
      }
      for (let i = 0; i < 72; i++) {
        c.rotate(pi / 36)
        c.fillRect(-3, 0.82 * r, 6, i % 3 === 0 ? r * 0.1 : r * 0.036)
      }
      for (const i of [-1, 1]) {
        c.scale(i, 1)
        for (const y of [-1, 1]) {
          c.fillRect(r * 1.06, 40 * y, w * 0.44 - r * 1.06, 4)
          poly(c, [r * 1.06, 0, r * 1.13, -14, r * 1.13, 14])
        }
      }
      crest(c, r / 340)
    }
    c.restore()
    c.strokeStyle = mark
    c.lineWidth = 7
    if (main) c.strokeRect(32, 32, w - 64, h - 64)
    if (main && (map === 1 || map === 2)) {
      for (let i = 0; i < 2; i++) {
        c.fillStyle = map === 1 ? '#ffb134' : '#36ffff'
        for (let x = 0; x < w; x += 54) poly(c, [x, 0, x + 26, 0, x + 46, 25, x + 20, 25])
        c.translate(w, h)
        c.rotate(pi)
      }
    }
  })
}
function gate(parent: T.Group, x: number, y: number, z: number, scale: number) {
  const g = group(parent, x, y, z)
  g.scale.setScalar(scale)
  const red = '#c83424'
  for (const s of [-1, 1]) {
    const pole = group(g, s * 3.05)
    pole.rotation.z = 0.045 * s
    cyl(pole, red, 0.27, 10, 0, 0.4)
    for (const yy of [-1, 0.2, 3.5, 4.87]) cyl(pole, navy, 0.316, 0.36, 0, yy)
    cyl(pole, brass, 0.32, 0.08, 0, 3.53)
    for (const u of [2.25, 4.05]) {
      const l = group(g, s * u)
      cyl(l, navy, 0.027, u > 3 ? 1 : 2, 0, 4.2)
      ball(l, flat('#ff6334'), 0.32, 0, 3.28).scale.y = 1.45
      for (const yy of [2.84, 3.72]) cyl(l, navy, 0.19, 0.1, 0, yy)
      cyl(l, red, 0.05, 0.38, 0, 2.64)
      glow(l, '#ff5629', 2, 0, 3.26)
    }
    const edge = group(g, s * 4.32, 5.42)
    edge.rotation.z = s * 0.19
    box(edge, navy, 2.35, 0.35, 0.87)
    box(edge, red, 2.08, 0.19, 0.66, 0, -0.25)
  }
  box(g, red, 8, 0.27, 0.4, 0, 3.91)
  box(g, red, 7, 0.4, 0.63, 0, 4.93)
  box(g, navy, 6.6, 0.39, 0.9, 0, 5.23)
  box(g, brass, 0.8, 1.43, 0.26, 0, 4.4, 0.33)
  box(g, navy, 0.71, 1.33, 0.27, 0, 4.4, 0.345)
  box(g, brass, 0.32, 0.32, 0.3, 0, 4.4, 0.37).rotation.z = pi / 4
}
function lantern(g: T.Group, x: number, y: number, z: number) {
  cyl(g, navy, 0.24, 1, x, y, z, 0.24, 8)
  cyl(g, flat('#ff6c33'), 0.34, 0.82, x, y, z, 0.34, 8)
  for (const h of [-0.33, 0, 0.33]) cyl(g, brass, 0.344, 0.035, x, y + h, z, 0.344, 8)
  cyl(g, brass, 0.043, 0.36, x, y - 0.64, z)
  glow(g, '#ff5417', 2.45, x, y, z + 0.24)
}
function bamboo(g: T.Group, r: () => number) {
  const leaves = paint(256, 256, (c) => {
    for (let j = 0; j < 34; j++) {
      c.save()
      c.translate(128, 128)
      c.rotate((r() - 0.5) * 5)
      c.fillStyle = ['#26705b', '#57983e', '#8eb63c', '#245556'][j % 4]
      const h = 44 + 82 * r()
      poly(c, [0, 0, 8, -h * 0.51, -4, -h, -6, -h * 0.38])
      c.restore()
    }
  })
  for (const s of [-1, 1])
    for (let j = 0; j < 44; j++) {
      const x = s * (3.6 + r() * 11),
        z = j < 30 ? -6.7 - r() * 6 : -8 + r() * 11
      const stalk = group(g, j < 30 ? x : s * (9.6 + r() * 3), 0, z)
      stalk.rotation.z = (r() - 0.5) * 0.41
      const h = 3.55 + r() * 5
      cyl(stalk, j % 2 ? '#31604d' : '#699849', 0.063, h, 0, h / 2, 0, 0.115, 6)
      for (let k = 0.6; k < h; k += 0.94) cyl(stalk, '#acca6a', 0.105, 0.05, 0, k, 0, 0.114, 6)
      for (const y of [h, h * 0.64]) {
        const leaf = plane(stalk, leaves, 2.1 + r(), 1.65, 0, y, 0, false)
        leaf.material.alphaTest = 0.48
        leaf.material.depthWrite = true
        leaf.rotation.z = r()
      }
    }
}
function dojo(g: T.Group, r: () => number, title: boolean) {
  bamboo(g, r)
  if (!title) gate(g, 0, 0, -6.8, 0.86)
  else for (const s of [-1, 1]) gate(g, 7 * s, 0, -8, 0.78)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const flag = group(g, s * (4 + i * 2.5), 0, -5.49)
      cyl(flag, navy, 0.045, 3.9, 0, 1.95)
      ball(flag, brass, 0.098, 0, 3.89)
      box(flag, brass, 1.26, 0.06, 0.05, 0, 3.7)
      plane(
        flag,
        paint(128, 256, (c) => {
          c.fillStyle = i === 1 ? '#263358' : '#cb3028'
          c.fillRect(0, 0, 128, 256)
          c.fillStyle = '#ffdf8c'
          c.fillRect(5, 3, 4, 250)
          c.fillRect(119, 3, 4, 250)
          c.translate(64, 115)
          crest(c, 0.38)
        }),
        1.05,
        2.1,
        0,
        2.6,
        0.07,
        false,
      )
    }
  }
}
function industry(g: T.Group) {
  box(g, '#22243e', 56, 18, 1, 0, 7, -13)
  for (let i = -8; i <= 8; i++) {
    const x = i * 2.65
    cyl(g, '#36334a', 0.81, 12, x, 5, -11)
    for (let j = 0; j < 6; j++) {
      cyl(g, '#695569', 0.9, 0.18, x, j * 2, -11)
      cyl(g, flat('#ff7526'), 0.87, 0.08, x, j * 2 + 0.16, -11)
    }
    if (i % 2 === 0) {
      const lamp = group(g, x, 3.6, -6.4)
      lamp.rotation.x = 0.62
      box(lamp, navy, 1.65, 0.62, 0.44)
      for (const u of [-0.52, 0, 0.52]) box(lamp, flat('#fff6c9'), 0.4, 0.4, 0.16, u, 0, 0.26)
      glow(lamp, '#ffd68d', 4, 0, 0, 0.27)
      const beam = cyl(lamp, flat('#ffd48b', 0.063), 0.72, 7, 0, 0, 3.86, 2.4)
      beam.rotation.x = -pi / 2
    }
  }
  for (const p of vents) {
    const vent = group(g, p.x, 0.016, p.z)
    cyl(vent, navy, 0.89, 0.038, 0, 0, 0, 0.89, 8)
    ring(vent, flat('#ff7036'), 0.8, 0.049, 0, 0.03)
    for (let k = -3; k <= 3; k++)
      box(vent, flat('#ff8021'), 1.28 - 0.15 * Math.abs(k), 0.024, 0.056, 0, 0.026, k * 0.16)
  }
}
function city(g: T.Group) {
  for (let i = -4; i <= 4; i++) {
    const shop = group(g, i * 4.25, 0, -8)
    const color = ['#ff42a6', '#50ebff', '#bf67ff'][(i + 4) % 3]
    box(shop, navy, 4.16, 6, 3, 0, 2)
    for (let k = 0; k < 5; k++) box(shop, '#344067', 0.69, 2.7, 0.12, (k - 2) * 0.78, 1.4, 1.54)
    for (let k = 0; k < 12; k++) box(shop, flat(color), 3.88, 0.025, 0.05, 0, 0.27 + k * 0.19, 1.65)
    const sign = paint(512, 140, (c) => {
      c.fillStyle = '#191034'
      c.fillRect(0, 0, 512, 140)
      c.strokeStyle = c.fillStyle = color
      c.lineWidth = 6
      c.strokeRect(5, 5, 502, 130)
      c.shadowBlur = 17
      c.shadowColor = color
      c.font = '900 84px sans-serif'
      c.textAlign = 'center'
      c.fillText(
        [
          '深夜食堂',
          '电玩街机',
          '极光武器',
          '风速机车',
          '霓虹格斗',
          '街头潮玩',
          '闪电快修',
          '不夜城',
          '摇滚现场',
        ][i + 4],
        256,
        98,
      )
    })
    plane(shop, sign, 4, 1.09, 0, 3.09, 1.72, false)
    box(shop, flat(color), 4.14, 0.06, 0.78, 0, 2.5, 1.72)
    glow(shop, color, 4, 0, 3.4, 1.9)
    for (let j = 0; j < 4; j++) box(shop, flat(color), 0.61, 0.52, 0.06, j - 0.5 * 3, 4.41, 1.54)
  }
  for (const s of [-1, 1]) {
    const bin = group(g, s * 10.5, 0, -2)
    bin.rotation.y = -s * 1.19
    box(bin, '#32477a', 5, 2.55, 2.05, 0, 1.28)
    for (let j = -8; j <= 8; j++) box(bin, '#243363', 0.14, 2.55, 0.17, j * 0.29, 1.28, 1)
    plane(
      bin,
      paint(512, 200, (c) => {
        c.font = 'italic 900 146px sans-serif'
        c.strokeStyle = '#15153a'
        c.lineWidth = 18
        c.strokeText('RUSH!', 14, 154)
        c.fillStyle = '#ff4aa9'
        c.fillText('RUSH!', 14, 154)
        c.fillStyle = '#ffeb5f'
        poly(c, [25, 189, 467, 151, 305, 186])
      }),
      4.78,
      1.88,
      0,
      1.34,
      1.12,
      false,
    )
  }
  for (const p of belts) {
    const lane = group(g, p.x, 0.025, p.z)
    box(lane, navy, 3.5, 0.022, 1.16)
    for (const s of [-1, 1]) {
      box(lane, flat('#54fff8'), 3.5, 0.036, 0.07, 0, 0, s * 0.55)
      for (let i = -3; i <= 3; i++)
        box(lane, flat('#00ffe6'), 0.12, 0.04, 0.53, i * 0.45, 0, s * 0.2).rotation.y =
          -s * Math.sign(p.x) * 0.54
    }
    glow(lane, '#22e6ff', 2.6)
  }
}
function temple(g: T.Group) {
  for (let j = 0; j < 12; j++)
    box(g, j % 2 ? '#464060' : '#544e69', 15, 0.22, 7, 0, 0.08 + j * 0.19, -8.8 - j * 0.51)
  for (const s of [-1, 1]) {
    gate(g, 11 * s, 0.22, -11, 1.2)
    for (let i = 0; i < 6; i++) {
      const pillar = group(g, s * (i < 3 ? 4.64 + i * 2.79 : 9.66), 0, i < 3 ? -8 : -7 + (i - 2) * 3)
      const stone = '#454265'
      cyl(pillar, stone, 0.63, 13, 0, 6, 0, 0.79, 10)
      for (const y of [0, 0.54, 2.6, 4.6, 8]) {
        cyl(pillar, navy, 0.87, 0.43, 0, y, 0, 0.92, 10)
        cyl(pillar, brass, 0.91, 0.072, 0, y + 0.16, 0, 0.92, 10)
      }
      for (const u of [-1, 1]) box(pillar, flat('#ff6043'), 0.067, 8, 0.14, u * 0.29, 4, 0.64)
      for (const y of [1.52, 3.61]) box(pillar, brass, 0.44, 0.44, 0.17, 0, y, 0.82).rotation.z = pi / 4
    }
    for (let i = 0; i < 4; i++) {
      const bowl = group(g, s * (2.28 + i * 2.65), 0, -5.95)
      cyl(bowl, navy, 0.24, 1.32, 0, 0.66, 0, 0.48, 8)
      cyl(bowl, brass, 0.56, 0.4, 0, 1.32, 0, 0.18, 8)
      for (let j = -1; j <= 1; j++)
        cyl(
          bowl,
          flat(j ? '#ff6526' : '#ffdf74'),
          0,
          j ? 0.82 : 1.23,
          j * 0.21,
          1.87,
          0,
          0.23,
          6,
        ).rotation.z = -j * 0.24
      glow(bowl, '#ff541c', 3.8, 0, 1.86)
    }
  }
}
// 正面仅保留贴地压边，镜头从上方越过。
function fence(g: T.Group, map: number, title: boolean) {
  const dark = ['#872820', '#33354d', '#19183b', '#494562'][map]
  const accent = ['#ffbe64', '#ff8624', '#33faff', '#ff5445'][map]
  for (const side of [-1, 0, 1]) {
    const wall = group(g, side * 8.13, 0, side ? 0 : -5.14)
    wall.rotation.y = (-side * pi) / 2
    const length = side ? 10 : 16.5
    const h = map === 1 ? 2.7 : map === 2 ? 1.32 : map === 3 ? 0.78 : title ? 0.93 : 1.5
    box(wall, navy, length, 0.28, 0.38, 0, 0.14)
    for (const y of [0.32, h]) box(wall, dark, length, 0.14, 0.24, 0, y)
    box(wall, flat(accent), length, 0.042, 0.25, 0, h - 0.075)
    if (map === 1) {
      const net = plane(
        wall,
        paint(1024, 256, (c) => {
          for (let j = -16; j <= 64; j++)
            for (const d of [-1, 1]) {
              c.strokeStyle = '#12172cd9'
              c.lineWidth = 2
              c.beginPath()
              c.moveTo(j * 20, 0)
              c.lineTo(j * 20 + d * 204, 256)
              c.stroke()
            }
        }),
        length,
        h,
        0,
        h / 2,
        0,
        false,
      )
      net.material.side = T.DoubleSide
    } else {
      if (!map) box(wall, '#bb4032', length, h * 0.58, 0.14, 0, h * 0.36)
      for (let j = -length / 2; j < length / 2; j += 0.27)
        box(wall, dark, 0.084, h - 0.24, 0.13, j, h / 2 + 0.12)
    }
    const sections = side ? 4 : 8
    for (let j = 0; j <= sections; j++) {
      const x = (j / sections - 0.5) * length
      box(wall, dark, 0.24, h + 0.21, 0.31, x, h / 2)
      box(wall, brass, 0.27, 0.094, 0.33, x, h + 0.096)
      if (!map && j % 2 && (!title || side || Math.abs(x) > 3)) {
        cyl(wall, navy, 0.057, 1.41, x, h + 0.62)
        lantern(wall, x, h + 0.76, 0.14)
      }
      if (map === 1) box(wall, flat(accent), 0.06, h - 0.36, 0.04, x, h / 2, 0.17)
    }
  }
  box(g, dark, 16.5, 0.18, 0.34, 0, 0.085, 5.13)
  box(g, flat(accent), 16.5, 0.044, 0.12, 0, 0.18, 5.13)
  for (let i = -4; i <= 4; i++) box(g, navy, 0.32, 0.25, 0.4, i * 2, 0.13, 5.13)
}
function crate(parent: T.Group, p: Crate) {
  const g = group(parent, p.x, 0, p.z)
  box(g, '#8b4324', 1.03, 1.02, 1.03, 0, 0.52)
  for (const i of [-1, 1]) {
    for (const y of [0.11, 0.94]) box(g, '#e08a37', 1.11, 0.15, 1.14, 0, y)
    box(g, brass, 0.13, 1.08, 1.14, i * 0.46, 0.54)
    box(g, '#ffc068', 0.12, 1.11, 1.1, 0, 0.5).rotation.z = i * 0.785
    box(g, '#ffc068', 1.06, 1.07, 0.12, 0, 0.5).rotation.x = i * 0.785
    box(g, '#ffc068', 0.12, 0.04, 1.24, 0, 1.03).rotation.y = i * 0.785
  }
  box(g, navy, 0.38, 0.38, 0.08, 0, 0.51, 0.56).rotation.z = 0.785
  box(g, flat('#ffe760'), 0.18, 0.18, 0.1, 0, 0.51, 0.56).rotation.z = 0.785
  batch(g)
  return g
}
function warning(parent: T.Group, h: Hazard) {
  const g = group(parent, h.x, 0.092, h.z)
  const arc = h.kind === 'cut' ? pi : 2 * pi
  g.rotation.y = Math.atan2(-h.dir.z, h.dir.x)
  const color = h.kind === 'bolt' ? '#d837ff' : '#ff132a'
  ring(g, flat(color, 0.34), h.radius, h.radius, 0, 0, 0, arc)
  ring(g, flat('#5c0829'), h.radius + 0.05, 0.19, 0, 0.006, 0, arc)
  ring(g, flat(color), h.radius, 0.12, 0, 0.012, 0, arc)
  const timer = ring(g, flat('#ffdc54'), h.radius - 0.18, 0.084, 0, 0.026, 0, arc)
  for (let i = 0; i < 20; i++) {
    const marker = group(g)
    marker.rotation.y = (i / 20 - 0.5) * arc
    box(marker, flat('#ffdd84'), 0.19, 0.018, 0.047, h.radius - 0.4, 0.023)
  }
  if (arc === pi) box(g, flat(color), 0.084, 0.02, 2 * h.radius)
  return { g, timer }
}
export class Stage {
  posts: T.Group[] = []
  dust: T.Points | T.LineSegments
  crates = new Map<Crate, T.Group>()
  warnings = new Map<Hazard, ReturnType<typeof warning>>()
  constructor(
    private parent: T.Group,
    g: Game,
    title: boolean,
  ) {
    const map = g.cfg.map,
      r = rng(314)
    const decor = group(parent)
    const ground = deck(map, g.platforms[0], false)
    ground.wrapS = ground.wrapT = T.RepeatWrapping
    ground.repeat.set(6, 8)
    const outside = plane(decor, ground, 96, 80, 0, -0.023, map === 3 ? 26 : 0)
    outside.rotation.x = -pi / 2
    ;(outside.material as T.MeshStandardMaterial).color.set(
      map === 3 ? '#4b396a' : map === 2 ? '#7665b1' : '#aaafc0',
    )
    plane(decor, deck(map, g.platforms[0], true), 16, 10).rotation.x = -pi / 2
    fence(decor, map, title)
    if (!map) dojo(decor, r, title)
    if (map === 1) industry(decor)
    if (map === 2) city(decor)
    if (map === 3) temple(decor)
    for (const p of g.covers) {
      const cover = group(decor, p.x, 0, p.z)
      box(cover, '#5e6586', 2, 0.97, 0.56, 0, 0.49)
      box(cover, navy, 2.1, 0.14, 0.63, 0, 0.95)
      for (const s of [-1, 1]) box(cover, flat('#ff49c2'), 2.06, 0.054, 0.06, 0, 0.88, s * 0.316)
      for (let i = -3; i <= 3; i++) box(cover, '#25284b', 0.12, 0.56, 0.58, i * 0.26, 0.52).rotation.z = -0.41
    }
    for (const p of g.pads) {
      const pad = group(decor, p.x, 0.026, p.z)
      cyl(pad, navy, 0.98, 0.1)
      for (const rad of [0.91, 0.72]) ring(pad, flat('#4bfff7'), rad, 0.055, 0, 0.07)
      for (let i = -1; i <= 1; i++)
        for (const s of [-1, 1])
          box(pad, flat('#79ffff'), 0.4, 0.033, 0.105, s * 0.16, 0.079, i * 0.27).rotation.y = -s * 0.49
      glow(pad, '#00fdf2', 2.8, 0, 0.18)
    }
    this.posts = g.posts.map((p) => {
      const post = group(parent, p.x, 0, p.z)
      cyl(post, '#914129', 0.31, 2.28, 0, 1.14, 0, 0.35, 12)
      cyl(post, '#ffcf78', 0.295, 0.028, 0, 2.29)
      for (const y of [0.21, 2.02]) {
        cyl(post, navy, 0.38, 0.36, 0, y)
        cyl(post, brass, 0.392, 0.08, 0, y)
      }
      for (let i = 0; i < 4; i++) cyl(post, '#fcd094', 0.35, 0.06, 0, 1 + i * 0.074)
      batch(post)
      return post
    })
    batch(decor)
    const pos = Float32Array.from({ length: 1200 }, () => r() * 32 - 16)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    if (map === 2) {
      this.dust = new T.LineSegments(
        geo,
        new T.LineBasicMaterial({ color: '#afffff', opacity: 0.24, transparent: true, depthWrite: false }),
      )
    } else
      this.dust = new T.Points(
        geo,
        new T.PointsMaterial({
          color: ['#ffbc88', '#ffae46', '#79faff', '#ff7864'][map],
          size: 0.078,
          transparent: true,
          opacity: 0.77,
          depthWrite: false,
        }),
      )
    parent.add(this.dust)
  }
  update(g: Game, t: number) {
    this.posts.forEach((o) => {
      const { x, z } = o.position
      o.visible = g.posts.some((p) => p.x === x && p.z === z)
      const fade = g.players.some((a) => !a.dead && a.z < z && z - a.z < 5 && Math.abs(a.x - x) < 0.98)
      if (fade !== o.userData.faded) {
        o.userData.faded = fade
        o.traverse((m) => {
          if (m instanceof T.Mesh) {
            m.material.transparent = fade
            m.material.opacity = fade ? 0.15 : 1
            m.material.depthWrite = !fade
          }
        })
      }
    })
    for (const [p, obj] of this.crates)
      if (!g.crates.includes(p)) {
        clear(obj)
        obj.removeFromParent()
        this.crates.delete(p)
      }
    for (const p of g.crates) if (!this.crates.has(p)) this.crates.set(p, crate(this.parent, p))
    for (const [h, obj] of this.warnings)
      if (!g.hazards.includes(h)) {
        clear(obj.g)
        obj.g.removeFromParent()
        this.warnings.delete(h)
      }
    for (const h of g.hazards) {
      if (!this.warnings.has(h)) this.warnings.set(h, warning(this.parent, h))
      this.warnings.get(h)!.timer.geometry.setDrawRange(0, 6 * Math.ceil((64 * h.left) / h.duration))
    }
    const a = this.dust.geometry.getAttribute('position')
    for (let i = 0; i < a.count; i++) {
      if (g.cfg.map === 2) {
        const y = 9 - ((i * 1.837 + t * 14) % 10)
        const x = 11 * Math.sin(i * 73.51) + y * 0.16
        a.setXY(i, x, y)
        a.setXYZ(i + 1, x + 0.05, y + 0.31, a.getZ(i))
        i++
        continue
      }
      const phase = i * 217.467 + t * (1 + (i % 5) * 0.16)
      a.setY(i, (((phase * 0.7) % 17) - 8) * (g.cfg.map % 2 ? 1 : -1))
      a.setX(i, Math.sin(phase * 0.21) * 15)
    }
    a.needsUpdate = true
  }
}
