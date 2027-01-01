// 측정이 끝난 봉투를 뜯는다. seals/<날짜>.sealed 를 열어 지문을 다시 재고, 그 주 답과 맞춰 opened/<날짜>.json 에 적는다.
//   node src/open.mjs            아직 뜯지 않은 것 가운데 측정이 끝난 봉투를 모두
// 맞은 것과 빗나간 것을 모두 적는다. 답 원문은 적지 않고, 맨 먼저 나온 이름만 적는다.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { finishedWeeks, results } from './genrank.mjs'
import { letter, sha256, unlock } from './envelope.mjs'
import { readAnswer } from './firstname.mjs'

const root = new URL('../', import.meta.url)
const list = async (dir) => (await readdir(new URL(dir, root)).catch(() => [])).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, 10))

/** 봉투들을 그 주 답과 맞춰 본다. */
export function compare(pub, envelopes, answers) {
  const out = envelopes.map((e) => {
    const sum = sha256(letter(pub.opens, e))
    const listed = pub.envelopes.find((p) => p.no === e.no)
    if (listed?.sha256 !== sum || listed.question !== e.question) throw new Error(`${e.no}번 봉투의 지문이 공개한 것과 다릅니다: ${e.question}`)
    const r = answers.get(e.slug)
    const said = (r?.responses ?? [])
      .filter((x) => x.status === 'ok' && x.response_text)
      .map((x) => { const a = readAnswer(x, e, e.question); return { ai: x.model_id, at: x.measured_at, first: a.first, hit: a.hit, named: a.named } })
      .sort((a, b) => a.ai.localeCompare(b.ai))
    return { ...e, sha256: sum, said }
  })
  const all = out.flatMap((e) => e.said)
  const early = all.filter((x) => x.at && Date.parse(x.at) < Date.parse(pub.sealedAt))
  if (early.length) throw new Error(`봉하기 전에 나온 답이 ${early.length}개 섞여 있습니다.`)
  return { envelopes: out, answers: all.length, hits: all.filter((x) => x.hit).length, named: all.filter((x) => x.named).length, firstAnswerAt: all.map((x) => x.at).filter(Boolean).sort()[0] ?? null }
}

if (process.argv[1]?.endsWith('open.mjs')) {
  const opened = new Set(await list('opened/'))
  const waiting = (await list('seals/')).filter((d) => !opened.has(d)).sort()
  if (!waiting.length) { console.log('뜯을 봉투가 없습니다.'); process.exit(0) }
  const done = await finishedWeeks()
  for (const opens of waiting) {
    if (!done.includes(opens)) { console.log(`${opens} 측정이 아직 끝나지 않았습니다.`); continue }
    const pub = JSON.parse(await readFile(new URL(`seals/${opens}.json`, root), 'utf8'))
    const { envelopes } = JSON.parse(unlock(await readFile(new URL(`seals/${opens}.sealed`, root), 'utf8'), process.env.SEAL_KEY ?? ''))
    const answers = await results(opens, envelopes.map((e) => e.slug))
    const r = compare(pub, envelopes, answers)
    await mkdir(new URL('opened/', root), { recursive: true })
    await writeFile(new URL(`opened/${opens}.json`, root), JSON.stringify({ opens, sealedAt: pub.sealedAt, openedAt: new Date().toISOString(), basedOn: pub.basedOn, rule: pub.rule, ...r }, null, 1) + '\n')
    console.log(`${opens}: 봉투 ${r.envelopes.length}통, 답 ${r.answers}개 중 ${r.hits}개가 봉투 속 이름부터 댔습니다.`)
  }
}
