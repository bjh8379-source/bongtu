// 봉투 한 통의 HTML. 첫 화면(mode 'home')과 친구가 받는 봉투(mode 'friend')가 같은 것을 쓴다.
//
//   const { head, body } = envelope({ card, week, mode, href })
//     card  src/model.mjs 의 카드 하나,  week '2026-12-27',  href(path) 는 사이트 안 주소를 쪽에 맞춰 돌려준다
//   head 는 <head> 에, body 는 <main> 안에 넣는다. 그 뒤에 이어지는 내용은 그냥 아래에 두면 된다.
//   첫 화면 위에 머리글이 있으면 그 높이를 --env-top 에 적는다(기본 0px).
//   '보내기'의 질문 목록은 사이트 맨 위의 envelopes.json 에서 읽는다: writeFile('dist/envelopes.json', sendList(cards))
//   주소 끝에 #send 를 붙이면 받은 봉투 대신 이 질문으로 보내는 화면이 열린다.
import { hide } from '../../site/envelope-words.js'
import { esc } from './words.mjs'

const MODULES = ['words', 'sound', 'ink', 'paper', 'strip', 'tear', 'stage', 'front', 'coupon', 'send']

// '보내기'가 먼저 꺼내 보일 질문. 친구끼리 물어볼 만한 것부터 나온다. 그 주에 봉투가 안 된 것은 저절로 빠진다.
const EASY = ['music-kpop-best-general-3', 'orgs-communities-best-general', 'cat-breeds-affectionate-ko', 'ecommerce-best-general-2', 'entertainment-best-general-2', 'tv-talk-best-general-2', 'instant-noodles-ready-meals-ko', 'historical-best-general',
  'cities-live-ko', 'greatest-athletes-all-time-ko', 'dogs-best-general-3', 'entertainment-best-general-10', 'psychology-best-general-2', 'social-networks-best-general', 'plants-best-general-2', 'food-water-best-general']

// 그 가운데 친구가 쓸 만한 세 곳이 지난주에 모두 봉투 속 이름부터 댄 것만 먼저 꺼낸다. 나머지도 '질문 고르기'에서 고를 수 있다.
const APPS = ['gpt', 'gemini', 'claude']
const easy = ({ slug, said }) => EASY.includes(slug) && APPS.every((key) => said.some((s) => s.key === key && s.hit))

/** 보낼 봉투를 고르는 목록. 이름은 넣지 않는다. */
export const sendList = (cards) => JSON.stringify(cards.map((c) => ({ slug: c.slug, question: c.question, group: c.group, ...(easy(c) ? { easy: 1 } : {}) })))

const LOST = '봉투를 뜯는 파일을 못 받았어요.'
/** 봉투가 늦거나 못 왔을 때 화면에 말한다. 봉투가 준비되면 envelope.js 가 이 글을 치운다. */
const guard = `<script>(() => { const p = document.querySelector('.e-fail'); const tell = (t) => { if (!('ready' in p.closest('.bongtu').dataset)) { p.firstChild.textContent = t; p.hidden = false } }
setTimeout(tell, 5000, '봉투를 받는 중이에요. '); setTimeout(tell, 15000, '${LOST} '); window.noBongtu = () => tell('${LOST} '); if (window.bongtuGone) noBongtu() })()</script>`

/** next 는 이 질문으로 봉해 둔 봉투를 뜯을 날, past 는 이번 답으로 이미 뜯은 기록(맞은 수와 답 수). 없으면 적지 않는다. */
export function envelope({ card, week, mode, href, next, past }) {
  const at = (path) => esc(href(path))
  const { name, trials, mentions, url, said, seldom } = card
  const head = `<link rel="preload" href="${at('fonts/pen.woff2')}" as="font" type="font/woff2" crossorigin fetchpriority="low">
<link rel="stylesheet" href="${at('envelope.css')}">
${MODULES.map((m) => `<link rel="modulepreload" href="${at(`envelope-${m}.js`)}">`).join('\n')}
<script type="module" src="${at('envelope.js')}" onerror="window.bongtuGone = 1; window.noBongtu?.()"></script>`

  const H = mode === 'friend' ? 'h1' : 'p'
  const five = (words) => [...words].map((c) => `<span aria-hidden="true"><i>${c}</i></span>`).join('')
  const body = `<section class="bongtu bongtu-${mode}" id="envelope" aria-label="봉투" data-slug="${esc(card.slug)}" data-group="${esc(card.group)}" data-week="${esc(week)}" data-b="${at('b/')}" data-q="${at('q/')}" data-opened="${at('opened/')}" data-ics="${at('next.ics')}"${next ? ` data-next="${next}"` : ''}${past ? ` data-past="${past.hits.filter(Boolean).length}/${past.hits.length}"` : ''} data-list="${at('envelopes.json')}">
<article class="e-slip" aria-label="속지" hidden></article>
<div class="e-back" aria-hidden="true"></div>
<div class="e-rail"><div class="e-front">
  <div class="e-face">
  <div class="e-head">
    <div class="e-from">
      <div class="e-post">${five('심심한김에')}</div>
      <${H} class="e-who"><span class="pen">뻔한 봉투</span><span>가 왔어요</span></${H}>
    </div>
    <svg class="e-stamp" viewBox="0 0 84 102" aria-hidden="true"></svg>
    <svg class="e-mark" viewBox="0 0 136 60" aria-hidden="true"></svg>
  </div>
  <p class="pen e-note">AI가 댈 이름, <br>안에 미리 적어 놨어. <br>물어보고 나서 뜯어 봐.</p>
  <div class="e-ask">
    <p class="pen e-to">네 AI한테 이대로 물어봐</p>
    <p class="pen e-q">${esc(card.question)}</p>
    <div class="e-panel">
      <button type="button" class="e-btn e-copy">질문 복사하기</button>
      <p class="e-rule">새 대화에서 이 문장 그대로 물어보고, 맨${'\u00a0'}먼저 나온 이름 하나만 봐요.</p>
      <div class="e-also"><button type="button" class="e-link e-cant">못 물어보면 지난 일요일 답 보기</button><a class="e-link e-pass" href="${at(`b/${card.slug}/`)}#send" hidden>친구한테 보내기</a></div>
    </div>
  </div>
  <p class="e-fail" role="status" hidden><span></span><button type="button" class="e-link" onclick="location.reload()">다시 받기</button></p>
  <div class="e-foot">
    <button type="button" class="e-link e-open">물어봤으면 뜯기</button>
    <button type="button" class="e-link e-mute">소리 끄기</button>
    <div class="e-post">${five('아직뜯지마')}</div>
  </div>
  <noscript><p class="e-rule">봉투를 뜯으려면 자바스크립트가 필요해요. <a href="${at(`q/${card.slug}/`)}">이미 뜯은 봉투 보기</a></p></noscript>
  </div>
  <div class="e-grip" aria-hidden="true"></div>
</div></div>
<p class="e-sr" role="status"></p>
<script type="text/plain" id="inside">${hide({ name, trials, mentions, url, said, seldom }, card.slug)}</script>
</section>
${guard}`
  return { head, body }
}
