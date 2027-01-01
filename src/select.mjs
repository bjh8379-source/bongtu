// 한 주의 답에서 봉투로 만들 질문을 골라 이름을 적는다. 봉인과 사이트가 같은 목록을 쓴다.
import { readFile } from 'node:fs/promises'
import { candidate, RULE } from './pick.mjs'
import { readAnswer, spellingsOf } from './firstname.mjs'

const tight = (s) => s.toLowerCase().replace(/\s/g, '')
const readData = async (f) => JSON.parse(await readFile(new URL(`../data/${f}.json`, import.meta.url), 'utf8'))

/** 살펴볼 질문과 이름 표기. 어느 질문에 어느 이름인지는 여기 없다. */
export async function loadLists() {
  const { groups } = await readData('questions')
  const { names } = await readData('spellings')
  return { groupOf: new Map(Object.entries(groups).flatMap(([g, slugs]) => slugs.map((s) => [s, g]))), names }
}

const spellingFor = (names, apiName) => {
  const ways = spellingsOf(apiName).map(tight)
  return names.find((n) => n.accept.some((a) => ways.includes(tight(a))))
}

/** @returns {{chosen: object[], left: {slug: string, question: string, why: string}[]}} */
export function select(resultsBySlug, { groupOf, names }) {
  const chosen = []
  const left = []
  for (const [slug, group] of groupOf) {
    const r = resultsBySlug.get(slug)
    if (!r) { left.push({ slug, question: null, why: '이번 주 답이 없음' }); continue }
    const question = r.question.text
    const c = candidate(r)
    if (!c) { left.push({ slug, question, why: '네 주 답이 기준에 못 미침' }); continue }
    const way = spellingFor(names, c.name)
    if (!way) { left.push({ slug, question, why: `아직 표기를 적지 않은 이름 (${c.name})` }); continue }
    const e = { slug, question, group, name: way.show, accept: way.accept, reject: way.reject ?? [], ignore: way.ignore ?? [], entity: { id: c.id, slug: c.slug, name: c.name }, trials: c.trials, mentions: c.mentions, meanRank: c.meanRank, runnerUp: c.runnerUp }
    const reads = r.responses.map((x) => ({ ai: x.model_id, at: x.measured_at, ...readAnswer(x, e, question) }))
    const first = reads.filter((x) => x.hit).length
    if (first < RULE.firstLastWeek) { left.push({ slug, question, why: `마지막 주에 맨 먼저 댄 곳이 ${first}곳뿐` }); continue }
    chosen.push({ ...e, first, reads })
  }
  // 같은 이름은 한 통만 만든다. 방탄소년단 봉투 네 통으로 맞은 수를 불리지 않으려는 것이다.
  const best = new Map()
  for (const e of chosen) {
    const b = best.get(e.name)
    const better = !b || e.first > b.first || (e.first === b.first && (e.mentions > b.mentions || (e.mentions === b.mentions && e.meanRank < b.meanRank)))
    if (better) { if (b) left.push({ slug: b.slug, question: b.question, why: '같은 이름의 다른 봉투가 있음' }); best.set(e.name, e) }
    else left.push({ slug: e.slug, question: e.question, why: '같은 이름의 다른 봉투가 있음' })
  }
  return { chosen: chosen.filter((e) => best.get(e.name) === e), left }
}
