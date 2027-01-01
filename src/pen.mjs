// 손으로 쓴 글씨와 봉투에 찍힌 것들을 SVG로 그린다. 공유 그림(og.mjs)과 인쇄용 봉투(page/print.mjs)가 같이 쓴다.
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import subsetFont from 'subset-font'
import { INK, postmark, RED } from '../site/envelope-ink.js'
import { dice as roll, f } from './page/draw.mjs'
import { STAMPS, stampSvg } from './page/stamps.mjs'

/** resvg 는 글꼴 파일에 적힌 이름을, 브라우저는 fonts.css 에 적힌 이름을 쓴다. */
const PEN = 'Bongtu Pen,Pen'
export const LABEL = 'Bongtu UI,UI'
export const cache = new URL('../.cache/og/', import.meta.url)

// ── 글꼴 ──────────────────────────────────────────
/** 글자마다 너비(1em 기준). 줄을 나누고 글자를 하나씩 놓는 데 쓴다. */
function widths(ttf) {
  const table = (tag) => { const at = ttf.subarray(0, 12 + ttf.readUInt16BE(4) * 16).indexOf(tag, 12, 'latin1'); return ttf.subarray(ttf.readUInt32BE(at + 8)) }
  const [cmap, hmtx] = [table('cmap'), table('hmtx')]
  const em = table('head').readUInt16BE(18)
  const last = table('hhea').readUInt16BE(34) - 1
  const map = Array.from({ length: cmap.readUInt16BE(2) }, (_, i) => cmap.subarray(cmap.readUInt32BE(8 + i * 8))).find((m) => m.readUInt16BE(0) === 4)
  const segs = map.readUInt16BE(6)
  const glyph = (code) => {
    for (let o = 0; o < segs; o += 2) {
      if (code > map.readUInt16BE(14 + o)) continue
      const start = map.readUInt16BE(16 + segs + o)
      if (code < start) return 0
      const range = 16 + segs * 3 + o
      const jump = map.readUInt16BE(range)
      const g = jump ? map.readUInt16BE(range + jump + (code - start) * 2) : code
      return g && (g + map.readUInt16BE(16 + segs * 2 + o)) & 0xffff
    }
    return 0
  }
  return (ch) => hmtx.readUInt16BE(Math.min(glyph(ch.codePointAt(0)), last) * 4) / em
}

// 인쇄된 글씨는 우표와 소인에만 쓴다. 다 넣으면 그릴 때마다 2MB를 더 읽는다
const PRINTED = '뻔한봉투0123456789.' + STAMPS.join('')
const EVERY = String.fromCharCode(...Array.from({ length: 95 }, (_, i) => 32 + i), ...Array.from({ length: 11172 }, (_, i) => 0xac00 + i))
/** 다 쓴 다음에 이름을 붙인다. 시험과 빌드가 함께 돌 때 쓰다 만 파일을 읽지 않게. */
export async function save(file, data) {
  const draft = new URL(`${file.href}.${process.pid}`)
  await writeFile(draft, data)
  await rename(draft, file)
}
/** 사이트가 쓰는 woff2 를 그대로 쓴다. resvg 는 ttf 만 읽으므로 한 번 풀어 둔다. */
async function font(name, chars) {
  const source = await readFile(new URL(`../site/fonts/${name}.woff2`, import.meta.url))
  const file = new URL(`${name}-${source.length + chars.length}.ttf`, cache)
  if (!existsSync(file)) await save(file, await subsetFont(source, chars, { targetFormat: 'sfnt' }))
  return fileURLToPath(file)
}
await mkdir(cache, { recursive: true })
export const FONTS = [await font('pen', EVERY), await font('ui-600', PRINTED)]
const wide = widths(await readFile(FONTS[0]))

// ── 손글씨 ────────────────────────────────────────
/** 글에서 씨앗을 얻는다. 같은 질문이면 언제 그려도 같은 그림이 나온다. */
export const dice = (text) => roll(createHash('sha1').update(text).digest().readInt32LE())
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
export const widthOf = (text) => [...text].reduce((w, c) => w + wide(c), 0)

/** 펜으로 쓴 한 줄. 글자마다 조금씩 비뚤어야 글꼴처럼 보이지 않는다. */
export function pen(text, x, y, size, { fill = INK, bold = 0 } = {}) {
  const rnd = dice(text)
  const xs = [], ys = [], turns = []
  for (const c of text) {
    xs.push(f(x)); ys.push(f(y + (rnd() - 0.5) * size * 0.05)); turns.push(f((rnd() - 0.5) * 5))
    x += wide(c) * size
  }
  const edge = bold ? ` stroke="${fill}" stroke-width="${bold}" stroke-linejoin="round"` : ''
  return `<text class="pen" font-family="${PEN}" font-size="${f(size)}" fill="${fill}"${edge} x="${xs}" y="${ys}" rotate="${turns}">${esc(text)}</text>`
}

const LEAD = 0.98 // 줄 간격
/** 줄을 나눠 칸에 가장 크게 넣는다. 낱말 가운데는 끊지 않고, 첫 줄만 좁게(first) 잡을 수 있다. */
function fit(text, { width, height, max, first = width, lines = 2 }) {
  const words = text.split(' ')
  let best = { size: 0 }
  const consider = (rows) => {
    const wide = rows.map(widthOf)
    const size = Math.min(max, height / (rows.length * LEAD), ...wide.map((w, i) => (i ? width : first) / w))
    const gap = Math.max(...wide) - Math.min(...wide)
    if (size > best.size + 0.5 || (size > best.size - 0.5 && gap < best.gap)) best = { rows, size, gap }
  }
  const cut = (from, rows) => {
    consider([...rows, words.slice(from).join(' ')])
    if (rows.length + 1 < lines) for (let i = from + 1; i < words.length; i++) cut(i, [...rows, words.slice(from, i).join(' ')])
  }
  cut(0, [])
  return best
}

// ── 봉투에 있는 것 ────────────────────────────────
/** 우편번호 다섯 칸. 친구가 숫자 대신 말을 적어 놓았다. */
export const boxes = (word, x, y, w = 50) => [...word].map((c, i) => {
  const left = x + i * (w + 9)
  const size = w * 1.12
  return `<rect x="${left}" y="${y}" width="${w}" height="${f(w * 1.24)}" fill="none" stroke="${RED}" stroke-width="3"/>` +
    pen(c, left + (w - widthOf(c) * size) / 2, y + w * 0.99, size)
}).join('')

/** 우표와 소인. 그림은 상황마다 다르고, 소인은 사이트의 봉투와 같은 자리에 찍는다. week 가 없으면 찍지 않는다. */
export function franked(group, x, y, w, week) {
  const unit = w / 80
  return stampSvg(group).replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${f(w * 107 / 88)}" `) +
    `<text x="${x + w / 2}" y="${f(y + w * 1.065)}" text-anchor="middle" font-family="${LABEL}" font-weight="600" font-size="${f(w * 0.132)}" fill="${RED}">${STAMPS.includes(group) ? group : '뻔한 봉투'}</text>` +
    (week ? `<g transform="translate(${f(x - 95 * unit)} ${f(y + 3 * unit)}) scale(${(unit * 0.92).toFixed(3)})">${postmark(week, false).replaceAll('"UI"', `"${LABEL}"`)}</g>` : '')
}

export const arrow = (x0, x1, y) => `<path d="M${x0} ${y + 2}C${x0 + 90} ${y - 5} ${x1 - 120} ${y + 6} ${x1} ${y}M${x1 - 32} ${y - 22}L${x1 + 2} ${y}L${x1 - 34} ${y + 20}" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`

/** 칸에 가장 크게 들어가는 글. 첫 줄은 우표를 피해 짧게 쓰거나, 아래로 내려 쓴다. */
export function big(text, x, y, width, height, max, shy = 0) {
  const short = fit(text, { width, height, max, first: width - shy })
  const low = fit(text, { width, height: height - 62, max })
  const { rows, size } = shy && low.size > short.size ? low : short
  if (shy && low.size > short.size) { y += 62; height -= 62 }
  const top = y + (height - rows.length * size * LEAD) / 2
  return rows.map((r, i) => pen(r, x, top + size * (0.8 + i * LEAD), size, { bold: size / 55 })).join('')
}

