// GenRank.com API v2 읽기. 키는 환경 변수 GENRANK_API_KEY 로만 받고, 브라우저로는 나가지 않는다.
// 받은 답은 .cache/<측정 주>/ 에 두고 같은 주에는 다시 부르지 않는다. 답 원문은 저장소에 올리지 않는다.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const BASE = 'https://www.genrank.com/api/v2'
export const CACHE = new URL('../.cache/', import.meta.url).pathname
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let lastCall = 0
let perMinute = 10 // 첫 응답의 X-RateLimit-Limit 로 실제 한도를 안다

async function call(path, params = {}) {
  const key = process.env.GENRANK_API_KEY
  if (!key) throw new Error('GENRANK_API_KEY 가 없습니다. https://www.genrank.com/api-key 에서 받아 .env.local 에 넣으세요.')
  const url = new URL(BASE + path)
  url.searchParams.set('language', 'ko')
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, String(v))

  for (let attempt = 1; attempt <= 6; attempt++) {
    const wait = Math.ceil(60000 / perMinute) + 200 - (Date.now() - lastCall)
    if (wait > 0) await sleep(wait)
    lastCall = Date.now()
    let res
    try {
      res = await fetch(url, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(90000) })
    } catch (e) {
      console.warn(`  연결이 끊겨 다시 부릅니다 (${attempt}번째, ${path}): ${e.message}`)
      await sleep(5000 * attempt)
      continue
    }
    perMinute = Number(res.headers.get('x-ratelimit-limit')) || perMinute
    if (res.ok) return res.json()
    const body = await res.text().catch(() => '')
    if (/QUOTA/.test(body)) throw new Error(`오늘 쓸 수 있는 횟수를 다 썼습니다 (${path})`)
    if (res.status !== 429 && res.status < 500) throw new Error(`${res.status} ${path} ${body.slice(0, 160)}`)
    await sleep(((Number(res.headers.get('retry-after')) || 20) + 1) * 1000)
  }
  throw new Error(`여러 번 불러도 답이 없습니다: ${path}`)
}

const file = (week, slug) => join(CACHE, week, `${slug}.json`)
const readJson = async (f) => JSON.parse(await readFile(f, 'utf8'))

/** 끝난 측정 주 목록, 최근 것부터. */
export async function finishedWeeks() {
  const { runs } = await call('/runs', { scope: 'national', weeks: 4 })
  return [...new Set(runs.filter((r) => r.status === 'completed').map((r) => r.week_start))].sort().reverse()
}

/** 질문 여러 개의 답을 한 번에 50개씩 받는다. 이미 받아 둔 것은 파일에서 읽는다. */
export async function results(week, slugs) {
  const out = new Map()
  const need = []
  for (const s of slugs) {
    try { out.set(s, await readJson(file(week, s))) } catch { need.push(s) }
  }
  for (let i = 0; i < need.length; i += 50) {
    const got = await call('/questions/results', { slugs: need.slice(i, i + 50).join(','), week })
    for (const r of got.results) {
      if (r.week_start !== week) continue
      const f = file(week, r.question.slug)
      await mkdir(dirname(f), { recursive: true })
      await writeFile(f, JSON.stringify(r))
      out.set(r.question.slug, r)
    }
    console.log(`  받음 ${week} 질문 ${Math.min(i + 50, need.length)}/${need.length}`)
  }
  return out
}
