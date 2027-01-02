// 봉투 겉: 우표와 소인, 보낸 사람, 질문, 그리고 '지금 못 물어보면' 보여 주는 일요일의 답.
import * as words from './envelope-words.js'
import { postmark, stamp } from './envelope-ink.js'
import { sound } from './envelope-sound.js'
import { $, bet, card, copy, esc, inside, root, say, week, who } from './envelope-stage.js'

const { josa } = words
const panel = $('.e-panel')
export const lines = (list) => list.map(esc).join(' <br>')
/** '지난 일요일 답'을 고른 AI */
export let asked = null

/** 질문을 두 줄(길면 세 줄)에 가장 크게 적는다. 낮은 화면에서 너무 작아지면 위의 쪽지를 접는다. */
export function fitQuestion() {
  const q = $('.e-q')
  const note = $('.e-note')
  const face = $('.e-face')
  const floor = face.getBoundingClientRect().bottom - parseFloat(getComputedStyle(face).paddingBottom) + 1
  const biggest = () => {
    let size = 80
    const rows = () => Math.round(q.offsetHeight / (size * 1.06))
    const fits = () => (rows() <= 2 || (rows() === 3 && size <= 46)) && q.scrollWidth <= q.clientWidth && $('.e-foot').getBoundingClientRect().bottom <= floor
    do q.style.fontSize = `${(size -= 2)}px`; while (size > 28 && !fits())
    return size
  }
  note.hidden = false
  if (biggest() < 40) { note.hidden = true; biggest() }
}

const tilt = (i) => i.style.setProperty('--r', `${((Math.random() - 0.5) * 11).toFixed(1)}deg`)
export function dress(id, mine) {
  $('.e-stamp').innerHTML = stamp(id, words.BETS[id].stamp)
  $('.e-mark').innerHTML = mine ? '' : postmark(week)
}
export function receive() {
  root.querySelectorAll('.e-post span').forEach(tilt)
  if (who) $('.e-who').innerHTML = `<span class="pen">${who}</span><span>${josa(who, '이', '가').slice(who.length)} 봉투를 보냈어요</span>`
  const name = $('.e-who .pen')
  for (let size = name.offsetHeight; size > 24 && $('.e-who').scrollWidth > $('.e-who').clientWidth; size -= 2) name.style.fontSize = `${size}px`
  $('.e-note').innerHTML = lines(words.noteLines(who, bet))
  dress(bet)
  askPanel()
  muteButton()
}
export function muteButton() {
  const all = root.querySelectorAll('.e-mute')
  const label = () => all.forEach((m) => { m.textContent = sound.muted ? '소리 켜기' : '소리 끄기' })
  all.forEach((m) => { m.onclick = () => { sound.toggle(); label() } })
  label()
}
const plainPanel = panel.innerHTML
export const five = (word) => root.querySelectorAll('.e-foot .e-post i').forEach((i, k) => { i.textContent = word[k] })
/** 왼쪽 아래의 작은 단추와 빨간 칸 다섯 개. 큰 단추와 짝이라, 뜯을 차례가 되면 둘이 자리를 바꾼다. */
function corner(kind, text, word) {
  Object.assign($('.e-foot .e-link'), { className: `e-link ${kind}`, textContent: text })
  five(word)
}
function askPanel() {
  asked = null
  panel.innerHTML = plainPanel
  corner('e-open', '물어봤으면 뜯기', '아직뜯지마')
  $('.e-pass').hidden = Boolean(who) // 받은 봉투가 아니면 뜯지 않고 바로 보낼 수도 있다
  // 옛 봉투거나 새 답이 밀렸으면 '지난 일요일'이 맞지 않는다
  if (Date.now() - Date.parse(week) > 8 * 864e5) $('.e-cant').textContent = `못 물어보면 ${words.monthDay(week)} 답 보기`
  $('.e-cant').onclick = pickAi
}

let swap
export async function copyQuestion() {
  const main = $('.e-panel .e-btn')
  clearTimeout(swap)
  main.className = 'e-btn e-copy'
  if (!(await copy(card.question))) { main.textContent = '복사가 안 됐어요. 질문을 길게 눌러 줘요'; return }
  main.textContent = '복사했어요. AI한테 물어보고 와요'
  five('물어보고와')
  say('복사했어요. AI한테 물어보고 와요.')
  $('.e-also').innerHTML = doors()
  // 다녀오면 큰 단추가 뜯기로 바뀌어 있다. 바로 바꾸면 두 번 누른 손가락이 봉투를 뜯어 버린다.
  swap = setTimeout(() => {
    if (!main.isConnected) return
    Object.assign(main, { className: 'e-btn e-open', textContent: '물어봤으면 뜯기' })
    corner('e-copy', '다시 복사하기', '이제뜯어봐')
  }, 2500)
}

/** 복사한 질문을 붙여 넣으러 갈 곳. 첫 화면만 연다. 네이버는 물을 칸이 검색창이라 질문을 넣어서 연다. */
const doors = () => Object.entries({ ChatGPT: 'https://chatgpt.com/', Gemini: 'https://gemini.google.com/', Claude: 'https://claude.ai/new', 네이버: `https://search.naver.com/search.naver?query=${encodeURIComponent(card.question)}` })
  .map(([call, url]) => `<a class="e-link" href="${esc(url)}" target="_blank" rel="noopener" aria-label="${call} 새 창으로 열기">${call}</a>`).join('')

/* ── 지난 일요일 답 ── */
/** 평소 쓰는 AI를 고르는 칸을 host 에 그린다. 고르면 그 AI가 한 답을 pick 에 넘긴다. */
export function choices(host, pick) {
  const told = card.said.filter((a) => a.first) // 이름이 빠진 채로 온 답은 보여 줄 것이 없다
  host.innerHTML = `<div class="e-ais" role="group" aria-label="평소 쓰는 AI">${told.map((a, i) => `<button type="button" data-i="${i}">${esc(a.call)}</button>`).join('')}</div>
<p class="e-rule">평소 쓰는 AI를 골라요. ${words.monthDay(week)}에 같은 질문을 했을 때 나온 답을 보여 줘요.</p>`
  host.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => pick((asked = told[b.dataset.i])) })
  host.querySelector('button').focus({ preventScroll: true })
}
export function pickAi() {
  inside()
  asked = null
  corner('e-open', '물어봤으면 뜯기', '아직뜯지마')
  choices(panel, showAnswer)
  panel.insertAdjacentHTML('beforeend', '<button type="button" class="e-link e-back-ask">직접 물어볼래요</button>')
  $('.e-back-ask').onclick = () => { askPanel(); fitQuestion(); $('.e-copy').focus({ preventScroll: true }) }
  fitQuestion()
}
/** 그 AI가 한 말에서 이름이 처음 나온 대목 */
export function toldHtml(a) {
  const mark = (s) => `<mark>${esc(s)}</mark>`
  const q = a.quote
  return !q ? `이 답에는 ${mark(a.first)}${josa(a.first, '이', '가').slice(a.first.length)} 먼저 나왔어요.` : q.table ? `표를 그려 답했어요. 표에는 ${mark(q.name)}${josa(q.name, '이', '가').slice(q.name.length)} 먼저 나왔어요.` : `“${esc(q.before)}${mark(q.name)}${esc(q.after)}”`
}
/** 누가 언제 한 답인지. 앱과 같은 모델이 아닐 수 있다는 말도 붙인다. */
export const whoTold = (a) => `${esc(a.real)}, ${words.koreanDay(a.at)}에 한 답이에요.${a.maker ? ` ${esc(a.call)} 앱의 답은 이와 다를 수 있어요.` : ''}`
function showAnswer(a) {
  panel.innerHTML = `<p class="e-said" tabindex="-1">${toldHtml(a)}</p>
<p class="e-rule">${whoTold(a)} 출처: <a href="${esc(card.url)}" target="_blank" rel="noopener">GenRank.com</a></p>
<button type="button" class="e-btn e-open">이제 뜯기</button>`
  corner('e-other', '다른 AI 고르기', '이제뜯어봐')
  fitQuestion()
  $('.e-said').focus({ preventScroll: true })
}
