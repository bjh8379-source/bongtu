// 카카오톡 같은 곳에 주소를 붙이면 뜨는 그림. 브라우저 없이 SVG를 그려 PNG로 바꾼다.
import { renderAsync } from '@resvg/resvg-js'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, readFile, rm, stat } from 'node:fs/promises'
import { promisify } from 'node:util'
import { crc32, deflate } from 'node:zlib'
import { f, fibres, PAPER, path, ragged, rip, shape, stroke } from './page/draw.mjs'
import { arrow, big, boxes, cache, dice, FONTS, franked, LABEL, pen, save, widthOf } from './pen.mjs'

const W = 1200
const H = 630
const PAD = 52
const pack = promisify(deflate)

// ── 종이 ──────────────────────────────────────────
const lining = (id, turn, ground, ink) =>
  `<pattern id="${id}" width="66" height="58" patternUnits="userSpaceOnUse" patternTransform="rotate(${turn})"><rect width="66" height="58" fill="${ground}"/>` +
  `<g font-family="${LABEL}" font-size="23" fill="${ink}"><text x="4" y="24">뻔</text><text x="37" y="53">뻔</text></g></pattern>`

const DEFS = `<defs>${lining('in', -18, '#e3e3dd', '#b6b6ae')}${lining('roll', 14, '#f1f1ed', '#cfcfc8')}
<filter id="near" x="-10%" y="-100%" width="120%" height="300%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="far" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="13"/></filter>
<linearGradient id="deep"><stop offset="0" stop-opacity="0"/><stop offset="1" stop-opacity=".34"/></linearGradient>
<linearGradient id="bend" gradientUnits="userSpaceOnUse" x1="268" y1="0" x2="478" y2="52"><stop offset="0" stop-opacity=".36"/><stop offset=".08" stop-opacity=".2"/><stop offset=".22" stop-opacity=".09"/><stop offset=".45" stop-opacity="0"/><stop offset=".72" stop-opacity=".03"/><stop offset="1" stop-opacity=".17"/></linearGradient></defs>`

/** 왼쪽 위가 조금 뜯긴 자리. 말려 올라간 띠가 안감을 보인다. */
function peel(rnd, x, y) {
  const edge = rip(rnd, ragged(rnd, -4, x + 8, y, 16))
  const hole = shape([[-4, -4]], edge.core, [[x + 10, -4]])
  const roll = ragged(rnd, x - 2, x + 196, 0, 9).map(([px, py], i, a) => [px, y - 5 + py - (i / a.length) ** 2 * 30])
  const under = rip(rnd, roll, 1)
  const [ex, ey] = under.core.at(-1)
  const end = [[ex, ey], [ex + 11, ey - 30], [ex + 17, y * 0.4], [ex + 28, -4]]
  const strip = shape([[x - 2, -4]], roll, end)
  return `<clipPath id="hole"><path d="${hole}"/></clipPath><g clip-path="url(#hole)"><path d="${hole}" fill="url(#in)"/>` +
    `<path d="${path(edge.core)}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="12" filter="url(#near)"/><path d="M${x - 36} -4V${y}H${x + 4}V-4Z" fill="url(#deep)"/></g>${edge.svg}` +
    // 그림자는 띠에서 떨어지지 않고 끝으로 갈수록 번진다
    `<path d="M${x} ${y - 4}L${ex} ${ey + 2}L${ex + 48} -20H${x}Z" opacity=".36" filter="url(#far)"/>` +
    `<path d="${strip}" fill="url(#roll)"/><path d="${strip}" fill="url(#bend)"/>${under.svg}${stroke(end, '#fff', 5)}${stroke(end.map(([a, b]) => [a + 2.5, b]), '#a5a29a', 1)}`
}

// ── 그림 네 가지 ──────────────────────────────────
/** 아직 뜯지 않은 봉투. 답 이름은 받지도 않는다. */
function sealed({ question, group, from, week, lead = '네 AI한테 이대로 물어봐', foot = 'AI가 댈 이름, 안에 미리 적어 놨어' }) {
  return `<rect width="${W}" height="${H}" fill="${PAPER}"/>${fibres(W, H)}` +
    franked(group, W - PAD - 134, 120, 134, week) +
    peel(dice(question), 270, 96) + pen('여기부터 쭉 뜯어', 536, 72, 66, { bold: 1 }) + arrow(896, 1122, 54) +
    boxes('심심한김에', PAD, 142) + pen(lead, PAD + 312, 194, 58, { bold: 1 }) +
    big(question, PAD - 4, 222, W - PAD * 2, 306, 168, 150) +
    pen(from ? `${foot}. ${from}` : foot, PAD, 590, 58, { bold: 1 }) + boxes('아직뜯지마', W - PAD - 286, 538) +
    `<path d="M1 1H${W - 1}V${H - 1}H1Z" fill="none" stroke="#d6d4cc" stroke-width="2"/>`
}

/** 사이트 전체를 알리는 그림. 질문 대신 이 봉투가 무엇인지 적는다. */
const home = ({ title = '네 AI가 댈 이름, 안에 미리 적어 놨어', lead = '친구한테 한 통 보내 봐', foot = '물어보고 나서 뜯는 봉투', group, week }) =>
  sealed({ question: title, group, week, lead, foot })

/** 종이 둘레의 옅은 그림자. 넓은 면을 흐리면 한 장에 0.1초가 더 걸려서 선을 겹쳐 그린다. */
const shade = (d) => [26, 22, 18, 14, 11, 8, 5, 2].map((w) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".026" stroke-width="${w}" stroke-linejoin="round"/>`).join('')

/** 윗부분이 뜯긴 봉투. slip 은 그 사이로 올라온 종이다. */
function opened(rnd, w, h, slip = '', front = '') {
  const inner = ragged(rnd, 0, w, -34, 10)
  const edge = rip(rnd, ragged(rnd, 0, w, 0, 14))
  const id = `f${f(rnd() * 1e6)}`.replace('.', '')
  return shade(shape(inner, [[w, h], [0, h]])) +
    `<path d="${shape(inner, [[w, 40], [0, 40]])}" fill="url(#in)"/>${stroke(inner, '#fff', 4)}${slip}` +
    `<clipPath id="${id}"><path d="M0 -700H${w}V20H0Z"/></clipPath><path d="${path(edge.core)}" clip-path="url(#${id})" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="16" filter="url(#near)"/>` +
    `<path d="${shape(edge.core, [[w, h], [0, h]])}" fill="${PAPER}"/>${edge.svg}<g transform="translate(0 20)">${fibres(w, h - 20)}</g>${front}`
}

/** 뜯은 봉투. 올라온 속지에 이름이 적혀 있다. */
function tornOpen({ question, name, group, week }) {
  const rnd = dice(question + name)
  const size = Math.min(214, 940 / widthOf(name))
  const slip = `<g transform="rotate(-.8 600 0)">${shade('M84 -400H1116V60H84Z')}<path d="M84 -400H1116V60H84Z" fill="#fff"/>` +
    pen('AI가 맨 먼저 댄 이름', 128, -254, 56, { bold: 1 }) + pen(name, 600 - (widthOf(name) * size) / 2, -56 - (214 - size) * 0.3, size, { bold: size / 50 }) + '</g>'
  const front = franked(group, W - PAD - 124, 28, 124, week) + big(question, PAD - 4, 34, 776, 246, 118) + boxes('벌써뜯었지', W - PAD - 286, 206)
  return `<rect width="${W}" height="${H}" fill="#f1f1ee"/><g transform="translate(0 322)">${opened(rnd, W, 320, slip, front)}</g>`
}

/** 일요일마다 뜯은 봉투 더미 */
function pile({ title = '일요일 답으로 뜯어 봤어요', foot = '맞은 것도 빗나간 것도 그대로 둬요', week }) {
  const rnd = dice('더미')
  const one = (x, y, turn, front = '') => `<g transform="translate(${x} ${y}) rotate(${turn})">${opened(rnd, 980, 480, `${shade('M70 -64H910V40H70Z')}<path d="M70 -64H910V40H70Z" fill="#fff"/>`, front)}</g>`
  return `<rect width="${W}" height="${H}" fill="#f1f1ee"/>` + one(40, 190, -9) + one(210, 90, 6.5) + one(70, 200, -2.5,
    boxes('벌써뜯었지', 44, 36) + franked(undefined, 824, 28, 118, week) + big(title, 42, 122, 880, 200, 150) + pen(foot, 48, 380, 62, { bold: 1 }))
}

// ── PNG ───────────────────────────────────────────
const mix = (a, b, n) => Array.from({ length: n }, (_, i) => a.map((v, k) => Math.round(v + ((b[k] - v) * i) / (n - 1))))
const PALETTE = [...mix([23, 23, 26], [227, 227, 221], 96), ...mix([228, 228, 222], [255, 255, 255], 28), ...mix([211, 34, 42], [255, 255, 255], 64), ...mix([23, 23, 26], [211, 34, 42], 24)]
const nearest = new Uint8Array(1 << 24)
const near = (r, g, b) => {
  let best = 0, gap = Infinity
  PALETTE.forEach(([x, y, z], i) => { const d = (x - r) ** 2 + (y - g) ** 2 + (z - b) ** 2; if (d < gap) { gap = d; best = i } })
  return best + 1
}
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data])
  const size = Buffer.alloc(4), sum = Buffer.alloc(4)
  size.writeUInt32BE(data.length); sum.writeUInt32BE(crc32(body))
  return Buffer.concat([size, body, sum])
}
/** 흰 종이, 검은 글씨, 빨강뿐이므로 정해 둔 색표로 적는다. 크기가 절반 아래로 준다. */
async function png(rgba) {
  const rows = Buffer.alloc((W + 1) * H)
  for (let y = 0, p = 0; y < H; y++) for (let x = 1; x <= W; x++, p += 4) {
    const key = (rgba[p] << 16) | (rgba[p + 1] << 8) | rgba[p + 2]
    rows[y * (W + 1) + x] = (nearest[key] ||= near(rgba[p], rgba[p + 1], rgba[p + 2])) - 1
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head.set([8, 3, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('PLTE', Buffer.from(PALETTE.flat())), chunk('IDAT', await pack(rows, { level: 7 })), chunk('IEND', Buffer.alloc(0))])
}

// 소인 날짜가 바뀌면 그림도 모두 새로 그린다. 지난 것을 치우지 않으면 Actions 캐시가 주마다 12MB씩 분다.
for (const name of await readdir(cache)) {
  const old = await stat(new URL(name, cache)).catch(() => null)
  if (old && Date.now() - old.mtimeMs > 14 * 864e5) await rm(new URL(name, cache), { force: true })
}

const KINDS = { sealed, torn: tornOpen, home, pile }

async function draw(svg) {
  // 우표 속 모양의 번호는 부르는 차례에 따라 바뀌므로 빼고 견준다
  const file = new URL(`${createHash('sha1').update(FONTS + svg.replace(/e-clip-\d+/g, '')).digest('hex')}.png`, cache)
  if (existsSync(file)) return readFile(file)
  const { pixels } = await renderAsync(svg, { font: { loadSystemFonts: false, fontFiles: FONTS } })
  const image = await png(pixels)
  await save(file, image)
  return image
}

// 한꺼번에 250장을 부탁받아도 네 장씩만 그린다. 다 펼치면 메모리를 2GB 쓴다.
const lanes = Array(4).fill(Promise.resolve())
let turn = 0

/** @param {{kind: 'sealed'|'torn'|'home'|'pile', question?: string, name?: string, title?: string, lead?: string, foot?: string, from?: string, group?: string, week?: string}} what
 *   title, lead, foot 은 home 과 pile 의 글, group 은 우표 그림, week 는 소인 날짜. 모두 없어도 된다. */
export async function ogImage({ kind, ...rest }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}${KINDS[kind](rest)}</svg>`
  const lane = turn++ % lanes.length
  const job = lanes[lane].then(() => draw(svg))
  lanes[lane] = job.catch(() => {})
  return job
}
