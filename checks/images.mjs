import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ogImage } from '../src/og.mjs'
import { big, widthOf } from '../src/pen.mjs'
import { ENVELOPE, FOLDS, printPage, SLIP } from '../src/page/print.mjs'

const week = '2026-12-27'
const question = '개업 선물로 좋은 식물 추천해 줘'
const long = '디자인 입문자에게 가장 좋은 그래픽 디자인 소프트웨어는?'

test('네 그림 모두 1200x630 PNG 이고 120KB를 넘지 않는다', async () => {
  const all = await Promise.all([
    ogImage({ kind: 'sealed', question, group: '선물', week }), ogImage({ kind: 'sealed', question: long }),
    ogImage({ kind: 'torn', question: long, name: '이머시브 트랜슬레이트', week }), ogImage({ kind: 'home' }), ogImage({ kind: 'pile', week }),
  ])
  for (const png of all) {
    assert.equal(png.toString('latin1', 1, 4), 'PNG')
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630])
    assert.ok(png.length < 120_000, `${png.length} 바이트`)
  }
})

test('봉한 그림은 이름을 넘겨도 달라지지 않는다', async () => {
  const given = await ogImage({ kind: 'sealed', question, week, name: '금전수' })
  assert.ok(given.equals(await ogImage({ kind: 'sealed', question, week })))
  assert.ok(!given.equals(await ogImage({ kind: 'sealed', question: long, week })))
})

test('긴 질문도 두 줄 안에서 칸을 넘지 않는다', () => {
  for (const text of [question, long, '온라인에서 가장 영향력 있는 콘텐츠 크리에이터는 누구인가?', '중고거래 앱 뭐가 좋아?']) {
    const rows = [...big(text, 48, 222, 1096, 306, 168, 150).matchAll(/font-size="([\d.]+)"[^>]* x="([\d.,]+)" y="([\d.,]+)"[^>]*>([^<]*)</g)]
    assert.ok(rows.length <= 2)
    assert.equal(rows.map((r) => r[4]).join(' '), text)
    for (const [, size, , ys, row] of rows) {
      const right = 48 + widthOf(row) * size
      const top = Math.min(...ys.split(',').map(Number)) - size * 0.8
      assert.ok(size >= 100, `${text}: 글씨가 ${size}로 작다`)
      assert.ok(right <= 1146, `${text}: ${right}`)
      assert.ok(right <= 1014 || top > 262, `${text}: 우표를 덮는다`)
    }
  }
})

test('오려 접으면 봉투가 된다', () => {
  const [[L, TOP, R], , , [, FOLD]] = FOLDS
  const xs = ENVELOPE.map((p) => p[0]), ys = ENVELOPE.map((p) => p[1])
  const end = Math.max(...ys)
  // 집에 있는 프린터가 못 찍는 가장자리 6mm 를 비운다
  for (const [x, y] of [...ENVELOPE, [SLIP.x, SLIP.y], [SLIP.x + SLIP.w, SLIP.y + SLIP.h]]) assert.ok(x >= 6 && x <= 204 && y >= 6 && y <= 291, `${x}, ${y}`)
  assert.ok(SLIP.y > end, '속지가 봉투와 겹친다')
  // 뒷장을 접어 올린 윗변은 앞장 안에 있고, 위 날개가 그 위를 10mm 넘게 덮는다
  const lid = 2 * FOLD - end
  assert.ok(lid >= TOP && lid - TOP <= 2)
  assert.ok(2 * TOP - Math.min(...ys) - lid > 10)
  // 옆 날개도 뒷장을 10mm 넘게 덮는다
  const body = ENVELOPE.filter((p) => p[1] === end).map((p) => p[0])
  assert.ok(Math.min(...body) >= L && Math.max(...body) <= R)
  assert.ok(2 * L - Math.min(...xs) - Math.min(...body) > 10 && Math.max(...body) - (2 * R - Math.max(...xs)) > 10)
  // 반으로 접은 속지가 들어가고, 위를 14mm 뜯어도 바닥에 있는 속지는 안 찢어진다
  assert.ok(SLIP.w < R - L - 10)
  assert.ok(SLIP.h / 2 + 14 < FOLD - TOP)
})

test('인쇄용 봉투의 겉에는 질문만, 속지에는 이름과 근거가 있다', () => {
  const card = { slug: 'plants', question, group: '선물', name: '금전수', trials: 24, mentions: 24 }
  const other = { slug: 'podcast', question: '경제 팟캐스트 추천해 줘', group: '들을 것', name: '손에 잡히는 경제', trials: 24, mentions: 21 }
  const { body, path } = printPage({ cards: [card, other], week })
  assert.equal(path, 'print/')
  const each = JSON.parse(body.match(/id="each">(.*?)<\/script>/s)[1])
  assert.ok(each.plants.front.includes('개업 선물로 좋은') && !each.plants.front.includes('금전수'))
  assert.ok(each.plants.inside.includes('금전수'))
  assert.match(each.podcast.proof, /GenRank\.com이 12월 27일까지 4주 동안 AI 여섯 곳에 .*스물한/)
  assert.ok(body.includes('출처: GenRank.com'))
})
