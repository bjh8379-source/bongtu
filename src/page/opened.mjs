// 일요일마다 뜯은 봉투(/opened/). 맞은 것과 빗나간 것을 같은 크기로 쌓는다.
import { AIS, aiOf, questionUrl } from '../model.mjs'
import { spoken } from '../tidy.mjs'
import { markedSlip, source, tornEnvelope } from './parts.mjs'
import { absolute, crumbs, hrefFrom, NAME, REPO } from './shell.mjs'
import { addDays, clock, count, day, esc, fullDay, josa, kst, letters, nameSlug } from './words.mjs'

/** 아직 안 뜯은 봉투 묶음. 끈으로 묶고 답이 나오는 날을 적은 꼬리표를 달았다. */
export const bundle = (seal, href) => `<a class="bundle" href="${href(`opened/${seal.opens}/`)}">
<span class="heap" aria-hidden="true"><i></i><i></i><i></i><i></i><span class="pen">${esc(seal.envelopes[0].question)}</span></span>
<img class="twine" src="${href('draw/twine.svg')}" alt="" width="340" height="230">
<span class="tag"><small>답 나오는 날</small><b>${day(seal.opens)}</b></span>
</a>`

/** 그 기록이 마지막으로 바뀐 한국 날짜. 뜯었으면 뜯은 날, 아니면 봉한 날. */
export const changedOn = (rec) => kst(rec.openedAt ?? rec.sealedAt).slice(0, 10)
/** 봉투 기록이 실린 쪽의 사이트맵 날짜 */
export const latest = (week, recs) => [week, ...recs.map(changedOn)].sort().at(-1)

/** 그 주에 답이 나와서 맞춰 볼 수 있었던 봉투. GenRank.com 이 묻지 않게 된 질문은 답이 비어 있다. */
export const matched = (rec) => rec.envelopes.filter((e) => e.said.length)

/** 뜯은 봉투 한 주를 한 문장으로. 맞은 수와 빗나간 수를 나란히 적는다. */
export const tellWeek = (rec) => `답 ${rec.answers}개 가운데 ${rec.hits}개가 봉투 속 이름부터 댔고, ${rec.answers - rec.hits}개는 빗나갔어요.`

// 빗나간 답은 '먼저 나왔다'고만 적는다. 봉투 속 이름보다 앞에 나온 것은 맞지만, 그 이름을 으뜸으로 꼽았다는 뜻은 아니다.
const saidLine = (e) => {
  if (!e.said.length) return '이번 주에는 이 질문의 답이 없었어요.'
  const by = new Map()
  for (const s of AIS.flatMap((a) => e.said.filter((x) => x.ai.startsWith(a.id)))) {
    const first = s.hit ? e.name : spoken(s.first)
    by.set(first, [...(by.get(first) ?? []), aiOf(s.ai).call])
  }
  return [...by].map(([first, who]) => {
    const all = who.length === e.said.length ? `${count(who.length)} 곳 다` : josa(who.join(', '), '은', '는')
    if (!first) return `${all} 이름을 대지 않았어요.`
    return first === e.name ? `${all} ‘${first}’부터 댔어요.` : `${who.join(', ')} 답에는 ${josa(`‘${first}’`, '이', '가')} 먼저 나왔어요.`
  }).join(' ')
}

/** made 는 지금 사이트에 있는 봉투. 오래된 기록에는 쪽이 없어진 질문도 있다. */
function pile(rec, href, made) {
  const groups = Map.groupBy(rec.envelopes, (e) => e.group)
  return `<fieldset class="sift"><legend class="sr">볼 봉투</legend><label><input type="radio" name="sift" checked>다 보기</label><label><input type="radio" name="sift" id="missed">빗나간 답이 든 것만</label></fieldset>
<p class="jump" aria-label="상황으로 건너뛰기">${[...groups.keys()].map((g) => `<a href="#${nameSlug(g)}">${esc(g)}</a>`).join(' ')}</p>
${[...groups].map(([group, list]) => `<section class="heap-of" id="${nameSlug(group)}"><h2>${esc(group)}</h2>
<div class="pile">${list.map((e) => tornEnvelope({
    key: e.slug, id: e.slug, size: e.said.some((s) => !s.hit) ? 'missed' : '',
    slip: markedSlip(e.name, e.said.map((s) => s.hit)),
    front: `<details><summary class="pen">${esc(e.question)}</summary><div class="in"><p>${esc(saidLine(e))}</p>` +
      `<p class="more">${made.has(e.slug) ? `<a href="${href(`q/${e.slug}/`)}">여섯 곳이 한 말</a> ` : ''}<a href="${href(`opened/${rec.opens}/${e.no}.txt`)}" data-sum="${e.sha256}">지문 재 보기</a> <a href="${questionUrl(e.slug)}" rel="noopener">GenRank.com에서 이 질문 보기</a></p></div></details>`,
  })).join('\n')}</div></section>`).join('\n')}`
}

const RECORD = (rec, path) => ({
  '@type': 'Dataset', name: `${rec.opens} 뻔한 봉투 기록`, url: absolute(path), inLanguage: 'ko', isBasedOn: 'https://www.genrank.com/ko-kr',
  description: `측정 전에 지문을 공개한 봉투 ${matched(rec).length}통과, ${rec.opens} 측정에서 AI 여섯 곳이 맨 먼저 댄 이름.`,
  temporalCoverage: rec.opens, dateModified: rec.openedAt, distribution: { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: absolute(`opened/${rec.opens}.json`) },
})

const openedBody = (rec, href, made) => {
  const silent = rec.envelopes.length - matched(rec).length
  return `<p>${day(rec.opens)}에 AI 여섯 곳이 새로 한 답으로 봉투 ${letters(matched(rec).length)}을 뜯었어요. ${tellWeek(rec)}</p>
<p class="small">이름은 ${clock(rec.sealedAt)}에 적어서 봉했${rec.firstAnswerAt ? `고, 첫 답은 ${clock(rec.firstAnswerAt)}에 나왔` : ''}어요. 동그라미와 빗금 하나가 답 하나예요.${silent ? ` ${letters(silent)}은 이번 주에 답이 없어서 맞춰 보지 못했어요.` : ''}</p>
${pile(rec, href, made)}`
}

const sealedBody = (seal, href) => `${bundle(seal, href)}
<p>AI 여섯 곳이 ${day(seal.opens)}에 댈 이름을 적어서 봉투 ${letters(seal.envelopes.length)}에 넣고, ${clock(seal.sealedAt)}에 봉했어요. 답이 다 나오면 뜯어서 맞은 것과 빗나간 것을 여기 그대로 쌓아 둬요.</p>
<p class="small">뜯은 봉투는 ${day(addDays(seal.opens, 1))} 월요일 아침에 올라와요.</p>`

export function openedPage({ opened, waiting, week, made }) {
  const path = 'opened/'
  const href = hrefFrom(path)
  const [last, ...before] = opened
  const next = waiting.at(-1)
  return {
    path, week, changed: latest(week, [...opened, ...waiting]), og: last ? 'og/pile.png' : next ? `og/opened/${next.opens}.png` : undefined,
    title: last ? `${day(last.opens)} 답으로 뜯은 봉투` : '일요일 답으로 뜯을 봉투',
    desc: last ? `${day(last.opens)} 답으로 뜯은 봉투 ${matched(last).length}통. ${tellWeek(last)}` : `${next ? `${day(next.opens)} 답으로 뜯을 봉투 ${letters(next.envelopes.length)}을 봉해 뒀어요.` : '매주 토요일 저녁에 봉투를 봉해요.'} 답이 나오면 맞은 것과 빗나간 것을 모두 보여 줘요.`,
    body: `<main id="main" class="page">
<h1>${last ? `${day(last.opens)} 답으로 뜯은 봉투` : '일요일 답으로 뜯을 봉투'}</h1>
${last && next ? `<p class="small">다음 봉투 ${letters(next.envelopes.length)}은 <a href="${href(`opened/${next.opens}/`)}">${day(next.opens)}</a> 답으로 뜯어요.</p>` : ''}
${last ? openedBody(last, href, made) : next ? `${sealedBody(next, href)}<p class="more"><a href="${href(`opened/${next.opens}/`)}">봉한 봉투와 지문 보기</a></p>` : '<p>지금은 봉해 둔 봉투가 없어요. 토요일 저녁에 다음 봉투를 봉해요.</p>'}
${before.length ? `<section><h2>그 전에 뜯은 봉투</h2><ul class="plain">${before.map((r) => `<li><a href="${href(`opened/${r.opens}/`)}">${day(r.opens)}</a> <span class="small">${tellWeek(r)}</span></li>`).join('')}</ul></section>` : ''}
<p class="more"><a href="${href('how/')}#sealed">미리 적었는지 확인하는 법</a></p>
</main>`,
    data: [crumbs([NAME, ''], ['뜯은 봉투', path]), ...(last ? [RECORD(last, `opened/${last.opens}/`)] : [])],
  }
}

/** 날짜마다 바뀌지 않는 주소. 봉했을 때는 지문을, 뜯은 뒤에는 기록을 보여 준다. */
export function datePage(rec, week, made) {
  const path = `opened/${rec.opens}/`
  const href = hrefFrom(path)
  const done = rec.answers != null
  return {
    path, week, changed: changedOn(rec), og: done ? 'og/pile.png' : `og/opened/${rec.opens}.png`,
    title: `${fullDay(rec.opens)} 답으로 ${done ? '뜯은' : '뜯을'} 봉투`,
    desc: done ? `${clock(rec.sealedAt)}에 봉해 둔 봉투 ${matched(rec).length}통을 뜯었어요. ${tellWeek(rec)}` : `${clock(rec.sealedAt)}에 봉한 봉투 ${rec.envelopes.length}통과 봉투마다 붙은 지문이에요.`,
    body: `<main id="main" class="page">
<h1>${day(rec.opens)} 답으로 ${done ? '뜯은' : '뜯을'} 봉투</h1>
${done ? openedBody(rec, href, made) : `${sealedBody(rec, href)}
<section>
<h2>봉한 봉투와 지문</h2>
<p class="small">지문은 속에 적은 글을 계산해 얻은 값이에요. 글을 한 글자만 고쳐도 값이 달라져서, 답이 나온 뒤에 이름을 바꿔 적으면 바로 드러나요. <a href="${href('how/')}#sealed">확인하는 법</a></p>
<p class="small">옆의 GenRank.com을 누르면 지금까지 나온 답이 있는 원래 페이지로 가요. 이름이 바로 보여요.</p>
<ul class="prints">${rec.envelopes.map((e) => `<li><span class="pen">${esc(e.question)}</span> ${source({ ...e, url: questionUrl(e.slug) })}<code>${e.sha256}</code></li>`).join('\n')}</ul>
</section>`}
<p class="more"><a href="${href(`${done ? 'opened' : 'seals'}/${rec.opens}.json`)}">파일로 받기</a> <a href="${REPO}/releases/tag/seal-${rec.opens}" rel="noopener">GitHub에 올린 기록</a> <a href="${href('opened/')}">다른 날 봉투</a></p>
</main>`,
    data: [crumbs([NAME, ''], ['뜯은 봉투', 'opened/'], [day(rec.opens), path]), ...(done ? [RECORD(rec, path)] : [])],
  }
}
