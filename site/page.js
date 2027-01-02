// 봉투가 아닌 쪽에서만 쓰는 작은 도움. 이 파일이 없어도 글과 링크는 모두 쓸 수 있다.

// 봉투 고르기: 질문에 든 말로 찾기. 옆에 붙은 GenRank.com 링크의 글은 보지 않는다.
const word = document.querySelector('#word')
if (word) {
  const tight = (s) => s.toLowerCase().replace(/\s/g, '')
  const bunches = [...document.querySelectorAll('.bunch')]
  const none = document.querySelector('#none')
  word.hidden = false
  word.addEventListener('input', () => {
    const want = tight(word.value)
    let found = 0
    for (const b of bunches) {
      const inGroup = tight(b.querySelector('h3').textContent).includes(want)
      let here = 0
      for (const li of b.querySelectorAll('li')) here += !(li.hidden = !inGroup && !tight(li.firstElementChild.textContent).includes(want))
      b.hidden = !here
      found += here
    }
    none.hidden = found > 0
  })
}

// 뜯은 봉투: 속에 적었던 글을 받아 지문을 이 자리에서 다시 잰다
document.addEventListener('click', async (e) => {
  const a = e.target.closest('a[data-sum]')
  if (!a || !globalThis.crypto?.subtle) return
  e.preventDefault()
  const say = a.parentElement.nextElementSibling ?? a.parentElement.insertAdjacentElement('afterend', document.createElement('div'))
  say.setAttribute('role', 'status')
  try {
    const got = await fetch(a.href)
    if (!got.ok) throw new Error(got.status) // 오류 쪽의 글로 지문을 재면 고친 글이라고 잘못 말하게 된다
    const bytes = await got.arrayBuffer()
    const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
    const text = document.createElement('pre')
    text.textContent = new TextDecoder().decode(bytes)
    const note = document.createElement('p')
    note.textContent = sum === a.dataset.sum ? `속에 적었던 글이에요. 지문을 다시 재 보니 봉할 때 공개한 것과 같아요. ${sum.slice(0, 16)}…` : '봉할 때 공개한 지문과 달라요. 고친 글이라는 뜻이에요.'
    say.replaceChildren(note, text)
  } catch {
    say.textContent = '글을 받지 못했어요. 잠시 뒤에 다시 눌러 주세요.'
  }
})

// 주소에 봉투가 적혀 있으면 펼쳐 둔다. 봉투 이름은 영문뿐이라 주소를 풀 필요가 없다.
const open = () => document.getElementById(location.hash.slice(1))?.querySelector('details')?.setAttribute('open', '')
addEventListener('hashchange', open)
open()

// 첫 화면: 지난번에 뜯은 봉투가 그 뒤에 어떻게 됐는지. 질문은 저장해 둔 글이 아니라 이 쪽에 실린 것을 쓴다.
const later = document.querySelector('#later')
if (later) try {
  const last = JSON.parse(localStorage['bongtu-last'])
  const { opened, next, q } = JSON.parse(later.textContent)
  const [question, hit, all, sealed] = Object.hasOwn(q, last.slug) ? q[last.slug] : []
  const count = (n) => ['', '한', '두', '세', '네', '다섯', '여섯'][n] ?? n
  const again = document.querySelector('#again'), mine = document.querySelector('#mine')
  if (all && opened > last.week) {
    const [, m, d] = opened.split('-').map(Number)
    const told = hit === all ? `${count(all)} 곳이 다 봉투 속 이름부터 댔어요.` : hit ? `${count(all)} 곳 중 ${count(hit)} 곳이 봉투 속 이름부터 댔어요.` : `${count(all)} 곳 다 다른 이름이 먼저 나왔어요.`
    const a = Object.assign(document.createElement('a'), { href: `opened/#${last.slug}`, textContent: '맞춰 본 것 보기' })
    again.append(`지난번에 ${last.sent ? '보낸' : '뜯은'} ‘${question}’ 봉투, ${m}월 ${d}일 답에서는 ${told} `, a)
    again.hidden = false
  } else if (sealed && mine && next > last.week) {
    mine.textContent = `지난번에 ${last.sent ? '보낸' : '뜯은'} ‘${question}’도 이 안에 있어요.`
    mine.hidden = false
  }
} catch { /* 뜯은 적이 없거나 저장이 막힌 브라우저 */ }

// 첫 화면의 봉투를 이미 뜯었으면 안 뜯은 봉투로 이어 준다. 목록을 못 받으면 아무 말도 하지 않는다.
const front = later && document.querySelector('.bongtu')
if (front) try {
  const torn = JSON.parse(localStorage['bongtu-torn'])
  if (torn.includes(front.dataset.slug)) fetch(front.dataset.list).then((r) => r.json()).then((all) => {
    const fresh = all.filter((c) => !torn.includes(c.slug))
    const some = fresh.filter((c) => c.easy)
    const [c] = (some.length ? some : fresh).sort(() => Math.random() - 0.5)
    if (!c) return
    const again = document.querySelector('#again')
    again.append(again.hidden ? '' : ' ', '이 봉투는 지난번에 뜯었어요. ', Object.assign(document.createElement('a'), { href: `${front.dataset.b}${c.slug}/`, textContent: '안 뜯은 봉투 뜯기' }))
    again.hidden = false
  }).catch(() => {})
} catch { /* 뜯은 적이 없거나 저장이 막힌 브라우저 */ }
