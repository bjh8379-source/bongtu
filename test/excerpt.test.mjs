import test from 'node:test'
import assert from 'node:assert/strict'
import { excerpt } from '../src/excerpt.mjs'

test('이름이 든 문장만 따온다', () => {
  assert.deepEqual(excerpt('축하해요. 개업 선물로는 **금전수**가 가장 무난해요. 물은 가끔 주세요.', ['금전수']), { before: '개업 선물로는 ', name: '금전수', after: '가 가장 무난해요.', table: false })
})
test('표 안이면 이름만 준다', () => {
  assert.deepEqual(excerpt('추천 목록\n| 게임 | 장르 |\n|---|---|\n| Beat Saber | 리듬 |', ['Beat Saber']), { before: '', name: 'Beat Saber', after: '', table: true })
})
test('링크와 각주는 지우고 길면 줄인다', () => {
  const x = excerpt('듄이 첫째예요 ([a.com](https://a.com/?q=1)) [1, 2] ' + '아주 긴 설명 '.repeat(40), ['듄'])
  assert.ok(x.after.length < 120 && !/https?|\[1/.test(x.after) && x.after.endsWith('…'))
})
test('머리글자의 점에서 끊지 않는다', () => assert.equal(excerpt('바흐(J.S. Bach)가 첫째예요. 끝', ['바흐']).after, '(J.S. Bach)가 첫째예요.'))
test('이름이 없으면 null', () => assert.equal(excerpt('없어요', ['금전수']), null))
