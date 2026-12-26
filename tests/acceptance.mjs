// 用构建产物做黑盒测试，只控制浏览器帧时钟，输入使用真实键盘与触摸事件。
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
        await new Promise((resolve) =>
          frame(() => {
            const work = callbacks
            callbacks = []
            work.forEach((fn) => fn(ms))
            resolve()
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
    if (!mobile && (await page.locator('#hud').isVisible()) && !(await page.locator('#result').isVisible()))
      await check(page)
    await page.screenshot({ path: 'docs/screens/' + name + '.png' })
    console.log('Screenshot', name)
  }
  await step(0)
  await step(220)
  assert.ok(await page.evaluate(() => !!document.querySelector('canvas').getContext('webgl2')))
  return { page, step, click, text, xy, shot }
}
async function check(page, mobile = false) {
  const problems = await page.evaluate((mobile) => {
    const bounds = (sel) => Array.from(document.querySelectorAll(sel), (e) => e.getBoundingClientRect())
    const errors = []
    const items = bounds((mobile ? '#stick,.buttons button,' : '') + '.stat,.round,.tools button,#labels b')
    items.forEach((a, i) => {
      if (!a.width || !a.height || a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight)
        errors.push(['cropped', i])
      items.slice(i + 1).forEach((b, j) => {
        if (
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        )
          errors.push(['overlap', i, j + i + 1])
      })
    })
    document.querySelectorAll('.info,.data,.buttons button').forEach((e) => {
      if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)
        errors.push(['overflow', e.textContent])
    })
    return errors
  }, mobile)
  assert.deepEqual(problems, [])
}
async function desktop() {
  const { page, step, click, text, xy, shot } = await setup()
  const k = page.keyboard
  const hold = async (key, ms) => {
    await k.down(key)
    await step(ms)
    await k.up(key)
  }
  await shot('01-title')
  await click('help')
  assert.ok(await page.locator('#guide').isVisible())
  await click('close')
  await click('sound')
  await click('sound')
  await click('opponent+')
  await click('start')
  await step(400)
  assert.equal(await text('tag1'), 'P2')
  await shot('02-dojo-1v1')
  const start = await xy('tag0')
  await k.press('Space')
  await hold('d', 320)
  const jumping = await xy('tag0')
  assert.ok(jumping.y < start.y - 45 && jumping.x > start.x + 35, 'Move and jump')
  await k.press('Space')
  await step(540)
  assert.ok((await xy('tag0')).y < start.y - 60, 'Double jump')
  await step(860)
  assert.match(await text('toast'), /空投/)
  await step(1200)
  await hold('d', 430)
  const equipped = await text('weapon0')
  console.log('Weapon pickup verified')
  assert.doesNotMatch(equipped, /空手/)
  await k.press('j')
  for (let i = 0; i < 18 && Number(await text('value1')) === 100; i++) await step(28)
  assert.ok(Number(await text('value1')) < 100, 'Light attack hits')
  assert.notEqual(equipped, await text('weapon0'))
  await step(680)
  await hold('ArrowLeft', 220)
  await k.down('k')
  await step(560)
  await k.up('k')
  const before = await text('value1')
  for (let i = 0; i < 22 && before === (await text('value1')); i++) await step(32)
  assert.notEqual(before, await text('value1'), 'Charged attack hits')
  await step(164)
  await shot('03-weapon-clash')
  await k.press('Escape')
  assert.ok(await page.locator('#pause').isVisible())
  const stamp = await text('clock')
  await step(1120)
  assert.equal(await text('clock'), stamp)
  await k.press('Escape')
  assert.ok(!(await page.locator('#pause').isVisible()))
  await step(1140)
  assert.notEqual(await text('clock'), stamp)
  for (let round = 1; round <= 3; round++) {
    await hold('ArrowRight', 1750)
    await step(1000)
    assert.ok(await page.locator('#result').isVisible())
    assert.match(await text('result'), new RegExp(round + '\\s*:\\s*0'))
    if (round < 3) await click('next')
  }
  assert.match(await text('result'), /夺冠/)
  await shot('07-ko-result')
  await click('restart')
  await click('pause')
  await click('map+')
  await step(700)
  await shot('04-magma-bridge')
  await click('pause')
  await click('map+')
  await step(440)
  await shot('05-cyber-rooftop')
  await click('pause')
  await click('home')
  await click('map+')
  await click('mode1')
  await click('start')
  await step(140)
  assert.equal(await page.locator('.stat').count(), 4)
  await shot('06-ffa-4p')
  await step(1750)
  assert.ok(
    await page.locator('.hp em').evaluateAll((els) => els.some((el) => Number(el.textContent) < 100)),
    'Bots attack',
  )
  await hold('a', 2500)
  assert.ok((await text('wins0')).split('♥').length < 4, 'Stock lost')
  assert.ok((await text('feed')).length > 0, 'Elimination feed')
  await step(2400)
  assert.equal(await text('value0'), '100')
  await click('pause')
  await click('home')
  await click('mode2')
  await click('start')
  assert.match(await text('status'), /1 波/)
  await step(390)
  await shot('09-survival')
  await hold('a', 1620)
  assert.match(await text('toast'), /击飞/)
  await step(1300)
  assert.match(await text('result'), /挑战结束/)
  await shot('10-survival-result')
  await click('restart')
  assert.equal(await text('value0'), '100')
  await page.close()
}
async function mobile() {
  const { page, step, click, xy, shot } = await setup(true)
  await click('start')
  await step(180)
  await check(page, true)
  await shot('08-mobile')
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const b = await xy('stick'),
    start = await xy('tag0')
  const thumb = { x: b.x + b.width * 0.85, y: b.y + b.height / 2, id: 0 }
  const jump = await page.locator('[data-move=jump]').boundingBox()
  await touch('touchStart', [thumb])
  await touch('touchStart', [thumb, { x: jump.x + jump.width / 2, y: jump.y + jump.height / 2, id: 1 }])
  await step(290)
  const end = await xy('tag0')
  assert.ok(end.y < start.y - 25 && end.x > start.x + 16, 'Multitouch move and jump')
  await touch('touchEnd', [])
  await click('pause')
  await click('home')
  await click('mode1')
  await click('start')
  await step(100)
  await check(page, true)
  await page.close()
}
try {
  await launch()
  await desktop()
  await mobile()
} finally {
  await browser?.close()
  await server.close()
  console.log('Errors', failures.length, failures, 'External requests', external.length, external)
  assert.deepEqual(failures, [])
  assert.deepEqual(external, [])
}
console.log('Acceptance passed')
