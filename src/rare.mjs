// 여섯 곳이 모두 같은 이름부터 대는 질문이 얼마나 드문지 센다. 봉투 질문만이 아니라 받아 본 질문 전부에서 센다.
//   node src/rare.mjs <받아 둔 답 폴더>   → data/rare.json (수만 적는다. 답 원문과 이름은 적지 않는다)
// 답 원문은 저장소에 없으므로 배포할 때는 이 파일의 수를 읽기만 한다.
// 질문은 무작위로 뽑은 것이 아니라 봉투감을 찾으려고 받아 본 것이다. GenRank.com 전체의 비율로 읽으면 안 된다.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { readAnswer, spellingsOf } from './firstname.mjs'
import { AIS } from './model.mjs'
import { loadLists } from './select.mjs'

const tight = (s) => s.toLowerCase().replace(/\s/g, '')

/** 여섯 곳이 모두 답한 질문이면 가장 많은 곳이 맨 먼저 댄 이름을 몇 곳이 댔는지, 아니면 null */
export function agree(r, names) {
  const told = AIS.map((a) => r.responses.find((x) => x.model_id.startsWith(a.id) && x.status === 'ok'))
  if (told.some((x) => !x)) return null
  const called = new Map()
  for (const e of told.flatMap((x) => x.entities)) called.set(e.id, [...new Set([...(called.get(e.id) ?? []), e.name])])
  return Math.max(0, ...[...called.values()].map((ways) => {
    const spelled = [...new Set(ways.flatMap(spellingsOf))]
    const known = names.find((n) => n.accept.some((a) => spelled.some((s) => tight(s) === tight(a))))
    const card = { name: ways[0], accept: [...new Set([...spelled, ...(known?.accept ?? [])])], reject: known?.reject, ignore: known?.ignore }
    return told.filter((x) => readAnswer(x, card, r.question.text).hit).length
  }))
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2]
  const { names } = await loadLists()
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json'))
  const weeks = new Set()
  let [answered, all] = [0, 0]
  for (const f of files) {
    const r = JSON.parse(await readFile(join(dir, f), 'utf8'))
    const n = agree(r, names)
    if (n === null) continue // 답이 아직 없거나 여섯 곳이 다 답하지 않은 질문은 세지 않는다
    weeks.add(r.week_start)
    answered++
    if (n === AIS.length) all++
  }
  if (weeks.size !== 1) throw new Error(`여러 주의 답이 섞여 있습니다: ${[...weeks]}`)
  const out = { 설명: '받아 본 질문 가운데 여섯 곳이 모두 같은 이름부터 댄 것의 수. src/rare.mjs 가 센다.', week: [...weeks][0], received: files.length, answered, all }
  await writeFile(new URL('../data/rare.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`)
  console.log(out)
}
