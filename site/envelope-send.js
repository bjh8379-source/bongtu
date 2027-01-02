// 이번엔 내가 보내기: 이름과 질문과 걸 것을 고르고, 봉투 주소를 만들어 보낸다.
import * as words from './envelope-words.js'
import { loop } from './envelope-ink.js'
import { sound } from './envelope-sound.js'
import { dress, five, fitQuestion, lines } from './envelope-front.js'
import { $, bet, card, esc, group, hash, RESULT, root, send, slug, who } from './envelope-stage.js'

const { BETS } = words
const PRIVATE = '이름은 보내는 주소에만 적혀요. 이 사이트 서버로는 오지 않아요.'
let fetched
/** 보낼 수 있는 질문 목록. 한 번만 받고, 못 받으면 null 을 주고 다음에 다시 받는다. */
export const list = () => (fetched ??= fetch(root.dataset.list, { signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).catch(() => (fetched = null)))
const shuffle = (all) => all.map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c)

/** 이어서 뜯어 볼 다른 봉투. 목록을 못 받았으면 고르는 쪽으로 간다. */
let next = `${root.dataset.b}../c/`
export const another = (look) => `<a class="${look} e-another" href="${next}">다른 봉투 뜯기</a>`
export async function pickAnother() {
  const others = shuffle(((await list()) ?? []).filter((c) => c.slug !== slug))
  if (!others.length) return
  next = `${root.dataset.b}${((Math.random() < 0.6 && others.find((c) => c.easy)) || others[0]).slug}/` // 셋 중 둘은 누구나 아는 것으로
  root.querySelectorAll('.e-another').forEach((a) => { a.href = next })
}
export function writeCompose() {
  const me = (() => { try { return localStorage['bongtu-me'] ?? '' } catch { return '' } })()
  const first = who ? bet : 'coffee'
  $('.e-who').outerHTML = `<div class="e-who"><label class="e-field" for="e-me">보내는 사람</label><input class="e-me" id="e-me" maxlength="8" placeholder="내 이름" autocomplete="off" enterkeyhint="done"></div>`
  $('.e-panel').innerHTML = `<div class="e-row"><button type="button" class="e-link e-next">다른 질문</button><span class="e-list"><span class="e-link" aria-hidden="true">질문 고르기</span><select aria-label="질문 고르기"></select></span><p class="e-wait" role="status"></p></div>
<fieldset class="e-bets"><legend>틀리면</legend>${Object.entries(BETS).map(([id, b]) => `<label><input type="radio" name="e-bet" value="${id}"${id === first ? ' checked' : ''}><svg aria-hidden="true"></svg><span>${b.label}</span></label>`).join('')}</fieldset>
<button type="button" class="e-btn e-go">봉투 보내기</button>
<p class="e-rule" role="status">${PRIVATE}</p>`
  $('.e-foot .e-mute').hidden = true
  five('아직뜯지마')
  $('.e-foot .e-link').outerHTML = '<button type="button" class="e-link e-return">' + (hash.has('send') ? '이 봉투 뜯어 보기' : '받은 봉투로 돌아가기') + '</button>'
  $('.e-return').onclick = () => { history.replaceState(null, '', location.pathname + (who ? `#from=${encodeURIComponent(who)}&bet=${bet}` : '')); location.reload() }
  const input = $('.e-me')
  const picked = () => $('[name=e-bet]:checked').value
  const note = () => {
    $('.e-note').innerHTML = lines(words.noteLines(true, picked()))
  }
  const circle = () => root.querySelectorAll('.e-bets label').forEach((l) => {
    const svg = l.querySelector('svg')
    svg.innerHTML = l.querySelector('input').checked ? `<path class="e-loop" d="${loop(l.offsetWidth, l.offsetHeight - 8)}"/>` : ''
  })
  input.value = me
  input.oninput = () => { $('.e-panel .e-rule').textContent = PRIVATE }
  $('.e-bets').onchange = () => { dress(picked(), true); note(); circle(); sound.wake(); sound.scratch(0.15) }
  dress(first, true)
  note()
  requestAnimationFrame(circle)
  questions(input, picked)
}

/** 지금 질문으로 바로 보낼 수 있게 해 두고, 목록이 오면 다른 질문도 고를 수 있게 한다. */
function questions(input, picked) {
  const choose = $('.e-list select')
  let now = { slug, question: card.question }
  const show = (c) => { now = c; $('.e-q').textContent = c.question; choose.value = c.slug; fitQuestion() }
  const row = $('.e-row')
  const tell = (text, again) => {
    row.classList.add('waiting')
    $('.e-wait').innerHTML = text + (again ? ' <button type="button" class="e-link">다시 받기</button>' : '')
    if (again) $('.e-wait button').onclick = load
  }
  const load = () => {
    tell('')
    const slow = setTimeout(tell, 2500, '질문 목록을 받는 중이에요.')
    return list().then((all) => { clearTimeout(slow); if (all) fill(all); else tell('다른 질문을 못 받았어요. 이 질문은 보낼 수 있어요.', true) })
  }
  const fill = (all) => {
    const rest = shuffle(all.filter((c) => c.slug !== slug))
    const others = [...rest.filter((c) => c.easy), ...rest.filter((c) => !c.easy)]
    if (!others.length) return tell('')
    const queue = hash.has('send') ? [now, ...others] : others // 방금 받은 질문을 되돌려 보내지 않게
    let i = 0
    choose.innerHTML = [...new Set(all.map((c) => c.group))].map((g) => `<optgroup label="${esc(g)}">${all.filter((c) => c.group === g).map((c) => `<option value="${c.slug}">${esc(c.question)}</option>`).join('')}</optgroup>`).join('')
    $('.e-next').onclick = () => { i = (i + 1) % queue.length; show(queue[i]) }
    choose.onchange = () => show(all.find((c) => c.slug === choose.value))
    row.classList.remove('waiting')
    show(queue[0])
  }
  load()
  $('.e-go').onclick = async () => {
    const status = $('.e-panel .e-rule')
    const name = words.cleanName(input.value)
    if (!name) { status.textContent = '보내는 사람 칸에 이름을 먼저 적어 줘요.'; return input.focus() }
    try { localStorage['bongtu-me'] = name } catch { /* 저장이 막힌 브라우저 */ }
    const url = new URL(`${now.slug}/`, new URL(root.dataset.b, location.href))
    url.hash = `from=${encodeURIComponent(name)}&bet=${picked()}`
    status.textContent = RESULT[await send('봉투 하나 보냈어. 아직 뜯지 마.', url.href)]
  }
}
