// 이미 뜯은 봉투(/q/). 검색으로 들어오는 사람이 보는 쪽이라 답과 근거가 처음부터 글로 적혀 있다.
import { jeong, postmark } from './draw.mjs'
import { boxes, marks, nameSize, sealedEnvelope, showsSeldom, stamp, tornEnvelope } from './parts.mjs'
import { absolute, crumbs, hrefFrom, NAME, ORIGIN } from './shell.mjs'
import { count, day, esc, josa, koreanDay, nameSlug, proof, tail } from './words.mjs'

const spoken = (q) => `${q.before}${q.name}${q.after}`.trim()
const isSentence = (s) => s.quote && !s.quote.table

/** 여섯 곳이 한 말. 견주는 표가 아니라 한 곳씩 한 말을 옮겨 적는다. */
function quote(s, i, card) {
  const name = (text) => `<mark class="u${(i % 3) + 1}">${esc(text)}</mark>`
  const said = !s.first
    ? '<p class="told">받은 글에 이름이 빠져 있어서 무엇부터 댔는지 확인하지 못했어요. 빗나간 것으로 셌어요.</p>'
    : isSentence(s)
    ? `<blockquote><p>${esc(s.quote.before)}${name(s.quote.name)}${esc(s.quote.after)}</p></blockquote>`
    : `<p class="told">${s.quote ? '표를 그려 답했어요. 표에서' : '이 답에서'} ${s.hit ? '맨' : `${esc(card.name)}보다`} 먼저 나온 이름은 ${name(s.first)}${tail(s.first, '이에요', '예요')}.</p>`
  const real = s.real && s.real !== s.call ? ` <span>${esc(s.real)}</span>` : ''
  return `<li><p class="who">${esc(s.call)}${real}${s.hit || !s.first ? '' : ' <span>다른 이름이 먼저 나왔어요</span>'}</p>${said}${s.cites ? '<p class="small">참고한 자료에 GenRank.com을 달아 둔 답이에요.</p>' : ''}</li>`
}

/** 몇 곳이 봉투 속 이름부터 댔는지 한 문장으로 */
function tellSix({ name, said }) {
  const [hits, others, blank] = [(s) => s.hit, (s) => !s.hit && s.first, (s) => !s.first].map((f) => said.filter(f).length)
  if (hits === said.length) return `${count(hits)} 곳 다 ${name}부터 댔어요.`
  return `${count(hits)} 곳은 ${name}부터 댔어요.${others ? ` ${count(others)} 곳은 다른 이름이 먼저 나왔어요.` : ''}${blank ? ` ${count(blank)} 곳은 받은 글에 이름이 빠져 있었어요.` : ''}`
}

export function questionPage({ card, week, beside, history, hasName, foldable, hasGroup = true }) {
  const path = `q/${card.slug}/`
  const href = hrefFrom(path)
  const at = card.said[0] ? koreanDay(card.said[0].at) : day(week)
  const first = card.said.find((s) => s.hit && isSentence(s))
  const send = `<a href="${href(`b/${card.slug}/`)}#send"`
  const desc = `${card.name}. ${proof(card, week)}${first ? ` ${first.real}: “${spoken(first.quote)}”` : ''}`

  const body = `<main id="main" class="page q-page">
<div class="object">
${tornEnvelope({
    size: 'big', key: card.slug,
    front: `${boxes('벌써뜯었지')}${stamp(card.group, href)}${postmark(week)}<h1 class="pen">${esc(card.question)}</h1>`,
    slip: `<p class="pen name" style="--s:${nameSize(card.name)}">${esc(card.name)}</p>`,
  })}
</div>

<section class="proof">
<p>${esc(proof(card, week))}</p>
${jeong(card.mentions, card.trials)}
<p class="small">출처: <a href="${card.url}" rel="noopener">GenRank.com의 이 질문 페이지</a>${card.nameUrl ? `, <a href="${card.nameUrl}" rel="noopener">${esc(card.name)} 페이지</a>` : ''}</p>
<p class="more">${send}>이 봉투 친구한테 보내기</a></p>
</section>

<section>
<h2>여섯 곳이 한 말</h2>
<p class="small">${at} 답에서 이름이 처음 나온 대목만 옮겼어요. ${esc(tellSix(card))}</p>
<ul class="said">${card.said.map((s, i) => quote(s, i, card)).join('\n')}</ul>
${card.runnerUp ? `<p>4주 동안 그다음으로 많이 나온 이름은 ${esc(josa(card.runnerUp, '이에요', '예요'))}.</p>` : ''}
<p class="more"><a href="${card.url}" rel="noopener">GenRank.com에서 답 전부 읽기</a></p>
</section>
${showsSeldom(card) ? `
<section>
<h2>${count(card.trials)} 번 중 몇 번만 나온 이름</h2>
<p class="small">${card.group === '선물' ? '남들과 안 겹치고 싶을 때 봐요.' : 'AI가 어쩌다 한 번씩 댄 이름이에요.'} 한 획이 한 번이에요.${card.seldom.some((s) => s.url) ? ' 이름을 누르면 GenRank.com의 그 이름 페이지로 가요.' : ''}</p>
<ul class="seldom">${card.seldom.map((s) => `<li>${s.url ? `<a class="pen" href="${s.url}" rel="noopener">${esc(s.name)}</a>` : `<span class="pen">${esc(s.name)}</span>`}<span class="times" role="img" aria-label="${count(s.times)} 번">${jeong(s.times)}</span></li>`).join('')}</ul>
</section>
` : ''}${history.length ? `
<section>
<h2>이 봉투를 뜯은 날</h2>
${history.map((h) => `<p class="past"><a href="${href(`opened/${h.opens}/#${card.slug}`)}">${day(h.opens)}</a> ${marks(h.hits)} 답 ${h.hits.length}개 중 ${h.hits.filter(Boolean).length}개가 봉투 속 ‘${esc(h.name)}’부터 댔어요.</p>`).join('\n')}
</section>
` : ''}
<section class="send">
${send} class="button">이 봉투 친구한테 보내기</a>
<p class="small">친구한테는 봉해서 가요. 친구가 뜯기 전까지 ${esc(josa(card.name, '은', '는'))} 안 보여요.</p>
${foldable ? `<p class="more"><a href="${href('print/')}#${card.slug}">마주 앉아 있으면 종이로 접어서 건네기</a></p>\n` : ''}</section>

<section>
<h2>옆에 꽂혀 있던 봉투</h2>
<ul class="stack">${beside.map((c) => sealedEnvelope(c, href)).join('')}</ul>
<p class="more">${hasGroup ? `<a href="${href(`c/${nameSlug(card.group)}/`)}">${esc(card.group)} 봉투 다 보기</a>` : ''}${hasName ? ` <a href="${href(`n/${nameSlug(card.name)}/`)}">${esc(josa(card.name, '이', '가'))} 먼저 나온 질문</a>` : ''}</p>
</section>
</main>`

  const url = absolute(path)
  return {
    path, week, body, og: `og/q/${card.slug}.png`,
    title: `${card.question}${/[?!.]$/.test(card.question) ? '' : ':'} AI가 맨 먼저 댄 이름은 ${card.name}`,
    desc,
    data: [
      { '@type': 'WebPage', '@id': url, url, name: card.question, description: desc, inLanguage: 'ko', dateModified: week, isPartOf: { '@type': 'WebSite', name: NAME, url: ORIGIN }, isBasedOn: card.url, ...(card.nameUrl ? { about: { '@type': 'Thing', name: card.name, sameAs: card.nameUrl } } : {}), mainEntity: { '@id': `${url}#q` } },
      {
        '@type': 'Question', '@id': `${url}#q`, name: card.question, text: card.question, inLanguage: 'ko', answerCount: card.said.length,
        suggestedAnswer: card.said.filter(isSentence).map((s) => ({ '@type': 'Answer', text: spoken(s.quote), dateCreated: s.at, author: { '@type': 'SoftwareApplication', name: s.real ?? s.call, applicationCategory: 'AI', ...(s.maker ? { creator: { '@type': 'Organization', name: s.maker } } : {}) }, citation: card.url })),
      },
      crumbs([NAME, ''], hasGroup ? [`${card.group} 봉투`, `c/${nameSlug(card.group)}/`] : ['봉투 고르기', 'c/'], [card.question, path]),
    ],
  }
}
