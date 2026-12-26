import * as T from 'three'
import {
  ink,
  group,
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
import { Game, type Platform } from './game'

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
    c.fillStyle = ['#713824', '#272236', '#172245'][map]
    c.fillRect(0, 0, w, h)
    const rows = Math.round(p.d * (map ? 1.1 : 2)),
      step = h / rows
    for (let i = 0; i < rows; i++) {
      const y = i * step
      for (let x = -rand() * 300; x < w;) {
        const l = map ? 184 : 280 + rand() * 400
        c.fillStyle = map
          ? (map === 1 ? ['#5b5964', '#585967', '#686775'] : ['#363a62', '#363865', '#404572'])[
              ~~(rand() * 3)
            ]
          : ['#cc8254', '#e49b5c', '#e99856', '#dc874f', '#d99360'][~~(rand() * 5)]
        c.fillRect(x + 2, y + 2, l - 3, step - 4)
        c.fillStyle = '#fff3cb56'
        c.fillRect(x + 2, y + 2, l - 3, 3)
        if (!map) {
          for (let j = 0; j < 22; j++) {
            c.fillStyle = rand() > 0.5 ? '#ffdb9b30' : '#6b22111f'
            c.fillRect(x + rand() * l * 0.4, y + rand() * step, l * rand() * 0.64, rand() * 3)
          }
        } else {
          c.fillStyle = '#161b361a'
          for (let j = 10; j < l - 10; j += 12) c.fillRect(x + j, y + 10, 4, step - 20)
        }
        c.fillStyle = '#1e172887'
        for (const yy of [12, step - 12]) for (const xx of [12, l - 12]) c.fillRect(x + xx, y + yy, 5, 5)
        x += l
      }
    }
    c.save()
    c.translate(w / 2, h / 2)
    const mark = ['#fff2bd', '#ffe7bc', '#72faff'][map]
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
    c.strokeRect(32, 32, w - 64, h - 64)
    if (map) {
      for (let i = 0; i < 2; i++) {
        c.fillStyle = map === 1 ? '#ffb134' : '#36ffff'
        for (let x = 0; x < w; x += 54) poly(c, [x, 0, x + 26, 0, x + 46, 25, x + 20, 25])
        c.translate(w, h)
        c.rotate(pi)
      }
    }
  })
}
function floor(parent: T.Group, p: Platform, map: number, main: boolean) {
  const g = group(parent, p.x, p.y, p.z),
    w = p.w,
    d = p.d
  plane(g, deck(map, p, main), w, d).rotation.x = -pi / 2
  const light = flat(['#ffd37d', '#ff7329', '#3ffffe'][map])
  box(g, navy, w, 0.77, d, 0, -0.41)
  box(g, map ? '#2a2e4c' : '#665973', w - 0.5, 0.44, d - 0.5, 0, -0.94)
  for (const s of [-1, 1]) {
    box(g, navy, w + 0.24, 0.16, 0.2, 0, -0.09, (s * d) / 2)
    box(g, navy, 0.2, 0.16, d, (s * w) / 2, -0.09)
    box(g, light, w + 0.23, 0.067, 0.08, 0, -0.13, s * (d / 2 + 0.11))
    box(g, light, 0.075, 0.067, d, s * (w / 2 + 0.11), -0.13)
    for (let i = 0; i < Math.floor(w / 2); i++) {
      const x = i * 2 + 1 - w / 2
      box(g, map ? '#464458' : '#86422c', 1.82, 0.5, 0.2, x, -0.51, (s * d) / 2)
      box(g, map === 2 ? '#53a3dd' : brass, 0.17, 0.59, 0.26, x - 0.83, -0.49, (s * d) / 2)
      if (map) box(g, light, 1.2, 0.067, 0.22, x, -0.56, (s * d) / 2)
      else for (let j = 0; j < 3; j++) box(g, navy, 1.35, 0.042, 0.24, x, -0.41 - j * 0.1, (s * d) / 2)
    }
  }
  batch(g)
  return g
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
export class Stage {
  floors: T.Group[] = []
  posts: T.Group[] = []
  dust: T.Points
  lava?: T.Texture
  constructor(parent: T.Group, g: Game, title: boolean) {
    const map = g.cfg.map,
      r = rng(314)
    this.floors = g.platforms.map((p, i) => floor(parent, p, map, !i))
    const decor = group(parent)
    for (const p of g.pads) {
      const pad = group(decor, p.x, 0.026, p.z)
      cyl(pad, navy, 0.98, 0.1)
      for (const rad of [0.91, 0.72]) ring(pad, flat('#4bfff7'), rad, 0.055, 0, 0.07)
      for (let i = -1; i <= 1; i++)
        for (const s of [-1, 1]) {
          box(pad, flat('#79ffff'), 0.4, 0.033, 0.105, s * 0.16, 0.079, i * 0.27).rotation.y = -s * 0.49
        }
      glow(pad, '#00fdf2', 2.8, 0, 0.18)
    }
    if (!map) {
      if (!title) gate(decor, 0, -2, -11, 1.36)
      for (const s of [-1, 1]) {
        gate(decor, 13 * s, -3, -9, 1.05)
        for (let i = 0; i < 4; i++) {
          const flag = group(decor, (8.3 + i * 1.66) * s, -3, -6 + i * 3)
          cyl(flag, navy, 0.068, 8, 0, 1)
          ball(flag, brass, 0.13, 0, 5)
          box(flag, navy, 1.68, 0.06, 0.07, 0, 4.68)
          plane(
            flag,
            paint(128, 384, (c) => {
              c.fillStyle = i % 2 ? '#263358' : '#d73225'
              c.fillRect(0, 0, 128, 384)
              c.fillStyle = '#ffde87'
              c.fillRect(6, 4, 5, 376)
              c.fillRect(117, 4, 5, 376)
              c.translate(64, 119)
              crest(c, 0.32)
            }),
            1.33,
            3.99,
            0,
            2.58,
            0.09,
          )
        }
      }
      this.posts = g.posts.map((p) => {
        const post = group(parent, p.x, 0, p.z)
        cyl(post, '#914129', 0.31, 2.62, 0, 1.31, 0, 0.35, 12)
        cyl(post, '#ffcf78', 0.295, 0.028, 0, 2.63)
        for (const yy of [0.21, 2.32]) {
          cyl(post, navy, 0.38, 0.36, 0, yy)
          cyl(post, brass, 0.392, 0.08, 0, yy)
        }
        for (let i = 0; i < 4; i++) cyl(post, '#fcd094', 0.35, 0.06, 0, 1.2 + i * 0.074)
        batch(post)
        return post
      })
    } else if (map === 1) {
      this.lava = paint(1024, 1024, (c) => {
        // 周期噪声扭曲熔岩裂隙，两端可连续平铺。
        const grid = Float32Array.from({ length: 256 }, () => r())
        function noise(x: number, y: number) {
          const i = Math.floor(x),
            j = Math.floor(y)
          const a = x - i,
            b = y - j
          const n = (x: number, y: number) => grid[(x & 15) + ((y & 15) << 4)]
          return (
            ((1 - a) * n(i, j) + a * n(i + 1, j)) * (1 - b) +
            ((1 - a) * n(i, j + 1) + a * n(i + 1, j + 1)) * b
          )
        }
        const data = c.createImageData(1024, 1024)
        for (let i = 0; i < 1024 * 1024; i++) {
          const u = (i % 1024) / 64,
            v = (i >> 10) / 64
          const x = u + noise(u, v) * 1.5,
            y = v + noise(v, -u) * 1.36
          const h =
            noise(x, y) +
            0.32 * noise(x * 2, y * 2) +
            0.18 * noise(x * 4, y * 4) +
            0.07 * noise(u * 13, v * 13)
          const value = Math.abs(h - 0.78)
          data.data[i * 4] = 295 - value * 342
          data.data[i * 4 + 1] = 15 + 185 * Math.exp(-value * 9)
          data.data[i * 4 + 2] = 14 + value * 55
          data.data[i * 4 + 3] = 255
        }
        c.putImageData(data, 0, 0)
      })
      this.lava.wrapS = this.lava.wrapT = T.RepeatWrapping
      this.lava.repeat.set(3, 2)
      plane(decor, this.lava, 70, 38, 0, -6, 4, false).rotation.x = -pi / 2
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const factory = group(decor, (10 + (i % 2) * 3) * s, 0, -12 + 5 * i)
          cyl(factory, navy, 1.15, 14, 0, 0, 0, 1.58, 10)
          for (let j = -4; j <= 6; j += 2) {
            cyl(factory, '#5c4350', 1.59, 0.37, 0, j)
            cyl(factory, flat('#ff8524'), 1.48, 0.14, 0, j + 0.33)
          }
          for (let j = 0; j < 7; j++)
            box(
              factory,
              '#573240',
              0.32,
              10,
              0.45,
              1.38 * Math.sin((j * pi) / 3.5),
              0,
              1.38 * Math.cos((j * pi) / 3.5),
            )
          glow(factory, '#fe641a', 6, 0, 6)
        }
        for (let i = 0; i < 17; i++) {
          meshLink(decor, s * (5.3 + 0.14 * i), -1 + i * 0.54, -7, i)
        }
      }
    } else {
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const x = s * (i === 0 ? 5 : 10.5 + (i % 2)),
            z = -12 + 4 * i
          const high = r() * 4 + 2
          box(decor, navy, 3, 18, 3, x, high - 9, z)
          const neon = flat(i % 2 ? '#ff39ab' : '#38ebff')
          for (let j = 0; j < 12; j++) box(decor, neon, 3.06, 0.048, 3.06, x, high - 0.78 * j, z)
          const sign = paint(160, 512, (c) => {
            c.fillStyle = '#100f3d'
            c.fillRect(0, 0, 160, 512)
            c.fillStyle = c.strokeStyle = i % 2 ? '#ff47b2' : '#62ffff'
            c.lineWidth = 8
            c.strokeRect(8, 8, 144, 496)
            c.font = '900 94px sans-serif'
            c.textAlign = 'center'
            const txt = ['霓虹', '格斗', '不夜', '极光'][i]
            c.fillText(txt[0], 80, 163)
            c.fillText(txt[1], 80, 290)
            c.translate(80, 400)
            crest(c, 0.34)
          })
          plane(decor, sign, 1.65, 5.28, x, high - 0.65, z + 1.6, false)
          glow(decor, i % 2 ? '#ff21da' : '#008cff', 5, x, high - 1, z + 1.7)
        }
    }
    batch(decor)
    const pos = Float32Array.from({ length: 900 }, () => r() * 32 - 16)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    this.dust = new T.Points(
      geo,
      new T.PointsMaterial({
        color: ['#ffbda6', '#ffdb64', '#55eaff'][map],
        size: map === 2 ? 0.049 : 0.087,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    )
    parent.add(this.dust)
  }
  update(g: Game, t: number) {
    this.floors.forEach((f, i) => (f.position.y = g.platforms[i].y))
    this.posts.forEach((o) => (o.visible = g.posts.some((p) => p.x === o.position.x && p.z === o.position.z)))
    const a = this.dust.geometry.getAttribute('position')
    for (let i = 0; i < a.count; i++) {
      const phase = i * 217.467 + t * (1 + (i % 5) * 0.16)
      a.setY(i, (((phase * (this.lava ? 2.1 : 0.57)) % 17) - 7) * (this.lava ? 1 : -1))
      a.setX(i, Math.sin(phase * 0.21) * 15)
    }
    a.needsUpdate = true
    if (this.lava) this.lava.offset.y = t * 0.045
  }
}
function meshLink(p: T.Group, x: number, y: number, z: number, i: number) {
  const link = group(p, x, y, z)
  link.rotation.y = i % 2 ? 1.2 : 0.2
  const m = ink(navy)
  const torus = new T.Mesh(new T.TorusGeometry(0.23, 0.078, 6, 12), m)
  torus.scale.y = 1.6
  link.add(torus)
}
