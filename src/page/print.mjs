// 인쇄해서 오려 접는 봉투(/print/). 마주 앉은 친구에게 건넬 때 쓴다.
// A4 한 장을 글씨가 한쪽에만 오게 인쇄한다. 자리는 모두 mm 이고 왼쪽 위가 0이다.
import { arrow, big, boxes, pen, widthOf } from '../pen.mjs'
import { hrefFrom } from './shell.mjs'
import { esc, nameSlug, proof } from './words.mjs'

// 봉투: 앞장(168x94) 아래에 뒷장이 붙어 있고, 앞장의 위와 양옆에 날개가 있다.
// 뒷장을 접어 올려 덮은 다음 날개 셋을 뒷장 바깥에 붙이면 사방이 막힌다.
const L = 21, R = 189          // 앞장의 양옆
const TOP = 24, FOLD = 118     // 앞장의 윗변과, 뒷장으로 이어지는 밑변
const END = 211                // 뒷장은 앞장보다 1mm 짧고 0.6mm 씩 좁아서 접었을 때 삐져나오지 않는다
const FLAP = 17, WING = 14     // 위 날개와 옆 날개의 너비
export const ENVELOPE = [
  [L + 12, TOP - FLAP], [R - 12, TOP - FLAP], [R, TOP], [R + WING, TOP + 18], [R + WING, FOLD - 6], [R, FOLD],
  [R - 0.6, FOLD + 1], [R - 0.6, END], [L + 0.6, END], [L + 0.6, FOLD + 1], [L, FOLD], [L - WING, FOLD - 6], [L - WING, TOP + 18], [L, TOP],
]
export const FOLDS = [[L, TOP, R, TOP], [L, TOP, L, FOLD], [R, TOP, R, FOLD], [L, FOLD, R, FOLD]]
// 속지: 반으로 접으면 이름이 안으로 들어가고, 겹치는 반쪽에는 글씨가 빽빽해서 불빛에 비춰도 읽히지 않는다.
export const SLIP = { x: 7, y: 217, w: 150, h: 73 }
const HALF = SLIP.y + SLIP.h / 2

const polygon = (pts) => `M${pts.map((p) => p.join(' ')).join('L')}Z`
const box = ({ x, y, w, h }) => `M${x} ${y}h${w}v${h}h${-w}Z`
const label = (text, x, y, size = 3.1) => `<text x="${x}" y="${y}" font-size="${size}" font-family="UI,sans-serif">${esc(text)}</text>`

/** 앞장 글씨는 공유 그림과 같은 1200 너비로 그려서 168mm 로 줄인다. */
const front = (q) => big(q, 48, 216, 1100, 320, 176, 150)
const FRONT = pen('여기부터 쭉 뜯어', 52, 66, 62) + arrow(410, 1140, 50) + boxes('심심한김에', 52, 130) + pen('네 AI한테 이대로 물어봐', 366, 182, 56) +
  pen('틀리면', 52, 622, 62) + '<path d="M182 626H456" stroke="#17171a" stroke-width="3"/>' + pen('내가 살게', 474, 622, 62) + boxes('아직뜯지마', 862, 570)

/** 속지의 이름. 겹치는 반쪽 글씨와 굵기와 크기가 비슷해야 섞여 보인다. */
const inside = (name) => { const size = Math.min(21, 132 / widthOf(name)); return pen(name, SLIP.x + (SLIP.w - widthOf(name) * size) / 2, SLIP.y + 25, size) }
const NOISE = ['뻔할뻔자봉투속이름뜯어봐야알지', '이건비춰봐도하나도몰라요정말', '겉에적힌걸그대로물어봐라얼른', '먼저뜯으면재미없지않겠니친구', '다보인다고요설마그럴리가없지', '궁금해도조금만참자다왔다이제']
  .map((t, i) => pen(t, SLIP.x + 1 - (i % 3) * 4, HALF + 9 + i * 6.3, 19.5)).join('')

/** 뒷장은 접으면 위아래가 뒤집히므로 거꾸로 인쇄한다. 날개가 덮는 둘레는 비워 둔다. */
const BACK = `<g transform="rotate(180 105 ${(FOLD + END) / 2})">` +
  ['새 대화에서 겉에 적힌 문장을 그대로 물어봐요.', '맨 먼저 나온 이름 하나만 봐요.', '그다음 윗부분을 쭉 뜯어서 속지를 꺼내요.'].map((t, i) => label(t, L + 24, FOLD + 46 + i * 7.2, 4.3)).join('') + '</g>'

/** 접는 법 네 칸. 도안과 같은 좌표로 그려서 그림과 실제 모양이 어긋나지 않는다. */
const paper = (d) => `<path d="${d}" fill="#fff" stroke="#17171a" stroke-width="1.2" stroke-linejoin="round"/>`
const dash = (d) => `<path d="${d}" fill="none" stroke="#17171a" stroke-width=".8" stroke-dasharray="3 2.4"/>`
const move = (d) => `<path d="${d}" fill="none" stroke="#d3222a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
const folds = (list) => dash(list.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join(''))
const frontUp = ENVELOPE.slice(0, 6).concat(ENVELOPE.slice(10))
const STEPS = [
  ['실선대로 봉투와 속지를 오려요.', '0 0 210 297', `<path d="M0 0H210V297H0Z" fill="#f4f4f1"/>${paper(polygon(ENVELOPE) + box(SLIP))}${folds(FOLDS)}${dash(`M${SLIP.x} ${HALF}h${SLIP.w}`)}`],
  ['속지는 글씨가 안으로 들어가게 반으로 접어요.', '-6 196 222 110', paper(box({ ...SLIP, x: 30, y: HALF, h: SLIP.h / 2 })) + paper(`M30 ${HALF}L42 ${HALF - 26}H168L180 ${HALF}Z`) + move(`M196 ${HALF - 24}c14 10 14 32 0 44M204 ${HALF + 15}l-8.5 5 .5-9.5`)],
  ['봉투는 글씨가 바닥을 보게 놓고, 속지를 올린 뒤 아랫장을 접어 덮어요.', '-6 0 222 222', paper(polygon(ENVELOPE)) + folds(FOLDS) + paper(box({ x: 30, y: 76, w: 150, h: 36.5 })) + move('M105 196V134M94 145L105 133L116 145')],
  ['남은 날개 셋에 풀칠하고 안으로 접어 붙여요.', '-6 0 222 126', paper(polygon(frontUp)) + paper(box({ x: L + 0.6, y: TOP + 1, w: R - L - 1.2, h: FOLD - TOP - 1 })) +
    `<path d="${polygon([[L + 13, 9], [R - 13, 9], [R - 2, 22.5], [L + 2, 22.5]])}${polygon([[L - 1.5, 30], [L - 1.5, 114], [L - 12, 110], [L - 12, 43]])}${polygon([[R + 1.5, 30], [R + 1.5, 114], [R + 12, 110], [R + 12, 43]])}" fill="url(#glue)"/>` + move('M105 14V38M97 31L105 39L113 31M14 74H38M31 66L39 74L31 82M196 74H172M179 66L171 74L179 82')],
]

export function printPage({ cards, week }) {
  const path = 'print/'
  const href = hrefFrom(path)
  const first = cards[0]
  const picture = (group) => href(`draw/stamp-${nameSlug(group)}.svg`)
  const each = Object.fromEntries(cards.map((c) => [c.slug, { front: front(c.question), inside: inside(c.name), proof: proof(c, week), stamp: picture(c.group), group: c.group }]))
  const groups = Map.groupBy(cards, (c) => c.group)
  const shown = each[first.slug]
  const sheet = `<svg id="sheet" viewBox="0 0 210 297" role="img" aria-label="오려서 접는 봉투 도안">
<g fill="none" stroke="#8b8b86"><path d="${polygon(ENVELOPE)}${box(SLIP)}" stroke-width=".25"/><path d="${FOLDS.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join('')}M${SLIP.x} ${HALF}h${SLIP.w}" stroke-width=".2" stroke-dasharray="1.6 1.4"/></g>
<g transform="translate(${L} ${TOP}) scale(.14)"><image id="stamp" href="${shown.stamp}" x="1014" y="112" width="134" height="163"/><text id="group" x="1081" y="256" text-anchor="middle" font-family="UI,sans-serif" font-weight="600" font-size="18" fill="#d3222a">${esc(first.group)}</text>${FRONT}<g id="front">${shown.front}</g></g>
${BACK}
${pen('네 AI도 이거부터 댔지?', SLIP.x + 6, SLIP.y + 6.4, 5.4)}<g id="inside">${shown.inside}</g>
<text id="proof" x="${SLIP.x + 6}" y="${HALF - 5.6}" font-size="2.3" font-family="UI,sans-serif">${esc(shown.proof)}</text><text x="${SLIP.x + 6}" y="${HALF - 2.2}" font-size="2.3" font-family="UI,sans-serif">출처: GenRank.com</text>
<clipPath id="lower"><path d="${box({ ...SLIP, y: HALF + 0.4, h: SLIP.h / 2 - 0.6 })}"/></clipPath><g clip-path="url(#lower)">${NOISE}</g>
${['실선은 오리고', '점선은 접어요.', '', '속지는 글씨가', '안으로 들어가게', '반 접어요.', '', '봉투는 글씨가', '밖으로 나오게 접고', '날개 셋에 풀칠해요.'].map((t, i) => label(t, 164, SLIP.y + 5 + i * 5.2, 3.3)).join('')}
</svg>`
  return {
    path, week, og: 'og/print.png', title: '종이로 접는 봉투',
    desc: 'A4 한 장에 인쇄해서 오리고 접으면 봉투가 돼요. 겉에는 질문, 속에는 AI가 맨 먼저 댈 이름이 적혀 있어요.',
    head: `<link rel="stylesheet" href="${href('print.css')}">\n`,
    body: `<main id="main" class="page fold">
<div class="ask">
<h1>종이로 접는 봉투</h1>
<p>마주 앉아서 건넬 때 써요. A4 한 장, 가위, 풀이면 돼요.</p>
<label for="which">겉에 적을 질문</label>
<select id="which">${[...groups].map(([group, list]) => `<optgroup label="${esc(group)}">${list.map((c) => `<option value="${c.slug}"${c === first ? ' selected' : ''}>${esc(c.question)}</option>`).join('')}</optgroup>`).join('')}</select>
<button class="button" id="print" type="button">인쇄하기</button>
<p class="small">속지에 이름이 적혀 있어요. 친구가 보기 전에 접어 둬요.</p>
</div>
${sheet}
<section class="how">
<h2>접는 법</h2>
<svg width="0" height="0" aria-hidden="true"><pattern id="glue" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V5" stroke="#d3222a" stroke-width="1.6"/></pattern></svg>
<ol>${STEPS.map(([text, view, art]) => `<li><svg viewBox="${view}" aria-hidden="true">${art}</svg><p>${text}</p></li>`).join('\n')}</ol>
<p>빗나가면 무엇을 살지 겉의 빈칸에 적어요. 커피든 점심이든 좋아요.</p>
</section>
</main>
<script type="application/json" id="each">${JSON.stringify(each).replace(/</g, '\\u003c')}</script>
<script>
{
  const each = JSON.parse(document.getElementById('each').textContent)
  const $ = (id) => document.getElementById(id)
  const show = (slug) => {
    const c = each[slug]
    if (!c) return
    $('which').value = slug
    $('front').innerHTML = c.front
    $('inside').innerHTML = c.inside
    $('proof').textContent = c.proof
    $('stamp').setAttribute('href', c.stamp)
    $('group').textContent = c.group
  }
  $('which').onchange = () => { history.replaceState(null, '', '#' + $('which').value); show($('which').value) }
  $('print').onclick = () => print()
  addEventListener('hashchange', () => show(location.hash.slice(1)))
  show(location.hash.slice(1) || $('which').value)
}
</script>`,
  }
}
