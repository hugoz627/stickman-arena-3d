import { paint, pi, poly, rng, type Pen } from './art'

function disc(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, pi * 2)
  c.fill()
}
function tower(c: Pen, x: number, y: number, s: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  c.fillStyle = color
  c.fillRect(-27, -135, 54, 150)
  for (let k = 0; k < 4; k++) {
    c.beginPath()
    c.moveTo(-67, 0)
    c.quadraticCurveTo(-48, 30, 0, -22)
    c.quadraticCurveTo(48, 30, 67, 0)
    c.lineTo(51, 21)
    c.lineTo(-51, 21)
    c.fill()
    c.translate(0, -36)
    c.scale(0.92, 1)
  }
  poly(c, [-9, 24, 0, -48, 9, 24])
  c.restore()
}
export function sky(map: number, title: boolean) {
  const r = rng(284)
  return paint(2048, 1280, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1280)
    const colors = [
      ['#295097', '#8794d8', '#ffac89', '#ffe8af', '#ad94bc', '#476fb2', '#243269'],
      ['#242145', '#8b3548', '#ff763c', '#ffbc5e', '#ff5821', '#8d2030', '#301832'],
      ['#161454', '#393398', '#8e47d2', '#f875c3', '#4e3390', '#241452', '#0f1040'],
      ['#140f36', '#351744', '#7a244d', '#d9485d', '#6a2849', '#3b245a', '#120f24'],
    ][map]
    colors.forEach((color, i) => g.addColorStop([0, 0.12, 0.245, 0.37, 0.56, 0.82, 1][i], color))
    c.fillStyle = g
    c.fillRect(0, 0, 2048, 1280)
    const x = title ? 1450 : 1024,
      y = title ? 446 : map === 3 ? 269 : 224
    const halo = c.createRadialGradient(x, y, 10, x, y, 650)
    halo.addColorStop(0, map === 3 ? '#ff291b' : map === 2 ? '#fa7fff' : '#fff8bb')
    halo.addColorStop(1, '#ff766000')
    c.fillStyle = halo
    c.fillRect(0, 0, 2048, 1280)
    if (map === 3) {
      disc(c, x, y, 108, '#ff2c46')
      disc(c, x, y, 101, '#ff7357')
      for (let i = 0; i < 38; i++) {
        c.fillStyle = '#f6506255'
        const x = r() * 2080,
          y = r() * 470
        poly(c, [x - 170, y, x + 20, y - 7, x + 167, y, x, y + 5])
      }
      for (let i = 0; i < 360; i++) disc(c, r() * 2048, r() * 430, 1.4 * r(), '#ffd68c')
      for (const layer of [0, 1]) {
        const outline: number[] = []
        for (let j = 0; j <= 2048; j += 16) {
          const h = 310 + layer * 90 + 59 * Math.sin(j / 108) + 26 * Math.cos(j / 51) - r() * 15
          outline.push(j, h)
          if (j === 448 || j === 1584) tower(c, j, h - 10, 1.02, '#391e46')
        }
        c.fillStyle = layer ? '#291b40' : '#582543'
        poly(c, [0, 1280, ...outline, 2048, 1280])
      }
      return
    }
    if (map !== 1) {
      c.shadowColor = map ? '#ff52dd' : '#fff4a1'
      c.shadowBlur = 50
      disc(c, x, y, title ? 275 : 147, map ? '#ffc3fa' : '#fff9d6')
      c.shadowBlur = 0
    }
    if (!map) {
      for (let i = 0; i < 48; i++) {
        const xx = r() * 2450 - 200,
          yy = r() * 500 + 40
        c.fillStyle = yy > 275 ? '#fff4d0a6' : '#ffdec581'
        const l = 50 + r() * 260
        poly(c, [
          xx - l,
          yy,
          xx - 30,
          yy - 7,
          xx,
          yy - 18,
          xx + l * 0.45,
          yy - 11,
          xx + l,
          yy - 9,
          xx + 60,
          yy,
          xx + 22,
          yy + 8,
          xx - l - 90,
          yy + 10,
        ])
      }
      for (let i = 0; i < 15; i++) {
        const a = 1150 + r() * 700,
          b = 154 + r() * 200,
          s = 4 + r() * 12
        c.fillStyle = '#533668'
        poly(c, [a - s, b - s * 0.65, a, b, a + s * 1.3, b - s * 0.45, a, b + s * 0.28])
      }
      const tones = ['#bd7790', '#905c84', '#615790', '#414989', '#29376a']
      tones.forEach((color, k) => {
        const outline: number[] = []
        const rnd = r() * 12
        for (let j = 0; j <= 2048; j += 8) {
          const v =
            521 +
            90 * k -
            216 * Math.abs(j / 1024 - 1) +
            86 * Math.sin(j / 145 + rnd) +
            37 * Math.cos(j / 52 + rnd) -
            r() * 19
          outline.push(j, v)
          if (k > 0 && j % 8 === 0) {
            const h = r() * k * 9
            c.fillStyle = color
            poly(c, [j - 8, v + 18, j, v - h, j + 8, v + 18])
          }
          if (k === 1 && (j === 1832 || j === 392)) tower(c, j, v - 40, 1.24, color)
        }
        c.fillStyle = color
        poly(c, [0, 1280, ...outline, 2048, 1280])
        for (let i = 0; i < 24; i++) {
          const xx = r() * 2200,
            yy = 550 + k * 100 + r() * 100
          c.fillStyle = '#fff1d622'
          c.beginPath()
          c.ellipse(xx, yy, r() * 420, 8 + r() * 29, 0, 0, pi * 2)
          c.fill()
        }
      })
      for (let i = 0; i < 135; i++) {
        const xx = r() * 2300 - 110,
          yy = r() * 420 + 900
        const fog = c.createLinearGradient(xx, yy - 100, xx, yy + 50)
        fog.addColorStop(0, '#ffdaaec9')
        fog.addColorStop(1, '#b38ab51a')
        c.fillStyle = fog
        c.beginPath()
        c.ellipse(xx, yy, 70 + r() * 180, 20 + r() * 90, 0, 0, pi * 2)
        c.fill()
      }
    } else if (map === 1) {
      for (let k = 0; k < 3; k++) {
        for (let j = -50; j < 2100; j += 84) {
          const v = r() * 370 + 170 + k * 110,
            w = r() * 100 + 38
          c.fillStyle = ['#c55039', '#75334a', '#391e39'][k]
          c.fillRect(j, v, w, 1030)
          if (r() > 0.45) {
            c.fillRect(j + 6, v - 120, 16, 130)
            c.fillRect(j - 1, v - 107, 30, 7)
          }
          c.fillStyle = '#ffbc54'
          for (let a = 0; a < 6; a++) c.fillRect(j + 9 + a * 10, v + 20, 5, 15)
          if (k === 2 && r() > 0.6) c.fillRect(j + 12, v + 65, 11, 680)
        }
        const base = 280 + 176 * k
        c.strokeStyle = ['#c95c46', '#9c4240', '#472035'][k]
        c.lineWidth = 13
        c.beginPath()
        c.moveTo(0, base)
        for (let j = 0; j < 2200; j += 68) c.lineTo(j, base + (j % 136 ? 52 : 0))
        c.stroke()
        c.fillStyle = c.strokeStyle
        c.fillRect(0, base, 2048, 13)
        c.fillRect(0, base + 55, 2048, 13)
      }
      const fire = c.createLinearGradient(0, 700, 0, 1240)
      fire.addColorStop(0, '#fe370400')
      fire.addColorStop(0.63, '#ff3e12')
      fire.addColorStop(0.9, '#ffb529')
      c.fillStyle = fire
      c.fillRect(0, 700, 2048, 600)
    } else {
      for (let i = 0; i < 550; i++) disc(c, r() * 2048, r() * 465, r() * 1.8, '#fff8fc')
      for (let k = 0; k < 4; k++) {
        for (let j = -40; j < 2070; j += 34 + ~~(r() * 66)) {
          const v = 410 - 240 * Math.abs(j / 1024 - 1) + k * 110 - r() * 205,
            w = 48 + r() * 88
          c.fillStyle = ['#7144b1', '#433594', '#242069', '#12153f'][k]
          c.fillRect(j, v, w, 1150)
          c.fillRect(j + 14, v - 20, w * 0.63, 25)
          c.fillRect(j + 22, v - 80, 3, 65)
          const neon = r() < 0.5 ? '#53faff' : '#ff48b8'
          c.fillStyle = neon
          c.fillRect(j + 22, v - 85, 3, 6)
          if (r() > 0.6) c.fillRect(j + 1, v, 4, 400)
          for (let a = 5; a < w - 6; a += 12)
            for (let h = v + 12; h < 1200; h += 15) {
              if (r() < 0.65) continue
              c.fillStyle = neon + (r() > 0.55 ? '88' : '39')
              c.fillRect(j + a, h, 7, 6)
            }
        }
      }
    }
  })
}
