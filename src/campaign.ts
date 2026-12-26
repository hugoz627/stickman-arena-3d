export const maps = ['竹林武馆大院', '地下钢铁格斗笼', '霓虹街头广场', '赤月宗师神殿']
export const chapters = ['竹影初锋', '熔火铁牢', '雨夜追击', '赤月终局']
export const campaign = 3

export type Enemy = {
  name: string
  hp: number
  item: number
  level: number
  speed?: number
  scale?: number
  shield?: number
}
type Mission = { name: string; map: number; limit: number; goal: string; waves: Enemy[][]; boss?: string }
const pupil = { name: '弟子', hp: 36, item: 0, level: 0 }
const sword = { name: '剑客', hp: 55, item: 1, level: 0 }
const hammer = { name: '力士', hp: 68, item: 2, level: 0, scale: 1.12 }
const rush = { name: '快拳', hp: 42, item: 0, level: 1, speed: 1.18 }
const guard = { name: '铁卫', hp: 64, item: 4, level: 1 }
const shadow = { name: '刺客', hp: 48, item: 0, level: 2, speed: 1.32 }
const ranged = { name: '镖师', hp: 46, item: 3, level: 1 }
const elite = (item: number): Enemy => ({
  name: ['', '青龙', '白虎', '朱雀', '玄武'][item],
  item,
  hp: 85,
  level: 2,
  scale: 1.12,
})
export const missions: Mission[] = [
  {
    name: '武馆初试',
    map: 0,
    limit: 45,
    goal: '击破木箱补给，击败两波弟子',
    waves: [[pupil], [pupil, pupil]],
  },
  { name: '兵器突围', map: 0, limit: 50, goal: '抢夺兵器，迎战剑客与力士', waves: [[sword, hammer]] },
  {
    name: '铁岳霸主',
    map: 0,
    limit: 65,
    goal: '躲开砸地，破盾追击',
    boss: '铁岳霸主',
    waves: [[{ ...hammer, name: '铁岳霸主', hp: 175, shield: 62, scale: 1.44, level: 1 }]],
  },
  {
    name: '铁笼混战',
    map: 1,
    limit: 65,
    goal: '借墙连击，化解三波围攻',
    waves: [[rush], [sword, rush], [rush, rush]],
  },
  { name: '烈焰试炼', map: 1, limit: 70, goal: '引敌入火，突破铁卫防线', waves: [[guard], [guard, guard]] },
  {
    name: '赤焰双煞',
    map: 1,
    limit: 80,
    goal: '拉开双煞，逐个破盾',
    boss: '赤焰双煞',
    waves: [
      [
        { ...hammer, name: '赤煞', hp: 112, level: 1, shield: 42, scale: 1.27 },
        { ...ranged, name: '焰煞', hp: 85, shield: 38, scale: 1.1 },
      ],
    ],
  },
  {
    name: '霓虹伏击',
    map: 2,
    limit: 75,
    goal: '利用空投反制刺客与镖师',
    waves: [
      [shadow, ranged],
      [ranged, shadow, rush],
    ],
  },
  {
    name: '街头突围战',
    map: 2,
    limit: 95,
    goal: '借加速带拉开增援，击败精英',
    waves: [[rush, rush], [sword, shadow], [ranged, rush, rush], [elite(1)]],
  },
  {
    name: '四大护法',
    map: 3,
    limit: 105,
    goal: '闪避落雷，迎战四位护法',
    waves: [
      [elite(1), elite(4)],
      [elite(2), elite(3)],
    ],
  },
  {
    name: '暗影宗师·墨渊',
    map: 3,
    limit: 120,
    goal: '避开影袭，击败狂暴宗师',
    boss: '暗影宗师·墨渊',
    waves: [[{ name: '墨渊', hp: 305, item: 1, shield: 78, level: 2, scale: 1.32 }]],
  },
]

export const perks = [
  ['嗜血战意', '命中时回复伤害量的 15%', '血', 'fire', '#ff626a'],
  ['壁咚大师', '撞墙额外造成 8 点伤害，硬直延长 0.3 秒', '壁', 'arena', '#ffb449'],
  ['烈焰附魔', '每次命中点燃敌人，2 秒内灼烧 10 点生命', '焰', 'fire', '#ff8751'],
  ['雷霆暴击', '25% 概率造成 1.8 倍金光暴击', '雷', 'bolt', '#ffda52'],
  ['爆裂翻滚', '翻滚起点爆发冲击波，震退近敌', '滚', 'restart', '#5fe7ff'],
  ['狂怒涌动', '怒气获取增加 50%，必杀伤害提升 40%', '怒', 'bolt', '#ff72da'],
  ['铁壁体魄', '最大生命增加 25 点并回满生命', '体', 'shield', '#56efbc'],
  ['武器大师', '新武器耐久增加 50%，持械攻速提升 25%', '武', 'swords', '#8dbaff'],
  ['疾风步', '基础移动速度提升 20%', '风', 'right', '#56dfff'],
  ['气定神闲', '体力恢复速度翻倍', '气', 'user', '#c292ff'],
  ['幻影护身', '翻滚冷却缩短至 0.72 秒', '影', 'group', '#c785ff'],
] as const
export function drawCards(build: number[], random: () => number) {
  const pool = perks.map((_, i) => i).filter((i) => !build.includes(i))
  return Array.from({ length: 3 }, () => pool.splice(Math.floor(random() * pool.length), 1)[0])
}

export type Save = Pick<Storage, 'getItem' | 'setItem'>
const key = 'stickman-arena-campaign-v2'
export function score(won: boolean, hp: number, max: number, seconds: number, limit: number) {
  return [won, won && hp >= max * 0.6, won && seconds <= limit]
}
// 只信任连续通过的关卡。即使写入失败，本次会话也可继续解锁与重玩。
export class Progress {
  stars: number[] = missions.map(() => 0)
  constructor(private store?: Save) {
    try {
      const saved = JSON.parse(store?.getItem(key) ?? '[]')
      if (Array.isArray(saved))
        for (const [i, n] of saved.slice(0, missions.length).entries()) {
          if (!Number.isInteger(n) || n < 1 || n > 3) break
          this.stars[i] = n
        }
    } catch {
      /* 损坏存档按新进度处理 */
    }
  }
  get unlocked() {
    return Math.min(missions.length - 1, this.stars.filter(Boolean).length)
  }
  record(index: number, conditions: boolean[]) {
    if (index > this.unlocked || !conditions[0]) return
    this.stars[index] = Math.max(this.stars[index], conditions.filter(Boolean).length)
    try {
      this.store?.setItem(key, JSON.stringify(this.stars))
    } catch {
      /* 保留内存进度 */
    }
  }
}
