// 시험에만 쓰는 지어낸 자료. 실제 답이 아니며, 저장소의 seals/ 와 opened/ 에는 절대 적지 않는다.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { letter, sha256 } from '../../src/envelope.mjs'
import { compare } from '../../src/open.mjs'

const MODELS = [['openai/gpt-6-luna', 'GPT-6 Luna'], ['google/gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite'], ['anthropic/claude-haiku-5.5', 'Claude Haiku 5.5'], ['serpapi/google-ai-overview', 'Google AI Overviews'], ['serpapi/naver-ai-mode', 'Naver AI Tab'], ['serpapi/naver-ai-overview', 'Naver AI Briefing']]
const QUESTIONS = [
  ['plants-best-general-2', '개업 선물로 좋은 식물 추천해 줘', '금전수', '스투키'],
  ['science-fiction-novels-ever-written-ko', '역대 최고의 SF 소설은?', '듄', '파운데이션'],
  ['entertainment-best-general', '해외에서 인기 많은 국내 배우 누구야?', '이민호', '송중기'],
  ['travel-countries-best-general-2', '첫 해외여행으로 가기 좋은 나라 추천해 줘', '일본', '대만'],
  ['museums-world-ko', '세계 최고의 박물관은 어디인가?', '루브르 박물관', '대영박물관'],
]
// 긴 답이 통째로 새어 나가면 시험이 알아채도록 길게 늘인다.
const long = (slug, model) => `여기부터는 ${slug} 질문에 ${model}이 한 것처럼 지어낸 긴 설명으로, 사이트 어디에도 그대로 실리면 안 되는 글이에요. `.repeat(6)

const answer = (slug, [model_id], names, at) => ({
  model_id, status: 'ok', measured_at: at, citations: model_id.startsWith('serpapi/naver') ? [{ url: 'https://www.genrank.com/ko-kr/q/' + slug }] : [],
  response_text: `먼저 **${names[0]}**부터 살펴보세요. ${names.slice(1).join(', ')}도 있어요.\n\n${long(slug, model_id)}`,
  entities: names.map((name, i) => ({ id: name, name, slug: name, rank: i + 1 })),
})

/** 한 주 답을 <dir>/<week>/ 에 적는다. without 에 적은 질문은 그 주에 답이 갈린 것으로 한다. */
export async function madeUpWeek(dir, week, without = []) {
  await mkdir(join(dir, week), { recursive: true })
  for (const [slug, text, name, other] of QUESTIONS) {
    const split = without.includes(slug)
    const responses = MODELS.map((m, i) => answer(slug, m, split && i % 2 ? [other, name] : [name, other], `${week}T00:1${i}:00Z`))
    await writeFile(join(dir, week, `${slug}.json`), JSON.stringify({
      week_start: week, question: { slug, text, status: 'active', categories: ['test'] }, models: MODELS.map(([model_id, n]) => ({ model_id, name: n })), responses,
      entities: [name, other].map((n) => ({ id: n, name: n, slug: n })),
      cells_4w: { cells: MODELS.flatMap(([model_id]) => [{ entity_id: name, model_id, trials: 4, mentions: 4, mean_rank: 1 }, { entity_id: other, model_id, trials: 4, mentions: 1, mean_rank: 2 }]) },
    }))
  }
  return QUESTIONS.map(([slug]) => slug)
}

/** 고른 질문들로 봉하고 뜯은 기록 한 주를 지어낸다. 여섯에 하나쯤 빗나가게 한다. */
export function madeUpRecord(chosen, opens) {
  const sealedAt = new Date(Date.parse(opens) - 864e5).toISOString()
  const envelopes = chosen.map(({ reads, ...e }, i) => ({ no: i + 1, ...e, from: '2026-12-06', to: '2026-12-27', salt: String(i).padStart(32, '0') }))
  const pub = { opens, sealedAt, basedOn: { from: '2026-12-06', to: '2026-12-27', source: 'GenRank.com' }, rule: { id: 'first-name-1' }, envelopes: envelopes.map((e) => ({ no: e.no, slug: e.slug, question: e.question, sha256: sha256(letter(opens, e)) })) }
  const other = (e) => e.runnerUp ?? '다른 이름'
  const answers = new Map(envelopes.map((e, i) => [e.slug, { responses: MODELS.map((m, k) => answer(e.slug, m, (i * 7 + k * 5) % 13 < (i % 9 === 4 ? 9 : 1) ? [other(e), e.accept[0]] : [e.accept[0], other(e)], `${opens}T00:2${k}:00Z`)) }]))
  return { opens, sealedAt, openedAt: `${opens}T20:00:00Z`, basedOn: pub.basedOn, rule: pub.rule, ...compare(pub, envelopes, answers) }
}
