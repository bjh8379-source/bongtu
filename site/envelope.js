// 봉투 한 통의 흐름: 받기 → 뜯기 → 속지 → 맞았어/빗나갔어 → 이번엔 내가 보내기.
import * as words from './envelope-words.js'
import { arrow, crayon, ring, slash, tally } from './envelope-ink.js'
import { Sheet, clamp, mix } from './envelope-paper.js'
import { buzz, sound } from './envelope-sound.js'
import { $, bet, calm, card, css, esc, glide, grab, group, hash, here, inside, play, pull, ratio, roller, root, say, send, slug, soft, status, strip, wake, week, who } from './envelope-stage.js'
import { asked, choices, copyQuestion, fitQuestion, muteButton, pickAi, receive, toldHtml, whoTold } from './envelope-front.js'
import { coupon, couponUp, dropCoupon, missHtml, redoCoupon } from './envelope-coupon.js'
import { another, pickAnother, remember, writeCompose } from './envelope-send.js'

const { BETS, josa, times } = words
const [back, slip, front, grip] = ['.e-back', '.e-slip', '.e-front', '.e-grip'].map($)
let sheet, tear
let phase = 'sealed'
let marked = null

/* ── 종이 ── */
const FIBRES = Array.from({ length: 26 }, () => { const r = (n) => (Math.random() * n).toFixed(1); return `M${r(250)} ${r(250)}q${r(9)} ${r(9)} ${r(18)} ${r(14)}` }).join('')
const fibres = (x, w, h) => { x.strokeStyle = 'rgba(70,64,50,.05)'; x.lineWidth = 0.6; const p = new Path2D(FIBRES); for (let X = 0; X < w; X += 260) for (let Y = 0; Y < h; Y += 260) { x.save(); x.translate(X, Y); x.stroke(p); x.restore() } }
const lining = document.createElement('canvas')
function prepare() {
  root.style.setProperty('--fibres', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260"><path d="${FIBRES}" fill="none" stroke="#464032" stroke-opacity=".05" stroke-width=".6"/></svg>`)}")`)
  // 봉투 안쪽 인쇄: 작은 '뻔' 이 빽빽하다
  Object.assign(lining, { width: 44 * ratio, height: 26 * ratio })
  const x = lining.getContext('2d')
  x.scale(ratio, ratio)
  x.fillStyle = '#e9e9e6'
  x.fillRect(0, 0, 44, 26)
  Object.assign(x, { font: '600 9.5px UI', textAlign: 'center', textBaseline: 'middle', fillStyle: '#c3c3be' })
  for (const [X, Y] of [[11, 7], [33, 7], [0, 20], [22, 20], [44, 20]]) { x.save(); x.translate(X, Y); x.rotate(-0.32); x.fillText('뻔', 0, 0); x.restore() }
  root.style.setProperty('--lining', `url(${lining.toDataURL()})`)
}

const edge = Object.assign(document.createElement('canvas'), { className: 'e-edge', ariaHidden: 'true' })
front.prepend(edge)

/** 새 봉투의 윗부분을 만든다. 폭만 바뀐 것이면 찢긴 만큼을 그대로 옮긴다. */
function makeSheet(old) {
  const base = css('--tear')
  const w = front.clientWidth
  const wide = w > 700
  const open = root.getBoundingClientRect().top + scrollY // 봉투 위로 남은 자리
  const sending = phase === 'send'
  sheet = new Sheet(edge, ratio, {
    w, base, zone: base + 44, start: sending ? 0 : 52, swing: clamp(0.13 + open * 0.002, 0.13, 0.4),
    face(x, W, H) {
      x.fillStyle = '#fbfbfa'
      x.fillRect(0, 0, W, H)
      fibres(x, W, H)
      if (sending) return
      const size = wide ? 34 : 29
      x.font = `${size}px Face,Pen`
      x.fillStyle = '#17171a'
      x.fillText('여기부터 쭉 뜯어', wide ? 92 : 74, base * 0.68)
      const from = (wide ? 92 : 74) + x.measureText('여기부터 쭉 뜯어').width + 14
      arrow(x, from, wide ? Math.min(W - 60, from + 300) : W - 26, base * 0.68 - size * 0.27, wide ? 2.5 : 2.2)
    },
    rear(x, W, H) { x.scale(1 / ratio, 1 / ratio); x.fillStyle = x.createPattern(lining, 'repeat'); x.fillRect(0, 0, W * ratio, H * ratio) },
  })
  if (old) {
    for (const k of ['left', 'right']) { const s = old.whole ? 0 : old[k].tip * (w / old.w); if (s > sheet[k].tip) { sheet[k].extend(s, 0, 0.3); sheet[k].tip = s } }
    if (old.whole) sheet.join(sheet.left)
  }
  tear?.drop()
  tear = grab({ sheet, grip, torn: opening })
  if (old?.whole) Object.assign(tear, { fly: {}, gone: true })
  if (!coupon) placeStrip()
  sheet.draw()
  if (!sending) wake()
}
/** 띠를 그리는 판을 봉투 위에 놓는다. 봉투 위와 옆으로 남은 자리까지 덮는다. */
function placeStrip() {
  const r = root.getBoundingClientRect()
  const top = clamp(Math.ceil(r.top + scrollY), 0, 260)
  const side = clamp(Math.floor(r.left), 0, 130)
  strip.place(root, { top, side, width: sheet.w + side * 2, height: top + sheet.base + 220 }, ratio)
}
/** 손대기 전에는 들린 귀퉁이가 몇 번 까딱인다. */
function beckon(left) {
  if (calm || !left) return
  setTimeout(() => {
    if (phase !== 'sealed' || sheet.rips.some((r) => r.tip > 60)) return
    if (!document.hidden && root.getBoundingClientRect().bottom > 200) { sheet.left.tease = 0.32; wake(); setTimeout(() => { sheet.left.tease = 0; wake() }, 380) }
    beckon(left - 1)
  }, 3400)
}

/* ── 뜯긴 다음: 봉투가 내려가고 속지가 올라온다 ── */
/** 뜯은 배치로 바꾸고, 그 전 자리에서 새 자리로 옮겨 가는 pose(0..1) 를 돌려준다. */
function lift() {
  const top = (e) => e.getBoundingClientRect().top
  const [was, backWas] = [top(front), top(back)]
  const height = front.offsetHeight
  root.style.setProperty('--front', `${height}px`)
  slip.hidden = false
  root.classList.add('open', 'moving')
  const far = was - top(front)
  const backFar = backWas - top(back)
  const deep = Math.min(innerHeight, height) * 0.52
  return (p) => {
    const left = 1 - p
    front.style.transform = p < 1 ? `translateY(${far * left}px)` : ''
    back.style.transform = p < 1 ? `translateY(${backFar * left}px)` : ''
    slip.style.transform = p < 1 ? `translateY(${deep * left}px) rotate(${(-0.9 * Math.sin(p * Math.PI)).toFixed(3)}deg)` : ''
    const over = slip.getBoundingClientRect().bottom - front.getBoundingClientRect().top - height
    slip.style.clipPath = p < 1 && over > 0 ? `inset(-40px -40px ${over}px)` : ''
    return top(slip) - top(root)
  }
}
async function opening() {
  phase = 'open'
  front.inert = true
  inside()
  remember()
  writeSlip()
  const from = scrollY
  const to = Math.round(root.getBoundingClientRect().top + scrollY)
  await Promise.all([calm || wait(430), Promise.race([penFor(card.name), wait(2500)])])
  const pose = lift()
  pose(0) // 다 펼친 자리에 먼저 그려지면 이름이 한 칸 번쩍인다
  const roll = roller()
  fitName()
  await play(1350, (q) => { roll(mix(from, to, soft(q))); tear.floor = pose(pull(q)); if (q === 1) tear.away = true })
  root.classList.remove('moving')
  $('.e-name').focus({ preventScroll: true })
  sound.prepare()
  if (asked) setTimeout(() => mark(asked.hit ? 'hit' : 'miss'), calm ? 0 : 650)
}
/** 속지를 도로 넣고, 뜯어낸 띠를 제자리에 맞춘다. */
async function reseal(next) {
  sound.wake()
  dropCoupon()
  slip.inert = true
  const top = (e) => e.getBoundingClientRect().top
  const [frontWas, slipWas] = [top(front), top(slip)]
  root.classList.remove('open')
  root.classList.add('closing')
  const from = scrollY // 쪽이 짧아지면서 브라우저가 당겨 놓은 자리
  const rootTop = top(root) + from
  const to = Math.max(0, Math.round(innerWidth < 800 ? rootTop : rootTop - (innerHeight - root.offsetHeight) / 2))
  if (next === 'send') writeCompose(); else receive()
  const deep = innerHeight * 0.52
  const roll = roller()
  await play(820, (q) => {
    const e = q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2
    roll(mix(from, to, e))
    const at = top(root)
    const shift = mix(frontWas, rootTop - to, e) - at
    front.style.transform = `translateY(${shift}px)`
    back.style.transform = innerWidth < 800 ? '' : front.style.transform
    slip.style.transform = `translateY(${mix(slipWas, rootTop - to + deep, e) - at - slip.offsetTop}px)`
    const over = slip.getBoundingClientRect().bottom - front.getBoundingClientRect().bottom
    slip.style.clipPath = over > 0 ? `inset(-40px -40px ${over}px)` : ''
  })
  for (const e of [front, back, slip]) e.style.transform = e.style.clipPath = ''
  root.classList.remove('closing')
  slip.hidden = true
  slip.inert = false
  slip.replaceChildren()
  const { whole, base } = sheet
  placeStrip()
  await play(380, (q) => {
    const e = 1 - (1 - q) ** 3
    whole.bend.forEach((v, i) => { whole.bend[i] = v * 0.86 })
    strip.draw(sheet, { x: 0, y: -(base + 26) * (1 - e), r: -0.04 * (1 - e), z: 14 * (1 - e) })
  })
  strip.clear()
  front.inert = false
  phase = next
  marked = null
  makeSheet()
  fitQuestion()
  $(next === 'send' ? '.e-me' : '.e-open').focus({ preventScroll: true })
}

/* ── 속지 ── */
const O = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M9 4.5C3 7 1.5 15 6 20c4.5 4.5 13 3.5 16-2.5C25 11 20.5 3 12.5 3.2c-2 .1-4 .8-5.5 2.3"/></svg>'
const X = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M21.5 2.5C16 9 9 17 4 23.5"/></svg>'
function writeSlip() {
  const told = asked && `<p class="e-told">${esc(asked.real)}, ${words.koreanDay(asked.at)} 답에는 ${esc(josa(asked.first, '이', '가'))} 먼저 나왔어요.</p>`
  slip.innerHTML = `<p class="pen e-lead">네 AI도 이거부터 댔지?</p>
<h2 class="pen e-name" tabindex="-1"><b>${esc(card.name)}</b><canvas aria-hidden="true"></canvas></h2>
<p class="e-proof">${words.proof(card, week)} <span class="e-src">출처: <a href="${esc(card.url)}" target="_blank" rel="noopener">GenRank.com</a></span></p>
<i class="e-crease" aria-hidden="true"></i>
<div class="e-tally">${tally(card.trials, card.mentions)}</div>
${told || `<div class="e-pick"><p>내 AI도 이 이름부터 말했나요?</p><div><button type="button" data-mark="hit">${O}맞았어</button><button type="button" data-mark="miss">${X}빗나갔어</button></div><button type="button" class="e-link e-not-yet">아직 안 물어봤어</button></div>`}
<div class="e-after" hidden></div>`
  slip.querySelectorAll('[data-mark]').forEach((b) => { b.onclick = () => mark(b.dataset.mark, b) })
  if ($('.e-not-yet')) $('.e-not-yet').onclick = instead
}
/** 묻지 않고 뜯은 사람에게는, 평소 쓰는 AI가 지난 일요일에 한 답으로 대신 맞춰 준다. */
function instead() {
  const pick = $('.e-pick')
  const box = Object.assign(document.createElement('div'), { className: 'e-instead' })
  pick.replaceWith(box)
  choices(box, async (a) => {
    box.className = 'e-told'
    box.innerHTML = `<p class="e-said">${toldHtml(a)}</p><p class="e-rule">${whoTold(a)}</p>`
    await glide(Math.min(0, $('.e-name').getBoundingClientRect().top - 14)) // 이름에 동그라미가 그려지는 것이 보이게
    mark(a.hit ? 'hit' : 'miss')
  })
  box.insertAdjacentHTML('beforeend', '<button type="button" class="e-link">물어보고 올게요</button>')
  box.lastChild.onclick = () => { box.replaceWith(pick); $('.e-not-yet').focus({ preventScroll: true }) }
  glide(Math.max(0, box.getBoundingClientRect().bottom + 16 - innerHeight + css('--lip')))
}
function fitName() {
  const b = $('.e-name b')
  const pad = parseFloat(getComputedStyle(slip).paddingLeft)
  const room = slip.clientWidth - 2 * pad - 8
  const x = document.createElement('canvas').getContext('2d')
  x.font = '100px Pen'
  const wide = (s) => x.measureText(s).width
  const parts = card.name.split(' ')
  const most = innerHeight < 720 ? 128 : 172
  let size = Math.min(most, (room * 100) / wide(card.name))
  if (size < 92 && parts.length > 1) { // 한 줄이면 너무 작아지는 이름은 두 줄로
    const two = Math.min(...parts.slice(1).map((_, i) => Math.max(wide(parts.slice(0, i + 1).join(' ')), wide(parts.slice(i + 1).join(' ')))))
    size = Math.max(size, Math.min(most * 0.72, ((room * 100) / two) * 0.96))
  }
  b.style.fontSize = `${size}px`
  // 잉크가 고르지 않은 펜
  const ink = Object.assign(document.createElement('canvas'), { width: 160, height: 160 })
  const i = ink.getContext('2d')
  i.fillStyle = '#17171a'
  i.fillRect(0, 0, 160, 160)
  for (let k = 0; k < 700; k++) { i.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.25)'; i.fillRect(Math.random() * 160, Math.random() * 160, 2 + Math.random() * 8, 0.6 + Math.random() * 0.7) }
  b.style.backgroundImage = `url(${ink.toDataURL()})`
}
/** 이름 위에 동그라미나 빗금을 긋는다. */
function pencil(kind, still) {
  const canvas = $('.e-name canvas')
  const b = $('.e-name b')
  const w = slip.clientWidth
  const h = b.offsetHeight + 68
  Object.assign(canvas, { width: w * ratio, height: h * ratio })
  canvas.style.cssText = `width:${w}px;height:${h}px`
  const x = canvas.getContext('2d')
  x.scale(ratio, ratio)
  const range = document.createRange()
  range.selectNodeContents(b)
  const r = range.getBoundingClientRect()
  const cx = r.left - canvas.getBoundingClientRect().left + r.width / 2
  const pts = (kind === 'hit' ? ring : slash)(cx, 34 + b.offsetHeight / 2, Math.min(w / 2 - 9, r.width / 2 + 20), b.offsetHeight / 2 + 14)
  const draw = crayon(x, pts)
  if (still) return draw(pts.length)
  sound.scratch(kind === 'hit' ? 0.6 : 0.2)
  buzz(kind === 'hit' ? [8, 60, 8, 60, 8] : 14)
  return play(kind === 'hit' ? 620 : 210, (q) => draw(Math.round((kind === 'hit' ? soft(q) : q) * pts.length)))
}

async function mark(kind, button) {
  if (marked) return
  marked = kind
  sound.wake()
  const pick = $('.e-pick')
  if (pick) { pick.classList.add('done'); button?.classList.add('mine'); pick.inert = true }
  pickAnother() // 이어서 뜯거나 보낼 질문을 미리 받아 둔다
  await pencil(kind)
  const after = $('.e-after')
  const settle = settling()
  after.innerHTML = kind === 'hit' ? hitHtml() : missHtml()
  after.innerHTML += endHtml(kind)
  after.querySelectorAll('[data-send]').forEach((b) => { b.onclick = () => reseal('send') })
  $('.e-again').onclick = () => reseal('sealed')
  muteButton()
  if ($('.e-undo')) $('.e-undo').onclick = undo
  if (pick) pick.hidden = true
  after.hidden = false
  $('.e-say').focus({ preventScroll: true })
  const tellButton = after.querySelector('[data-tell]')
  if (tellButton) tellButton.onclick = async () => status(await send('봉투 뜯어 봤어. 진짜 안에 적혀 있더라.', here))
  const name = $('.e-name').getBoundingClientRect()
  const floor = innerHeight - css('--lip')
  if (kind === 'hit') {
    const down = clamp($('.e-acts').getBoundingClientRect().bottom + 14 - floor, 0, Math.max(0, name.top - 20))
    settle()
    await glide(down)
    say(`맞았어요. ${BETS[bet].saved}`)
  } else await couponUp(name, floor, settle)
}
/** 속지가 길어지면 가운데 있던 이름이 위로 당겨진다. 뚝 뛰지 않고 옮겨 가게 한다. */
function settling() {
  const was = [...slip.children].map((e) => [e, e.getBoundingClientRect().top])
  const last = $('.e-told') ?? $('.e-tally') // 새로 나오는 글은 바로 위의 것과 같이 움직인다
  return () => {
    if (calm) return
    const moved = (e, top) => top - e.getBoundingClientRect().top
    const far = moved(...was.find(([e]) => e === last))
    const todo = was.map(([e, top]) => [e, e.className === 'e-after' ? far : moved(e, top)])
    for (const [e, d] of todo) if (!e.hidden && Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.5,0,.2,1)' })
  }
}
function undo() {
  marked = null
  dropCoupon()
  $('.e-after').hidden = true
  $('.e-after').replaceChildren()
  $('.e-pick').hidden = false
  $('.e-pick').inert = false
  $('.e-pick').classList.remove('done')
  slip.querySelector('.mine')?.classList.remove('mine')
  const c = $('.e-name canvas')
  c.width = c.height = 1
  glide(root.getBoundingClientRect().top)
  $('[data-mark=hit]').focus({ preventScroll: true })
}

const hitHtml = () => `<div class="e-result"><p class="pen e-say" tabindex="-1">거봐. <br>${BETS[bet].saved}</p>
<div class="e-acts"><button type="button" class="e-btn" data-send>이번엔 내가 보내기</button>${who ? `<button type="button" class="e-btn line" data-tell>${who}에게 알리기</button>` : another('e-btn line')}</div><p class="e-status" role="status"></p></div>`
/** 이 봉투가 다음에 언제, 또는 지난번에 어떻게 뜯겼는지 한 줄 */
function laterHtml() {
  const { next, past, opened, ics } = root.dataset
  const link = (text) => `<a href="${opened}#${slug}">${text}</a>`
  const [hit, all] = (past ?? '').split('/').map(Number)
  const line = next ? `이 질문은 ${words.monthDay(next)}에 여섯 곳이 다시 답해요. 그 답도 미리 적어서 봉해 뒀어요. ${link('월요일 아침에 맞춰 보기')}`
    : all ? `이 이름은 답이 나오기 전에 봉해 뒀던 거예요. ${words.monthDay(week)}에 답 ${all}개 중 ${hit}개가 이 이름부터 댔어요. ${link('뜯은 봉투 보기')}`
    : `새 답은 일요일마다 나와요. ${link('월요일 아침에 뜯은 봉투 보기')}`
  return `<p class="e-later">${line} <a href="${ics}">달력에 적어 두기</a></p>`
}
function endHtml(kind) {
  const rows = words.NO_POSTSCRIPT.includes(group) ? [] : card.seldom
  const ps = rows.length ? `<section class="e-ps"><p class="pen">${esc(words.postscript(card.name, group))}</p>
<ul>${rows.map((s) => `<li><b class="pen${s.name.length > 11 ? ' long' : ''}">${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name)}</b>${tally(s.times, s.times, 24)}<span>${times(s.times)} 번</span></li>`).join('')}</ul>
<small>같은 ${times(card.trials)} 번의 답에서 드물게 나온 이름이에요. 누르면 GenRank.com으로 가요.</small></section>` : ''
  const read = `<p class="e-later">${kind === 'miss' ? '네 AI가 댄 이름은 여섯 곳 답에 있었을까요?' : '여섯 곳이 정말 그렇게 말했는지 궁금하면'} <a href="${esc(card.url)}" target="_blank" rel="noopener">GenRank.com에서 답 전부 읽기</a></p>`
  return `${ps}${read}${laterHtml()}<div class="e-end">${asked ? '' : '<button type="button" class="e-link e-undo">다시 고르기</button>'}<button type="button" class="e-link e-again">다시 붙여서 뜯기</button>${who || kind === 'miss' ? another('e-link') : ''}<a class="e-link" href="${root.dataset.q}${slug}/">여섯 곳이 한 말 보기</a><button type="button" class="e-link e-mute"></button></div>`
}

/* ── 처음 ── */
const wait = (ms) => new Promise((r) => { setTimeout(r, ms) })
const font = (name, text, weight = 400) => document.fonts.load(`${weight} 20px ${name}`, text).catch(() => {})
/** 속에 적을 글자가 든 손글씨. 겉면의 글자(Face)는 쪽에 박혀 있어서, 큰 이 파일은 기다리지 않고 봉투부터 보여 준다. */
const penFor = (text) => font('Pen', text)
async function ready() {
  // AI 앱에 다녀오는 사이 쪽이 새로 열려도, 굴려 둔 자리가 아니라 봉투 맨 위에서 시작한다
  if (root.matches('.bongtu-friend')) history.scrollRestoration = 'manual'
  const head = Math.round(root.getBoundingClientRect().top + scrollY)
  if (innerWidth < 800 && Math.abs(head - (css('--env-top') || 0)) > 1) root.style.setProperty('--env-top', `${head}px`)
  receive()
  let early = false // 글꼴을 기다리는 동안 '뜯기'를 눌렀으면 준비되자마자 뜯는다
  root.addEventListener('click', (e) => {
    setTimeout(sound.wake, 60)
    const on = (kind) => e.target.closest(kind)
    if (on('.e-open')) { if (tear) tear.auto(); else early = true } else if (on('.e-copy')) copyQuestion(); else if (on('.e-other')) pickAi()
  })
  const fonts = Promise.all([font('Face', card.question), font('UI', '뻔'), font('UI', '뻔', 600), who && penFor(who)])
  const onTime = await Promise.race([fonts.then(() => true), wait(3000)])
  prepare()
  if (hash.has('send')) { phase = 'send'; writeCompose() }
  makeSheet()
  fitQuestion()
  root.dataset.ready = ''
  $('.e-fail').hidden = true
  penFor('거봐. 커피값 굳었다.')
  if (early) tear.auto()
  if (!onTime) fonts.then(() => { prepare(); if (phase === 'open') fitName(); else { makeSheet(sheet); fitQuestion() } }) // 늦게 온 손글씨로 다시 적는다
  beckon(4)
  setTimeout(sound.prepare, 6000)
  grip.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') sound.prepare() }, { once: true })
  addEventListener('resize', () => {
    if (phase === 'sealed' || phase === 'send') fitQuestion()
    if (front.clientWidth === sheet.w) return // 높이만 바뀐 것(주소창이 접힘)이면 찢긴 종이를 건드리지 않는다
    makeSheet(sheet)
    if (phase !== 'open') return
    fitName()
    if (marked) pencil(marked, true)
    redoCoupon()
  })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() })
  addEventListener('hashchange', () => { if (/from=|send/.test(location.hash) || hash.has('send')) location.reload() })
}
ready()
