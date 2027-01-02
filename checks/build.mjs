// 사이트 시험. npm ci 로 받는 꾸러미가 있어야 돈다. 봉인 작업(seal.yml)은 꾸러미 없이 test/ 만 돌리므로 여기에 따로 둔다.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { reveal } from '../site/envelope-words.js'
import { build, lastSunday, makePages, pickWeek } from '../src/build.mjs'
import { sha256 } from '../src/envelope.mjs'
import { plain } from '../src/excerpt.mjs'
import { CACHE } from '../src/genrank.mjs'
import { ORIGIN } from '../src/page/shell.mjs'
import { loadLists, select } from '../src/select.mjs'
import { madeUpRecord, madeUpWeek } from './lib/madeup.mjs'

const WEEK = '2026-12-27'
const LIMIT = 130 // 따온 문장은 110자 안쪽이다. 이보다 길게 원문과 같으면 옮겨 실은 것이다.
const json = async (f) => JSON.parse(await readFile(f, 'utf8'))
const answersIn = async (dir, slugs) => new Map((await Promise.all(slugs.map(async (s) => [s, await json(join(dir, `${s}.json`)).catch(() => null)]))).filter(([, r]) => r))
const unescape = (s) => s.replace(/&(amp|lt|gt|quot);/g, (_, c) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[c])
const textOf = (html) => unescape(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ')

const work = await mkdtemp(join(tmpdir(), 'bongtu-'))
test.after(() => rm(work, { recursive: true, force: true }))

// 지어낸 두 주: 지난주에는 박물관 봉투가 있었고, 이번 주에는 답이 갈려 빠졌다.
const cache = join(work, 'cache')
const slugs = await madeUpWeek(cache, '2026-12-20')
await madeUpWeek(cache, WEEK, ['museums-world-ko'])
const lists = await loadLists()
const { chosen } = select(await answersIn(join(cache, WEEK), slugs), lists)
const record = madeUpRecord(chosen, WEEK)
const waiting = [{ opens: '2027-01-03', sealedAt: '2027-01-02T11:00:00Z', envelopes: chosen.map((e, i) => ({ no: i + 1, slug: e.slug, question: e.question, sha256: 'ab'.repeat(32) })) }]
await build({ out: join(work, 'dist'), cache, week: WEEK, quick: true, history: { opened: [record], waiting } })

/** 올릴 폴더 하나를 살핀다. 지어낸 자료로 만든 것과 실제로 올릴 것에 똑같이 쓴다. */
async function look(dir) {
  const names = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map((f) => relative(dir, join(f.parentPath, f.name)).normalize('NFC'))
  const files = new Map(await Promise.all(names.map(async (n) => [n, /\.(html|css|js|json|txt|xml|svg|ics|webmanifest)$/.test(n) ? await readFile(join(dir, n), 'utf8') : null])))
  return { files, pages: [...files].filter(([n]) => n.endsWith('.html')) }
}

function checkSources({ pages }) {
  for (const [n, html] of pages) assert.ok(textOf(html).includes('출처: GenRank.com'), `${n} 에 출처가 없습니다`)
}

/** 빠르게 만든 것에는 공유 그림과 줄인 글꼴이 없으므로 넘어간다. */
function checkLinks({ files, pages }, quick) {
  const base = new URL(ORIGIN).pathname
  const skip = (to) => quick && (to.startsWith('og/') || to === 'fonts/fonts.css')
  const broken = []
  const check = (from, raw) => {
    const link = unescape(raw)
    if (/^(mailto:|data:)/.test(link) || (/^https?:/.test(link) && !link.startsWith(ORIGIN))) return
    const url = new URL(link, new URL(from.split('/').map(encodeURIComponent).join('/'), ORIGIN))
    if (!url.pathname.startsWith(base)) return broken.push(`${from} → ${link}`)
    let to = decodeURIComponent(url.pathname.slice(base.length))
    if (to === '' || to.endsWith('/')) to += 'index.html'
    if (skip(to)) return
    const id = decodeURIComponent(url.hash.slice(1))
    if (!files.has(to) || (id && id !== 'send' && !to.startsWith('print/') && !files.get(to)?.includes(`id="${id}"`))) broken.push(`${from} → ${link}`)
  }
  for (const [n, html] of pages) for (const m of html.matchAll(/\s(?:href|src|data-list|data-opened|data-ics)="([^"]*)"|property="og:(?:image|url)" content="([^"]*)"/g)) check(n, m[1] ?? m[2])
  for (const [n, css] of files) if (n.endsWith('.css')) for (const m of css.matchAll(/url\((['"]?)([^)]+?)\1\)/g)) check(n, m[2])
  for (const m of files.get('sitemap.xml').matchAll(/<loc>([^<]+)</g)) check('sitemap.xml', m[1])
  assert.deepEqual([...new Set(broken)], [])
}

/** 뜯기 전에 이름을 알 수 있는 곳이 한 군데라도 있으면 안 된다. */
function checkSealed({ pages }, known) {
  let seen = 0
  for (const [n, html] of pages) {
    const slug = html.match(/<section class="bongtu[^>]*data-slug="([^"]+)"/)?.[1]
    if (!slug) continue
    seen++
    const inside = reveal(html.match(/id="inside">([^<]+)</)[1], slug)
    const outside = unescape(html.replace(/<style>.*?<\/style>/gs, '')).toLowerCase() // 박아 둔 글꼴에는 아무 글자나 나온다
    for (const name of new Set([inside.name, ...(known.get(slug) ?? [])])) {
      for (const way of [name, encodeURIComponent(name), Buffer.from(name).toString('base64').replace(/=+$/, '').slice(0, -1)]) assert.ok(!outside.includes(way.toLowerCase()), `${n} 에 이름이 비칩니다: ${name}`)
    }
    if (n.startsWith('b/')) assert.ok(!outside.includes('genrank.com/ko-kr/q/') && !outside.includes('genrank.com/ko-kr/e/'), `${n} 에 답 페이지 링크가 있습니다`)
  }
  assert.ok(seen > 1 && /data-slug=/.test(pages.find(([n]) => n === 'index.html')[1]))
}

function checkRaw({ files }, answers) {
  const squash = (s) => s.replace(/\s+/g, ' ')
  const shared = [], own = new Map()
  for (const [n, body] of files) {
    if (body == null || /\.(css|js|svg)$/.test(n)) continue
    let text = n.endsWith('.html') ? textOf(body) + squash(unescape(body)) : squash(body)
    const slug = n.match(/^[bq]\/(.+)\/index\.html$/)?.[1]
    if (n.startsWith('b/')) text += JSON.stringify(reveal(body.match(/id="inside">([^<]+)</)[1], slug))
    if (slug) own.set(slug, (own.get(slug) ?? '') + text)
    else shared.push(text)
  }
  const rest = shared.join('\n')
  for (const [slug, r] of answers) for (const x of r.responses) for (const body of [squash(x.response_text ?? ''), squash(plain(x.response_text ?? ''))]) {
    for (let i = 0; i + LIMIT <= body.length; i += LIMIT) {
      const piece = body.slice(i, i + LIMIT)
      assert.ok(!rest.includes(piece) && !own.get(slug)?.includes(piece), `${slug} 의 ${x.model_id} 답이 길게 실렸습니다`)
    }
  }
}

async function checkKeys({ files }) {
  const local = (await readFile(new URL('../.env.local', import.meta.url), 'utf8').catch(() => '')).split('\n').map((l) => l.split('=').slice(1).join('=').trim().replace(/^['"]|['"]$/g, ''))
  const keys = [...local, process.env.GENRANK_API_KEY, process.env.SEAL_KEY].filter((k) => k?.length >= 8)
  for (const [n, body] of files) {
    assert.ok(!/(^|\/)\.|\.sealed$|\.env/.test(n), `올리면 안 되는 파일: ${n}`)
    assert.ok(!keys.some((k) => body?.includes(k)), `${n} 에 열쇠가 들어 있습니다`) // 열쇠 값은 찍지 않는다
  }
}

const made = await look(join(work, 'dist'))
const page = (path) => made.files.get(path)

test('모든 쪽에 출처가 적혀 있다', () => checkSources(made))
test('사이트 안 링크는 모두 이어진다', () => checkLinks(made, true))
test('친구가 받는 봉투에서도, 뜯은 봉투가 쌓인 첫 화면에서도 이름이 비치지 않는다', () => checkSealed(made, new Map(chosen.map((e) => [e.slug, e.accept]))))
test('답 원문은 따온 문장보다 길게 나가지 않는다', async () => checkRaw(made, await answersIn(join(cache, WEEK), slugs)))
test('열쇠와 잠근 봉투는 나가지 않는다', () => checkKeys(made))

test('뜯은 봉투 쪽은 제목과 설명이 저마다 다르고, 답이 처음부터 글로 있다', () => {
  const qs = made.pages.filter(([n]) => n.startsWith('q/'))
  for (const re of [/<title>([^<]+)</, /name="description" content="([^"]+)"/, /rel="canonical" href="([^"]+)"/]) assert.equal(new Set(qs.map(([, h]) => h.match(re)[1])).size, qs.length)
  const html = page('q/plants-best-general-2/index.html')
  assert.match(textOf(html), /금전수.*스물네 번 다 이 이름이 나왔어요/)
  const data = JSON.parse(html.match(/ld\+json">([\s\S]+?)<\/script>/)[1])
  assert.equal(data['@graph'].find((x) => x['@type'] === 'Question').answerCount, 6)
})
test('뜯은 기록은 맞은 것과 빗나간 것을 모두 같은 모양으로 쌓는다', () => {
  const html = page('opened/index.html')
  assert.equal(html.match(/class="torn /g).length, record.envelopes.length)
  assert.equal(html.match(/<i class="[ox]\d"/g).length, record.answers)
  assert.equal(html.match(/<i class="x\d"/g).length, record.answers - record.hits)
  assert.ok(record.hits < record.answers)
})
test('뜯은 봉투의 글은 지문과 맞는다', () => {
  for (const e of record.envelopes) assert.equal(sha256(page(`opened/${WEEK}/${e.no}.txt`)), e.sha256)
})
test('지난주에만 있던 봉투도 주소가 살아 있고, 고르는 곳에서는 빠진다', () => {
  assert.match(page('q/museums-world-ko/index.html'), /12월 20일까지/)
  assert.ok(page('b/museums-world-ko/index.html'))
  assert.ok(!page('c/index.html').includes('museums-world-ko'))
})
test('뜯은 것도 봉한 것도 없어도 사이트가 만들어진다', async () => {
  for (const history of [{ opened: [], waiting }, { opened: [], waiting: [] }]) {
    const { files } = await makePages({ week: WEEK, cache, history })
    assert.match(files.get('opened/index.html'), history.waiting.length ? /1월 3일/ : /봉해 둔 봉투가 없어요/)
  }
})
test('답이 하나도 오지 않은 주는 뜯지 않은 것으로 두고, 질문 하나만 빠졌으면 그렇다고 적는다', async () => {
  const silent = { ...record, answers: 0, hits: 0, firstAnswerAt: null, envelopes: record.envelopes.map((e) => ({ ...e, said: [] })) }
  const none = (await makePages({ week: WEEK, cache, history: { opened: [silent], waiting: [] } })).files
  assert.match(textOf(none.get('opened/index.html')), /12월 27일에 댈 이름을 적어서 .* 봉했어요/)
  assert.ok(![...none.keys()].some((n) => n.endsWith('.txt') && n.startsWith('opened/')))
  assert.ok(!none.get(`seals/${WEEK}.json`).includes(record.envelopes[0].salt))
  const [first, ...rest] = record.envelopes
  const some = (await makePages({ week: WEEK, cache, history: { opened: [{ ...record, envelopes: [{ ...first, said: [] }, ...rest] }], waiting: [] } })).files
  assert.match(textOf(some.get(`opened/${WEEK}/index.html`)), /답이 없었어요/)
})
test('이름 쪽 설명에 적은 수는 표시한 수와 같다', () => {
  const count = ['', '한', '두', '세', '네', '다섯']
  const names = made.pages.filter(([n]) => n.startsWith('n/'))
  assert.ok(names.length > 1)
  for (const [n, html] of names) {
    const marks = html.match(/class="marks"[\s\S]*?<\/span>/)[0].match(/<i class="[ox]\d"/g)
    const hits = marks.filter((m) => m.includes('"o')).length
    const desc = html.match(/name="description" content="([^"]+)"/)[1]
    assert.match(desc, hits === marks.length ? /여섯 곳이 다 / : new RegExp(`여섯 곳 중 ${count[hits]} 곳이 `), n)
  }
})
test('봉투에는 다음에 뜯을 날과 이미 뜯은 결과가 적히고, 첫 화면 자료에는 이름이 없다', () => {
  const html = page('b/plants-best-general-2/index.html')
  const mine = record.envelopes.find((e) => e.slug === 'plants-best-general-2')
  assert.match(html, /data-next="2027-01-03"/)
  assert.ok(html.includes(`data-past="${mine.said.filter((s) => s.hit).length}/${mine.said.length}"`))
  assert.doesNotMatch(page('b/museums-world-ko/index.html'), /data-(next|past)=/) // 이번에 봉하지도 뜯지도 않은 질문
  const later = page('index.html').match(/id="later">(.*?)<\/script>/)[1]
  const { opened, next, q } = JSON.parse(later)
  assert.deepEqual([opened, next, Object.keys(q).length], [WEEK, '2027-01-03', chosen.length])
  assert.deepEqual(q['plants-best-general-2'], [mine.question, mine.said.filter((s) => s.hit).length, mine.said.length, 1])
  for (const e of chosen) assert.ok(!later.includes(e.name), e.name)
})
test('달력 파일은 다음 일요일 답이 나온 월요일 아침부터 매주 알린다', () => {
  const ics = page('next.ics')
  assert.match(ics, /DTSTART:20270104T010000Z\r\n/) // 한국 시각 오전 10시
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75))
})
test('빗나간 답은 봉투 속 이름보다 먼저 나왔다고만 적는다', () => {
  const missed = record.envelopes.find((e) => e.said.some((s) => !s.hit && s.first))
  const told = textOf(page(`opened/${WEEK}/index.html`))
  assert.match(told, /답에는 ‘[^’]+’[이가] 먼저 나왔어요/)
  assert.ok(!textOf(page(`q/${missed.slug}/index.html`)).includes('다른 이름부터 댔어요'))
})
test('사이트맵의 날짜는 봉하거나 뜯은 날을 따른다', () => {
  const dates = Object.fromEntries([...page('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)</g)].map(([, url, d]) => [url.slice(ORIGIN.length), d]))
  assert.equal(dates['opened/2027-01-03/'], '2027-01-02') // 한국 시각 1월 2일 밤 8시에 봉함
  assert.equal(dates[''], '2027-01-02')
  assert.equal(dates['q/plants-best-general-2/'], WEEK)
})
test('첫 화면에 적은 드문 질문의 수는 세어 둔 파일과 같다', async () => {
  const rare = await json(new URL('../data/rare.json', import.meta.url))
  assert.ok(rare.all < rare.answered && rare.answered <= rare.received)
  for (const path of ['index.html', 'how/index.html']) assert.ok(textOf(page(path)).includes(`${rare.answered.toLocaleString('en')}개`) && textOf(page(path)).includes(`${rare.all}개였어요`), path)
})
test('GenRank.com을 참고한 답에는 그렇게 적는다', () => {
  assert.equal(page('q/plants-best-general-2/index.html').match(/GenRank\.com을 달아 둔 답/g).length, 2) // 지어낸 답에서는 네이버 두 곳
})
test('이 파일을 돌려도 올릴 dist/ 는 그대로다', async () => {
  const at = () => stat(new URL('../dist/index.html', import.meta.url)).then((s) => s.ino, () => null)
  const before = await at()
  await promisify(execFile)(process.execPath, ['--input-type=module', '-e', `process.argv[1] = '/x/checks/build.mjs'; await import(${JSON.stringify(new URL('../src/build.mjs', import.meta.url).href)})`], { env: { ...process.env, BONGTU_WEEK: WEEK } })
  assert.equal(await at(), before)
})
test('새 답을 못 받으면 받아 둔 주로 만들고, 그 사실을 적는다', async (t) => {
  const { GENRANK_API_KEY: key, BONGTU_WEEK: week } = process.env
  delete process.env.BONGTU_WEEK
  process.env.GENRANK_API_KEY = 'test'
  t.mock.method(globalThis, 'fetch', async () => new Response('고장', { status: 401 }))
  t.mock.method(console, 'warn', () => {})
  assert.equal(await pickWeek(slugs, cache), WEEK)
  for (const [k, v] of Object.entries({ GENRANK_API_KEY: key, BONGTU_WEEK: week })) if (v === undefined) delete process.env[k]; else process.env[k] = v
  const { files } = await makePages({ week: WEEK, late: true, cache, history: { opened: [], waiting } })
  assert.match(textOf(files.get('index.html')), /12월 27일에 나온 답이에요. 그 뒤에 나온 답은 아직 받지 못했어요/)
})
test('월요일 새벽에는 어제, 일요일에는 지난주 답을 찾는다', () => {
  assert.equal(lastSunday(Date.parse('2027-01-03T19:20:00Z')), '2027-01-03')
  assert.equal(lastSunday(Date.parse('2027-01-03T03:00:00Z')), '2026-12-27')
  assert.equal(lastSunday(Date.parse('2027-01-02T03:00:00Z')), '2026-12-27')
})

// 실제로 올릴 폴더. 배포할 때와, 손으로 만들어 둔 dist/ 를 살필 때 쓴다.
const real = process.env.BONGTU_DIST
test('올릴 폴더도 같은 눈으로 살핀다', { skip: !real && 'BONGTU_DIST 를 주면 살핍니다' }, async () => {
  const dist = await look(resolve(new URL('..', import.meta.url).pathname, real))
  const all = [...lists.groupOf.keys()]
  const weeks = (await readdir(CACHE)).filter((w) => /^\d{4}/.test(w)).sort()
  const known = new Map()
  for (const w of weeks) {
    const answers = await answersIn(join(CACHE, w), all)
    for (const e of select(answers, lists).chosen) known.set(e.slug, [e.name])
    checkRaw(dist, answers)
  }
  checkSources(dist)
  checkLinks(dist, false)
  checkSealed(dist, known)
  await checkKeys(dist)
})
