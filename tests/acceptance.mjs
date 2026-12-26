// 用构建产物做黑盒测试，控制帧时钟，后期关卡使用独立存档，输入使用真实键盘与触摸事件。
import { chromium } from 'playwright'
import { build, preview } from 'vite'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'

await build({ logLevel: 'warn' })
const server = await preview({ logLevel: 'warn', preview: { host: '127.0.0.1', port: 0, open: false } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const failures = [],
  external = []
mkdirSync('docs/screens', { recursive: true })
let browser
async function launch() {
  const channels = existsSync(chromium.executablePath()) ? [undefined, 'chrome'] : ['chrome', undefined]
  let last
  for (const channel of channels) {
    for (const software of [false, true]) {
      const args = [
        '--js-flags=--random-seed=551',
        '--enable-unsafe-swiftshader',
        ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : []),
      ]
      try {
        browser = await chromium.launch({ channel, args })
        const test = await browser.newPage()
        if (!(await test.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))))
          throw new Error('WebGL2 unavailable')
        await test.close()
        console.log('Browser', browser.version(), software ? 'SwiftShader' : 'default WebGL2')
        return
      } catch (error) {
        last = error
        await browser?.close()
      }
    }
  }
  throw last
}
async function setup(mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
  })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (err) => failures.push('pageerror ' + err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') failures.push('console.error ' + msg.text())
  })
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (!['data:', 'blob:'].includes(u.protocol) && u.origin !== url) external.push(r.url())
  })
  page.on('websocket', (ws) => external.push(ws.url()))
  await page.route('**/*', (r) => (new URL(r.request().url()).origin === url ? r.continue() : r.abort()))
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window)
    let callbacks = [],
      ms = 1000
    window.requestAnimationFrame = (fn) => callbacks.push(fn)
    window.advance = async (duration) => {
      do {
        const span = Math.min(80, duration)
        ms += span
        await new Promise((resolve, reject) =>
          frame(() => {
            const work = callbacks
            callbacks = []
            try {
              work.forEach((fn) => fn(ms))
              resolve()
            } catch (error) {
              reject(error)
            }
          }),
        )
        duration -= span
      } while (duration > 0)
    }
  })
  await page.goto(url)
  await page.waitForSelector('[data-act="start"]')
  const step = (ms) => page.evaluate((ms) => window.advance(ms), ms)
  const click = async (key) => {
    const button = page.locator('[data-act="' + key + '"]:visible').last()
    await button.waitFor()
    const b = await button.boundingBox()
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2
    if (mobile) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
    await step(17)
  }
  const text = (key) => page.locator('#' + key).textContent()
  const xy = (key) => page.locator('#' + key).boundingBox()
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    await check(page)
    await page.screenshot({ path: 'docs/screens/' + name + '.png' })
    console.log('Screenshot', name)
  }
  await step(0)
  await step(220)
  assert.ok(await page.evaluate(() => !!document.querySelector('canvas').getContext('webgl2')))
  return { page, step, click, text, xy, shot }
}
async function check(page) {
  const errors = await page.evaluate(() => {
    const issues = []
    const visible = (selector) =>
      Array.from(document.querySelectorAll(selector)).filter((e) => e.offsetWidth && e.offsetHeight)
    const modal = visible('.shade').at(-1)
    const group = modal ? '#' + modal.id + ' article' : document.querySelector('main') ? 'main' : '#interface'
    const sel = modal
      ? 'button,h2,h3,p,.goals,footer'
      : document.querySelector('main')
        ? 'nav button,header,.modes button,.row,.start,aside'
        : '.stat,.round,.tools button,#labels b,#goal,#badges b,#feed,#toast,#hints,#stick,.buttons button'
    const items = visible(
      sel
        .split(',')
        .map((s) => group + ' ' + s)
        .join(','),
    )
    const name = (e) => e.id || e.dataset.act || e.dataset.move || e.className || e.tagName
    function within(e) {
      const a = e.getBoundingClientRect()
      if (a.left < -0.5 || a.top < -0.5 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5)
        issues.push(['cropped', name(e), a.toJSON()])
      if (
        !e.matches('header,.start') &&
        (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)
      )
        issues.push([
          'overflow',
          name(e),
          e.textContent,
          e.scrollWidth,
          e.clientWidth,
          e.scrollHeight,
          e.clientHeight,
        ])
    }
    items.forEach((e, i) => {
      within(e)
      const a = e.getBoundingClientRect()
      for (const other of items.slice(i + 1)) {
        const b = other.getBoundingClientRect()
        if (
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        )
          issues.push(['overlap', name(e), name(other)])
      }
    })
    if (modal) visible(group + ',' + group + ' section,.chapters,.cards,.cards span').forEach(within)
    else visible('.info,.data,.rage,.hp,.bars,.buttons,.chapters,.cards').forEach(within)
    return issues
  })
  assert.deepEqual(errors, [])
}
async function unlock(page) {
  await page.evaluate(() =>
    localStorage.setItem('stickman-arena-campaign-v2', JSON.stringify([3, 2, 3, 2, 3, 1, 2, 3, 2, 0])),
  )
  await page.reload()
  await page.waitForSelector('main')
  await page.evaluate(() => window.advance(80))
}
const hold = async (ctx, key, ms) => {
  await ctx.page.keyboard.down(key)
  await ctx.step(ms)
  await ctx.page.keyboard.up(key)
}
async function tour(mobile = false) {
  const ctx = await setup(mobile)
  const { page, click, step, text, shot } = ctx
  const k = page.keyboard
  const capture = async (name) => (mobile ? check(page) : shot(name))
  await capture('01-title')
  await click('help')
  await check(page)
  await click('close')
  await click('sound')
  await click('sound')
  await click('start')
  assert.equal(await page.locator('.mission:disabled').count(), 9)
  await check(page)
  await click('stage0')
  await step(220)
  if (mobile) {
    assert.equal(await page.locator('.buttons button:visible').count(), 7)
    assert.ok(await page.locator('[data-move=ultimate]').isVisible())
    await shot('10-mobile')
  }
  await check(page)
  const press = async (move, key) => {
    if (!mobile) return k.press(key)
    const box = await page.locator('[data-move=' + move + ']').boundingBox()
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  }
  if (mobile) {
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const b = await ctx.xy('stick'),
      start = await ctx.xy('tag0')
    const thumb = { x: b.x + b.width * 0.85, y: b.y + b.height / 2, id: 0 }
    const jump = await page.locator('[data-move=jump]').boundingBox()
    await touch('touchStart', [thumb])
    await touch('touchStart', [thumb, { x: jump.x + jump.width / 2, y: jump.y + jump.height / 2, id: 1 }])
    await step(310)
    const end = await ctx.xy('tag0')
    assert.ok(end.y < start.y - 24 && end.x > start.x + 16, 'Multitouch move and jump')
    await touch('touchEnd', [])
  }
  await click('pause')
  await check(page)
  const stamp = await text('clock')
  await step(1100)
  assert.equal(await text('clock'), stamp)
  await click('restart')
  let wave = false,
    ultimate = false
  for (let j = 0; j < 90 && !(await page.locator('#result').count()); j++) {
    await press('light', 'j')
    if ((await text('power0')).includes('就绪')) await press('ultimate', 'h')
    await step(150)
    if ((await text('status')).includes('2 / 2') && !wave) {
      wave = true
      await check(page)
    }
    if ((await text('toast')).includes('裂空斩')) ultimate = true
  }
  assert.ok(wave, 'Reinforcement')
  assert.ok(ultimate, 'Ultimate input')
  console.log('Campaign clear and ultimate verified', mobile ? 'mobile' : 'desktop')
  assert.match(await text('result'), /闯关成功/)
  assert.equal(await page.locator('.goals>div').count(), 3)
  assert.equal(await page.locator('.goals .earned').count(), 3)
  await check(page)
  await click('upgrade')
  await capture('05-upgrade-cards')
  assert.equal(await page.locator('.cards button').count(), 3)
  if (mobile) await click('card1')
  else {
    await k.press('1')
    await step(30)
  }
  assert.match(await text('goal'), /兵器突围/)
  assert.equal(await page.locator('#badges b').count(), 1)
  await check(page)
  await page.reload()
  await page.waitForSelector('main')
  await step(180)
  await click('start')
  assert.equal(await page.locator('.mission:disabled').count(), 8)
  assert.match(await page.locator('.mission').first().innerText(), /★/)
  await capture('02-campaign-map')
  await unlock(page)
  await click('start')
  for (const i of [1, 3, 4, 6, 7, 8]) {
    await click('stage' + i)
    await check(page)
    await click('pause')
    await click('campaign')
  }
  await click('stage2')
  await step(1370)
  assert.match(await text('stat1'), /铁岳霸主.*护盾/)
  await capture('04-boss-iron')
  await click('pause')
  await click('campaign')
  await click('stage5')
  await step(420)
  assert.equal(await page.locator('.boss').count(), 2)
  await check(page)
  await click('pause')
  await click('campaign')
  await click('stage9')
  await step(510)
  await capture('08-redmoon-boss')
  await step(730)
  await check(page)
  await click('pause')
  await click('home')
  await click('mode0')
  await click('opponent+')
  await check(page)
  await click('start')
  await hold(ctx, 'ArrowRight', 200)
  await hold(ctx, 'd', 960)
  await hold(ctx, 'k', 930)
  await step(716)
  assert.match(await text('feed'), /壁咚/)
  assert.ok(Number(await text('value1')) < 70)
  await capture('03-dojo-courtyard')
  for (let round = 1; round <= 3; round++) {
    await k.down('d')
    for (let i = 0; i < 46 && !(await page.locator('#result').count()); i++) {
      await k.press('j')
      if ((await text('power0')).includes('就绪')) await k.press('h')
      await step(178)
    }
    await k.up('d')
    assert.ok(await page.locator('#result').isVisible(), 'Duel knockout')
    assert.match(await text('result'), new RegExp(round + '\\s*:\\s*0'))
    await check(page)
    if (round < 3) await click('next')
  }
  assert.match(await text('result'), /夺冠/)
  console.log('Duel won')
  await click('restart')
  const origin = await ctx.xy('tag0')
  await k.press('Space')
  await hold(ctx, 'd', 310)
  assert.ok((await ctx.xy('tag0')).y < origin.y - (mobile ? 24 : 50))
  await k.press('Space')
  await step(410)
  assert.ok((await ctx.xy('tag0')).y < origin.y - (mobile ? 38 : 60))
  await step(1330)
  assert.match(await text('toast'), /空投/)
  await step(1200)
  await hold(ctx, 'd', 230)
  assert.doesNotMatch(await text('weapon0'), /空手/)
  await check(page)
  await click('pause')
  await click('map+')
  await step(1290)
  await capture('06-steel-cage')
  await step(1370)
  assert.equal(await text('value0'), '88')
  assert.equal(await text('value1'), '88')
  await click('pause')
  await click('map+')
  // 在场地左侧蓄怒，避免随机空投的回旋镖提前击中对手。
  await hold(ctx, 'a', 760)
  for (let j = 0; j < 24 && !(await text('power0')).includes('就绪'); j++) {
    await press('light', 'j')
    await step(460)
  }
  assert.match(await text('power0'), /就绪/)
  await hold(ctx, 'd', 670)
  await press('ultimate', 'h')
  await step(65)
  assert.match(await text('toast'), /裂空斩/)
  assert.match(await text('power0'), /0%/)
  await step(205)
  assert.ok(Number(await text('value1')) <= 60)
  await capture('07-neon-street')
  await click('pause')
  await click('map+')
  await click('pause')
  await click('home')
  await click('mode1')
  await check(page)
  await click('start')
  await step(58)
  await capture('09-ffa-4p')
  assert.equal(await page.locator('.stat').count(), 4)
  for (let j = 0; j < 30 && (await text('wins0')).includes('♥♥♥'); j++) await step(610)
  assert.doesNotMatch(await text('wins0'), /♥♥♥/)
  assert.ok((await text('feed')).length > 0, 'Elimination feed')
  for (let j = 0; j < 24 && (await text('value0')) === '0'; j++) await step(260)
  assert.equal(await text('value0'), '100')
  await check(page)
  console.log('FFA respawn verified')
  await click('pause')
  await click('home')
  await click('mode2')
  await check(page)
  await click('start')
  assert.match(await text('status'), /1 波/)
  await check(page)
  for (let i = 0; i < 40 && !(await page.locator('#result').count()); i++) await step(640)
  assert.match(await text('result'), /挑战结束/)
  await check(page)
  await click('restart')
  assert.equal(await text('value0'), '100')
  console.log('Survival result verified')
  await page.close()
}
try {
  await launch()
  await tour()
  await tour(true)
} finally {
  await browser?.close()
  await server.close()
  console.log('Errors', failures.length, failures, 'External requests', external.length, external)
  assert.deepEqual(failures, [])
  assert.deepEqual(external, [])
}
console.log('Acceptance passed')
