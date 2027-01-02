// 첫 화면에서 봉투 밑에 이어지는 부분. 봉투는 envelope.mjs 가 그린다.
import { rack } from './groups.mjs'
import { bundle, matched, tellWeek } from './opened.mjs'
import { markedSlip, tornEnvelope } from './parts.mjs'
import { absolute, hrefFrom, NAME, ORIGIN } from './shell.mjs'
import { clock, day, esc, letters } from './words.mjs'

/** 지난 주 봉투에서 세 통. 다 맞은 것과 가장 많이 빗나간 것을 함께 보여 준다. 첫 화면 봉투에 든 이름은 여기서 먼저 보이면 안 된다. */
const pickThree = (rec, card) => {
  const list = matched(rec).filter((e) => e.slug !== card.slug && e.name !== card.name)
  if (!list.length) return []
  const missed = (e) => e.said.filter((s) => !s.hit).length
  const worst = list.reduce((a, b) => (missed(b) > missed(a) ? b : a))
  return [...list.filter((e) => e !== worst).slice(0, 2), worst]
}

/** 다시 온 사람에게 지난번에 뜯은 봉투의 뒷일을 알려 줄 자료. 이름은 넣지 않는다. site/page.js 가 읽는다. */
function later(last, next) {
  const q = {}
  for (const e of last ? matched(last) : []) q[e.slug] = [e.question, e.said.filter((s) => s.hit).length, e.said.length]
  for (const e of next?.envelopes ?? []) q[e.slug] = [...(q[e.slug] ?? [e.question, 0, 0]), 1]
  return JSON.stringify({ opened: last?.opens, next: next?.opens, q }).replace(/</g, '\\u003c')
}

export function homePage({ card, groups, week, opened, waiting, envelope, facts, next: reopens, past }) {
  const path = ''
  const href = hrefFrom(path)
  const { head, body } = envelope({ card, week, mode: 'home', href, next: reopens, past })
  const last = opened[0]
  const next = waiting.at(-1)
  const cited = facts.citing.reduce((a, [, n]) => a + n, 0)
  const sunday = last
    ? `<h2>${day(last.opens)} 답으로 뜯은 봉투</h2>
<p>모두 ${letters(matched(last).length)}이에요. ${tellWeek(last)}</p>
<div class="pile">${pickThree(last, card).map((e) => tornEnvelope({ key: e.slug, slip: markedSlip(e.name, e.said.map((s) => s.hit)), front: `<p class="pen"><a href="${href(`opened/#${e.slug}`)}">${esc(e.question)}</a></p>` })).join('')}</div>
<p class="more"><a href="${href('opened/')}">뜯은 봉투 다 보기</a></p>`
    : next
      ? `<h2>일요일 답으로 뜯을 봉투</h2>
${bundle(next, href)}
<p>${day(next.opens)}에 AI 여섯 곳이 댈 이름을 봉투 ${letters(next.envelopes.length)}에 적어서 ${clock(next.sealedAt)}에 봉했어요. 답이 나오면 뜯어서 맞은 것도 빗나간 것도 그대로 보여 줄게요.</p>
<p id="mine" hidden></p>
<p class="more"><a href="${href('opened/')}">봉해 둔 봉투 보기</a></p>`
      : ''
  const desc = '친구에게 보내는 봉투예요. 겉에는 AI한테 물어볼 질문, 속에는 AI가 맨 먼저 댈 것 같은 이름이 적혀 있어요. AI 여섯 곳이 몇 주째 거의 같은 이름부터 댄 질문으로 만들어요.'
  return {
    path, week, head, desc, title: `${NAME}, AI가 맨 먼저 댈 이름을 적어 둔 봉투`,
    body: `<main id="main">
<h1 class="line">친구네 AI가 맨 먼저 댈 이름을 미리 적어 보내는 봉투</h1>
<p class="line again" id="again" hidden></p>
${body}
<div class="page under">
${sunday ? `<section>\n${sunday}\n</section>` : ''}
<section>
<h2>어떻게 알아요?</h2>
<p>GenRank.com이 매주 일요일에 AI 여섯 곳에 같은 질문을 던지고 답을 공개해요. 그중 4주 내내 거의 모든 답이 같은 이름부터 댄 질문만 골라서 그 이름을 봉투에 적어요.</p>
<p>${day(week)}에는 봉투 ${facts.made}통 가운데 ${facts.allSix}통에서 여섯 곳이 모두 같은 이름부터 댔어요. 그런 질문만 골랐으니 AI가 무엇이든 똑같이 답한다는 뜻은 아니에요.${cited ? ` 그 답 ${facts.told}개 중 ${cited}개는 GenRank.com을 참고한 자료로 달고 있어서, 지난 순위를 보고 답했을 수도 있어요.` : ''}</p>
<p class="more"><a href="${href('how/')}">자세히 보기</a></p>
</section>
<section>
<h2>봉투 고르기</h2>
<p>무슨 얘기를 꺼낼지 먼저 골라요.</p>
${rack(groups, href)}
<p class="more"><a href="${href(`b/${card.slug}/`)}#send">봉투 골라서 친구한테 보내기</a></p>
</section>
</div>
<script type="application/json" id="later">${later(last, next)}</script>
</main>`,
    data: { '@type': 'WebSite', '@id': ORIGIN, url: absolute(''), name: NAME, description: desc, inLanguage: 'ko', isBasedOn: 'https://www.genrank.com/ko-kr' },
  }
}
