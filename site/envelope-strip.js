// 떨어져 나가는 띠를 그린다. 휜 면과 그림자는 WebGL 로, WebGL 이 없거나 잃어버린 동안은 평평하게 2D 로 그린다.
import { EYE, MESH_ROWS, NODES, STEP, clamp } from './envelope-paper.js'

const SHEET_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv;
uniform vec4 turn; uniform vec4 at; uniform vec2 view, origin, slide;
out vec3 N; out vec2 v; out float z;
void main() {
  vec2 q = p.xy - at.zw;                       // at.zw 를 축으로 돌리고 at.xy 만큼 옮긴다
  vec3 w = vec3(turn.x * q.x - turn.y * q.y + at.z + at.x, turn.y * q.x + turn.x * q.y + at.w + at.y, p.z + turn.z);
  N = vec3(turn.x * n.x - turn.y * n.y, turn.y * n.x + turn.x * n.y, n.z);
  v = uv; z = w.z;
  vec2 s = turn.w > .5 ? w.xy + slide * w.z     // 그림자는 높이만큼 밀려서 진다
    : vec2(view.x * .5 - origin.x, at.w * 2. + ${EYE.below}.) + (w.xy - vec2(view.x * .5 - origin.x, at.w * 2. + ${EYE.below}.)) * ${EYE.far}. / (${EYE.far}. - w.z);
  s += origin;
  gl_Position = vec4(s.x / view.x * 2. - 1., 1. - s.y / view.y * 2., -w.z / 1400., 1.);
}`
const SHEET_FS = `#version 300 es
precision highp float;
in vec3 N; in vec2 v; in float z; out vec4 o;
uniform sampler2D face, rear, edge, grain;
uniform vec2 size; uniform float flip, ratio, last, tip, shadow;
vec3 line(float s) { float i = clamp(s / ${STEP.toFixed(1)}, 0., last), k = floor(i); return mix(texelFetch(edge, ivec2(int(k), 0), 0).rgb, texelFetch(edge, ivec2(int(min(k + 1., last)), 0), 0).rgb, i - k); }
void main() {
  vec3 e = line(v.x);                          // 속살, 겉장, 구멍
  vec4 g = texture(grain, v / 90.), g2 = texture(grain, v.yx / 31. + .4);
  float fuzz = (g2.b - .5) * 1.1;
  float a = clamp((max(e.x, e.y) - e.z + fuzz - v.y) * ratio + .5, 0., 1.);
  if (a < .02) discard;
  if (shadow > .5) { a *= mix(1., smoothstep(tip - 2., tip - 40., v.x), step(1., shadow - 1.)); float h = clamp(z / 60., 0., 1.); o = vec4(a * (1. - h), a * h, 0., 1.); return; }
  bool front = N.z > 0.;
  vec2 uv = vec2(mix(v.x, size.x - v.x, flip), v.y) / size;
  vec3 ink = front ? texture(face, uv).rgb : texture(rear, uv).rgb;
  float raw = smoothstep(-.5, .5, v.y - (front ? e.y : e.x));
  ink = mix(ink, vec3(.997, .995, .99), raw);
  ink *= 1. - .16 * smoothstep(1.1, 0., abs(v.y - (front ? e.y : e.x)));
  ink *= 1. - .2 * smoothstep(1., .2, v.y); // 봉투 윗변과 같은 가는 선
  vec3 m = normalize(front ? N : -N);
  m = normalize(m + (vec3(g.rg - .5, 0.) * .05 + vec3(g2.rg - .5, 0.) * (.02 + raw * .2)) * clamp(z / 14., 0., 1.));
  const vec3 L = vec3(-.50, -.42, .757);
  float nl = dot(m, L) / L.z, lit = .66 + .34 * max(nl, 0.) + max(0., -nl) * .12;
  lit = min(lit, 1. + (lit - 1.) * .4);
  if (!front) lit *= .97;
  if (tip > 0.) lit = mix(lit, 1., smoothstep(34., 0., tip - v.x)); // 아직 붙은 종이와 색이 이어지게
  o = vec4(ink * mix(vec3(.945, .938, .922), vec3(1.), clamp(lit, 0., 1.)) * lit, 1.) * a;
}`
const QUAD_VS = `#version 300 es
layout(location=0) in vec2 q; out vec2 v; void main() { v = q; gl_Position = vec4(q * 2. - 1., 0., 1.); }`
const BLUR_FS = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D t; uniform vec2 d; out vec4 o;
void main() { o = texture(t, v) * .1964 + (texture(t, v + d * 1.411) + texture(t, v - d * 1.411)) * .2969 + (texture(t, v + d * 3.294) + texture(t, v - d * 3.294)) * .0945 + (texture(t, v + d * 5.176) + texture(t, v - d * 5.176)) * .0104; }`
const LAY_FS = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D t; uniform vec3 weight; uniform vec2 off, tips; uniform float width; out vec4 o;
float under(float d) { return smoothstep(0., 44., d); } // 아직 붙어 있는 종이에는 그림자가 지지 않는다
void main() { vec4 c = texture(t, v - off); float x = v.x * width, a = clamp(dot(c.rg, weight.xy), 0., 1.) * weight.z * max(under(tips.x - x), under(x - tips.y)); o = vec4(vec3(.15, .145, .14) * a, a); }`

// 그림자 세 겹. 붙은 데는 또렷하고, 높이 들린 데는 넓게 번진다: [번짐, 낮은 곳, 높은 곳, 진하기, 밀림]
const SHADOWS = [[1, 1, 0.1, 0.34, 0.8], [2.6, 0.6, 1, 0.22, 1.6], [6, 0.3, 1, 0.13, 4]]
const SLIDE = [0.36, 0.34]

function start(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })
  if (!gl) return null
  const program = (vs, fs) => {
    const p = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, text)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    const at = {}
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name) }
    return { p, at }
  }
  const texture = (filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }
  const g = { gl, paper: program(SHEET_VS, SHEET_FS), blur: program(QUAD_VS, BLUR_FS), lay: program(QUAD_VS, LAY_FS), texture, skins: new WeakMap() }
  g.quad = gl.createVertexArray()
  gl.bindVertexArray(g.quad)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  g.cloth = gl.createVertexArray()
  gl.bindVertexArray(g.cloth)
  g.points = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, g.points)
  for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o) }
  const order = []
  for (let i = 0; i <= NODES; i++) for (let r = 0; r < MESH_ROWS; r++) { const a = i * (MESH_ROWS + 1) + r, b = a + MESH_ROWS + 1; order.push(a, b, a + 1, a + 1, b, b + 1) }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW)
  g.grain = texture(gl.LINEAR, gl.REPEAT)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.from({ length: 64 * 64 * 4 }, () => Math.random() * 256))
  return g
}

/** 띠를 그리는 판. 봉투와 쿠폰이 차례로 빌려 쓴다. */
export class Strip {
  constructor(redraw) {
    this.canvas = Object.assign(document.createElement('canvas'), { className: 'e-strip', ariaHidden: 'true' })
    this.flat = Object.assign(document.createElement('canvas'), { className: 'e-strip', ariaHidden: 'true' })
    this.begin()
    // 다른 앱에 다녀오는 사이 그림판을 빼앗길 수 있다. 그동안은 평평한 판으로 그리고, 돌려받으면 다시 짠다.
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.g = null; this.fit(); this.show(); redraw() })
    this.canvas.addEventListener('webglcontextrestored', () => { this.begin(); this.fit(); this.show(); redraw() })
    this.flat.addEventListener('contextrestored', redraw)
  }
  begin() { try { this.g = start(this.canvas) } catch (e) { console.warn(e.message); this.g = null } }
  show() { this.canvas.hidden = !this.g; this.flat.hidden = Boolean(this.g) }

  /** host 안에 놓는다. box: 종이의 왼쪽 위에서 바깥으로 뻗는 만큼(top, side)과 판의 크기 */
  place(host, box, ratio) {
    Object.assign(this, { box, ratio })
    for (const c of [this.canvas, this.flat]) {
      if (c.parentNode !== host) host.append(c)
      Object.assign(c.style, { left: `${-box.side}px`, top: `${-box.top}px`, width: `${box.width}px`, height: `${box.height}px` })
    }
    this.fit()
    this.show()
  }
  fit() {
    if (!this.box) return
    const { box, ratio, g } = this
    const w = Math.round(box.width * ratio)
    const h = Math.round(box.height * ratio)
    for (const c of g ? [this.canvas] : [this.flat]) { c.width = w; c.height = h }
    if (!g) return
    const { gl } = g
    for (const f of g.soft ?? []) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f) }
    g.soft = [0, 1].map(() => {
      const t = g.texture()
      const size = [Math.ceil(box.width * 0.75), Math.ceil(box.height * 0.75)]
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ...size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      const f = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, f)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
      return { t, f, size }
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.blank = true
  }
  clear() {
    if (this.blank) return
    this.blank = true
    if (this.g) { const { gl } = this.g; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT) } else this.flat.getContext('2d').clearRect(0, 0, this.flat.width, this.flat.height)
  }

  /** sheet 에서 들린 띠를 모두 그린다. fly 는 다 떨어진 띠의 자리 {x, y, r, z}. */
  draw(sheet, fly) {
    const rips = sheet.rips.filter((r) => r.tip > 2)
    if (!rips.length) return this.clear()
    this.blank = false
    if (!this.g || this.g.gl.isContextLost()) return this.drawFlat(sheet, rips, fly)
    const { gl, paper, blur, lay, soft, skins } = this.g
    const { box, ratio } = this
    for (const r of rips) r.build()
    if (!skins.has(sheet.frontSide)) {
      const skin = { face: this.g.texture(), rear: this.g.texture(), edge: this.g.texture(gl.NEAREST) }
      for (const [k, img] of [['face', sheet.frontSide], ['rear', sheet.backSide]]) { gl.bindTexture(gl.TEXTURE_2D, skin[k]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img) }
      skins.set(sheet.frontSide, skin)
    }
    const skin = skins.get(sheet.frontSide)
    const bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t) }

    const strips = (shadow) => {
      gl.useProgram(paper.p)
      const u = paper.at
      const a = fly?.r ?? 0
      gl.uniform4f(u.turn, Math.cos(a), Math.sin(a), fly?.z ?? 0, shadow ? 1 : 0)
      gl.uniform4f(u.at, fly?.x ?? 0, fly?.y ?? 0, sheet.w / 2, sheet.base / 2)
      gl.uniform2f(u.view, box.width, box.height)
      gl.uniform2f(u.origin, box.side, box.top)
      gl.uniform2f(u.slide, ...SLIDE)
      gl.uniform2f(u.size, sheet.w, sheet.zone)
      gl.uniform1f(u.ratio, ratio)
      bind(0, skin.face); bind(1, skin.rear); bind(2, skin.edge); bind(3, this.g.grain)
      for (const [i, k] of ['face', 'rear', 'edge', 'grain'].entries()) gl.uniform1i(u[k], i)
      gl.bindVertexArray(this.g.cloth)
      for (const r of rips) {
        const n = r.core.length
        const line = (this.line ??= new Map()).get(n) ?? this.line.set(n, new Float32Array(n * 4)).get(n)
        for (let i = 0; i <= r.made; i++) { line[i * 4] = r.core[i]; line[i * 4 + 1] = r.skin[i]; line[i * 4 + 2] = sheet.hole(i * STEP) }
        bind(2, skin.edge)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 1, 0, gl.RGBA, gl.FLOAT, line)
        gl.uniform1f(u.flip, r.dir > 0 ? 0 : 1)
        gl.uniform1f(u.last, r.index(r.tip))
        gl.uniform1f(u.tip, r.free && !shadow ? -1 : r.tip)
        gl.uniform1f(u.shadow, shadow ? (r.free ? 1 : 2) : 0)
        gl.bindBuffer(gl.ARRAY_BUFFER, this.g.points)
        gl.bufferData(gl.ARRAY_BUFFER, r.mesh.subarray(0, r.count * (MESH_ROWS + 1) * 8), gl.DYNAMIC_DRAW)
        gl.drawElements(gl.TRIANGLES, (r.count - 1) * MESH_ROWS * 6, gl.UNSIGNED_SHORT, 0)
      }
    }
    const fill = (f, size) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, ...size) }
    const quad = () => { gl.bindVertexArray(this.g.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    gl.clearColor(0, 0, 0, 0)
    fill(soft[1].f, soft[1].size)
    gl.clear(gl.COLOR_BUFFER_BIT)
    fill(soft[0].f, soft[0].size)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.MAX)
    strips(true)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    fill(null, [this.canvas.width, this.canvas.height])
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    for (const [wide, low, high, dark, off] of SHADOWS) {
      gl.disable(gl.BLEND)
      gl.useProgram(blur.p)
      gl.uniform1i(blur.at.t, 0)
      for (const [from, to, x, y] of [[soft[0], soft[1], 1, 0], [soft[1], soft[0], 0, 1]]) {
        fill(to.f, to.size)
        bind(0, from.t)
        gl.uniform2f(blur.at.d, (x * wide * 0.75) / to.size[0], (y * wide * 0.75) / to.size[1])
        quad()
      }
      gl.enable(gl.BLEND)
      fill(null, [this.canvas.width, this.canvas.height])
      gl.useProgram(lay.p)
      bind(0, soft[0].t)
      gl.uniform1i(lay.at.t, 0)
      gl.uniform3f(lay.at.weight, low, high, dark)
      gl.uniform2f(lay.at.off, off / box.width, -off / box.height)
      gl.uniform1f(lay.at.width, box.width)
      gl.uniform2f(lay.at.tips, ...(sheet.whole ? [1e4, 1e4] : [box.side + sheet.left.tip, box.side + sheet.w - sheet.right.tip]))
      quad()
    }
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    strips(false)
  }

  /** WebGL 없이: 뜯긴 만큼을 찢긴 자리에서 조금 돌려 들어 올린 것처럼 그린다. */
  drawFlat(sheet, rips, fly) {
    const x = this.flat.getContext('2d')
    const { ratio, box } = this
    x.setTransform(1, 0, 0, 1, 0, 0)
    x.clearRect(0, 0, this.flat.width, this.flat.height)
    for (const r of rips) {
      x.setTransform(ratio, 0, 0, ratio, box.side * ratio, box.top * ratio)
      if (fly) { x.translate(fly.x + sheet.w / 2, fly.y + sheet.base / 2); x.rotate(fly.r); x.translate(-sheet.w / 2, -sheet.base / 2) } else {
        const at = r.x(r.tip)
        x.translate(at, sheet.base)
        x.rotate(r.dir * clamp(r.tip / 700, 0, 0.1) + r.dir * 0.02)
        x.translate(-at, -sheet.base - Math.min(6, r.tip / 12))
      }
      const path = (edge) => { x.beginPath(); x.moveTo(r.x(0), 0); x.lineTo(r.x(r.tip), 0); for (let i = r.index(r.tip); i >= 0; i--) x.lineTo(r.x(i * STEP), edge(i)); x.closePath() }
      path((i) => r.hem(i))
      x.shadowColor = 'rgba(30,28,26,.32)'
      x.shadowBlur = 9 * ratio
      x.shadowOffsetX = x.shadowOffsetY = 4 * ratio
      x.fillStyle = '#fff'
      x.fill()
      x.shadowColor = 'transparent'
      x.save()
      path((i) => r.skin[i] - sheet.hole(i * STEP))
      x.clip()
      x.drawImage(sheet.frontSide, 0, 0, sheet.w, sheet.zone)
      x.restore()
    }
  }
}
