// 봉투에 그리는 것들: 펜으로 그은 선, 빨간 색연필, 正 자, 우표와 소인과 도장.
// 正 자, 우표 틀, 소인은 빌드할 때도 불러서 다른 쪽과 공유 그림에 똑같이 그린다.
import { jitter, mix } from './envelope-paper.js'

export const RED = '#d3222a'
export const INK = '#17171a'
const num = (x) => Number(x.toFixed(2))

/** 펜으로 그은 선. 점들을 부드럽게 잇는다. */
export function scrawl(x, pts, width, color = INK) {
  x.strokeStyle = color
  x.lineCap = x.lineJoin = 'round'
  x.lineWidth = width
  x.beginPath()
  x.moveTo(...pts[0])
  for (let i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
  x.lineTo(...pts.at(-1))
  x.stroke()
}
export function arrow(x, from, to, y, width) {
  const n = Math.max(4, Math.round((to - from) / 30))
  const pts = Array.from({ length: n + 1 }, (_, i) => [mix(from, to, i / n), y + Math.sin(i * 0.9 + 1) * 1.5 + jitter() * 0.8])
  scrawl(x, pts, width)
  const tip = pts.at(-1)[1]
  scrawl(x, [[to - 11, y - 8], [to - 4, y - 3], [to, tip], [to - 5, y + 4], [to - 12, y + 9]], width)
}

/** 색연필은 종이의 오톨도톨한 데에만 묻는다. pts 를 따라 k 번째 점까지 칠한다. */
export function crayon(x, pts) {
  let done = 0
  return (upTo) => {
    for (; done < Math.min(upTo, pts.length); done++) {
      const [px, py] = pts[done]
      const press = 0.75 + 0.25 * Math.sin(done * 0.05)
      for (let j = 0; j < 24; j++) {
        const X = px + jitter() * 2.7
        const Y = py + jitter() * 2.1
        if (Math.sin(X * 2.1 + Math.sin(Y * 1.7) * 2) * Math.sin(Y * 2.3 + X * 0.4) < -0.25) continue
        x.fillStyle = `rgba(211,34,42,${num((0.16 + Math.random() * 0.34) * press)})`
        x.beginPath()
        x.arc(X, Y, 0.35 + Math.random() * 0.5, 0, 7)
        x.fill()
      }
    }
  }
}
/** 이름 둘레의 동그라미. 한 바퀴를 조금 넘겨 겹친다. */
export const ring = (cx, cy, rx, ry) => Array.from({ length: 421 }, (_, i) => {
  const t = i / 420
  const a = -2.05 - t * 6.95
  const k = 1 + 0.018 * Math.sin(a * 2 + 1) + 0.03 * (t - 0.5)
  return [cx + Math.cos(a) * rx * Math.min(k, 1.02) - t * 3, cy + Math.sin(a) * ry * k + t * 5]
})
export const slash = (cx, cy, rx, ry) => Array.from({ length: 301 }, (_, i) => {
  const t = i / 300
  return [mix(cx + rx * 0.8, cx - rx * 0.74, t) + Math.sin(t * 3.1) * 9, mix(cy - ry * 1.02, cy + ry * 1.04, t)]
})

// 正 자 한 글자의 다섯 획: 위, 가운데 기둥, 오른쪽 짧은 획, 왼쪽 짧은 기둥, 아래
const STROKES = [[3, 4, 25, 3], [14, 4, 14, 27], [14, 15, 24, 14.5], [6, 13, 6.5, 27], [1, 28, 28, 27]]
/** 바를 正 자로 센 표시. 앞의 dark 획은 진하게, 나머지는 옅게. shake 는 손떨림. */
export function tally(total, dark = total, size = 28, shake = jitter) {
  const marks = Math.ceil(total / 5)
  let out = ''
  for (let i = 0; i < total; i++) {
    const [x1, y1, x2, y2] = STROKES[i % 5].map((v) => num(v + shake() * 1.1))
    const at = Math.floor(i / 5) * 37
    out += `<path d="M${num(x1 + at)} ${y1}Q${num((x1 + x2) / 2 + at + shake() * 1.5)} ${num((y1 + y2) / 2 + shake() * 1.5)} ${num(x2 + at)} ${y2}"${i < dark ? '' : ' opacity=".24"'}/>`
  }
  const wide = marks * 37 - 6
  return `<svg viewBox="-1 0 ${wide} 31" width="${num((wide * size) / 31)}" height="${size}" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round">${out}</svg>`
}
/** 고른 것에 손으로 치는 동그라미 */
export function loop(w, h) {
  const q = (x, y) => `${num(x * w + jitter() * 1.5)} ${num(y * h + jitter() * 1.2)}`
  return `M${q(0.36, 0.1)}C${q(0.1, 0.14)} ${q(0, 0.38)} ${q(0.02, 0.58)}C${q(0.05, 0.92)} ${q(0.4, 1)} ${q(0.6, 0.95)}C${q(0.9, 0.9)} ${q(1.01, 0.66)} ${q(0.98, 0.42)}C${q(0.95, 0.08)} ${q(0.6, 0)} ${q(0.24, 0.16)}`
}

/* 우표: 옛 우표처럼 가는 선만으로 음영을 넣는다 */
let clips = 0
export const line = (d, w = 1.1) => `<path d="${d}" stroke-width="${w}"/>`
/** 흰 테를 두른 모양 하나. from~to 사이를 오른쪽으로 갈수록 굵은 세로줄로 채운다. */
export function engraved(d, { from = 0, to = 0, step = 2, lean = 0, max = 1.15 } = {}) {
  const id = `e-clip-${++clips}`
  let lines = ''
  for (let x = from; x <= to; x += step) lines += line(`M${num(x)} 8L${num(x + lean)} 80`, num(0.25 + ((x - from) / (to - from || 1)) ** 1.6 * max))
  return `<path d="${d}" fill="#fff" stroke="#fff" stroke-width="5"/><clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${lines}</g>${line(d, 1.2)}`
}
const steam = (x, y) => { const d = [0, 8, 16].map((i) => `M${x + i} ${y}c-4-5 4-8 0-14`).join(''); return `<path d="${d}" stroke="#fff" stroke-width="5"/>${line(d, 1.15)}` }

const PICTURES = {
  coffee: () => steam(33, 30) +
    '<ellipse cx="40" cy="66.5" rx="25.5" ry="5" fill="#fff" stroke="#fff" stroke-width="2.4"/><ellipse cx="40" cy="66.5" rx="24" ry="4" fill="#fff" stroke-width="1"/>' + line('M19 69.3c9 4.4 33 4.4 42 0', 1) +
    '<path d="M55.5 45C67 42 67 58 52 58.5" stroke="#fff" stroke-width="6.5"/>' + line('M56.5 44.5C67.5 41.5 67 58.5 52 58.5M56 48C63 46 62.5 55.5 53.8 55.8', 1) +
    engraved('M22.5 40C22.5 56 29 65 33 66H47C51 65 57.5 56 57.5 40Z', { from: 24, to: 58 }) + '<ellipse cx="40" cy="40" rx="17.5" ry="4.6" fill="#fff" stroke-width="1.1"/>' + line('M30 39.5H50M27 41H53M31 42.5H49', 0.85),
  lunch: () => steam(28, 27) +
    '<path d="M50 41L73 18M54 43L76 23" stroke="#fff" stroke-width="5"/>' + line('M50 41L73 18M54 43L76 23', 2) +
    engraved('M20 45C19 36 29 30 40 30C51 30 61 36 60 45Z', { from: 46, to: 62 }) + line('M29 38l3-1.5M36 35l3.5.5M44 36l3 1.5M33 42l3-.5M42 41l3.5.3M25 42.5l2.5-1M51 41l2.5 1', 1) +
    engraved('M17 45H63C63 57 55 65 48 67H32C25 65 17 57 17 45Z', { from: 30, to: 64 }) + engraved('M32 67H48V71H32Z', { from: 40, to: 49 }),
  ice: () => engraved('M38 57H46V71C46 74.5 38 74.5 38 71Z', { from: 40, to: 47 }) +
    engraved('M27 31C27 20 33 14 41 14C42 18.5 46 17 47 21C51 20 52 25.5 57 25.5V58H27Z', { from: 36, to: 58 }) + line('M35.5 26V49M43 28V49M50.5 32V49', 1.9),
  none: () => '<g font-family="UI" font-weight="600" font-size="45" text-anchor="middle" stroke-linejoin="round" transform="rotate(-7 42 43)"><text x="42" y="59" fill="#fff" stroke="#fff" stroke-width="8">뻔</text><text x="42" y="59" stroke="none" fill="' + RED + '">뻔</text></g>',
}
/** 톱니 모양 테두리 */
function perforated(w, h, r = 1.95) {
  let d = 'M0 0'
  for (let x = 3; x < w; x += 6) d += `L${x - r} 0A${r} ${r} 0 0 0 ${x + r} 0`
  d += `L${w} 0`
  for (let y = 3; y < h; y += 6) d += `L${w} ${y - r}A${r} ${r} 0 0 0 ${w} ${y + r}`
  d += `L${w} ${h}`
  for (let x = w - 3; x > 0; x -= 6) d += `L${x + r} ${h}A${r} ${r} 0 0 0 ${x - r} ${h}`
  d += `L0 ${h}`
  for (let y = h - 3; y > 0; y -= 6) d += `L0 ${y + r}A${r} ${r} 0 0 0 0 ${y - r}`
  return `${d}Z`
}
/** 우표 틀(viewBox 0 0 84 102): 톱니, 가로줄 하늘, 네모 테두리. 아래에 글이 들어갈 자리를 남긴다. */
export function plate(picture) {
  let sky = ''
  for (let y = 10.5; y < 77; y += 2.2) sky += `M8 ${num(y)}H76`
  return `<path d="${perforated(84, 102)}" fill="#fff"/><g fill="none" stroke="${RED}" stroke-linecap="round" stroke-linejoin="round">${line(sky, 0.6)}${picture}<rect x="8" y="8" width="68" height="70" stroke-width="1"/></g>`
}
/** 건 것이 그려진 우표 */
export const stamp = (bet, label) => `${plate(PICTURES[bet]())}
<text x="42" y="91.5" text-anchor="middle" font-family="UI" font-weight="600" font-size="11" letter-spacing=".4" fill="${RED}">${label}</text>`
/** 쿠폰에 크게 넣는 그림(viewBox 12 10 62 66) */
export const picture = (bet) => `<g fill="none" stroke="${RED}" stroke-linecap="round" stroke-linejoin="round">${PICTURES[bet]()}</g>`

/** 소인(viewBox 0 0 136 60). 동그란 날짜 도장은 봉투에, 물결만 우표에 걸친다. worn 이면 잉크가 군데군데 빠진다. */
export function postmark(week, worn = true) {
  let waves = ''
  for (let i = 0; i < 5; i++) { waves += `M58 ${12 + i * 9}`; for (let k = 0; k < 5; k++) waves += `q8 ${k % 2 ? -5 : 5} 16 0` }
  return `<defs><path id="e-arc" d="M12.5 30a17.5 17.5 0 0 1 35 0"/>${worn ? `<filter id="e-worn" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.4 2.8"/><feComposite in="SourceGraphic" operator="in"/></filter>` : ''}</defs>
<g${worn ? ' filter="url(#e-worn)"' : ''} opacity=".8"><path d="${waves}" fill="none" stroke="${INK}" stroke-width="1.5"/><circle cx="30" cy="30" r="28.5" fill="none" stroke="${INK}" stroke-width="1.6"/>
<g font-family="UI" font-weight="600" fill="${INK}" text-anchor="middle"><text font-size="8.4" letter-spacing=".5"><textPath href="#e-arc" startOffset="50%">뻔한 봉투</textPath></text><text x="30" y="36" font-size="11.5">${week.slice(2).replaceAll('-', '.')}</text></g></g>`
}
const dabbed = (id, amount) => `<defs><filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" result="d"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 ${amount}"/><feComposite in="d" operator="in"/></filter></defs>`
/** 이름 도장(viewBox 0 0 70 70). 끝 두 글자를 세로로 새긴다. */
export function seal(name) {
  const two = [...name.replace(/ /g, '')].slice(-2)
  const text = (c, y, size) => `<text x="35" y="${y}" text-anchor="middle" font-family="UI" font-weight="600" font-size="${size}" fill="${RED}">${c}</text>`
  return `${dabbed('e-seal', 3.6)}<g filter="url(#e-seal)" opacity=".92"><circle cx="35" cy="35" r="30" fill="none" stroke="${RED}" stroke-width="3.4"/>${two.length > 1 ? text(two[0], 33, 25) + text(two[1], 57, 25) : text(two[0], 48, 36)}</g>`
}
/** 쓴 표에 찍는 네모 도장(viewBox 0 0 120 52) */
export const usedMark = (word) => `${dabbed('e-used', 3.7)}<g filter="url(#e-used)" opacity=".85"><rect x="4" y="4" width="112" height="44" fill="none" stroke="${INK}" stroke-width="3.6"/><text x="60" y="36" text-anchor="middle" font-family="UI" font-weight="600" font-size="28" letter-spacing="3" fill="${INK}">${word}</text></g>`
