// 사이트에 실을 것만 추린다. 답 원문과 전체 이름 목록은 여기서 걸러져 결과물에 들어가지 않는다.
import { readdir, readFile } from 'node:fs/promises'
import { tally } from './pick.mjs'
import { spellingsOf } from './firstname.mjs'
import { excerpt } from './excerpt.mjs'

const root = new URL('../', import.meta.url)
export const GENRANK = 'https://www.genrank.com'
export const questionUrl = (slug) => `${GENRANK}/ko-kr/q/${encodeURIComponent(slug)}`
export const entityUrl = (slug) => `${GENRANK}/ko-kr/e/${encodeURIComponent(slug)}`

/** 사람들이 부르는 이름과 실제로 물어본 모델. 앱과 같은 것이 아니므로 둘을 함께 적는다. */
export const AIS = [
  { id: 'openai/', key: 'gpt', call: 'ChatGPT', maker: 'OpenAI' },
  { id: 'google/', key: 'gemini', call: 'Gemini', maker: '구글' },
  { id: 'anthropic/', key: 'claude', call: 'Claude', maker: 'Anthropic' },
  { id: 'serpapi/google-ai-overview', key: 'google', call: '구글 검색', maker: null, real: '구글 AI 개요' },
  { id: 'serpapi/naver-ai-mode', key: 'navertab', call: '네이버 AI탭', maker: null, real: '네이버 AI탭' },
  { id: 'serpapi/naver-ai-overview', key: 'naver', call: '네이버 검색', maker: null, real: '네이버 AI 브리핑' },
]
export const aiOf = (modelId) => AIS.find((a) => modelId.startsWith(a.id)) ?? { id: modelId, key: modelId.replace(/\W+/g, '-'), call: modelId.split('/')[1], maker: null }

const tight = (s) => s.toLowerCase().replace(/\s/g, '')

/** 스물네 번의 답에서 두세 번만 나온 이름. 가게 이름이나 지역처럼 답이 아닌 것은 notnames 에 적어 뺀다. */
function seldom(result, e, notnames) {
  const own = [...e.accept, ...e.reject, ...e.ignore].map(tight)
  const q = tight(e.question)
  return tally(result)
    .filter((t) => t.mentions >= 2 && t.mentions <= 4)
    .filter((t) => !notnames.has(t.name) && !spellingsOf(t.name).some((s) => own.includes(tight(s)) || q.includes(tight(s))))
    .filter((t, i, all) => all.findIndex((u) => tight(spellingsOf(u.name)[0]) === tight(spellingsOf(t.name)[0])) === i)
    .map((t) => ({ name: t.name.replace(/\s*[(（][^)）]*[)）]\s*$/, ''), times: t.mentions, url: t.slug ? entityUrl(t.slug) : null }))
    .slice(0, 5)
}

export async function cardsFor(chosen, results) {
  const notnames = new Set(JSON.parse(await readFile(new URL('data/notnames.json', root), 'utf8')).names)
  return chosen.map((e) => {
    const r = results.get(e.slug)
    const modelName = new Map((r.models ?? []).map((m) => [m.model_id, m.name]))
    const said = AIS.map((a) => {
      const x = r.responses.find((y) => y.model_id.startsWith(a.id) && y.status === 'ok')
      const read = x && e.reads.find((y) => y.ai === x.model_id)
      if (!x || !read?.first) return null
      const quote = excerpt(x.response_text, read.hit ? e.accept : spellingsOf(read.first))
      return { key: a.key, call: a.call, real: a.real ?? modelName.get(x.model_id) ?? x.model_id, maker: a.maker, at: x.measured_at, hit: read.hit, first: read.hit ? e.name : read.first, quote, cites: /genrank\.com/i.test(JSON.stringify(x.citations ?? [])) }
    }).filter(Boolean)
    return {
      slug: e.slug, question: e.question, group: e.group, name: e.name, trials: e.trials, mentions: e.mentions, first: e.first,
      categories: r.question.categories, url: questionUrl(e.slug), nameUrl: e.entity.slug ? entityUrl(e.entity.slug) : null,
      runnerUp: e.runnerUp, said, seldom: seldom(r, e, notnames),
    }
  })
}

/** 뜯은 봉투 기록, 최근 것부터. */
export async function records() {
  const read = async (dir) => {
    const files = (await readdir(new URL(dir, root)).catch(() => [])).filter((f) => f.endsWith('.json')).sort().reverse()
    return Promise.all(files.map(async (f) => JSON.parse(await readFile(new URL(dir + f, root), 'utf8'))))
  }
  const opened = await read('opened/')
  const done = new Set(opened.map((o) => o.opens))
  return { opened, waiting: (await read('seals/')).filter((s) => !done.has(s.opens)) }
}
