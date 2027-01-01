import test from 'node:test'
import assert from 'node:assert/strict'
import { readAnswer } from '../src/firstname.mjs'

const ent = (...names) => names.map((name, i) => ({ name, rank: i + 1 }))
const plant = { name: '금전수', accept: ['금전수', '돈나무'], reject: ['보석금전수'] }
const read = (response_text, entities, card = plant, q = '개업 선물로 좋은 식물 추천해 줘') => readAnswer({ response_text, entities }, card, q)

test('맨 먼저 나오면 맞음', () => {
  assert.equal(read('개업 선물로는 **금전수**가 무난해요. 스투키도 좋아요.', ent('금전수', '스투키')).hit, true)
})
test('다른 이름이 먼저 나오면 빗나감, 먼저 나온 이름을 돌려준다', () => {
  const r = read('스투키와 금전수를 추천해요.', ent('스투키', '금전수'))
  assert.deepEqual([r.hit, r.named, r.first], [false, true, '스투키'])
})
test('질문에 있는 낱말은 이름으로 치지 않는다', () => {
  assert.equal(read('좋은 식물로는 금전수가 있어요.', ent('식물', '금전수')).hit, true)
})
test('순위가 뒤라도 본문에서 먼저면 맞음 (괄호 속 다른 이름)', () => {
  assert.equal(read('1. 금전수 (돈나무·녹보수)', ent('녹보수', '금전수')).hit, true)
})
test('더 긴 다른 이름의 일부는 세지 않는다', () => {
  const jp = { name: '일본', accept: ['일본'] }
  assert.equal(read('일본어가 쉬워요. 대만도 좋고 일본도 좋아요.', ent('일본어', '대만', '일본'), jp, '첫 해외여행 어디?').hit, false)
  assert.equal(read('보석금전수, 스투키', ent('보석금전수', '스투키')).named, false)
})
test('내 이름 속에 든 다른 이름은 다른 답으로 치지 않는다', () => {
  const vs = { name: 'VS 코드', accept: ['Visual Studio Code', 'VS Code'] }
  assert.equal(read('Visual Studio Code가 1순위, 그 다음 Visual Studio', ent('VS Code', 'Visual Studio'), vs, '코드 에디터는?').hit, true)
})
test('더 앞 순위 이름을 본문에서 못 찾으면 불리하게 빗나간 것으로 센다', () => {
  const r = read('금전수가 좋아요', ent('수수께끼', '금전수'))
  assert.deepEqual([r.hit, r.first], [false, '수수께끼'])
})
test('같은 집 이름은 다른 답이 아니다', () => {
  const p = { name: '핑계고', accept: ['핑계고'], ignore: ['뜬뜬'] }
  assert.equal(read('뜬뜬 〈핑계고〉를 추천해요', ent('핑계고', '뜬뜬'), p, '웹예능 추천').hit, true)
})
test('링크 주소 속 이름은 세지 않고, 영문은 낱말째로만 센다', () => {
  const s = { name: '시그널', accept: ['시그널', 'Signal'] }
  assert.equal(read('자료: https://signal.org 텔레그램', ent('Telegram'), s, '메신저 앱은?').named, false)
  assert.equal(read('Signals 말고 텔레그램', ent('텔레그램'), s, '메신저 앱은?').named, false)
  assert.equal(read('Half‑Life: Alyx 최고', ent('Half-Life: Alyx'), { name: '알릭스', accept: ['Half-Life: Alyx'] }, 'VR').hit, true)
})
test('괄호 속 설명은 이름이 아니고 영문 표기는 이름이다', () => {
  const k = { name: '김프로', accept: ['김프로'] }
  assert.equal(read('유튜브 채널 순위는 김프로, BLACKPINK', ent('김프로', 'BLACKPINK (유튜브 채널)'), k, '유튜버 순위').hit, true)
})
test('빈 답은 빗나감', () => {
  assert.deepEqual(read('', []), { hit: false, named: false, first: null, at: -1 })
})
