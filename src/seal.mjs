// 다음 측정이 시작되기 전에 봉투를 봉한다.
//   node src/seal.mjs 2027-01-03        → seals/2027-01-03.json (공개: 질문과 지문), seals/2027-01-03.sealed (잠근 원문)
// 한 번 봉한 날짜는 다시 봉하지 않는다.
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { finishedWeeks, results } from './genrank.mjs'
import { letter, lock, newSalt, sha256 } from './envelope.mjs'
import { loadLists, select } from './select.mjs'
import { RULE } from './pick.mjs'

const root = new URL('../', import.meta.url)
const day = (d) => d.toISOString().slice(0, 10)
const kst = (ms = Date.now()) => new Date(ms + 9 * 3600e3)
const nextSunday = () => { const d = kst(); d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7 || 7)); return day(d) }

const opens = process.argv[2] ?? nextSunday()
if (!/^\d{4}-\d\d-\d\d$/.test(opens)) throw new Error(`날짜가 이상합니다: ${opens}`)
if (day(kst()) >= opens) throw new Error(`${opens} 측정이 이미 시작됐을 수 있어 봉하지 않습니다. 봉투는 전날까지만 봉합니다.`)
const secret = process.env.SEAL_KEY
if (!secret) throw new Error('SEAL_KEY 가 없습니다 (.env.local 또는 저장소 비밀값)')
const pub = new URL(`seals/${opens}.json`, root)
if (await access(pub).then(() => true, () => false)) { console.log(`${opens} 봉투는 이미 봉해져 있습니다.`); process.exit(0) }

const week = process.env.BONGTU_WEEK ?? (await finishedWeeks()).find((w) => w < opens)
const lists = await loadLists()
const { chosen, left } = select(await results(week, [...lists.groupOf.keys()]), lists)
const from = day(new Date(Date.parse(week) - (RULE.weeks - 1) * 7 * 864e5))

const envelopes = chosen.map(({ reads, ...e }, i) => ({ no: i + 1, ...e, from, to: week, salt: newSalt() }))
const publicList = envelopes.map((e) => ({ no: e.no, slug: e.slug, question: e.question, sha256: sha256(letter(opens, e)) }))
const ruleFile = sha256(await readFile(new URL('firstname.mjs', import.meta.url), 'utf8'))

await mkdir(new URL('seals/', root), { recursive: true })
await writeFile(new URL(`seals/${opens}.sealed`, root), lock(JSON.stringify({ opens, envelopes }), secret))
await writeFile(pub, JSON.stringify({
  opens, sealedAt: new Date().toISOString(), basedOn: { from, to: week, source: 'GenRank.com' },
  rule: { id: RULE.id, 'src/firstname.mjs': ruleFile },
  all: sha256(publicList.map((e) => e.sha256).join('\n')), envelopes: publicList,
}, null, 1) + '\n')
console.log(`${opens} 에 열 봉투 ${envelopes.length}통을 봉했습니다. (근거 ${from} ~ ${week})`)
for (const l of left) console.log(`  뺌: ${l.question ?? l.slug} — ${l.why}`)
