// 손으로 뜯기. 봉투와 쿠폰이 함께 쓴다.
import { clamp, mix } from './envelope-paper.js'
import { buzz, sound } from './envelope-sound.js'

const EDGE = 24 // 화면 가장자리에서 시작한 손짓은 iOS 가 '뒤로 가기'로 가져간다

export class Tear {
  /** grip 위를 옆으로 끌면 sheet 가 찢긴다. leaves: 'rest' 면 띠가 그 자리에 놓이고, 'up' 이면 위로 날아간다. */
  constructor({ sheet, strip, grip, leaves = 'rest', calm, wake, torn }) {
    Object.assign(this, { sheet, strip, grip, leaves, calm, wake, torn, hand: null, rip: null, fly: null, gone: false, need: 4, off: new AbortController() })
    const on = (type, f, options = {}) => grip.addEventListener(type, f, { signal: this.off.signal, ...options })
    on('touchstart', (e) => { const { clientX: x } = e.touches[0]; if (!this.fly && (x < EDGE || x > innerWidth - EDGE)) e.preventDefault() }, { passive: false })
    on('pointerdown', (e) => this.down(e))
    on('pointermove', (e) => this.move(e))
    on('pointerup', (e) => this.up(e))
    on('pointercancel', (e) => this.up(e))
  }
  drop() { this.off.abort(); this.hand = null; this.gone = true }

  at(e) { const r = this.sheet.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  down(e) {
    sound.wake()
    if (this.fly || this.hand || e.button) return
    const [x0, y0] = this.at(e)
    this.hand = { id: e.pointerId, x0, y0, y: y0, live: false }
  }
  move(e) {
    const h = this.hand
    if (h?.id !== e.pointerId) return
    const [x, y] = this.at(e)
    h.y = y
    if (!h.live) {
      const dx = x - h.x0
      if (Math.abs(dx) < 5) return
      // 오른쪽으로 끌면 왼쪽 끝에서, 왼쪽으로 끌면 오른쪽 끝에서 뜯긴다
      const { left, right, w, rips } = this.sheet
      const near = rips.filter((r) => Math.abs(r.x(r.tip) - h.x0) < 60) // 찢긴 끝을 잡았으면 되돌리는 손짓도 그쪽 것
      const rip = near.find((r) => r.dir * dx > 0) ?? near[0] ?? (dx > 0 ? left : right)
      if (rip === right && !right.tip && h.x0 < w * 0.5) return
      this.start(h, rip)
      this.grip.setPointerCapture(e.pointerId)
      this.grip.classList.add('on')
    }
    h.s = this.rip.x(x)
    this.wake()
  }
  start(h, rip) {
    this.rip = rip
    const s0 = rip.x(h.x0)
    const end = rip.tip + this.sheet.remain
    h.live = true
    h.from = s0
    h.tip0 = rip.tip
    h.far = Math.abs(rip.tip - s0) > 60 // 찢긴 끝에서 먼 데를 잡으면, 남은 손길에 맞춰 늘여 준다
    h.off = h.far ? 0 : rip.tip - s0
    h.gain = h.far ? clamp(this.sheet.remain / Math.max(40, end - s0), 0.6, 2.4) : 1
  }
  up(e) {
    if (this.hand?.id !== e.pointerId) return
    this.hand = null
    this.grip.classList.remove('on')
    if (this.fly && !this.told) { this.told = true; this.released?.() }
    this.wake()
  }

  /** 단추로 뜯기 */
  auto() {
    if (this.fly || this.hand) return
    sound.wake()
    this.rip ??= this.sheet.left
    if (this.calm) return this.detach(0)
    this.hand = { auto: 0, x0: 0, y0: this.sheet.base, y: this.sheet.base }
    this.start(this.hand, this.rip)
    Object.assign(this.hand, { from: this.rip.tip, far: false, off: 0, s: this.rip.tip })
    this.wake()
  }

  /** 한 장면. 더 그릴 것이 있으면 참. */
  step(dt) {
    if (this.gone) return false
    if (this.fly) return this.flight(dt)
    const { sheet, hand: h, rip } = this
    let moved = 0
    if (h?.live) {
      if (h.auto !== undefined) {
        h.auto += dt
        const q = clamp(h.auto / (0.5 + sheet.w / 1000), 0, 1)
        h.s = mix(h.from, h.tip0 + sheet.remain + (rip.tip - h.tip0) + 8, q < 0.5 ? 2 * q * q * (1 - 0.25 * Math.sin(q * 9)) : 1 - (2 - 2 * q) ** 2 / 2)
        h.y = h.y0 + Math.sin(q * 7) * 9
      }
      h.off *= Math.exp(-dt * 5)
      const want = h.far ? h.tip0 + (h.s - h.from) * h.gain : h.s + h.off
      const pull = want - rip.tip
      // 종이는 버티다가 조금씩 터지듯 찢긴다
      if (sheet.pitch) { if (pull > sheet.pitch * 0.6) moved = Math.max(1, Math.floor(pull / sheet.pitch)) * sheet.pitch } else if (pull > this.need) { moved = pull * (0.55 + Math.random() * 0.45); this.need = 1.5 + Math.random() * 7 }
      if (pull < -30 && h.far) { h.tip0 = rip.tip; h.from = h.s } // 되돌렸다가 다시 끌면 바로 이어진다
    }
    if (rip && sheet.remain - moved < Math.max(26, sheet.w * 0.05)) this.last = true
    if (this.last) moved = Math.max(moved, sheet.w * dt * 5)
    if (moved > 0) {
      sound.wake()
      moved = Math.min(moved, sheet.remain)
      const speed = moved / (dt * 1000)
      const drift = h ? clamp((h.y - h.y0) * 0.5, -12, 15) : 0
      rip.extend(rip.tip + moved, drift, speed)
      rip.tip += moved
      rip.speed = mix(rip.speed, speed, 0.45)
      if (sheet.pitch) sound.tick(); else { sound.rip(moved, speed); sound.bed(rip.speed) }
      if ((this.felt = (this.felt ?? 0) + moved) > 16) { this.felt = 0; buzz(sheet.pitch ? 6 : 4) }
      if (sheet.remain < 0.5) return this.detach(speed)
    }
    let busy = Boolean(h?.live) || this.last
    for (const r of [sheet.left, sheet.right]) {
      if (!moved || r !== rip) r.speed *= Math.exp(-dt * 9)
      if (r.tip && (r.step(dt / 2, Boolean(h?.live) && r === rip) | r.step(dt / 2, Boolean(h?.live) && r === rip))) busy = true
    }
    this.draw()
    return busy
  }
  draw() {
    this.sheet.draw()
    if (this.gone) this.strip.clear(); else this.strip.draw(this.sheet, this.fly)
  }

  detach(speed) {
    const { sheet, rip } = this
    sheet.join(rip)
    sound.snap()
    buzz(18)
    const v = clamp(speed, 0.2, 1.4)
    this.fly = { x: 0, y: 0, r: 0, z: 2, vx: rip.dir * v * 26, vy: -34, vr: rip.dir * 0.14, vz: 170, t: 0 }
    this.grip.classList.remove('on')
    if (this.calm) this.gone = true
    this.draw()
    this.torn()
    if (!this.hand || this.hand.auto !== undefined) { this.hand = null; if (!this.told) { this.told = true; this.released?.() } }
    return !this.gone
  }
  /** 떨어진 띠. floor 는 올라오는 속지의 윗변이라서, 닿으면 밀려 올라간다. */
  flight(dt) {
    const { fly: f, sheet, strip } = this
    f.t += dt
    const air = Math.exp(-dt * (f.z > 1 ? 2 : 7))
    f.vx *= air
    f.vr *= air
    if (this.leaves === 'up' ? f.t > 0.28 : this.away) f.vy -= 2600 * dt; else f.vy *= air
    f.vz -= 620 * dt
    f.z = Math.max(0, f.z + f.vz * dt)
    if (!f.z) f.vz = 0
    f.x += f.vx * dt
    f.y += f.vy * dt
    f.r += f.vr * dt
    const hit = f.y + sheet.base + 5 - (this.floor ?? Infinity)
    if (hit > 0) { f.y -= hit; f.r += (this.rip.dir * 0.05 - f.r) * Math.min(1, hit * 0.01) }
    this.rip.step(dt / 2, false)
    const busy = this.rip.step(dt / 2, false)
    if (f.y < -(strip.box.top + sheet.base + 90)) { this.gone = true; strip.clear(); return false }
    strip.draw(sheet, f)
    return busy || f.z > 0 || this.away || this.leaves === 'up' || Math.abs(f.vy) > 2 || this.floor !== undefined
  }
}
