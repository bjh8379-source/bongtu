import test from 'node:test'
import assert from 'node:assert/strict'
import { letter, lock, newSalt, sha256, unlock } from '../src/envelope.mjs'

const e = { question: '개업 선물로 좋은 식물 추천해 줘', name: '금전수', accept: ['금전수', '돈나무'], from: '2026-12-06', to: '2026-12-27', trials: 24, mentions: 24, salt: 'ab'.repeat(16) }

test('이름이나 표기를 한 글자만 바꿔도 지문이 달라진다', () => {
  const a = sha256(letter('2027-01-03', e))
  assert.equal(a, sha256(letter('2027-01-03', { ...e })))
  assert.notEqual(a, sha256(letter('2027-01-03', { ...e, name: '스투키' })))
  assert.notEqual(a, sha256(letter('2027-01-03', { ...e, accept: [...e.accept, '스투키'] })))
  assert.notEqual(a, sha256(letter('2027-01-10', e)))
})
test('잠근 봉투는 열쇠가 있어야 열린다', () => {
  const box = lock('금전수', 'k1')
  assert.equal(unlock(box, 'k1'), '금전수')
  assert.throws(() => unlock(box, 'k2'))
  assert.ok(!box.includes(Buffer.from('금전수').toString('base64')))
})
test('난수는 매번 다르다', () => assert.notEqual(newSalt(), newSalt()))

const { compare } = await import('../src/open.mjs')
const sealed = { no: 1, slug: 'plants', ...e }
const pub = { opens: '2027-01-03', sealedAt: '2027-01-02T12:00:00Z', envelopes: [{ no: 1, question: e.question, sha256: sha256(letter('2027-01-03', sealed)) }] }
const ans = (text, at = '2027-01-02T15:20:00Z', status = 'ok') => ({ model_id: 'x/y', status, measured_at: at, response_text: text, entities: [{ name: '금전수', rank: 1 }, { name: '스투키', rank: 2 }] })
test('뜯을 때 맞은 것과 빗나간 것을 모두 센다', () => {
  const r = compare(pub, [sealed], new Map([['plants', { responses: [ans('금전수가 좋아요'), ans('스투키, 금전수'), ans('', undefined, 'error')] }]]))
  assert.deepEqual([r.answers, r.hits, r.named], [2, 1, 2])
  assert.equal(r.envelopes[0].said.find((x) => !x.hit).first, '스투키')
})
test('봉투 내용을 고치면 뜯기지 않는다', () => {
  assert.throws(() => compare(pub, [{ ...sealed, accept: ['금전수', '스투키'] }], new Map()), /지문/)
})
test('봉하기 전에 나온 답으로는 맞춰 보지 않는다', () => {
  assert.throws(() => compare(pub, [sealed], new Map([['plants', { responses: [ans('금전수', '2027-01-02T11:00:00Z')] }]])), /봉하기 전/)
})
