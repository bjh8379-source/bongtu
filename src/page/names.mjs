// 이름 쪽(/n/). 한 이름이 어느 질문에서 먼저 나오고 어느 질문에서 가끔 나오는지.
import { markedSlip, nameSize, source, tornEnvelope } from './parts.mjs'
import { crumbs, hrefFrom, NAME } from './shell.mjs'
import { count, day, esc, josa, nameSlug, tail } from './words.mjs'

/** 검색 결과에 보이는 설명. 맨 먼저 댄 곳의 수는 쪽에 찍힌 표시와 같은 데서 센다. */
function describe(name, [{ question, hits }, ...rest], week) {
  const n = hits.filter(Boolean).length
  const who = n === hits.length ? `AI ${count(n)} 곳이 다` : `AI ${count(hits.length)} 곳 중 ${count(n)} 곳이`
  return `${day(week)}에 ‘${question}’${tail(question, '이라고', '라고')} 물었더니 ${who} ${name}부터 댔어요.${rest.length ? ` ${name}부터 댄 답이 나온 질문이 ${count(rest.length)} 개 더 있어요.` : ''}`
}

/** @param {{name: string, url: string|null, firsts: {question, slug, hits: boolean[], open: boolean}[], second: object[], seldom: object[], week: string}} n */
export function namePage({ name, url, firsts, second, seldom, week }) {
  const path = `n/${nameSlug(name)}/`
  const href = hrefFrom(path)
  const list = (cards) => `<ul class="plain">${cards.map((c) => `<li><a href="${href(`q/${c.slug}/`)}">${esc(c.question)}</a> ${source(c)}</li>`).join('')}</ul>`
  const more = [...firsts, ...second, ...seldom].length > 1
  return {
    path, week, og: `og/q/${firsts[0].slug}.png`, noindex: !more,
    title: `AI가 ${name}${tail(name, '을', '를')} 맨 먼저 댄 질문`,
    desc: describe(name, firsts, week),
    body: `<main id="main" class="page">
<h1 class="by-name"><span class="pen" style="--s:${nameSize(name)}">${esc(name)}</span>부터 나온 질문</h1>
<p class="small">${day(week)} 답에서 셌어요. 동그라미가 ${esc(name)}부터 댄 답, 빗금이 다른 이름이 먼저 나온 답이에요.</p>
<div class="pile">${firsts.map((f) => tornEnvelope({
    key: f.slug, slip: markedSlip(name, f.hits),
    front: `<p class="pen">${f.open ? `<a href="${href(`q/${f.slug}/`)}">${esc(f.question)}</a>` : `<a href="${f.url}" rel="noopener">${esc(f.question)}</a>`}</p>`,
  })).join('\n')}</div>
${second.length ? `<section><h2>두 번째로 많이 나온 질문</h2>${list(second)}</section>` : ''}
${seldom.length ? `<section><h2>가끔만 나온 질문</h2>${list(seldom)}</section>` : ''}
<section>
<p>다른 질문에서 ${esc(josa(name, '이', '가'))} 얼마나 나오는지는 원래 자료에 있어요.</p>
<p class="more">${url ? `<a href="${url}" rel="noopener">GenRank.com의 ${esc(name)} 페이지</a> ` : ''}<a href="${href('c/')}">다른 봉투 고르기</a></p>
</section>
</main>`,
    data: crumbs([NAME, ''], [name, path]),
  }
}
