import '@fontsource/noto-sans-sc/chinese-simplified-900.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import './style.css'
import { Game, names, colors, levels, modes, weapons, tick, type Settings } from './game'
import { campaign, missions, chapters, maps, perks, Progress } from './campaign'
import { Sound } from './audio'
import { Inputs } from './input'
import { View } from './view'
import { icon } from './icons'
const el = (id: string) => document.getElementById(id)!
const root = el('interface'),
  sound = new Sound(),
  input = new Inputs()
let store: Storage | undefined
try {
  store = window.localStorage
} catch {
  /* 禁用存储时保留会话成绩 */
}
const progress = new Progress(store)
const cfg: Settings = { map: 0, mode: campaign, level: 1, local: false }
let game = new Game({ ...cfg }, store)
let view: View
try {
  view = new View(el('scene') as HTMLCanvasElement)
} catch (e) {
  root.innerHTML = '<article>无法启动立体擂台，请在支持 WebGL 2 的浏览器中打开并启用硬件加速。</article>'
  throw e
}
type Screen = 'title' | 'play' | 'pause' | 'result' | 'map' | 'cards'
let screen: Screen = 'title',
  help = false,
  acc = 0,
  prev = 0
const symbol = ['swords', 'group', 'fire', 'arena']
const rules = ['一对一 · 五局三胜', '各自为战 · 每人三命', '迎击敌潮 · 挑战纪录', '四章十关 · 连闯强化']
function btn(key: string, text: string, style = '', label = '') {
  return (
    '<button data-act="' +
    key +
    '" class="' +
    style +
    '" ' +
    (label ? 'aria-label="' + label + '"' : '') +
    '>' +
    text +
    '</button>'
  )
}
function soundButton() {
  return btn('sound', icon(sound.muted ? 'mute' : 'sound'), 'square', sound.muted ? '打开声音' : '静音')
}
function chooser(key: string, value: string, label: string) {
  return (
    '<div class="choose ' +
    key +
    '">' +
    btn(key + '-', icon('left'), '', '上一个' + label) +
    '<span>' +
    value +
    '</span>' +
    btn(key + '+', icon('right'), '', '下一个' + label) +
    '</div>'
  )
}
function menu() {
  screen = 'title'
  input.clear()
  help = false
  game = new Game({ map: 0, mode: 0, level: 1, local: true }, store)
  view.reset(game, true)
  options()
}
function options() {
  const local = cfg.mode === 0 && cfg.local
  root.innerHTML =
    '<main><nav>' +
    soundButton() +
    btn('help', icon('help') + '操作说明', 'guide') +
    '</nav>' +
    '<section class="home"><header><div class="slash"></div><h1>火柴人<span>决斗场</span></h1><div class="brand"><i></i> STICKMAN ARENA <b>3D</b> <i></i></div></header>' +
    '<div class="modes">' +
    [campaign, 0, 1, 2]
      .map((i) =>
        btn(
          'mode' + i,
          icon(symbol[i]) +
            '<span>' +
            modes[i] +
            '<small>' +
            rules[i] +
            '</small></span><em>' +
            ['1V1', '4P', '∞', '10'][i] +
            '</em>',
          cfg.mode === i ? 'selected' : '',
        ),
      )
      .join('') +
    '</div>' +
    '<div class="row">' +
    (cfg.mode === 0 ? chooser('opponent', local ? '本地双人' : '单人对战', '对手') : '') +
    (cfg.mode === campaign
      ? '<strong>已解锁　' + (progress.unlocked + 1) + ' / 10　　 ★　' + total() + ' / 30</strong>'
      : cfg.mode === 2
        ? '<strong>最高连胜　' + game.best.wave + ' 波　 ·　 最高分　' + game.best.points + '</strong>'
        : local
          ? '<strong>双人同屏</strong>'
          : chooser('level', '电脑 · ' + levels[cfg.level], '难度')) +
    '</div>' +
    btn('start', (cfg.mode === campaign ? '进入主线' : '开始战斗') + ' <span>❯❯</span>', 'primary start') +
    '</section>' +
    (cfg.mode === campaign
      ? '<aside class="chapterHint">' +
        icon('arena') +
        '<div><small>下一战　/　' +
        number(progress.unlocked) +
        '</small>' +
        missions[progress.unlocked].name +
        '</div></aside>'
      : '<aside><div class="mapbox">' +
        btn('map-', icon('left'), '', '上一张地图') +
        icon('arena') +
        '<div><small>选择场地　0' +
        (cfg.map + 1) +
        ' / 04</small>' +
        maps[cfg.map] +
        '</div>' +
        btn('map+', icon('right'), '', '下一张地图') +
        '</div></aside>') +
    '</main>'
}
const number = (i: number) => String(i + 1).padStart(2, '0')
const total = () => progress.stars.reduce((n, v) => n + v, 0)
function mapPanel() {
  screen = 'map'
  input.clear()
  const next = progress.unlocked
  const groups = chapters
    .map((title, i) => {
      const stages = missions
        .map((m, j) => {
          if (m.map !== i) return ''
          const locked = j > next
          const stars = progress.stars[j]
          return `<button data-act="stage${j}" ${locked ? 'disabled' : ''} class="mission ${j === next ? 'current' : ''}">
        <em>${number(j)}</em><span>${m.name}${m.boss ? '<small>首领</small>' : ''}</span>
        <b>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</b>
        <strong>${locked ? icon('lock') : stars ? '重玩' : '挑战'}</strong></button>`
        })
        .join('')
      return `<section style="--tint:${['#52eab5', '#ff9c56', '#5de8ff', '#ff6788'][i]}"><h3><i>0${i + 1}</i>${title}<small>${maps[i]}</small></h3>${stages}</section>`
    })
    .join('')
  root.innerHTML = `<div class="shade" id="map"><article>
    <div class="heading"><h2>主线闯关</h2><b>★ ${total()} / 30</b>${btn('home', icon('close'), 'square', '返回主界面')}</div>
    <div class="chapters">${groups}</div>
    <p>每关三星　通关　·　生命 ≥ 60%　·　限时胜利</p>
    ${btn('stage' + next, (progress.stars[next] ? '重玩' : '继续') + '　' + number(next) + '　' + missions[next].name + '　❯', 'primary')}
  </article></div>`
}
function cards() {
  screen = 'cards'
  const options = game.cards
    .map((id, i) => {
      const [title, description, , glyph, color] = perks[id]
      return `<button data-act="card${i}" style="--tint:${color}"><em>0${i + 1}</em><i>${icon(glyph)}</i><span><b>${title}</b><small>${description}</small></span><strong>选取　❯</strong></button>`
    })
    .join('')
  root.innerHTML = `<div id="cards" class="shade"><article><small>第 ${number(game.index)} 关　/　胜利奖励</small>
    <h2>选择一项强化</h2><p>点击卡牌或按 1 / 2 / 3，强化持续至本次连闯结束</p>
    <div class="cards">${options}</div>
    <footer>下一战　${number(game.index + 1)}　${missions[game.index + 1].name}</footer></article></div>`
}
function begin(build: number[] = []) {
  game = new Game({ ...cfg }, store, Math.random, progress, build)
  play(true)
}
function play(reset = false) {
  screen = 'play'
  input.clear()
  acc = 0
  if (reset) {
    view.reset(game)
    toastTime = 0
    view.draw(game, 0, 0)
  }
  root.innerHTML =
    '<div id="roster">' +
    roster() +
    '</div>' +
    '<div id="feed"></div><div id="toast"></div><div class="tools">' +
    soundButton() +
    btn('pause', icon('pause'), 'square', '暂停') +
    '</div>' +
    '<div id="hints">' +
    (game.humanCount === 1
      ? 'WASD 移动　空格 跳跃　J 轻攻　K 蓄力　L 格挡　U 翻滚　E 拾取　H 必杀'
      : '玩家一　WASD / 空格 / J K L U E H　　玩家二　方向键 / 回车 / I O P ；。 单引号') +
    '　　Esc 暂停</div>' +
    '<div id="touch"><div id="stick"><i></i></div><div class="buttons">' +
    ['light', 'heavy', 'jump', 'roll', 'block', 'pick', 'ultimate']
      .map(
        (v, i) =>
          '<button data-move="' +
          v +
          '">' +
          ['轻攻', '重击', '跳跃', '翻滚', '格挡', '拾取', '必杀'][i] +
          '</button>',
      )
      .join('') +
    '</div></div>'
  input.touch()
  hud()
}
function roster() {
  return (
    '<div id="hud" class="' +
    (game.players.length > 2 ? 'many' : '') +
    '">' +
    game.players
      .map((a) => {
        const i = a.id
        return (
          '<section class="stat' +
          (a.maxShield ? ' boss' : '') +
          '" id="stat' +
          i +
          '" style="--team:' +
          a.color +
          '"><div class="portrait"><i></i></div><div class="bars"><div class="info"><b>' +
          (a.maxShield
            ? '首领 ' + (game.index === 9 ? game.mission?.name : a.name)
            : a.name || tag(i) + ' ' + names[i]) +
          '</b><span id="wins' +
          i +
          '"></span></div><div class="hp"><i id="hp' +
          i +
          '"></i><em id="value' +
          i +
          '"></em></div><div class="energy"><i id="en' +
          i +
          '"></i></div><div class="rage"><i id="rage' +
          i +
          '"></i><small id="power' +
          i +
          '"></small></div><div class="data"><span id="weapon' +
          i +
          '"></span><b id="mult' +
          i +
          '"></b></div></div></section>'
        )
      })
      .join('') +
    '<div class="round"><b id="clock"></b><small id="status"></small></div></div>' +
    '<div class="notice">' +
    (game.mission
      ? `<div id="goal">${number(game.index)} · ${game.mission.name}<span>${game.mission.goal}　/　${game.mission.limit} 秒</span></div>`
      : '') +
    '<div id="badges">' +
    game.build
      .map((id) => `<b title="${perks[id][0]}" style="--tint:${perks[id][4]}">${perks[id][2]}</b>`)
      .join('') +
    '</div></div>' +
    '<div id="labels">' +
    game.players
      .map((a) => '<b id="tag' + a.id + '" style="--team:' + a.color + '">' + tag(a.id) + '</b>')
      .join('') +
    '</div>'
  )
}
function tag(i: number) {
  if (game.players[i].name) return game.players[i].name
  return game.players[i].bot ? '电脑' + (game.players.length > 2 ? i : '') : 'P' + (i + 1)
}
function write(id: string, txt: string) {
  if (el(id).textContent !== txt) el(id).textContent = txt
}
let toastTime = 0,
  toastText = ''
function hud() {
  const { mode } = game.cfg
  const sec = Math.floor(game.t)
  write('clock', String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'))
  write(
    'status',
    mode === 0
      ? '第 ' + game.round + ' 局'
      : mode === 1
        ? '三命混战'
        : game.mission
          ? game.wave + ' / ' + game.mission.waves.length + ' 波'
          : '第 ' + game.wave + ' 波',
  )
  for (const a of game.players) {
    const i = a.id
    const stat = el('stat' + i)
    stat.style.setProperty('--team', a.color)
    stat.classList.toggle('out', a.dead)
    write(
      'wins' + i,
      game.mission
        ? a.phase === 2
          ? '狂暴'
          : a.casting
            ? '蓄势'
            : i
              ? ''
              : '主角'
        : mode === 0
          ? '◆'.repeat(a.wins) + '◇'.repeat(3 - a.wins)
          : mode === 1
            ? '♥'.repeat(a.lives) + ' ' + a.kills + ' 击倒'
            : i
              ? ''
              : '得分 ' + game.points,
    )
    el('hp' + i).style.width = (100 * a.hp) / a.maxHp + '%'
    const meter = a.maxShield ? (100 * a.shield) / a.maxShield : a.rage
    el('en' + i).style.width = a.stamina + '%'
    el('rage' + i).style.width = meter + '%'
    stat.classList.toggle('full', !a.maxShield && meter >= 100)
    write(
      'power' + i,
      a.maxShield
        ? '护盾 ' + a.shield.toFixed(0)
        : meter >= 100
          ? '必杀就绪'
          : '怒气 ' + Math.floor(a.rage) + '%',
    )
    if (!i) document.querySelector('[data-move=ultimate]')?.classList.toggle('full', meter >= 100)
    write('value' + i, '' + Math.ceil(a.hp))
    write(
      'weapon' + i,
      a.dead
        ? a.lives
          ? '即将返场'
          : '已淘汰'
        : (a.frenzy ? '狂暴 · ' : '') +
            weapons[a.item] +
            (a.item && !a.maxShield ? ' ×' + a.ammo : '') +
            (a.cooldown ? ' · ' + a.cooldown.toFixed(1) + '秒' : ''),
    )
    write('mult' + i, a.cooldown && innerWidth < 600 ? '' : '×' + a.factor.toFixed(2))
    const label = el('tag' + i),
      p = view.project(a.x, a.y + 3.05 * a.scale, a.z)
    label.style.setProperty('--team', a.color)
    label.style.display = a.dead ? 'none' : ''
    const top = el('hud').getBoundingClientRect().bottom + (innerWidth < 800 ? 108 : 85)
    label.style.left = Math.max(45, Math.min(innerWidth - 45, p.x)) + 'px'
    label.style.top = Math.max(top, Math.min(innerHeight * (innerWidth < 800 ? 0.67 : 0.81), p.y)) + 'px'
    write(
      'tag' + i,
      a.casting
        ? '蓄势'
        : a.charge
          ? '蓄力 ' + Math.round(a.charge * 107) + '%'
          : a.guarding
            ? '格挡'
            : tag(i),
    )
  }
  // 近身混战时将重叠的姓名标签错开。
  const tags = [...document.querySelectorAll<HTMLElement>('#labels b')].filter((tag) => !tag.style.display)
  const slots: DOMRect[] = []
  for (const tag of tags) {
    const pos = tag.getBoundingClientRect()
    const original = pos.x
    for (let shift = 0; shift <= tags.length * 2; shift++) {
      if (shift)
        pos.x = Math.min(
          innerWidth - pos.width - 4,
          Math.max(4, original + (pos.width + 13) * Math.ceil(shift / 2) * (shift % 2 ? -1 : 1)),
        )
      if (
        !slots.some(
          (r) =>
            r.bottom + 4 > pos.top &&
            r.top - 4 < pos.bottom &&
            r.right + 4 > pos.left &&
            r.left - 4 < pos.right,
        )
      )
        break
    }
    tag.style.left = pos.x + pos.width / 2 + 'px'
    slots.push(pos)
  }
  write(
    'feed',
    game.feed
      .slice(0, innerWidth < 800 ? 2 : 3)
      .map((f) => f.text)
      .join('　'),
  )
  for (const e of game.events) {
    const message = (
      {
        parry: '完美弹反',
        wall: '壁咚！',
        ultimate: '炽焰裂空斩',
        rage: '狂暴觉醒',
        critical: '雷霆暴击',
      } as Record<string, string>
    )[e.type]
    if (message) {
      toastTime = game.t + 0.53
      toastText = message
    }
  }
  write(
    'toast',
    game.ko
      ? '击倒！'
      : game.t < toastTime
        ? toastText
        : game.drops.some((d) => d.delay > 0)
          ? '兵器即将空投'
          : '',
  )
}
function pause() {
  screen = 'pause'
  input.clear()
  root.insertAdjacentHTML(
    'beforeend',
    '<div class="shade" id="pause"><article><h2>战斗暂停</h2><p>' +
      modes[cfg.mode] +
      '　 /　 ' +
      maps[game.cfg.map] +
      '</p>' +
      btn('resume', icon('play') + '继续战斗', 'primary') +
      btn('restart', icon('restart') + '重新开局') +
      (game.mission
        ? btn('campaign', icon('arena') + '返回选关')
        : btn('map+', icon('arena') + '切换至' + maps[(cfg.map + 1) % maps.length])) +
      btn('home', icon('grid') + '更换模式 / 主界面') +
      btn('help', icon('help') + '操作说明') +
      volume() +
      '</article></div>',
  )
}
function volume() {
  return (
    '<label>' +
    soundButton() +
    '音量<input aria-label="音量" type="range" min="0" max="100" value="' +
    Math.round(sound.volume * 100) +
    '"></label>'
  )
}
function guide() {
  help = true
  root.insertAdjacentHTML(
    'beforeend',
    '<div class="shade" id="guide"><article>' +
      btn('close', icon('close'), 'square close', '关闭') +
      '<h2>操作说明</h2>' +
      '<table><thead><tr><th>动作</th><th>玩家一</th><th>玩家二</th></tr></thead><tbody>' +
      [
        ['移动', 'W A S D', '方向键'],
        ['跳跃 / 空中受身', '空格', '回车 或 /'],
        ['三连轻攻', 'J', 'I 或 小键盘 1'],
        ['重击 / 长按蓄力', 'K', 'O 或 小键盘 2'],
        ['格挡 / 弹反', 'L', 'P 或 小键盘 3'],
        ['翻滚', 'Shift 或 U', '分号 或 小键盘 0'],
        ['拾取 / 丢弃', 'E', '句号键'],
        ['满怒必杀', 'H', '单引号 或 小键盘 4'],
      ]
        .map((r) => '<tr>' + r.map((v) => '<td>' + v + '</td>').join('') + '</tr>')
        .join('') +
      '</tbody></table>' +
      '<p>生命耗尽即倒下，击飞撞墙追加伤害和硬直。受伤会放大击飞距离。细黄条为体力，靠近武器自动拾取。连按两次跳跃可翻身，受击腾空后按跳跃可受身。</p><p>攻击将至时格挡可弹反。重击破柱，攻击木箱获补给。蓝圈弹跳，箭头加速，避开红紫预警圈。满怒必杀能解硬直、破盾。按 Esc 暂停或恢复，触屏使用左摇杆和右侧按钮。</p>' +
      volume() +
      '</article></div>',
  )
}
function result() {
  screen = 'result'
  input.clear()
  const mode = cfg.mode,
    win = game.winner === 0
  if (game.mission) {
    const hero = game.players[0]
    const goals = [
      '击败全部敌人',
      '剩余生命 ≥ 60%　·　' + Math.floor((hero.hp / hero.maxHp) * 100) + '%',
      game.mission.limit + ' 秒内通关　·　' + game.t.toFixed(1) + ' 秒',
    ]
    root.insertAdjacentHTML(
      'beforeend',
      `<div id="result" class="shade"><article style="--team:var(--yellow)">
      <small>${number(game.index)} · ${game.mission.name}</small>
      <h2>${win ? (game.over ? '终章凯旋' : '闯关成功') : '挑战失败'}</h2>
      <div class="goals">${goals.map((label, i) => `<div class="${game.stars[i] ? 'earned' : ''}">${game.stars[i] ? '★' : '☆'}　${label}</div>`).join('')}</div>
      ${game.over ? btn('restart', '重玩本关', 'primary') : btn('upgrade', '选取强化　❯', 'primary')}
      ${btn('campaign', '返回选关')}${btn('home', '返回主界面')}</article></div>`,
    )
    return
  }
  const title =
    mode === 2 ? (win ? '本波胜利' : '挑战结束') : names[game.winner] + (game.over ? '夺冠！' : '胜出！')
  const score =
    mode === 2
      ? '连胜 ' + (game.wave - Number(!win)) + ' 波　　' + game.points + ' 分'
      : mode === 0
        ? game.players[0].wins + '　:　' + game.players[1].wins
        : game.players[game.winner].kills + ' 次击飞'
  root.insertAdjacentHTML(
    'beforeend',
    '<div id="result" class="shade"><article style="--team:' +
      colors[game.winner] +
      '"><small>' +
      modes[mode] +
      '　 /　 ' +
      (game.over ? '最终战绩' : mode === 0 ? '第 ' + game.round + ' 局' : '第 ' + game.wave + ' 波') +
      '</small><h2>' +
      title +
      '</h2><div class="score">' +
      score +
      '</div>' +
      (mode === 2 ? '<p>最高连胜 ' + game.best.wave + ' 波　最高分 ' + game.best.points + '</p>' : '') +
      btn(
        game.over ? 'restart' : 'next',
        game.over ? '再战一场' : mode === 0 ? '下一局' : '迎战下一波',
        'primary',
      ) +
      btn('home', '返回主界面') +
      '</article></div>',
  )
}
function action(key: string) {
  if (key === 'sound') {
    sound.muted = !sound.muted
    sound.mix()
    document.querySelectorAll('[data-act=sound]').forEach((b) => (b.outerHTML = soundButton()))
    return
  }
  sound.play('ui')
  if (key === 'help') return guide()
  if (key === 'close') {
    help = false
    el('guide').remove()
    return
  }
  if (key === 'home') return menu()
  if (key === 'pause') return pause()
  if (key === 'resume') return play()
  toastTime = 0
  if (key === 'campaign' || (key === 'start' && cfg.mode === campaign)) return mapPanel()
  if (key.startsWith('stage')) {
    const index = Number(key.slice(5))
    if (index > progress.unlocked) return
    cfg.mission = index
    return begin()
  }
  if (key === 'upgrade') return cards()
  if (key.startsWith('card')) {
    if (game.choose(+key.slice(-1))) {
      cfg.mission = game.index
      play(true)
    }
    return
  }
  if (key === 'restart') return begin(game.build)
  if (key === 'start') return begin()
  if (key === 'next') {
    game.next()
    return play(true)
  }
  const direction = key.endsWith('-') ? -1 : 1
  if (key.startsWith('map')) cfg.map = (cfg.map + direction + maps.length) % maps.length
  if (key.startsWith('level')) cfg.level = (cfg.level + direction + 3) % 3
  if (key.startsWith('opponent')) cfg.local = !cfg.local
  if (key.startsWith('mode')) cfg.mode = +key.slice(-1)
  if (screen === 'pause') begin()
  else options()
}
root.onclick = (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]')
  if (button) action(button.dataset.act!)
}
root.oninput = (e) => {
  sound.volume = Number((e.target as HTMLInputElement).value) / 100
  sound.muted = false
  sound.mix()
  document.querySelectorAll('[data-act=sound]').forEach((b) => (b.outerHTML = soundButton()))
}
window.addEventListener('pointerdown', () => sound.unlock(), { capture: true })
window.onkeydown = (e) => {
  sound.unlock()
  if (e.code === 'Escape' && !e.repeat) {
    if (screen === 'map') menu()
    else if (help) action('close')
    else if (screen === 'pause' || screen === 'play') action(screen === 'pause' ? 'resume' : 'pause')
  } else if (screen === 'cards' && /^[123]$/.test(e.key) && !e.repeat) action('card' + (+e.key - 1))
  else if (screen === 'play') input.keyboard(e, true)
}
window.onkeyup = (e) => {
  if (screen === 'play') input.keyboard(e, false)
}
window.onblur = () => {
  if (screen === 'play') pause()
}
window.onresize = () => {
  view.resize()
  if (screen === 'result' || screen === 'pause') {
    view.draw(game, 0, 0)
    hud()
  }
}
window.oncontextmenu = (e) => e.preventDefault()
function animate(ms: number) {
  const dt = prev ? Math.min(0.084, (ms - prev) / 1000) : 0
  prev = ms
  if (screen === 'title') view.draw(game, dt, dt)
  if (screen === 'play') {
    acc += dt
    let simulated = 0
    const wave = game.wave
    while (acc >= tick) {
      simulated += game.step(game.stop > 0 || game.ko > 0 ? [] : input.read())
      acc -= tick
    }
    // 换波仅更新敌方阵容，保留按住的键、摇杆捕获和镜头。
    if (wave !== game.wave) {
      view.refreshActors(game)
      el('roster').innerHTML = roster()
    }
    view.draw(game, simulated, dt)
    hud()
    for (const e of game.events) sound.play(e.type)
    game.events = []
    sound.drums()
    if (game.result) result()
  }
  requestAnimationFrame(animate)
}
menu()
requestAnimationFrame(animate)
