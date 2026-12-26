import type { Command } from './game'
const keys: Record<string, [number, string]> = {}
function map(id: number, binds: Record<string, string>) {
  for (const [action, codes] of Object.entries(binds))
    for (const code of codes.split(' ')) keys[code] = [id, action]
}
map(0, {
  left: 'KeyA',
  right: 'KeyD',
  up: 'KeyW',
  down: 'KeyS',
  jump: 'Space',
  light: 'KeyJ',
  heavy: 'KeyK',
  roll: 'ShiftLeft ShiftRight KeyU',
  block: 'KeyL',
  pick: 'KeyE',
  ultimate: 'KeyH',
})
map(1, {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
  jump: 'Slash Enter NumpadEnter',
  light: 'KeyI Numpad1',
  heavy: 'KeyO Numpad2',
  block: 'KeyP Numpad3',
  roll: 'Semicolon Numpad0',
  pick: 'Period',
  ultimate: 'Numpad4 Quote',
})
export class Inputs {
  held = [new Set<string>(), new Set<string>()]
  taps: Command[] = [{}, {}]
  x = 0
  z = 0
  clear() {
    this.held.forEach((s) => s.clear())
    this.taps = [{}, {}]
    this.x = this.z = 0
  }
  action(id: number, name: string, down: boolean) {
    if (down) {
      this.held[id].add(name)
      Object.assign(this.taps[id], { [name]: true })
    } else {
      if (name === 'heavy' && this.held[id].has(name)) this.taps[id].release = true
      this.held[id].delete(name)
    }
  }
  keyboard(e: KeyboardEvent, down: boolean) {
    const k = keys[e.code]
    if (!k) return
    e.preventDefault()
    if (!e.repeat) this.action(...k, down)
  }
  read() {
    const result = this.held.map((s, id) => ({
      ...this.taps[id],
      heavy: s.has('heavy') || this.taps[id].heavy,
      block: s.has('block') || this.taps[id].block,
      x: +s.has('right') - +s.has('left') + (id ? 0 : this.x),
      z: +s.has('down') - +s.has('up') + (id ? 0 : this.z),
    }))
    this.taps = [{}, {}]
    return result
  }
  touch() {
    const pad = document.querySelector<HTMLElement>('#stick')!
    let pointer = -1
    const drag = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return
      const rect = pad.getBoundingClientRect()
      const x = e.clientX - rect.x - rect.width / 2,
        y = e.clientY - rect.y - rect.height / 2
      const d = Math.hypot(x, y),
        scale = (rect.width * 0.33) / Math.max(rect.width * 0.33, d)
      this.x = d > 6 ? x / d : 0
      this.z = d > 6 ? y / d : 0
      pad.style.setProperty('--dx', x * scale + 'px')
      pad.style.setProperty('--dy', y * scale + 'px')
    }
    pad.onpointerdown = (e) => {
      pointer = e.pointerId
      pad.setPointerCapture(pointer)
      drag(e)
    }
    pad.onpointermove = drag
    pad.onlostpointercapture = () => {
      this.x = this.z = 0
      pointer = -1
      pad.removeAttribute('style')
    }
    document.querySelectorAll<HTMLElement>('[data-move]').forEach((el) => {
      const name = el.dataset.move!
      el.onpointerdown = (e) => {
        el.setPointerCapture(e.pointerId)
        this.action(0, name, true)
        el.classList.add('pressed')
      }
      el.onlostpointercapture = () => {
        this.action(0, name, false)
        el.classList.remove('pressed')
      }
    })
  }
}
