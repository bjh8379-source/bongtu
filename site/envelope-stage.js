// 봉투 쪽의 여러 파일이 함께 쓰는 것: 요소와 받은 봉투, 움직임, 보내기.
import * as words from './envelope-words.js'
import { Strip } from './envelope-strip.js'
import { clamp } from './envelope-paper.js'
import { Tear } from './envelope-tear.js'

export const root = document.querySelector('.bongtu')
export const $ = (s) => root.querySelector(s)
export const css = (name) => parseFloat(getComputedStyle(root).getPropertyValue(name))
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const ratio = clamp(devicePixelRatio || 1, 2, 3)

/* ── 받은 봉투 ── */
export const { slug, week, group } = root.dataset
export const hash = new URLSearchParams(location.hash.slice(1))
export const who = words.cleanName(hash.get('from'))
export const bet = who ? words.betOf(hash.get('bet')) : 'none'
export const card = { slug, group, question: $('.e-q').textContent }
/** 돌려보내는 글에 붙이는 이 봉투의 주소. 보낸 사람 이름이 적힌 # 뒤는 뺀다. */
export const here = location.origin + location.pathname
/** 뜯을 때에야 이름을 푼다 */
export const inside = () => Object.assign(card, card.name ? null : words.reveal($('#inside').textContent, slug))

/* ── 움직임 ── */
const jobs = new Set()
let raf = 0
let before = 0
export function wake() { if (!raf) { before = performance.now(); raf = requestAnimationFrame(frame) } }
function frame(now) {
  raf = 0
  const dt = clamp((now - before) / 1000, 0.001, 0.034)
  before = now
  let busy = false
  for (const t of tears) if (t.gone) tears.delete(t); else if (t.step(dt)) busy = true
  for (const j of [...jobs]) {
    j.t += dt * 1000
    if (j.t >= 0) j.draw(clamp(j.t / j.ms, 0, 1))
    if (j.t >= j.ms) { jobs.delete(j); j.done() }
  }
  if ((busy || jobs.size) && !raf) raf = requestAnimationFrame(frame)
}
/** ms 동안 draw(0..1) 을 부른다. 움직임을 줄인 기기에서는 끝 장면만 그린다. */
export const play = (ms, draw, delay = 0) => new Promise((done) => {
  if (calm) { draw(1); done() } else { jobs.add({ ms, draw, done, t: -delay }); wake() }
})
/** 쪽을 굴린다. 그사이 손으로 굴리기 시작했으면 손을 따른다. */
let held = false
for (const type of ['touchmove', 'wheel']) addEventListener(type, (e) => { held ||= !e.target.closest?.('.e-grip, .e-menu') }, { passive: true })
export const roller = () => { held = false; return (y) => { if (!held) scrollTo(0, y) } }
/** 부드럽게 시작하고 멈춘다 */
export const soft = (q) => q * q * (3 - 2 * q)
export const glide = (dy, ms = 520) => { const [roll, y] = [roller(), scrollY]; return Math.abs(dy) < 2 ? Promise.resolve() : play(ms, (q) => roll(y + dy * soft(q))) }
export const say = (text) => { const e = $('.e-sr'); e.textContent = ''; requestAnimationFrame(() => { e.textContent = text }) }
/** 한 번 빼꼼 당겼다가 쭉 뽑는 손 */
export const pull = (t) => {
  const a = 0.3
  if (t < 0.3) return a * (1 - (1 - t / 0.3) ** 2.6)
  if (t < 0.37) return a
  const q = (t - 0.37) / 0.63
  return a + (1 - a) * (q < 0.5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2)
}

/* ── 뜯기 ── */
const tears = new Set()
export const strip = new Strip(() => { for (const t of tears) if (!t.gone) t.draw() })
/** 종이를 손에 맡긴다. 봉투와 쿠폰이 띠를 그리는 판 하나를 번갈아 쓴다. */
export const grab = (options) => { const t = new Tear({ strip, calm, wake, ...options }); tears.add(t); return t }

/* ── 보내기 ── */
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true } catch {
    const t = Object.assign(document.createElement('textarea'), { value: text })
    t.style.cssText = 'position:fixed;opacity:0'
    document.body.append(t)
    t.select()
    const ok = document.execCommand('copy')
    t.remove()
    return ok
  }
}
/** 휴대폰에서는 공유 창을 열고, 없으면 복사한다. */
export async function send(text, url) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share(url ? { text, url } : { text }); return 'sent' } catch (e) { if (e.name === 'AbortError') return 'stopped' }
  return (await copy(url ? `${text}\n${url}` : text)) ? 'copied' : 'failed'
}
export const RESULT = { sent: '보냈어요.', stopped: '아직 안 보냈어요.', copied: '복사했어요. 대화방에 붙여 넣어요.', failed: '복사가 안 됐어요. 잠시 뒤에 다시 눌러 줘요.' }
/** 아래에 걸친 봉투에 가려 있으면 보이게 올린다. 쿠폰이 날아가고 줄어든 다음에 잰다. */
export const uncover = (e) => setTimeout(() => { if (e.isConnected) glide(Math.max(0, e.getBoundingClientRect().bottom + 16 - innerHeight + css('--lip'))) }, calm ? 0 : 1400)
/** 보낸 결과를 단추 아래에 적는다. */
export function status(result) {
  const e = $('.e-status')
  e.textContent = RESULT[result]
  uncover(e)
}
