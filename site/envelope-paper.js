// 종이 한 장이 찢어지는 길과, 떨어져 나가는 띠의 굽힘.
// 거리는 모두 CSS 픽셀. s 는 찢기 시작한 쪽 끝에서 잰 거리라서, 오른쪽에서 뜯어도 같은 셈을 쓴다.

export const STEP = 0.5 // 찢긴 선을 이 간격으로 적는다
export const NODES = 110 // 띠를 이만큼 마디로 나눠 굽힌다
const ROWS = 8
const HEAD = 10 // 찢는 손을 따라 들린 윗변이 잘리지 않게 그림판을 위로 이만큼 더 둔다
/** 종이를 내려다보는 눈. 들린 종이는 이 점에서 멀어지는 쪽으로 조금 밀려 보인다. */
export const EYE = { below: 260, far: 1100 }

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const jitter = () => Math.random() + Math.random() + Math.random() - 1.5
/** 넓이가 1인 둥근 봉우리 */
const bump = (t) => (t <= 0 || t >= 1 ? 0 : 6 * t * (1 - t))

/** 한쪽 끝에서 시작한 찢김. dir 이 1이면 왼쪽에서, -1이면 오른쪽에서. */
class Rip {
  constructor(sheet, dir, start) {
    Object.assign(this, { sheet, dir, start, tip: 0, made: -1, hairs: [] })
    const n = Math.ceil(sheet.w / STEP) + 2
    // 종이는 비스듬히 찢긴다. 속살(core)과 겉장(skin)이 끊긴 높이가 달라서 그 사이로 흰 속이 보인다.
    this.core = new Float32Array(n)
    this.skin = new Float32Array(n)
    this.walk = { y: sheet.base + jitter() * 2, v: 0, kick: 0, fuzz: 0, gap: 1, goal: 2, left: 20 }
    for (const k of ['bend', 'bendV', 'twist', 'swing']) this[k] = new Float32Array(NODES + 1)
    Object.assign(this, { rise: 0.5, riseV: 0, lift: 0, liftV: 0, speed: 0, tease: 0, count: 0, free: false })
    this.frames = new Float32Array((NODES + 2) * 13)
    this.mesh = new Float32Array((NODES + 2) * (ROWS + 1) * 8)
    this.extend(start, 0, 0)
    this.tip = start
  }

  /** 찢긴 선을 to 까지 늘인다. 한 번 찢긴 자리는 다시 바뀌지 않는다. */
  extend(to, drift, speed) {
    const { base, pitch } = this.sheet
    const w = this.walk
    const end = Math.min(this.core.length - 1, Math.round(to / STEP))
    for (let i = this.made + 1; i <= end; i++) {
      const s = i * STEP
      if (pitch) { // 구멍을 따라 뜯긴다. 구멍 사이 이음새만 조금씩 남는다.
        if (s % pitch < STEP) w.kick = jitter() * 1.3
        const tie = this.sheet.hole(s) > 0 ? 0 : 1
        this.core[i] = base + tie * (w.kick * 0.6 + jitter() * 0.5)
        this.skin[i] = this.core[i] + tie * (0.3 + Math.random() * 0.7)
        if (tie && Math.random() < 0.16) this.hairs.push([s, 1 + Math.random() * 2.2, jitter() * 0.9, 0.5])
        continue
      }
      w.v = (w.v + (base + drift - w.y) * 0.0016 + jitter() * 0.05) * 0.965
      w.y += w.v
      if (Math.random() < 0.02) w.kick += jitter() * 2.6
      w.kick *= 0.945
      w.fuzz = w.fuzz * 0.55 + jitter() * 0.5
      if (--w.left < 0) { // 대개 봉투 쪽에, 가끔은 띠 쪽에 흰 속살이 남는다
        w.goal = Math.random() < 0.24 ? -0.5 - Math.random() * 4 : 0.6 + Math.random() ** 1.7 * (8 + speed * 3)
        w.left = 6 + Math.random() * 46
      }
      w.gap += (w.goal - w.gap) * 0.075
      this.core[i] = w.y + w.kick + w.fuzz
      this.skin[i] = this.core[i] + w.gap + jitter() * 0.7
      if (Math.random() < 0.3) this.hairs.push([s, 0.8 + Math.random() ** 3 * 4.2, jitter() * 2, 0.15 + Math.random() * 0.5])
    }
    this.made = Math.max(this.made, end)
  }
  index(s) { return clamp(Math.round(s / STEP), 0, this.made) }
  /** 봉투 쪽에 남는 윗변 */
  edge(i) { return Math.min(this.core[i], this.skin[i]) + this.sheet.hole(i * STEP) }
  /** 띠의 아랫변 */
  hem(i) { return Math.max(this.core[i], this.skin[i]) - this.sheet.hole(i * STEP) }
  x(s) { return this.dir > 0 ? s : this.sheet.w - s }

  /** 띠의 마디마다 용수철을 달아 굽힌다. 글씨가 보이게 들렸다가 끝에서만 말린다. 움직이는 동안 참. */
  step(dt, held) {
    const { w, unit: u, swing } = this.sheet
    const { tip, free } = this
    const ds = w / NODES
    const fast = clamp(this.speed / 1.1, 0, 1)
    const rise = free ? 0 : (held ? 0.5 + 0.35 * fast : mix(0.85, 0.36, smooth(18 * u, 110 * u, tip))) + this.tease
    this.riseV += ((rise - this.rise) * 150 - this.riseV * 13) * dt
    this.rise += this.riseV * dt
    const lift = free || !tip ? 0 : held ? 9 + 9 * fast : 3
    this.liftV += ((lift - this.lift) * 260 - this.liftV * 20) * dt
    this.lift += this.liftV * dt
    const root = 26 * u
    const level = 84 * u
    const curled = Math.min(74 * u, tip * 0.8 + 8 * u)
    const curl = (0.105 / u) * Math.min(1, tip / (70 * u)) * (free ? 0.62 : 1)
    const spring = free ? 12 : 17
    let busy = Math.abs(this.riseV) + Math.abs(this.liftV) * 0.05 > 0.02
    for (let j = 0; j <= NODES; j++) {
      const s = j * ds
      if (s > tip) break
      const d = tip - s
      const goal = (this.rise / root) * bump(d / root) - ((this.rise * 0.94) / level) * bump((d - root * 0.8) / level) + curl * (1 - clamp(s / curled, 0, 1)) ** 1.5
      this.bendV[j] += (spring * spring * (goal - this.bend[j]) - 0.9 * spring * this.bendV[j]) * dt
      this.bend[j] += this.bendV[j] * dt
      if (Math.abs(this.bendV[j]) > 0.0016) busy = true
      const ease = Math.min(1, dt * (free ? 5 : 9))
      this.swing[j] += ((free ? 0.0002 : (swing / (120 * u)) * bump(d / (120 * u)) * (1 + 0.5 * this.rise)) - this.swing[j]) * ease
      this.twist[j] += ((free ? 0 : (0.34 / (64 * u)) * bump(d / (64 * u)) - (0.38 / (150 * u)) * bump((d - 60 * u) / (150 * u))) - this.twist[j]) * ease
    }
    return busy
  }

  /** 찢긴 끝에서부터 마디를 이어 붙여 띠의 면을 만든다. 마디마다 자리와 세 방향(띠 쪽, 아래, 앞)을 적는다. */
  build() {
    const { sheet, tip, frames: F, mesh: V, dir } = this
    const { w, base } = sheet
    const ds = w / NODES
    const rootY = this.hem(this.index(Math.min(tip, w - 1)))
    let n = 0
    let p = [tip, rootY, sheet.heightAt(this.x(tip), rootY)]
    let a = [-1, 0, 0]
    let b = [0, 1, 0]
    let c = [0, 0, 1]
    const keep = (s) => { F.set([s, ...p, ...a, ...b, ...c], n++ * 13) }
    const turn = (u, v, angle) => { const k = Math.cos(angle), q = Math.sin(angle); return [[u[0] * k + v[0] * q, u[1] * k + v[1] * q, u[2] * k + v[2] * q], [v[0] * k - u[0] * q, v[1] * k - u[1] * q, v[2] * k - u[2] * q]] }
    keep(tip)
    for (let j = Math.min(NODES, Math.floor((tip - 1e-3) / ds)), before = tip; j >= 0; j--) {
      const s = j * ds
      const len = before - s
      before = s
      ;[a, c] = turn(a, c, this.bend[j] * len)
      ;[b, c] = turn(b, c, this.twist[j] * len)
      ;[b, a] = turn(b, a, this.swing[j] * len)
      p = [p[0] + a[0] * len, p[1] + a[1] * len, Math.max(0.5, p[2] + a[2] * len)]
      keep(s)
    }
    this.count = n
    const deep = base + 24
    for (let i = 0, k = 0; i < n; i++) {
      const o = i * 13
      for (let r = 0; r <= ROWS; r++, k += 8) {
        const y = (deep * r) / ROWS
        const v = y - rootY
        const s = F[o]
        let z = Math.max(0.4, F[o + 3] + F[o + 9] * v)
        if (!this.free && tip - s < 20) z = mix(z, sheet.heightAt(this.x(s), y), 1 - smooth(0, 20, tip - s)) // 아직 붙어 있는 종이와 이어지게
        const x = F[o + 1] + F[o + 7] * v
        V[k] = dir > 0 ? x : w - x
        V[k + 1] = F[o + 2] + F[o + 8] * v
        V[k + 2] = z
        V[k + 3] = F[o + 10] * dir
        V[k + 4] = F[o + 11]
        V[k + 5] = F[o + 12]
        V[k + 6] = s
        V[k + 7] = y
      }
    }
  }
}
export const MESH_ROWS = ROWS

/**
 * 찢을 수 있는 종이. 윗부분(높이 zone)만 canvas 에 그리고 나머지는 CSS 가 그린다.
 * options: w, zone, base(찢는 높이), start(미리 뜯긴 길이), holes(구멍 수), swing(띠가 위로 젖혀지는 정도), face(ctx), rear(ctx)
 */
export class Sheet {
  constructor(canvas, ratio, options) {
    Object.assign(this, { canvas, ratio, start: 0, holes: 0, swing: 0.16 }, options)
    this.ctx = canvas.getContext('2d')
    this.pitch = this.holes ? this.w / this.holes : 0
    this.radius = this.pitch ? Math.min(3, this.pitch * 0.22) : 0
    this.unit = Math.min(this.base, 66) / 29
    canvas.width = Math.ceil(this.w * ratio)
    canvas.height = Math.ceil((this.zone + HEAD) * ratio)
    Object.assign(canvas.style, { top: `${-HEAD}px`, width: `${this.w}px`, height: `${this.zone + HEAD}px` })
    this.paint()
    this.left = new Rip(this, 1, this.start)
    this.right = new Rip(this, -1, 0)
    this.whole = null // 다 뜯기면 띠 전체를 쥔 쪽
  }
  /** 앞뒤에 적힌 것을 그려 둔다. 적힌 것이 바뀌면 다시 부른다. */
  paint() {
    const layer = (draw) => {
      const c = document.createElement('canvas')
      c.width = this.canvas.width
      c.height = Math.ceil(this.zone * this.ratio)
      const x = c.getContext('2d')
      x.scale(this.ratio, this.ratio)
      draw(x, this.w, this.zone)
      return c
    }
    this.frontSide = layer(this.face)
    this.backSide = layer(this.rear)
  }
  get rips() { return this.whole ? [this.whole] : [this.left, this.right].filter((r) => r.tip > 0) }
  /** 아직 붙어 있는 길이 */
  get remain() { return this.w - this.left.tip - this.right.tip }
  /** 구멍의 반지름만큼 파인 깊이 */
  hole(s) {
    if (!this.pitch) return 0
    const d = (s % this.pitch) - this.pitch / 2
    return Math.abs(d) < this.radius ? Math.sqrt(this.radius ** 2 - d * d) : 0
  }
  /** 찢는 손이 들어 올린 높이. 봉투도 찢기는 자리에서 조금 따라 들린다. */
  heightAt(x, y) {
    let z = 0
    for (const r of [this.left, this.right]) if (r.tip && !r.free) z += r.lift * Math.exp(-((x - r.x(r.tip)) ** 2) / (2 * 36 ** 2))
    return z * (1 - smooth(this.base, this.zone, y))
  }
  /** 그 높이가 눈에는 위로 이만큼 밀려 보인다. 띠를 그리는 셈(envelope-strip.js)과 같아야 이음새가 맞는다. */
  rise(x, y = this.base) { const z = this.heightAt(x, this.base); return (-(EYE.below + this.base - y) * z) / (EYE.far - z) }

  /** 두 쪽에서 온 찢김이 만나면 active 쪽이 띠 전체를 가져간다. */
  join(active) {
    const other = active === this.left ? this.right : this.left
    const meet = active.index(this.w - other.tip)
    active.extend(this.w, 0, 0)
    const n = active.core.length
    for (const k of ['core', 'skin']) {
      for (let i = meet; i < n; i++) active[k][i] = other.tip ? other[k][clamp(Math.round((this.w - i * STEP) / STEP), 0, other.made)] : active[k][i]
      if (other.tip) for (let i = Math.max(0, meet - 60), step = active[k][meet] - active[k][meet - 1]; i < meet; i++) active[k][i] += step * smooth(meet - 60, meet, i)
    }
    if (other.tip) active.hairs.push(...other.hairs.map(([s, ...h]) => [this.w - s, ...h]))
    active.tip = this.w
    active.free = true
    other.tip = 0
    this.whole = active
  }

  outline(x, edge) {
    const { w, zone, left, right, whole } = this
    const end = (r) => (whole ? r.tip : Math.max(0, r.tip - 4)) // 들린 띠 밑으로 조금 더 들어가야 이음새가 보이지 않는다
    const side = (r) => { const pts = []; for (let i = 0, n = r.index(end(r)); i <= n; i++) { const X = r.x(Math.min(i * STEP, w)); pts.push([X, edge(r, i) + this.rise(X)]) } return pts }
    x.beginPath()
    x.moveTo(0, zone)
    if (whole) for (const p of whole.dir > 0 ? side(whole) : side(whole).reverse()) x.lineTo(...p)
    else {
      if (left.tip) for (const p of side(left)) x.lineTo(...p)
      for (let X = end(left); X < w - end(right); X += 4) x.lineTo(X, this.rise(X, 0))
      x.lineTo(w - end(right), this.rise(w - end(right), 0))
      if (right.tip) for (const p of side(right).reverse()) x.lineTo(...p)
    }
    x.lineTo(w, zone)
    x.closePath()
  }

  /** 봉투에 남은 종이를 그린다. */
  draw() {
    const { ctx: x, w, zone, ratio, base } = this
    x.setTransform(1, 0, 0, 1, 0, 0)
    x.clearRect(0, 0, this.canvas.width, this.canvas.height)
    x.setTransform(ratio, 0, 0, ratio, 0, HEAD * ratio)
    const core = (r, i) => r.edge(i)
    const skin = (r, i) => r.skin[i] + this.hole(i * STEP)
    // 벌어진 입구 안쪽으로 지는 그늘
    x.save()
    x.beginPath() // 봉투 윗변 위로는 그늘이 번지지 않는다
    x.rect(0, 0, w, zone)
    x.clip()
    x.fillStyle = '#fff'
    x.shadowColor = this.pitch ? 'rgba(0,0,0,.18)' : 'rgba(24,22,18,.42)'
    x.shadowBlur = (this.pitch ? 3 : 11) * ratio
    x.shadowOffsetY = -1.5 * ratio
    this.outline(x, core)
    x.fill()
    x.shadowColor = 'rgba(24,22,18,.34)'
    x.shadowBlur = 2.2 * ratio
    x.shadowOffsetY = 0
    x.fill()
    x.restore()
    x.lineCap = 'round'
    x.lineWidth = 0.5
    for (const r of this.rips) for (const [s, len, lean, alpha] of r.hairs) {
      if (s > r.tip) continue
      const X = r.x(s)
      const y = r.edge(r.index(s)) + this.rise(X) + 0.8
      x.strokeStyle = `rgba(255,255,255,${alpha + 0.2})`
      x.beginPath()
      x.moveTo(X, y)
      x.quadraticCurveTo(X + Math.sin(lean) * len * 0.2, y - len * 0.6, X + Math.sin(lean) * len, y - Math.cos(lean) * len)
      x.stroke()
    }
    // 겉장. 찢기는 자리 둘레만 세로로 잘게 나눠 들린 만큼 올려 그린다.
    x.save()
    this.outline(x, (r, i) => Math.max(skin(r, i), core(r, i)))
    x.strokeStyle = 'rgba(60,56,48,.2)'
    x.lineWidth = 1.2
    x.stroke()
    x.clip()
    x.drawImage(this.frontSide, 0, 0, w, zone)
    for (const r of this.whole ? [] : this.rips) this.bulge(x, r.x(r.tip), r.lift)
    x.restore()
    if (this.pitch && !this.whole) {
      x.globalCompositeOperation = 'destination-out'
      for (let X = this.pitch / 2; X < w; X += this.pitch) if (X > this.left.tip && X < w - this.right.tip) { x.beginPath(); x.arc(X, base, this.radius, 0, 7); x.fill() }
      x.globalCompositeOperation = 'source-over'
    }
  }
  bulge(x, at, lift) {
    if (lift < 0.5) return
    const { w, zone, base, ratio, frontSide } = this
    const wide = 4
    const shade = x.createLinearGradient(0, base - 30, 0, zone)
    shade.addColorStop(0, '#2c2820')
    shade.addColorStop(1, 'rgba(44,40,32,0)')
    for (let X = Math.max(0, Math.floor((at - 96) / wide) * wide); X < Math.min(w, at + 96); X += wide) {
      const [top, up] = [this.rise(X + wide / 2, 0), this.rise(X + wide / 2)]
      const sx = X * ratio
      x.drawImage(frontSide, sx, 0, wide * ratio, base * ratio, X, top, wide + 0.4, base + up - top)
      x.drawImage(frontSide, sx, base * ratio, wide * ratio, (zone - base) * ratio, X, base + up, wide + 0.4, zone - base - up)
      const slope = this.heightAt(X + wide, base) - this.heightAt(X, base)
      if (slope < 0) { x.globalAlpha = Math.min(0.12, -slope * 0.1); x.fillStyle = shade; x.fillRect(X, top, wide + 0.4, zone - top) }
      x.globalAlpha = 1
    }
  }
}
