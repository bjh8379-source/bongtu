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

/** 보낼 봉투를 고르는 목록. 이름은 넣지 않는다. */
export const sendList = (cards) => JSON.stringify(cards.map(({ slug, question, group }) => ({ slug, question, group })))

export function envelope({ card, week, mode, href }) {
  const at = (path) => esc(href(path))
  const { name, trials, mentions, url, said, seldom } = card
  const head = `<link rel="preload" href="${at('fonts/pen.woff2')}" as="font" type="font/woff2" crossorigin fetchpriority="low">
<link rel="stylesheet" href="${at('envelope.css')}">
${MODULES.map((m) => `<link rel="modulepreload" href="${at(`envelope-${m}.js`)}">`).join('\n')}
<script type="module" src="${at('envelope.js')}"></script>`

  const H = mode === 'friend' ? 'h1' : 'p'
  const five = (words) => [...words].map((c) => `<span aria-hidden="true"><i>${c}</i></span>`).join('')
  const body = `<section class="bongtu bongtu-${mode}" id="envelope" aria-label="봉투" data-slug="${esc(card.slug)}" data-group="${esc(card.group)}" data-week="${esc(week)}" data-b="${at('b/')}" data-q="${at('q/')}" data-list="${at('envelopes.json')}">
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
      <div class="e-also"><button type="button" class="e-link e-cant">지금 못 물어보면, 지난 일요일 답으로</button><a class="e-link e-pass" href="${at(`b/${card.slug}/`)}#send" hidden>친구한테 보내기</a></div>
    </div>
  </div>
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
</section>`
  return { head, body }
}
