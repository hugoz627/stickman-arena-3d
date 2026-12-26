import { describe, it, expect } from 'vitest'
import { Game, tick, records, stock, type Command } from '../src/game'
import { missions, campaign, Progress, score, drawCards, type Save } from '../src/campaign'
import { Inputs } from '../src/input'

const duel = (map = 0) => new Game({ mode: 0, map, local: true, level: 1 }, undefined, () => 0)
const stage = (mission = 0, build: number[] = [], store?: Save) =>
  new Game(
    { mode: campaign, map: 0, local: true, level: 1, mission },
    store,
    () => 0,
    new Progress(store),
    build,
  )
function run(g: Game, seconds: number, p1: Command = {}, p2: Command = {}) {
  for (let i = 0; i < Math.round(seconds / tick); i++) g.step([p1, p2])
}
function storage() {
  const db = new Map<string, string>()
  return {
    getItem: (key: string) => db.get(key) ?? null,
    setItem: (key: string, value: string) => {
      db.set(key, value)
    },
  }
}
function spar(perks: number[] = []) {
  const g = duel()
  g.players[0].x = -0.7
  g.players[0].perks = perks
  g.players[1].x = 0.7
  return g
}
describe('击飞与场地机关', () => {
  it.each([0, 1, 2, 3])('场地 %i 重击撞墙反向弹回、伤害与硬直只结算一次', (map) => {
    const g = duel(map),
      [a, b] = g.players
    a.x = 5.25
    b.x = 7.06
    g.step([{ release: true }])
    run(g, 0.44)
    expect(b.vx).toBeLessThan(0)
    expect(b.hp).toBe(73)
    expect(b.stun).toBeGreaterThan(0.44)
    expect(g.events.filter((e) => e.type === 'wall')).toHaveLength(1)
    run(g, 0.3)
    expect(b.hp).toBe(73)
  })
  it.each([0, 2])('场地 %i 的立柱或矮墙也会导致反弹', (map) => {
    const g = duel(map),
      p = map ? g.covers[1] : g.posts[0]
    const [a, b] = g.players
    a.z = b.z = p.z
    a.x = p.x - 4
    b.x = p.x - 2
    a.rage = 100
    g.step([{ ultimate: true }])
    run(g, 0.3)
    expect(b.hp).toBe(52)
    expect(b.vx).toBeLessThan(0)
    expect(b.launched).toBe(false)
  })
  it('壁咚致死仍给攻击人记分，普通跑墙不扣血', () => {
    const g = duel()
    const [a, b] = g.players
    b.hp = 26
    run(g, 1, {}, { x: 1 })
    expect(b.hp).toBe(26)
    a.x = 6
    g.step([{ release: true }])
    run(g, 1.8)
    expect(g.winner).toBe(0)
    expect(a.kills).toBe(1)
  })
  it('钢笼喷火先预警，伤害双方并击退，周期重复', () => {
    const g = duel(1)
    run(g, 1)
    expect(g.hazards.map((h) => h.kind)).toEqual(['fire', 'fire'])
    expect(g.hazards[0].left).toBeGreaterThan(1)
    run(g, 1.3)
    expect(g.players.map((a) => a.hp)).toEqual([100, 100])
    run(g, 0.23)
    for (const a of g.players) {
      expect(a.hp).toBe(88)
      expect(Math.hypot(a.vx, a.vz)).toBeGreaterThan(4)
    }
    expect(g.hazards).toHaveLength(0)
    run(g, 3.1)
    expect(g.hazards).toHaveLength(1)
  })
  it('神殿落雷锁定预警时位置，移出范围可躲避', () => {
    for (const dodge of [false, true]) {
      const g = duel(3),
        hero = g.players[0]
      run(g, 1)
      expect(g.hazards[0]).toMatchObject({ kind: 'bolt', x: hero.x, z: hero.z })
      expect(hero.hp).toBe(100)
      run(g, 1.35, dodge ? { x: 1 } : {})
      expect(hero.hp).toBe(dodge ? 100 : 85)
      expect(g.events.some((e) => e.type === 'bolt')).toBe(true)
    }
  })
  it.each([1, 2, 5, 6, 7])('木箱受击爆出物品 %i，靠近拾取消耗并生效', (item) => {
    const g = duel(),
      a = g.players[0]
    a.hp = 40
    g.crates = [{ x: a.x + 1, z: a.z, item }]
    g.step([{ light: true }])
    run(g, 0.2)
    expect(g.events.some((e) => e.type === 'wood')).toBe(true)
    expect(g.crates).toHaveLength(0)
    expect(g.drops[0].item).toBe(item)
    run(g, 0.3)
    expect(g.drops).toHaveLength(0)
    if (item <= 4) expect([a.item, a.ammo]).toEqual([item, stock[item]])
    if (item === 5) expect(a.hp).toBe(72)
    if (item === 6) expect(a.rage).toBe(59)
    if (item === 7) {
      expect(a.frenzy).toBeGreaterThan(6)
      g.players[1].x = a.x + 1.5
      g.step([{ light: true }])
      run(g, 0.3)
      expect(g.players[1].hp).toBe(88)
      run(g, 7)
      expect(a.frenzy).toBe(0)
    }
    run(g, 10.3)
    expect(g.crates.length).toBeGreaterThan(0)
  })
})
describe('怒气与必杀', () => {
  it('出招、命中、受伤、格挡与弹反分别充能', () => {
    const g = spar(),
      [a, b] = g.players
    g.step([{ light: true }])
    expect(a.rage).toBe(5)
    run(g, 0.2)
    expect(a.rage).toBe(17)
    expect(b.rage).toBeGreaterThan(0)
    for (const early of [false, true]) {
      const h = spar()
      if (early) run(h, 0.3, {}, { block: true })
      run(h, 0.24, { light: true }, { block: true })
      expect(h.players[1].rage).toBe(early ? 10 : 25)
    }
  })
  it.each([0, 1, 2, 3])('模式 %i 怒气不足不能放，满怒范围击飞，短暂无敌后恢复', (mode) => {
    const g = new Game({ map: 0, mode, local: true, level: 0 })
    const a = g.players[0]
    a.x = 0
    a.gain(99)
    g.step([{ ultimate: true }])
    expect(a.rage).toBe(99)
    a.gain(90)
    expect(a.rage).toBe(100)
    g.step([{ ultimate: true }])
    expect(a.rage).toBe(0)
    expect(a.vulnerable).toBe(false)
    for (const b of g.players.slice(1)) expect(b.hp).toBe(Math.max(0, b.maxHp - 40))
    run(g, 2.1)
    expect(a.immune).toBe(0)
  })
  it.each(['KeyH', 'Numpad4', 'Quote'])('键位 %s 为对应玩家发出单次必杀输入', (code) => {
    const input = new Inputs()
    input.keyboard({ code, preventDefault() {} } as KeyboardEvent, true)
    const index = code === 'KeyH' ? 0 : 1
    expect(input.read()[index].ultimate).toBe(true)
    expect(input.read()[index].ultimate).toBeUndefined()
  })
})

describe('四章十关与持久化', () => {
  it('逐关核实场地、每波持械编组、胜利后唯一三选一、连闯生效与终章结算', () => {
    const db = storage()
    const g = stage(0, [], db)
    const layouts = [
      [[0], [0, 0]],
      [[1, 2]],
      [[2]],
      [[0], [1, 0], [0, 0]],
      [[4], [4, 4]],
      [[2, 3]],
      [
        [0, 3],
        [3, 0, 0],
      ],
      [[0, 0], [1, 0], [3, 0, 0], [1]],
      [
        [1, 4],
        [2, 3],
      ],
      [[1]],
    ]
    expect(missions).toHaveLength(10)
    expect(g.humanCount).toBe(1)
    for (const [i, waves] of layouts.entries()) {
      expect(g.cfg.map).toBe([0, 0, 0, 1, 1, 1, 2, 2, 3, 3][i])
      expect(g.index).toBe(i)
      expect(g.choose(0)).toBe(false)
      expect(g.players[0].perks).toHaveLength(i)
      for (const [index, items] of waves.entries()) {
        expect(g.wave).toBe(index + 1)
        expect(g.result).toBe(false)
        const [a, ...bots] = g.players
        expect(bots.map((b) => b.item)).toEqual(items)
        for (const b of bots) {
          expect(g.opponents(b)).toEqual([a])
          b.hp = 0
        }
        const final = index === waves.length - 1
        run(g, final ? 1.2 : 0.46)
        expect(g.result).toBe(final)
      }
      expect(g.stars).toEqual([true, true, true])
      expect(g.winner).toBe(0)
      expect(new Progress(db).unlocked).toBe(Math.min(9, i + 1))
      expect(g.over).toBe(i === 9)
      if (i < 9) {
        expect(new Set(g.cards).size).toBe(3)
        expect(g.choose(4)).toBe(false)
        const selected = g.cards[1]
        expect(g.choose(1)).toBe(true)
        expect(g.players[0].perks).toContain(selected)
      } else {
        expect(g.cards).toHaveLength(0)
        expect(g.choose(0)).toBe(false)
      }
    }
    expect(new Progress(db).stars).toEqual(Array(10).fill(3))
  })
  it('兵器突围加快首轮空投，铁笼试炼缩短喷火周期', () => {
    const g = stage(1),
      h = stage(4)
    run(g, 0.8)
    expect(g.drops[0].delay).toBeGreaterThan(0)
    run(h, 1)
    expect(h.hazardTime).toBeLessThan(2.7)
  })
  it('失败无星、不能继续连闯', () => {
    const g = stage()
    g.players[0].hp = 0
    run(g, 1.3)
    expect(g.result).toBe(true)
    expect(g.progress.unlocked).toBe(0)
    expect(g.stars).toEqual([false, false, false])
    expect(g.cards).toEqual([])
    expect(g.choose(0)).toBe(false)
  })
  it('正好六成生命和指定时限也算三星，各条件独立', () => {
    expect(score(true, 75, 125, 45, 45)).toEqual([true, true, true])
    expect(score(true, 74, 125, 45, 45)).toEqual([true, false, true])
    expect(score(true, 60, 100, 45.1, 45)).toEqual([true, true, false])
    expect(score(false, 100, 100, 1, 45)).toEqual([false, false, false])
  })
  it('保留最高星，禁止跳关写入，兼容无尽纪录', () => {
    const db = storage(),
      p = new Progress(db)
    records(db, { points: 6800, wave: 5 })
    p.record(1, [true, true, true])
    expect(p.unlocked).toBe(0)
    p.record(0, [true, true, false])
    p.record(0, [true, false, false])
    expect(new Progress(db).stars[0]).toBe(2)
    p.record(0, [true, true, true])
    expect(new Progress(db).stars[0]).toBe(3)
    expect(records(db)).toEqual({ points: 6800, wave: 5 })
  })
  it.each(['{', '{}', 'null', '[4]', '[0,3]', '["3"]', '[2.5]'])('无效存档 %s 降级', (raw) => {
    const p = new Progress({ getItem: () => raw, setItem() {} })
    expect(p.unlocked).toBe(0)
    expect(p.stars).toHaveLength(10)
  })
  it('读写抛错仍保留会话内最高星', () => {
    const fail = () => {
      throw new Error('No storage')
    }
    const p = new Progress({ getItem: fail, setItem: fail })
    p.record(0, [true, true, true])
    expect(p.stars[0]).toBe(3)
    expect(p.unlocked).toBe(1)
  })
})
describe('首领蓄势、破防与狂暴', () => {
  function boss(index = 2) {
    const g = stage(index)
    const [a, b] = g.players
    b.x = 0
    b.decision = 20
    a.x = -1.8
    g.hazardTime = 100
    run(g, 1)
    return g
  }
  it('铁岳霸主蓄力霸体减伤、免硬直，红圈到期才砸地', () => {
    const g = boss(),
      [a, b] = g.players
    expect(g.hazards[0]).toMatchObject({ kind: 'slam', owner: 1 })
    g.step([{ light: true }])
    run(g, 0.45)
    expect(a.hp).toBe(100)
    expect(b.stun).toBe(0)
    expect(b.casting).toBe(true)
    expect(b.shield).toBeLessThan(b.maxShield)
    expect(b.hp).toBeGreaterThan(b.maxHp - 8)
    run(g, 0.82)
    expect(a.hp).toBe(80)
    expect(b.casting).toBe(false)
    expect(g.events.some((e) => e.type === 'quake')).toBe(true)
  })
  it('满怒必杀击破蓄力护盾，中止预警并长硬直', () => {
    const g = boss(),
      [a, b] = g.players
    a.rage = 100
    g.step([{ ultimate: true }])
    expect(b.shield).toBe(0)
    expect(b.casting).toBe(false)
    expect(g.hazards).toHaveLength(0)
    expect(b.stun).toBeGreaterThan(1.5)
    run(g, 1.8)
    expect(a.hp).toBe(100)
  })
  it('赤焰双煞为双盾同队，近战追击，远程开镖', () => {
    const g = stage(5),
      [a, b, c] = g.players
    expect(b.shield * c.shield).toBeGreaterThan(0)
    expect(g.opponents(c)).toEqual([a])
    run(g, 0.84)
    expect(b.x).toBeLessThan(3)
    expect(g.events.some((e) => e.id === c.id && e.type === 'throw')).toBe(true)
    expect(b.hp).toBe(b.maxHp)
  })
  it('墨渊影袭突进，半血重铸护盾并变色提速，仅触发一次', () => {
    const g = boss(9),
      [a, b] = g.players
    expect(g.hazards[0].kind).toBe('dash')
    run(g, 0.95)
    expect(a.hp).toBe(80)
    expect(b.x).toBeLessThan(-0.1)
    b.hp = b.maxHp * 0.5
    b.shield = 0
    const color = b.color
    run(g, 0.1)
    expect(b.phase).toBe(2)
    expect(b.color).not.toBe(color)
    expect(b.shield).toBe(b.maxShield)
    expect(b.pace).toBeGreaterThan(1)
    run(g, 0.2)
    expect(g.events.filter((e) => e.type === 'rage')).toHaveLength(1)
  })
  it('墨渊扇斩锁定朝向，绕背无伤', () => {
    for (const evade of [false, true]) {
      const g = stage(9),
        [hero, b] = g.players
      g.hazardTime = 50
      b.skills = 1
      b.x = 0
      b.decision = 5
      run(g, 1.1)
      expect(g.hazards[0].kind).toBe('cut')
      if (evade) hero.x = 3.1
      run(g, 1.05)
      expect(hero.hp).toBe(evade ? 100 : 80)
    }
  })
})
describe('强化效果', () => {
  it('九次抽卡都提供三个互异且未选择过的强化', () => {
    const build: number[] = []
    for (let i = 0; i < 9; i++) {
      const choices = drawCards(build, () => 0.992)
      expect(new Set([...build, ...choices]).size).toBe(build.length + 3)
      build.push(choices[0])
    }
  })
  it('嗜血回复，烈焰持续伤害，暴击提高伤害并发出金光事件', () => {
    const g = spar([0, 2, 3]),
      [a, b] = g.players
    a.hp = 60
    g.step([{ light: true }])
    run(g, 0.23)
    expect(a.hp).toBeCloseTo(60 + 8 * 1.8 * 0.15)
    expect(g.events.some((e) => e.type === 'critical')).toBe(true)
    expect(b.burn).toBeGreaterThan(1)
    run(g, 2.5)
    expect(b.hp).toBeCloseTo(100 - 8 * 1.8 - 10)
  })
  it('壁咚大师增加撞墙伤害与硬直时间', () => {
    const g = spar([1]),
      [a, b] = g.players
    a.x = 5.25
    b.x = 7.06
    g.step([{ release: true }])
    run(g, 0.44)
    expect(b.hp).toBe(65)
    expect(b.stun).toBeGreaterThan(0.75)
  })
  it('爆裂翻滚原地震退，幻影护身缩短冷却', () => {
    const g = spar([4, 10]),
      [a, b] = g.players
    g.step([{ roll: true, x: -1 }])
    expect(g.events.find((e) => e.type === 'quake')?.x).toBe(-0.7)
    expect(b.vx).toBeGreaterThan(0)
    expect(b.hp).toBe(90)
    expect(a.cooldown).toBeLessThan(0.8)
  })
  it('狂怒快充、必杀增伤', () => {
    const g = spar([5]),
      [a, b] = g.players
    a.gain(60)
    expect(a.rage).toBe(90)
    a.gain(10)
    g.step([{ ultimate: true }])
    expect(b.hp).toBe(44)
  })
  it('铁壁提高最大生命并补满，疾风与气定改变跑速和体力恢复', () => {
    const g = stage(0, [6, 8, 9]),
      a = g.players[0]
    expect(a.maxHp).toBe(125)
    expect(a.hp).toBe(125)
    a.stamina = 20
    run(g, 0.5, { x: 1 })
    expect(a.speed).toBeGreaterThan(7)
    expect(a.stamina).toBeCloseTo(43)
  })
  it('武器大师新武器耐久增加，攻速提高，丢弃再拾取不复制耐久', () => {
    const g = spar([7]),
      a = g.players[0]
    g.players[1].x = 6
    a.x = 0
    run(g, 3.4)
    expect(a.ammo).toBe(18)
    g.step([{ pick: true }])
    run(g, 1.3)
    expect(a.ammo).toBe(18)
    g.step([{ light: true }])
    expect(a.duration).toBeCloseTo(0.31 * 0.82 * 0.8)
  })
})

describe('击退后的输入', () => {
  it('受击攒满怒气允许必杀反击并解除自身硬直', () => {
    const g = spar()
    const [a, b] = g.players
    a.rage = 99
    g.step([{}, { light: true }])
    run(g, 0.18)
    expect(a.stun).toBeGreaterThan(0)
    expect(a.rage).toBe(100)
    g.step([{ ultimate: true }])
    expect(a.stun).toBe(0)
    expect(a.immune).toBeGreaterThan(0)
    expect(b.hp).toBe(60)
  })
  it('前次击飞结束，主动翻滚撞墙不再结算壁咚', () => {
    const g = spar(),
      b = g.players[1]
    g.step([{ release: true }])
    run(g, 1.3)
    const hp = b.hp
    b.x = 7.27
    g.step([{}, { roll: true, x: 1 }])
    expect(b.roll).toBeGreaterThan(0)
    run(g, 0.4)
    expect(b.hp).toBe(hp)
    expect(b.x).toBeLessThan(8)
  })
})
