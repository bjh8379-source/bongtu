// 한 장 더: 빗나갔을 때 봉투에서 나오는 쿠폰. 받은 사람이 위쪽을 뜯어서 보낸 사람에게 돌려준다.
import { BETS, josa } from './envelope-words.js'
import { arrow, loop, picture, RED, seal, usedMark } from './envelope-ink.js'
import { Sheet, clamp } from './envelope-paper.js'
import { sound } from './envelope-sound.js'
import { another } from './envelope-send.js'
import { $, bet, calm, card, esc, grab, play, pull, ratio, roller, say, send, soft, status, strip, uncover, wake, who } from './envelope-stage.js'

/** 지금 놓여 있는 쿠폰: 뜯는 손, 동그라미 친 것, 보냈는지 */
export let coupon = null
/** 쿠폰을 치운다 */
export function dropCoupon() { coupon?.tear.drop(); coupon = null; strip.clear() }
/** 화면 폭이 바뀌면, 이미 뜯은 것이 아닐 때만 다시 만든다 */
export function redoCoupon() {
  if (!coupon || coupon.tear.fly) return
  const { want } = coupon
  coupon.tear.drop()
  makeCoupon()
  if (want) $(`.e-menu [value="${want}"]`).dispatchEvent(new Event('change', { bubbles: true }))
}

/** 보낸 사람이 없을 때는, 친구가 받게 될 쿠폰을 대신 보여 준다. */
const prize = () => BETS[who ? bet : 'coffee']
export function missHtml() {
  const p = prize()
  const line = !who ? '보낸 사람이 산다.' : bet === 'none' ? '네 AI는 안 뻔하다.' : '내가 산다.' // 옆에 보낸 사람 도장이 찍힌다
  return `<div class="e-result"><p class="pen e-say two" tabindex="-1">에이, 이럴 줄 알고 <br>한 장 더 넣어 놨어.</p>
<div class="e-coupon">
  <canvas class="e-edge" aria-hidden="true"></canvas>
  <div class="e-stub"><p class="pen e-title">${p.coupon}</p><p class="pen e-payer">${line}<svg class="e-seal" viewBox="0 0 70 70" aria-hidden="true">${seal(who || '뻔')}</svg></p>
    <svg class="e-draw" viewBox="12 10 62 66" aria-hidden="true">${picture(who ? bet : 'coffee')}</svg><p class="e-why">까닭: ${esc(josa(card.name, '이', '가'))} 먼저 안 나왔음</p></div>
  <fieldset class="e-menu" aria-label="${p.ask}">${p.choices.map((c) => `<label><input type="radio" name="e-want" value="${c}"><span>${c}</span></label>`).join('')}</fieldset>
</div>
<p class="e-hint">${who ? `${p.ask}에 동그라미를 치고, 위쪽을 뜯어서 ${who}에게 보내요.` : '친구에게 보낸 봉투가 빗나가면 친구가 받는 표예요. 마실 것에 동그라미를 치고 위쪽을 뜯어 봐요.'}</p>
<div class="e-acts"><button type="button" class="e-btn e-cut">${who ? `뜯어서 ${who}에게 보내기` : '위쪽 뜯기'}</button><button type="button" class="e-btn line" data-send>이번엔 내가 보내기</button></div><p class="e-status" role="status"></p></div>`
}

/** 봉투에서 쿠폰을 뽑아 올린다. name 은 빗금 친 이름의 자리, floor 는 뜯긴 봉투의 윗변. */
export async function couponUp(name, floor, settle) {
  const box = $('.e-coupon')
  makeCoupon()
  // 빗금 친 이름의 아래쪽이 남아 있을 만큼만 내린다. 그 안에서 단추까지 다 보일 수 있으면 보이게 한다.
  const most = Math.max(0, name.top + name.height * 0.6)
  const over = (e, gap) => e.getBoundingClientRect().bottom + gap - floor
  const [toBox, toButton] = [over(box, 12), over($('.e-cut'), 9)]
  const down = clamp(toButton <= most ? toButton : toBox, 0, most)
  const from = scrollY
  const drop = floor + 30 - (box.getBoundingClientRect().top - down)
  box.style.transform = `translateY(${drop + down}px)`
  settle()
  const roll = roller()
  await play(1000, (q) => {
    const e = pull(q)
    roll(from + down * soft(q))
    box.style.transform = e < 1 ? `translateY(${(drop + down * (1 - soft(q))) * (1 - e)}px) rotate(${-1.2 * Math.sin(e * 3.14)}deg)` : ''
  }, 380)
  wake()
  say(`빗나갔어요. 봉투에 한 장이 더 있어요. ${prize().coupon}`)
}
function makeCoupon() {
  const p = prize()
  const box = $('.e-coupon')
  const menu = $('.e-menu')
  const w = box.clientWidth
  const base = 92
  const hair = parseFloat(getComputedStyle($('.e-stub'), '::before').borderLeftWidth) // 브라우저가 실제로 긋는 굵기
  const pen = Object.assign(document.createElement('canvas').getContext('2d'), { font: '100px Pen' })
  const wide = (s, size) => (pen.measureText(s).width * size) / 100
  let size = w < 330 ? 25 : 28
  while (p.choices.reduce((a, c) => a + wide(c, size) + 18, 0) > w - 34) size--
  // 글이 길어도 글과 도장이 그림을 덮지 않게
  for (const [line, most, room] of [[$('.e-title'), 48, w - 140], [$('.e-payer'), 28, w - 176]]) line.style.fontSize = `${Math.min(most, Math.floor((100 * room) / wide(line.textContent, 100)))}px`
  const spots = []
  const paper = new Sheet($('.e-coupon .e-edge'), ratio, {
    w, base, zone: 110, start: 0, holes: card.trials, swing: 0.5, // 구멍도 물은 수만큼
    face(x, W, H) {
      x.fillStyle = '#fff'
      x.fillRect(0, 0, W, H)
      x.fillStyle = RED
      for (const [X, Y, A, B] of [[10, 10, W - 20, hair], [10, base - 10, W - 20, hair], [10, 10, hair, base - 20 + hair], [W - 10 - hair, 10, hair, base - 20 + hair], [10, base + 9, W - 20, hair], [10, base + 9, hair, H], [W - 10 - hair, base + 9, hair, H]]) x.fillRect(X, Y, A, B)
      x.font = '600 12.5px UI'
      x.fillText(`${p.ask} 하나 골라`, 22, 31)
      x.fillStyle = '#17171a'
      x.font = '21px Pen'
      const hint = '여기를 쭉 뜯어'
      const at = W - 78 - x.measureText(hint).width
      x.fillText(hint, at, 32)
      arrow(x, W - 70, W - 24, 27, 1.7)
      x.font = `${size}px Pen`
      const all = p.choices.map((c) => wide(c, size))
      const gap = Math.min(30, (W - 52 - all.reduce((a, b) => a + b, 0)) / (all.length - 1))
      let X = 26
      p.choices.forEach((c, i) => {
        spots[i] = [X - 9, all[i] + 18]
        x.fillText(c, X, 66)
        if (c === coupon?.want) { x.save(); x.translate(X - 9, 40); x.strokeStyle = RED; x.lineWidth = 2.5; x.lineCap = 'round'; x.stroke(new Path2D(loop(all[i] + 18, 37))); x.restore() }
        X += all[i] + gap
      })
    },
    rear(x, W, H) { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H) },
  })
  menu.querySelectorAll('label').forEach((l, i) => { l.style.cssText = `left:${spots[i][0]}px;width:${spots[i][1]}px` })
  menu.onchange = (e) => { sound.wake(); sound.scratch(0.2); coupon.want = e.target.value; paper.paint(); coupon.tear.draw() }
  const rect = box.getBoundingClientRect()
  const side = Math.min(40, Math.floor(rect.left))
  const top = Math.min(innerHeight, 520)
  strip.place(box, { top, side, width: w + side * 2, height: top + 200 }, ratio)
  const t = grab({ sheet: paper, grip: menu, leaves: 'up', torn: used })
  const share = async () => {
    if (!who) return
    coupon.asked = true
    const result = await send(order())
    if (!coupon) return
    coupon.sent ||= result === 'sent' || result === 'copied'
    seen()
    status(result)
  }
  t.released = () => { if (!coupon.asked) share() }
  $('.e-cut').onclick = () => { share(); t.auto() }
  coupon = { tear: t }
  paper.draw()
  strip.clear()
}
const order = () => {
  const p = prize()
  return [p.slip, ...(bet === 'none' ? [] : [`낼 사람: ${who}`]), `까닭: ${josa(card.name, '이', '가')} 먼저 안 나왔음`, `${p.ask}: ${coupon.want ?? '아무거나'}`].join('\n')
}
/** 뜯은 표에는 정말 보냈을 때만 도장을 찍는다. 공유 창을 그냥 닫았으면 찍지 않는다. */
function seen() {
  if (!coupon.cut) return
  if (who) $('.e-cut').textContent = `${who}에게 ${coupon.sent ? '다시 ' : ''}보내기`
  if ((coupon.sent || !who) && !$('.e-used')) $('.e-stub').insertAdjacentHTML('beforeend', `<svg class="e-used" viewBox="0 0 120 52" aria-hidden="true">${usedMark(who ? '보냄' : '씀')}</svg>`)
}
function used() {
  coupon.cut = true
  $('.e-menu').hidden = true
  setTimeout(() => $('.e-coupon')?.classList.add('cut'), calm ? 0 : 900)
  seen()
  if (coupon.want) $('.e-why').textContent = `${prize().ask}: ${coupon.want}`
  $('.e-hint').textContent = who ? (bet === 'none' ? '이쪽은 두고두고 가지고 있어요.' : '이쪽은 약속을 지킬 때까지 가지고 있어요.') : '친구라면 방금 뜯은 쪽을 나한테 보냈을 거예요.'
  if (who) return
  $('.e-acts [data-send]').classList.remove('line')
  $('.e-end .e-another').remove()
  $('.e-cut').remove()
  $('.e-acts').insertAdjacentHTML('beforeend', another('e-btn line'))
  uncover($('.e-acts'))
}
