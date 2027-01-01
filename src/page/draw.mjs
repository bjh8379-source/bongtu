// 종이와 색연필 그림. 빌드할 때 한 번 그려 dist/draw/ 에 두고, 모든 쪽이 같은 파일을 쓴다. 찢긴 종이는 공유 그림도 같이 쓴다.
import { INK, postmark as inked, RED, tally } from '../../site/envelope-ink.js'

export const PAPER = '#fbfbfa'
export const f = (n) => Number(n.toFixed(1))

/** 같은 씨앗이면 늘 같은 모양이 나온다. 그래야 빌드할 때마다 그림이 바뀌지 않는다. */
export function dice(seed) {
  let a = seed * 7919
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── 찢긴 종이 ─────────────────────────────────────
export const path = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')
/** 선 여럿을 차례로 이어 닫은 면 */
export const shape = (...lines) => `${lines.map(path).join('').replace(/(?!^)M/g, 'L')}Z`
export const stroke = (pts, color, width) => `<path d="${path(pts)}" fill="none" stroke="${color}" stroke-width="${width}"/>`
const back = (pts) => [...pts].reverse()

/** 찢어진 선. 크게 휘고, 사이를 반으로 나눠 가며 점점 잘게 흔든다. */
export function ragged(rnd, x0, x1, y, sway) {
  let ys = Array.from({ length: Math.ceil((x1 - x0) / 130) + 1 }, () => y + (rnd() - 0.5) * sway)
  for (let amp = sway * 0.55; (x1 - x0) / ys.length > 4; amp *= 0.58) {
    ys = ys.flatMap((v, i) => (i ? [(ys[i - 1] + v) / 2 + (rnd() - 0.5) * amp, v] : [v]))
  }
  return ys.map((v, i) => [x0 + ((x1 - x0) * i) / (ys.length - 1), v])
}

/** 찢긴 가장자리. 흰 속살이 겉종이(skin)보다 조금 더 나와 있고 섬유가 삐져나온다. */
export function rip(rnd, skin, out = -1) {
  const more = ragged(rnd, 0, skin.length * 3, 0, 15)
  const core = skin.map(([x, y], i) => [x, y + out * (4 + Math.abs(more[Math.min(i, more.length - 1)][1]) + rnd() * 1.6)])
  let hair = ''
  for (let i = 0; i < skin.length / 5; i++) {
    const [x, y] = core[Math.floor(rnd() * core.length)]
    hair += `M${f(x)} ${f(y)}q${f((rnd() - 0.5) * 8)} ${f(out * 3)} ${f((rnd() - 0.5) * 16)} ${f(out * (2 + rnd() * 6))}`
  }
  return { core, svg: `<path d="${hair}" fill="none" stroke="#a3a098" stroke-width=".9"/><path d="${shape(core, back(skin))}" fill="#fff"/>` + stroke(core, '#a5a29a', 1.1) + stroke(skin, '#cdcac2', 1) }
}

/** 종이에 섞인 섬유. 아주 옅게. */
export function fibres(w, h) {
  const rnd = dice(3)
  let d = ''
  for (let i = 0; i < (w * h) / 11000; i++) d += `M${f(rnd() * w)} ${f(rnd() * h)}q${f((rnd() - 0.5) * 30)} ${f((rnd() - 0.5) * 30)} ${f((rnd() - 0.5) * 60)} ${f((rnd() - 0.5) * 44)}`
  return `<path d="${d}" fill="none" stroke="#6f6a5c" stroke-opacity=".13" stroke-width="1.3"/>`
}

// 위의 것들은 공유 그림 크기(너비 1200)에 맞춰 그린다. 쪽에서는 반으로 줄여 쓴다.
const half = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w * 2} ${h * 2}">${body}</svg>`
const WIDE = 680 // 되풀이해 깔 너비. page.css 의 .torn 과 같아야 한다

/** 봉투 앞장의 찢긴 윗변(높이 38). 안쪽으로 그늘이 지고, 아래는 앞장 종이로 이어진다. */
export function tornEdge(seed) {
  const rnd = dice(seed)
  const { core, svg } = rip(rnd, ragged(rnd, 0, WIDE * 2, 56, 16))
  return half(WIDE, 38, '<filter id="s" x="0" y="-100%" width="100%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>' +
    `<path d="${path(core)}" fill="none" stroke="#000" stroke-opacity=".42" stroke-width="13" filter="url(#s)"/>` +
    `<path d="${shape(core, [[WIDE * 2, 80], [0, 80]])}" fill="${PAPER}"/>${svg}`)
}
/** 봉투 뒷장의 찢긴 윗변을 오려 내는 본. 안감 무늬가 이 모양대로 잘린다. */
export const backMask = (seed) => half(WIDE, 120, `<path d="${shape(ragged(dice(seed + 50), 0, WIDE * 2, 14, 14), [[WIDE * 2, 240], [0, 240]])}"/>`)
export const paper = () => half(360, 360, fibres(720, 720))

/** 안감 무늬의 '뻔'. 그림 파일은 웹 글꼴을 못 쓰므로 획으로 긋는다. 자리와 색은 봉투 안쪽(envelope.js)과 같다. */
const BBEON = 'M1 1V9M4.3 1V9M1 4.8H4.3M1 9H4.3M6.8 1V9M10 1V9M6.8 4.8H10M6.8 9H10M14.5 0V12M11.5 5H14.5M4 12V16H14.8'
export const lining = () => `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="26"><rect width="44" height="26" fill="#e9e9e6"/><g fill="none" stroke="#c3c3be" stroke-width="2.1">` +
  [[11, 7], [33, 7], [0, 20], [22, 20], [44, 20]].map(([x, y]) => `<path d="${BBEON}" transform="translate(${x} ${y}) rotate(-18) scale(.53) translate(-7.5 -8)"/>`).join('') + '</g></svg>'

// ── 색연필과 도장 ─────────────────────────────────
/** 색연필 한 획. 결이 거칠어 보이도록 가는 선 몇 가닥을 겹친다. */
function crayon(rnd, pts, w) {
  let out = ''
  for (let k = 0; k < 5; k++) {
    const p = pts.map(([x, y]) => [x + (rnd() - 0.5) * w * 0.9, y + (rnd() - 0.5) * w * 0.9])
    const mid = p.slice(1, -1).map(([x, y], i) => `Q${f(x)} ${f(y)} ${f((x + p[i + 2][0]) / 2)} ${f((y + p[i + 2][1]) / 2)}`).join('')
    out += `<path d="M${f(p[0][0])} ${f(p[0][1])}${mid}" stroke-width="${f(w * (0.35 + rnd() * 0.3))}" opacity="${f(0.55 + rnd() * 0.4)}"/>`
  }
  return out
}
const pencil = (w, h, body, more = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"${more}><g fill="none" stroke="${RED}" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`

/** 채점하듯 치는 동그라미와 빗금. 둘의 크기를 똑같이 둔다. */
export function ring(seed) {
  const rnd = dice(seed + 100)
  const from = -2.2 + rnd() * 0.6
  const pts = Array.from({ length: 15 }, (_, i) => {
    const a = from - (i / 14) * (6.5 + rnd() * 0.06)
    const r = 8.9 - (i / 14) * 1.1
    return [12 + Math.cos(a) * r * 1.04, 12 + Math.sin(a) * r * 0.95]
  })
  return pencil(24, 24, crayon(rnd, pts, 1.9))
}
export function slash(seed) {
  const rnd = dice(seed + 200)
  const lean = rnd() * 2.5
  return pencil(24, 24, crayon(rnd, [[19 + lean, 2.5], [15, 8], [9.5, 15], [4.5 - lean / 2, 21.5]], 2.1))
}
/** 따온 문장의 이름 밑에 긋는 줄 */
export function under(seed) {
  const rnd = dice(seed + 300)
  const pts = Array.from({ length: 8 }, (_, i) => [2 + i * 13.7, 4 + Math.sin(i * 1.3 + seed) * 0.7 + (rnd() - 0.5) * 0.9])
  return pencil(100, 8, crayon(rnd, pts, 1.5), ' preserveAspectRatio="none"')
}

/** 正 자로 센 수. 나온 만큼 진하게, 나머지는 옅게 둔다. */
export function jeong(n, of = n) {
  const rnd = dice(n * 31 + of)
  return tally(of, n, 22, () => rnd() + rnd() + rnd() - 1.5)
}
/** 소인. 답을 잰 날짜가 찍힌다. */
export const postmark = (week) => `<svg class="postmark" viewBox="0 0 136 60" aria-hidden="true">${inked(week)}</svg>`

/** 봉투 묶음에 두른 빨강과 흰색 꼰 실. 가로세로로 감고 가운데에서 묶는다. */
export function twine() {
  const cord = (d) => `<path d="${d}" stroke="${INK}" stroke-opacity=".38" stroke-width="5.4"/><path d="${d}" stroke="#fff" stroke-width="4.2"/><path d="${d}" stroke="${RED}" stroke-width="4.2" stroke-dasharray="3.4 4.6" stroke-linecap="butt"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="230" viewBox="0 0 340 230"><g fill="none" stroke-linecap="round">` +
    cord('M-4 103C60 106 120 104 170 105C230 107 290 103 344 104') + cord('M122 -4C124 50 121 80 122 104C124 150 121 190 122 234') +
    cord('M122 104C132 124 150 136 158 158') + cord('M122 104C112 122 96 130 84 152') +
    cord('M122 104C92 66 58 66 60 86C62 106 98 108 122 104') + cord('M122 104C150 62 188 62 186 84C184 106 148 108 122 104') +
    `<ellipse cx="122" cy="104" rx="6.5" ry="5.5" fill="#fff" stroke="${INK}" stroke-opacity=".4"/><path d="M118 101L125 108M121 99.5L127 105.5" stroke="${RED}" stroke-width="2"/></g></svg>`
}
