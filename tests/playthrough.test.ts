import { it, expect } from 'vitest'
import { Game, dist } from '../src/game'
import { rng } from '../src/art'
// 固定两组不同的掉落与选卡随机序列，全程仅向玩家发送移动和招式指令。
it.each([3, 19])('随机种子 %i 连续实战十关并累积九个强化', (index) => {
  const g = new Game({ mode: 3, mission: 0, level: 1, map: 0, local: false }, undefined, rng(index))

  for (let m = 0; m < 10; m++) {
    for (let j = 0; j < 14400 && !g.result; j++) {
      const a = g.players[0]
      const enemy = g.opponents(a).sort((b, c) => dist(b, a) - dist(c, a))[0]
      if (!enemy) {
        g.step([])
        continue
      }
      const dx = enemy.x - a.x,
        dz = enemy.z - a.z
      const d = dist(enemy, a)
      const danger = g.hazards.some((h) => h.left < 0.16 && dist(a, h) < h.radius)
      const chase = d > 1.14
      g.step([
        {
          x: chase && Math.abs(dx) > 0.62 ? Math.sign(dx) : 0,
          z: chase && Math.abs(dz) > 0.5 ? Math.sign(dz) : 0,
          light: j % 18 === 0,
          ultimate: j % 18 === 0 && d < 5.8,
          roll: danger && j % 4 === 0,
        },
      ])
    }
    expect(g.result).toBe(true)
    expect(g.winner).toBe(0)
    expect(g.index).toBe(m)
    if (m === 9) break
    const order = [0, 5, 2, 3, 4, 6, 7, 1, 10, 9, 8]
    const id = order.find((i) => g.cards.includes(i))!
    g.choose(g.cards.indexOf(id))
  }
  expect(g.build).toHaveLength(9)
  expect(g.over).toBe(true)
  expect(g.progress.stars.every((n) => n > 0)).toBe(true)
})
