// 어떻게 아는지(/how/). 규칙과 한계를 숨기지 않고 적는다.
import { RULE } from '../pick.mjs'
import { absolute, crumbs, hrefFrom, NAME, REPO } from './shell.mjs'
import { clock, count, day, esc, fullDay, kst } from './words.mjs'

/** facts 는 빌드할 때 그 주 답에서 센 값이다. */
export function howPage({ week, facts, opened, waiting }) {
  const path = 'how/'
  const href = hrefFrom(path)
  const last = opened[0]
  const next = waiting.at(-1)
  const sample = last ?? next
  const one = sample?.envelopes[0]
  const early = sample && Number(kst(sample.sealedAt).slice(11, 13)) < 18 // 손으로 미리 돌려 봉한 것
  return {
    path, week, og: 'og/how.png', title: '어떻게 알아요?',
    desc: 'AI가 맨 먼저 댈 이름을 어떻게 아는지, 맞았는지 빗나갔는지 어떻게 가리는지, 정말 미리 적었는지 확인하는 법까지 적어 뒀어요. 자료는 GenRank.com에서 왔어요.',
    body: `<main id="main" class="page how">
<h1>어떻게 알아요?</h1>
<p>GenRank.com은 매주 일요일에 AI 여섯 곳에 같은 질문을 던지고, 답에 나온 이름을 모아 공개해요. 읽어 보면 몇 주째 같은 이름이 앞자리에 나오는 질문이 있어요. 그런 질문만 골라 이름을 미리 적어 둔 게 뻔한 봉투예요.</p>

<h2>물어본 여섯 곳</h2>
<p>${facts.ais.map((a) => `${esc(a.call)}${a.real && a.real !== a.call ? `(${esc(a.real)})` : ''}`).join(', ')}. 괄호 안은 ${day(week)}에 실제로 답한 모델이나 기능이에요.</p>
<p>휴대폰 앱은 이것과 다른 모델을 쓰거나, 나눈 대화를 기억하고 답할 수 있어요. 그래서 친구 AI가 꼭 봉투에 적힌 대로 답하는 건 아니에요. 새 대화에서 물어보라고 적어 둔 까닭이기도 해요.</p>

<h2>봉투가 되는 질문</h2>
<p>GenRank.com의 질문 가운데 봉투가 될 만한 것 ${facts.looked}개를 미리 골라 두고 매주 살펴요. 이번에는 그중 ${facts.made}개를 봉투로 만들었어요. 아래 네 가지에 모두 맞아야 봉투가 돼요.</p>
<ul>
<li>4주 동안 스물네 번 물어서 ${count(Math.round(RULE.named * 24))} 번 이상 나온 이름이에요.</li>
<li>나올 때마다 거의 맨 앞이었어요. 평균 자리가 ${RULE.meanRank}번째보다 뒤면 빼요.</li>
<li>마지막 주에는 여섯 곳 중 ${count(RULE.firstLastWeek)} 곳 이상이 맨 먼저 댔어요.</li>
<li>같은 이름이 여러 질문에서 나오면 한 통만 만들어요.</li>
</ul>
<p>투자, 금융 상품, 종교, 건강을 묻는 질문은 기준에 맞아도 만들지 않아요. 회사 일에만 쓰는 프로그램이나, 답에 먼저 나온 이름과 순위가 자주 어긋나는 질문도 뺐어요.</p>

<h2>그런 질문이 얼마나 드문지</h2>
<p>봉투가 될 만한 질문을 찾으려고 ${day(facts.rare.week)} 답을 넉넉히 받아 읽었어요. 여섯 곳이 다 답한 질문 ${facts.rare.answered.toLocaleString('en')}개 가운데 여섯 곳이 모두 같은 이름부터 댄 건 ${facts.rare.all}개였어요. 아래 규칙으로 셌어요.</p>
<p>무작위로 뽑은 질문이 아니라서 GenRank.com 전체의 비율은 아니에요. 같은 이름을 다르게 적은 답은 놓칠 수 있어서, 실제보다 적게 셌을 수도 있어요. <a href="${REPO}/blob/main/src/rare.mjs" rel="noopener">세는 데 쓴 코드</a></p>

<h2>맞았는지 빗나갔는지 가리는 규칙</h2>
<ul>
<li>답을 처음부터 읽어서 봉투 속 이름이 다른 어떤 이름보다 먼저 나오면 맞은 거예요.</li>
<li>이름은 GenRank.com이 그 답에서 찾아 둔 것만 세요.</li>
<li>질문에 이미 들어 있는 말은 이름으로 치지 않아요. 식물을 추천해 달라는 질문에서 ‘식물’은 빼요.</li>
<li>같은 이름의 다른 표기는 봉할 때 함께 적어 둬요. 나중에 더하지 못해요.</li>
<li>GenRank.com이 더 앞에 둔 이름을 답 속에서 찾지 못하면, 봉투에 불리하게 빗나간 걸로 세요.</li>
</ul>
<p><a href="${REPO}/blob/main/src/firstname.mjs" rel="noopener">이 규칙을 적은 코드</a>도 봉할 때 지문을 함께 남겨요. 뜯을 때 슬쩍 바꾸면 티가 나요.</p>

<h2 id="sealed">미리 적었는지 확인하는 법</h2>
<dl class="when">
<dt>토요일 저녁</dt><dd>이름을 적은 봉투를 잠그고, 봉투마다 지문을 공개해요. 이 일은 GitHub 서버가 해서, 봉한 시각이 그쪽 기록에도 남아요.${early ? ` ${day(sample.opens)} 답으로 ${last ? '뜯은' : '뜯을'} 봉투는 조금 일찍, ${clock(sample.sealedAt)}에 봉했어요.` : ''}</dd>
<dt>일요일</dt><dd>GenRank.com이 AI 여섯 곳에 다시 물어요.</dd>
<dt>월요일 아침</dt><dd>봉투를 열어 답과 맞춰 보고, 속에 적었던 글을 그대로 올려요.</dd>
</dl>
<p>지문은 봉투 속 글을 계산해 얻은 값이에요. 글을 한 글자만 고쳐도 전혀 다른 값이 나와요. 뜯은 봉투의 글을 받아 직접 계산해 보고, 봉할 때 공개한 값과 같은지 보면 돼요.</p>
${one ? `<pre><code>curl -s ${absolute(`opened/${sample.opens}/${one.no}.txt`)} | shasum -a 256</code></pre>
<p class="small">${last ? '' : `${day(sample.opens)} 봉투를 뜯은 뒤부터 쓸 수 있어요. `}${clock(sample.sealedAt)}에 봉한 ‘${esc(one.question)}’ 봉투의 지문은 이것이에요.</p>
<pre><code>${one.sha256}</code></pre>
<p class="more"><a href="${href(`opened/${sample.opens}/`)}">${day(sample.opens)} 봉투의 지문 다 보기</a> <a href="${REPO}/releases/tag/seal-${sample.opens}" rel="noopener">GitHub에 남은 봉한 시각</a></p>` : ''}

<h2>알고 보면 좋은 것</h2>
<p>AI가 먼저 댄 이름이 더 좋은 이름이라는 뜻은 아니에요. 봉투는 무엇이 좋은지가 아니라 AI가 무엇부터 말하는지를 적은 거예요.</p>
<p>여섯 곳이 서로 상관없이 답하는 것도 아니에요.${facts.citing.length ? ` 이번 봉투에 쓴 답 ${facts.told}개 가운데 ${facts.citing.reduce((a, [, n]) => a + n, 0)}개는 GenRank.com을 참고한 자료로 달고 있었어요. ${facts.citing.map(([who, n]) => `${esc(who)} 답이 ${n}개`).join(', ')}예요. 지난 순위를 보고 답했을 수 있다는 뜻이에요.` : ''}</p>

<h2>보낸 사람 이름은 어디로 가나요</h2>
<p>이름과 내기로 건 것은 주소의 # 뒤에만 적혀요. 브라우저는 그 부분을 서버로 보내지 않아요. 봉투를 보내면 이름을 다음에 또 쓸 수 있게 그 브라우저에만 남겨 둬요. 어느 질문을 뜯거나 보냈는지도 거기에만 적어 둬요. 봉투를 보낸 대화방에는 주소가 남으니 이름도 같이 남아요. 쿠키를 쓰지 않고 누가 보는지 세지도 않아요.</p>

<h2>자료와 만든 방법</h2>
<p>답과 이름, 날짜는 모두 <a href="https://www.genrank.com/ko-kr" rel="noopener">GenRank.com</a>의 공개 API에서 받아요. 지금 보이는 답은 ${fullDay(week)}에 나온 거예요. 답 전체를 옮겨 싣지 않고, 이름이 나온 대목만 짧게 따와서 원래 페이지로 이어 놨어요.</p>
<p>주제를 고르고 그림, 코드, 화면 글을 만든 건 Anthropic의 AI인 Claude예요. 사람은 지킬 조건을 정하고, 시안을 써 보면서 고칠 점을 짚었어요. 봉투 속 이름은 사람이나 AI가 짐작해서 쓴 게 아니라, 공개한 규칙대로 자료에서 계산해요.</p>
<p>손글씨는 나눔손글씨 펜, 나머지는 프리텐다드예요. 둘 다 누구나 쓸 수 있는 글꼴이에요. <a href="${REPO}" rel="noopener">코드는 모두 GitHub에 있어요.</a></p>
</main>`,
    data: crumbs([NAME, ''], ['어떻게 알아요?', path]),
  }
}
