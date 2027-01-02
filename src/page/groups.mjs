// 봉투 고르기(/c/)와 상황별 봉투(/c/<상황>/).
import { boxes, lay, sealedEnvelope, stamp } from './parts.mjs'
import { absolute, crumbs, hrefFrom, NAME } from './shell.mjs'
import { day, esc, letters, nameSlug, quoted } from './words.mjs'

/** 꽂힌 봉투는 윗부분만 보이므로 한 줄에 들어가는 질문을 겉에 적는다. */
const shortest = (cards) => cards.map((c) => c.question).reduce((a, b) => (b.length < a.length ? b : a))

/** 편지꽂이. 앞 봉투가 뒤 봉투를 가려 윗부분만 보인다. */
export const rack = (groups, href) => `<ul class="rack">${[...groups].map(([group, cards]) =>
  `<li class="mail" style="${lay(group).style}"><a href="${href(`c/${nameSlug(group)}/`)}"><b class="sr">${esc(group)}</b>${boxes(group)}<span class="many">${letters(cards.length)}</span><span class="pen peek">${esc(shortest(cards))}</span>${stamp(group, href)}</a></li>`).join('\n')}</ul>`

const answers = (cards, href, more = () => '') => `<ul class="plain">${cards.map((c) => `<li><a href="${href(`q/${c.slug}/`)}">${esc(c.question)}</a>${more(c)}</li>`).join('\n')}</ul>`
/** 원래 질문 쪽. 찾기 목록에 붙이면 아무 말에나 걸리므로 상황별 쪽에만 둔다. */
const source = (c) => ` <a class="src" href="${c.url}" rel="noopener" aria-label="GenRank.com에서 ${esc(c.question)} 보기">GenRank.com</a>`

export function rackPage({ groups, week }) {
  const path = 'c/'
  const href = hrefFrom(path)
  const all = [...groups.values()].flat()
  return {
    path, week, og: 'og/c.png', title: '봉투 고르기',
    desc: `친구한테 보낼 봉투를 골라요. ${[...groups.keys()].join(', ')}. ${day(week)}까지의 답으로 만든 봉투 ${letters(all.length)}이 있어요.`,
    body: `<main id="main" class="page">
<h1>봉투 고르기</h1>
<p>무슨 얘기를 꺼낼지 먼저 골라요. 봉투마다 AI한테 물어볼 말이 하나씩 적혀 있어요.</p>
${rack(groups, href)}
<section id="find">
<h2>질문으로 찾기</h2>
<input id="word" type="search" placeholder="라면, 가수, 고양이" aria-label="질문에 든 말" autocomplete="off" hidden>
<p class="small">여기서 누르면 이미 뜯어 둔 봉투가 나와요. 이름이 바로 보여요.</p>
${[...groups].map(([group, cards]) => `<div class="bunch"><h3>${esc(group)}</h3>${answers(cards, href)}</div>`).join('\n')}
<p class="small" id="none" hidden>그 말이 든 봉투는 없어요.</p>
</section>
</main>`,
    data: crumbs([NAME, ''], ['봉투 고르기', path]),
  }
}

export function groupPage({ group, cards, groups, week }) {
  const path = `c/${nameSlug(group)}/`
  const href = hrefFrom(path)
  const names = [...groups.keys()]
  const i = names.indexOf(group)
  const near = [...new Set([names.at(i - 1), names[(i + 1) % names.length]])].filter((g) => g !== group)
  return {
    path, week, og: `og/c/${nameSlug(group)}.png`,
    title: `${group} 봉투 ${letters(cards.length)}`,
    desc: `${quoted(cards.slice(0, 3).map((c) => c.question))}. 이런 걸 AI한테 물으면 맨 먼저 나오는 이름을 적어 둔 봉투예요.`,
    body: `<main id="main" class="page">
<h1>${esc(group)} 봉투 ${letters(cards.length)}</h1>
<p>하나 골라서 친구한테 보내거나, 내 AI한테 물어보고 바로 뜯어 봐요.</p>
<ul class="stack">${cards.map((c) => sealedEnvelope(c, href)).join('\n')}</ul>
<section>
<h2>뜯어 둔 봉투</h2>
<p class="small">물어볼 것 없이 이름부터 보고 싶으면 여기서 봐요. ${day(week)}에 여섯 곳이 한 말도 같이 적어 뒀어요. 옆의 GenRank.com을 누르면 답 전부가 있는 원래 페이지로 가요.</p>
${answers(cards, href, source)}
</section>
<p class="more">${near.map((g) => `<a href="${href(`c/${nameSlug(g)}/`)}">${esc(g)} 봉투</a> `).join('')}<a href="${href('c/')}">다른 봉투 고르기</a></p>
</main>`,
    data: [
      { '@type': 'ItemList', name: `${group} 봉투`, url: absolute(path), numberOfItems: cards.length, itemListElement: cards.map((c, k) => ({ '@type': 'ListItem', position: k + 1, name: c.question, url: absolute(`q/${c.slug}/`) })) },
      crumbs([NAME, ''], ['봉투 고르기', 'c/'], [`${group} 봉투`, path]),
    ],
  }
}
