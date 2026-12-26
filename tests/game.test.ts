import { describe, it, expect } from 'vitest'
import { Game, tick, belts, records, decide, dist, type Command } from '../src/game'
const match = (map = 0, mode = 0, seed = 0) =>
  new Game({ map, mode, local: true, level: 1 }, undefined, () => seed)
function run(g: Game, seconds: number, first: Command = {}, second: Command = {}) {
  for (let i = 0; i < Math.round(seconds / tick); i++) g.step([first, second])
}
function close() {
  const g = match()
  g.players[0].x = -0.8
  g.players[1].x = 0.8
  return g
}
describe('对战动作与伤害', () => {
  it('受伤越多，同样的攻击击退越远', () => {
    function distance(damage: number) {
      const g = close(),
        b = g.players[1]
      b.damage = damage
      g.step([{ light: true }])
      run(g, 0.31)
      expect(b.hp).toBe(92)
      expect(b.factor).toBeGreaterThan(1)
      return b.x
    }
    expect(distance(68)).toBeGreaterThan(distance(0))
  })
  it('连续三段攻击的末击挑空，停顿后从第一段重新起手', () => {
    const g = close(),
      [a, b] = g.players
    for (let i = 1; i <= 3; i++) {
      b.x = 0.8
      g.step([{ light: true }])
      run(g, 0.22)
      expect(a.combo).toBe(i)
      if (i === 3) expect(b.y).toBeGreaterThan(0)
      run(g, 0.23)
    }
    run(g, 0.95)
    g.step([{ light: true }])
    expect(a.combo).toBe(1)
  })
  it('长按重击蓄力提高伤害与击飞速度', () => {
    function strike(time: number) {
      const g = close()
      run(g, time, { heavy: true })
      run(g, 0.28)
      return g.players[1]
    }
    const tap = strike(0.02),
      charged = strike(0.8)
    expect(charged.hp).toBeLessThan(tap.hp)
    expect(charged.vx).toBeGreaterThan(tap.vx)
  })
  it('生命归零触发慢镜头，结算前不能再移动', () => {
    const g = close()
    g.players[1].hp = 5
    g.step([{ light: true }])
    run(g, 0.2)
    expect(g.players[1].dead).toBe(true)
    expect(g.result).toBe(false)
    const x = g.players[0].x
    run(g, 1.3, { x: 1 })
    expect(g.players[0].x).toBe(x)
    expect(g.winner).toBe(0)
    expect(g.result).toBe(true)
  })
  it.each([0, 1, 2, 3])('场地 %i 向四边冲刺、翻滚、跳跃均被实体墙挡住', (map) => {
    for (const dir of [
      { x: -1, z: 0 },
      { x: 1, z: 0 },
      { x: 0, z: -1 },
      { x: 0, z: 1 },
    ]) {
      const g = match(map),
        a = g.players[0]
      a.x = dir.x * 7.4
      a.z = dir.z * 4.45
      g.step([{ ...dir, roll: true }])
      run(g, 0.54, dir)
      g.step([{ ...dir, jump: true }])
      run(g, 1, dir)
      expect(a.y).toBe(0)
      expect(a.hp).toBe(100)
      expect(Math.abs(a.x)).toBeLessThan(8)
      expect(Math.abs(a.z)).toBeLessThan(5)
      expect(g.winner).toBe(-1)
    }
  })
  it('二段跳不能连续三跳，落地恢复跳数', () => {
    const g = match(),
      a = g.players[0]
    for (let i = 0; i < 3; i++) {
      g.step([{ jump: true }])
      run(g, 0.15)
    }
    expect(a.jumps).toBe(2)
    expect(a.vy).toBeLessThan(2)
    run(g, 1)
    expect(a.jumps).toBe(0)
  })
  it('空中受身消耗体力并化解硬直', () => {
    const g = close(),
      a = g.players[0]
    g.step([{}, { release: true }])
    run(g, 0.4)
    expect(a.stun).toBeGreaterThan(0)
    g.step([{ jump: true }])
    expect(a.stun).toBe(0)
    expect(a.stamina).toBeLessThan(90)
    expect(a.immune).toBeGreaterThan(0)
  })
  it('翻滚前段躲过命中，后段易伤且冷却中不能重复翻滚', () => {
    const g = close(),
      a = g.players[0]
    g.step([{ roll: true, x: 1 }, { light: true }])
    run(g, 0.19)
    expect(a.hp).toBe(100)
    expect(a.vulnerable).toBe(false)
    run(g, 0.12)
    expect(a.vulnerable).toBe(true)
    run(g, 0.24)
    g.step([{ roll: true }])
    expect(a.roll).toBe(0)
    run(g, 0.7)
    g.step([{ roll: true }])
    expect(a.roll).toBeGreaterThan(0)
  })
  it('及时格挡弹退对手，早按只扣体力', () => {
    for (const early of [false, true]) {
      const g = close(),
        [a, b] = g.players
      if (early) run(g, 0.3, { block: true })
      g.step([{ block: true }, { light: true }])
      run(g, 0.17, { block: true })
      expect(a.hp).toBe(100)
      if (early) {
        expect(a.stamina).toBeLessThan(100)
        expect(b.stun).toBe(0)
      } else {
        expect(g.slow).toBeGreaterThan(0)
        expect(b.stun).toBeGreaterThan(0)
        expect(b.vx).toBeGreaterThan(0)
      }
    }
  })
})
describe('装备与地形', () => {
  it.each([1, 2, 3, 4])('空投 %i 在落地后才能拾取，最后一击耗尽耐久', (item) => {
    const g = match(0, 0, (item - 0.5) / 4),
      a = g.players[0]
    a.x = 0
    run(g, 2.2)
    expect(g.drops[0].delay).toBeGreaterThan(0)
    expect(a.item).toBe(0)
    run(g, 1.2)
    expect(a.item).toBe(item)
    expect(g.drops).toHaveLength(0)
    a.ammo = 1
    g.step([{ light: true }])
    run(g, 0.31)
    expect(a.item).toBe(0)
    expect(a.ammo).toBe(0)
  })
  it('主动丢弃后不会即时捡回，另一名玩家可以接手', () => {
    const g = close(),
      [a, b] = g.players
    a.item = 2
    a.ammo = 4
    g.step([{ pick: true }, { pick: true }])
    expect(a.item).toBe(0)
    expect(b.item).toBe(2)
    expect(b.ammo).toBe(4)
  })
  it('回旋镖穿透敌人，折返时可再次命中', () => {
    const g = match(),
      [a, b] = g.players
    a.item = 3
    a.ammo = 2
    a.x = -2
    b.x = 2
    g.step([{ light: true }])
    run(g, 0.48)
    expect(b.hp).toBe(89)
    run(g, 0.78)
    expect(b.hp).toBe(78)
    expect(g.shots).toHaveLength(0)
  })
  it('重锤震地能破防，脉冲盾扇形震退远处敌人', () => {
    const g = close(),
      [a, b] = g.players
    a.item = 2
    a.ammo = 2
    run(g, 0.24, {}, { block: true })
    g.step([{ release: true }, { block: true }])
    run(g, 0.4, {}, { block: true })
    expect(b.hp).toBeLessThan(100)
    expect(g.events.some((e) => e.type === 'quake')).toBe(true)
    const h = match()
    h.players[0].item = 4
    h.players[0].ammo = 2
    h.players[0].x = -1
    h.step([{ release: true }])
    run(h, 0.33)
    expect(h.players[1].vx).toBeGreaterThan(10)
  })
  it('武馆弹跳垫起跳，霓虹加速带只提升地面速度', () => {
    const g = match(),
      h = match(2)
    Object.assign(g.players[0], g.pads[0])
    g.step([])
    expect(g.players[0].vy).toBeGreaterThan(10)
    const a = h.players[0]
    Object.assign(a, belts[0])
    run(h, 0.2, { x: 1 })
    expect(a.y).toBe(0)
    expect(a.speed).toBeGreaterThan(8)
    run(h, 1.7, { x: 1 })
    expect(a.speed).toBeLessThan(6)
  })
  it('木柱阻挡移动，轻击保留，重击碎裂', () => {
    const g = match(),
      [a, b] = g.players
    a.x = 3.8
    a.z = 2.65
    b.x = 6.5
    b.z = 2.65
    run(g, 0.15, { x: 1 })
    expect(dist(a, g.posts[0])).toBeGreaterThan(0.77)
    g.step([{ light: true }])
    run(g, 0.45)
    expect(g.posts.length).toBe(4)
    g.step([{ release: true }])
    run(g, 0.35)
    expect(g.posts.length).toBe(3)
    expect(g.events.some((e) => e.type === 'wood')).toBe(true)
  })
})
describe('赛制与记录', () => {
  it('决斗打满五局，先胜三场夺冠', () => {
    const g = match()
    for (let i = 0; i < 5; i++) {
      g.players[i % 2].hp = 0
      run(g, 1.2)
      expect(g.over).toBe(i === 4)
      g.next()
    }
    expect(g.round).toBe(5)
    expect(g.winner).toBe(1)
    expect(g.players.map((a) => a.wins)).toEqual([2, 3])
  })
  it('混战每人三命，击飞记分、连续击飞、复活保护与淘汰', () => {
    const g = match(0, 1)
    g.players.forEach((a) => (a.bot = false))
    for (let i = 1; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const a = g.players[i]
        a.last = 0
        a.credit = 3
        a.hp = 0
        run(g, 2.18)
        expect(g.players[i].lives).toBe(2 - j)
        if (j < 2) expect(g.players[i].immune).toBeGreaterThan(0)
      }
    expect(g.events.some((e) => e.type === 'streak')).toBe(true)
    expect(g.players[0].kills).toBe(9)
    expect(g.over).toBe(true)
    expect(g.winner).toBe(0)
  })
  it('波次敌人升级增员，存档保留连胜和分数，失败不增加连胜', () => {
    let value = ''
    const store = {
      getItem: () => value,
      setItem: (_: string, v: string) => {
        value = v
      },
    }
    const g = new Game({ mode: 2, level: 0, map: 1, local: false }, store)
    for (let i = 0; i < 3; i++) {
      g.players[1].hp = 0
      run(g, 1.3)
      g.next()
    }
    expect(g.wave).toBe(4)
    expect(g.players.length).toBe(3)
    expect(g.players[1].level).toBe(1)
    g.players[0].hp = 0
    run(g, 1.3)
    expect(g.over).toBe(true)
    expect(records(store)).toEqual({ wave: 3, points: g.points })
    expect(g.points).toBeGreaterThan(2000)
  })
  it('存储被禁用、写满或存档损坏均能继续', () => {
    const broken = () => {
      throw new Error('Storage unavailable')
    }
    expect(records({ getItem: broken, setItem: broken }, { wave: 2, points: 600 })).toEqual({
      wave: 2,
      points: 600,
    })
    expect(records({ getItem: () => '{', setItem: broken })).toEqual({ wave: 0, points: 0 })
    expect(records()).toEqual({ wave: 0, points: 0 })
  })
})
describe('电脑判断', () => {
  it('进阶以上被推到边界外时主动撤回', () => {
    const g = match(1),
      [a, b] = g.players
    a.x = 8.2
    b.x = 10.7
    for (const level of [1, 2]) {
      a.level = level
      expect(decide(g, a).x).toBeLessThan(0)
    }
  })
  it('进阶优先抢空投，入门继续追击', () => {
    const g = match(),
      a = g.players[0]
    run(g, 3.4)
    g.drops[0].z = -1.2
    a.level = 1
    expect(decide(g, a).z).toBeLessThan(0)
    a.level = 0
    expect(decide(g, a).z).toBe(0)
  })
  it('宗师会翻滚反打并在远处使用回旋镖', () => {
    const g = close(),
      [a, b] = g.players
    a.level = 2
    b.attack = 0.16
    expect(decide(g, a).roll).toBe(true)
    b.attack = 0
    b.x = 5
    a.item = 3
    a.ammo = 1
    expect(decide(g, a).light).toBe(true)
  })
})

describe('边界交互', () => {
  it('光刃能命中空手触及不到的目标且起手更快', () => {
    const attempt = (item: number) => {
      const g = match(),
        [a, b] = g.players
      a.x = 0
      a.item = item
      a.ammo = 6
      g.step([{ light: true }])
      run(g, 0.095)
      const hitNow = b.hp
      run(g, 0.3)
      return { hitNow, hp: b.hp }
    }
    expect(attempt(0).hp).toBe(100)
    expect(attempt(1).hitNow).toBeLessThan(100)
  })
  it('持盾延长弹反时机，消耗一次耐久', () => {
    const g = close(),
      [a, b] = g.players
    a.item = 4
    a.ammo = 2
    run(g, 0.088, { block: true })
    g.step([{ block: true }, { light: true }])
    run(g, 0.13, { block: true })
    expect(b.stun).toBeGreaterThan(0.4)
    expect(a.ammo).toBe(1)
  })
  it('无尽模式增援只攻击玩家，不会互相击杀', () => {
    const g = match(0, 2)
    g.wave = 7
    g.begin()
    const [hero, bot, ally] = g.players
    expect(g.opponents(bot)).toEqual([hero])
    expect(g.opponents(hero)).toHaveLength(3)
    bot.x = 0
    bot.z = 0
    bot.item = 2
    bot.ammo = 4
    ally.x = -1
    ally.z = 0
    hero.x = -2
    hero.z = 0
    bot.ai = { release: true }
    bot.decision = 1
    ally.decision = 1
    run(g, 0.48)
    expect(hero.hp).toBeLessThan(100)
    expect(ally.hp).toBe(ally.maxHp)
  })
  it('霓虹广场在道场第二次空投前已补给第二件武器', () => {
    const rooftop = match(2),
      dojo = match()
    run(rooftop, 8)
    run(dojo, 8)
    expect(rooftop.drops).toHaveLength(2)
    expect(dojo.drops).toHaveLength(1)
  })
})
