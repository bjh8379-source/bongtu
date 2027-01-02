import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BETS, betOf, cleanName, josa, koreanDay, noteLines, postscript, proof, reveal, times } from '../site/envelope-words.js'
import { buildFonts, penText, ranges, split } from '../src/fonts.mjs'
import { envelope, sendList } from '../src/page/envelope.mjs'

// 지어낸 카드. 실제 측정값이 아니다.
const card = (slug, question, name, other) => ({
  slug, question, name, group: '선물', trials: 24, mentions: 21,
  url: `https://www.genrank.com/ko-kr/q/${slug}`, nameUrl: `https://www.genrank.com/ko-kr/e/${encodeURIComponent(name)}`,
  said: [{ key: 'gpt', call: 'ChatGPT', real: 'GPT-6 Luna', maker: 'OpenAI', at: '2026-12-27T20:10:00Z', hit: false, first: other, quote: { before: '먼저 ', name: other, after: '부터 보세요.' } }],
  seldom: [{ name: '뚝갈나무', times: 3, url: 'https://www.genrank.com/ko-kr/e/ttuk' }],
})
const CARDS = [
  card('plants-best-general-2', '개업 선물로 좋은 식물 추천해 줘', '금전수', '스투키'),
  card('ecommerce-secondhand-best-general-2', '중고 거래 앱 뭐가 좋아?', '크림', '번개장터'),
  card('music-kpop-best-general-3', '가장 좋은 케이팝 그룹은?', 'H.O.T.', '방탄소년단'),
]
const WEEK = '2026-12-27'
const href = (path) => `../../${path}`
const site = new URL('../site/', import.meta.url)

test('뜯기 전에는 이름이 어디에도 보이지 않는다', () => {
  for (const c of CARDS) for (const mode of ['home', 'friend']) {
    const { head, body } = envelope({ card: c, week: WEEK, mode, href })
    const seen = head + body
    for (const word of [c.name, c.said[0].first, c.seldom[0].name, c.url, c.nameUrl, c.seldom[0].url, 'genrank.com']) {
      assert.ok(!seen.includes(word), `${c.slug} ${mode}: ${word}`)
      assert.ok(!seen.includes(encodeURIComponent(word)), `${c.slug} ${mode}: ${word} (주소 꼴)`)
    }
    assert.ok(body.includes(c.question))
  }
})

test('숨긴 자료는 뜯을 때 그대로 풀린다', () => {
  for (const c of CARDS) {
    const { body } = envelope({ card: c, week: WEEK, mode: 'friend', href })
    const hidden = body.match(/id="inside">([^<]*)</)[1]
    const { name, trials, mentions, url, said, seldom } = c
    assert.deepEqual(reveal(hidden, c.slug), { name, trials, mentions, url, said, seldom })
    assert.ok(!Buffer.from(hidden, 'base64').toString('utf8').includes(name))
  }
})

test('친구가 받는 쪽에서만 제목이 h1 이다', () => {
  assert.match(envelope({ card: CARDS[0], week: WEEK, mode: 'friend', href }).body, /<h1 class="e-who">/)
  assert.doesNotMatch(envelope({ card: CARDS[0], week: WEEK, mode: 'home', href }).body, /<h1/)
})

test('주소는 모두 href 를 거치고, 부르는 파일은 모두 있다', async () => {
  const { head, body } = envelope({ card: CARDS[0], week: WEEK, mode: 'friend', href })
  const urls = [...(head + body).matchAll(/(?:href|src|data-b|data-q|data-opened|data-ics|data-list)="([^"]*)"/g)].map((m) => m[1])
  for (const u of urls) assert.ok(u.startsWith('../../'), u)
  for (const u of urls.filter((v) => /envelope[\w-]*\.(js|css)$/.test(v))) await stat(new URL(u.replace('../../', ''), site))
  // 미리 받는 모듈 목록이 실제로 부르는 것과 같은지
  const called = new Set(['envelope.js'])
  for (const file of called) for (const [, next] of (await readFile(new URL(file, site), 'utf8')).matchAll(/from '\.\/([\w-]+\.js)'/g)) called.add(next)
  const preloads = [...head.matchAll(/modulepreload" href="[./]*([\w-]+\.js)"/g)].map((m) => m[1])
  assert.deepEqual(preloads.toSorted(), [...called].slice(1).toSorted())
})

test('보낼 질문 목록에는 이름이 없고, 세 곳이 다 맞은 쉬운 질문만 먼저 꺼낸다', () => {
  const told = (c, ...hits) => ({ ...c, said: ['gpt', 'gemini', 'claude', 'naver'].map((key, i) => ({ key, hit: hits[i] })) })
  const list = sendList([told(CARDS[0], true, true, true, false), told(CARDS[1], true, true, true, true), told(CARDS[2], false, true, true, true), CARDS[0]])
  assert.deepEqual(JSON.parse(list).map((c) => Object.keys(c).join()), ['slug,question,group,easy', 'slug,question,group', 'slug,question,group', 'slug,question,group'])
  for (const c of CARDS) assert.ok(!list.includes(c.name))
})

test('수와 조사를 소리 내어 읽는 대로 적는다', () => {
  assert.deepEqual([1, 4, 20, 21, 24].map(times), ['한', '네', '스무', '스물한', '스물네'])
  assert.equal(josa('민수', '이', '가'), '민수가')
  assert.equal(josa('지훈', '이', '가'), '지훈이')
  assert.equal(josa('SWOT', '은', '는'), 'SWOT는')
  assert.equal(josa('H.O.T.', '을', '를'), 'H.O.T.를')
  assert.equal(josa('크롬', '이라고', '라고'), '크롬이라고')
  assert.equal(proof(CARDS[0], WEEK).replaceAll('\u00a0', ' '), 'GenRank.com이 12월 27일까지 4주 동안 AI 여섯 곳에 스물네 번 물었고, 스물네 번 중 스물한 번 이 이름이 나왔어요.')
  assert.match(proof({ trials: 24, mentions: 24 }, WEEK), /다 이 이름이 나왔어요/)
  assert.equal(koreanDay('2026-12-27T20:10:00Z'), '12월 28일')
  assert.equal(postscript('금전수', '선물'), '추신. 다들 금전수를 고를 테니 안 겹칠 이름도 적어 둘게.')
  assert.equal(postscript('사인펠드', '방송'), '추신. AI마다 사인펠드를 대길래 드물게 나온 이름도 적어 둘게.')
})

test('거는 말은 거는 것마다 다르고, 보낸 사람이 없으면 걸지 않는다', () => {
  assert.equal(noteLines(true, 'coffee').at(-1), '틀리면 커피는 내가 살게.')
  assert.equal(noteLines(true, 'lunch').at(-1), '틀리면 점심은 내가 살게.')
  assert.equal(noteLines(true, 'none').at(-1), '틀리면 깨끗이 인정할게.')
  assert.ok(!noteLines(false, 'coffee').join('').includes('살게'))
  assert.equal(betOf('toString'), 'none')
  for (const b of Object.values(BETS)) assert.equal(b.choices.length, 3)
})

test('주소로 들어온 이름에서는 글자만 남긴다', () => {
  assert.equal(cleanName('<img src=x onerror=alert(1)>'), 'img srcx')
  assert.equal(cleanName('  박초롱초롱빛나리야  '), '박초롱초롱빛나리')
  assert.equal(cleanName('민수\u202e'), '민수')
  assert.equal(cleanName(null), '')
})

test('글꼴은 봉투에 나오는 글자부터 나눠 담는다', async () => {
  assert.equal(ranges('나가각가'), 'U+AC00-AC01,U+B098')
  assert.equal(penText('<p class="pen a">가<b>나</b></p><p>다</p>'), '가나')
  const friends = CARDS.map((c) => envelope({ card: c, week: WEEK, mode: 'friend', href }).body)
  const text = split({ html: friends.join('') + '<p>묶</p>', friends, script: '// 쉿\nx = "굳었다" /* 쉿 */', cards: CARDS })
  for (const c of '개업선물금전수굳') assert.ok(text.pen.use.includes(c), c)
  assert.ok(!text.pen.use.includes('쉿'))
  assert.ok(text.pen.more.includes('뚝') && !text.pen.use.includes('뚝'))
  assert.ok(text.ui.more.includes('묶') && !text.ui.use.includes('묶'))
  assert.deepEqual([...text.ui.use].filter((c) => text.ui.more.includes(c)), [])

  const dist = await mkdtemp(join(tmpdir(), 'bongtu-fonts-'))
  try {
    await mkdir(join(dist, 'b/plants'), { recursive: true })
    await writeFile(join(dist, 'b/plants/index.html'), friends[0])
    await buildFonts(dist, CARDS)
    const css = await readFile(join(dist, 'fonts/fonts.css'), 'utf8')
    for (const [, file] of css.matchAll(/url\(([^)]+)\)/g)) assert.equal((await readFile(join(dist, 'fonts', file))).subarray(0, 4).toString(), 'wOF2')
    // 한글은 어느 것이든 Pen 파일 하나에만 적혀 있어야 한다. 두 군데 적히면 큰 파일까지 받는다.
    const pens = css.split('\n').filter((l) => l.includes('family:Pen')).map((l) => l.match(/unicode-range:([^}]+)/)[1].split(',').map((r) => r.slice(2).split('-').map((h) => parseInt(h, 16))))
    for (const c of '금강민뛟') assert.equal(pens.filter((r) => r.some(([a, b = a]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b)).length, 1, c)
  } finally { await rm(dist, { recursive: true, force: true }) }
})
