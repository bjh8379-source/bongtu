// 여러 쪽에서 같이 쓰는 봉투 조각.
import { NO_POSTSCRIPT } from '../../site/envelope-words.js'
import { esc, nameSlug } from './words.mjs'

export const showsSeldom = (card) => card.seldom.length > 0 && !NO_POSTSCRIPT.includes(card.group)

/** 손글씨 한 줄의 어림 너비(글자 크기의 몇 배인지) */
const wide = (s) => [...s].reduce((w, c) => w + (/[가-힣]/.test(c) ? 0.74 : c === ' ' ? 0.3 : 0.5), 0)

/** 쌓인 봉투가 반듯하면 목록처럼 보인다. 글에서 씨앗을 얻어 늘 같은 만큼 비뚤게 놓는다. */
export const lay = (text) => {
  let h = 7
  for (const c of text) h = (h * 31 + c.codePointAt(0)) >>> 0
  const part = (shift) => ((h >>> shift) % 1000) / 1000 - 0.5
  return { n: (h % 6) + 1, style: `--r:${(part(3) * 1.7).toFixed(2)}deg;--x:${(part(9) * 9).toFixed(1)}px;--cut:${-Math.round((part(13) + 0.5) * 110)}px` }
}

export const boxes = (word) => `<span class="pc pen" aria-hidden="true">${[...word.replace(/\s/g, '')].map((c) => `<i>${esc(c)}</i>`).join('')}</span>`
export const stamp = (group, href) => `<span class="stamp" aria-hidden="true"><img src="${href(`draw/stamp-${nameSlug(group)}.svg`)}" alt="" width="88" height="107"><b>${esc(group)}</b></span>`

/** 봉한 봉투 한 통. 위쪽 봉투가 아래를 덮으므로 보여야 할 것은 윗부분에 둔다. */
export const sealedEnvelope = (card, href) => `<li class="mail" style="${lay(card.slug).style}"><a href="${href(`b/${card.slug}/`)}"><span class="pen q" style="--s:${Math.min(1, 14 / wide(card.question)).toFixed(2)}">${esc(card.question)}</span>${stamp(card.group, href)}</a></li>`

/** 원래 질문 쪽. 질문 바로 옆에 붙인다. */
export const source = (c) => `<a class="src" href="${c.url}" rel="noopener" aria-label="GenRank.com에서 ${esc(c.question)} 보기">GenRank.com</a>`

/** 채점 표시. 맞은 것과 빗나간 것을 같은 크기로 친다. */
export function marks(hits) {
  if (!hits.length) return '<span class="small">답이 없었어요</span>'
  const n = hits.filter(Boolean).length
  const shape = hits.map((hit, i) => `<i class="${hit ? 'o' : 'x'}${((i * 2 + n) % 3) + 1}"></i>`).join('')
  return `<span class="marks" role="img" aria-label="답 ${hits.length}개 중 ${n}개가 이 이름부터">${shape}</span>`
}

/** 뜯긴 봉투. 속지에 이름, 찢긴 앞장에 질문. size 는 크게 볼 때 'big'. */
export const tornEnvelope = ({ tag = 'div', id, size = '', slip, front, key }) => {
  const { n, style } = lay(key)
  return `<${tag} class="torn ${size} e${n}"${id ? ` id="${id}"` : ''} style="${style}"><div class="slip">${slip}</div><div class="front">${front}</div></${tag}>`
}

/** 쌓인 봉투의 속지. 이름 옆에 채점 표시가 들어가야 해서 긴 이름은 줄인다. */
export const markedSlip = (name, hits) => `<span class="pen name" style="--s:${Math.min(1, 5.8 / wide(name)).toFixed(2)}">${esc(name)}</span>${marks(hits)}`

/** 크게 적은 이름의 글자 크기. 긴 이름은 두 줄까지 나누고 줄인다. */
export function nameSize(name) {
  const one = wide(name)
  const words = name.split(' ')
  const two = Math.min(...words.slice(1).map((_, i) => Math.max(wide(words.slice(0, i + 1).join(' ')), wide(words.slice(i + 1).join(' ')))), one)
  return Math.min(1, Math.max(2.25 / one, Math.min(0.72, 2.25 / two))).toFixed(3)
}
