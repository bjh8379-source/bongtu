// 사이트를 dist/ 에 만든다.
//   node src/build.mjs                       가장 최근에 잰 주의 답으로
//   BONGTU_WEEK=2026-12-27 node src/build.mjs   받아 둔 그 주 답으로만 (API를 부르지 않는다)
// 답 원문은 .cache/ 에서 읽기만 하고 dist/ 에는 짧게 따온 문장만 나간다.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { CACHE, finishedWeeks, results } from './genrank.mjs'
import { loadLists, select } from './select.mjs'
import { readAnswer } from './firstname.mjs'
import { aiOf, AIS, cardsFor, questionUrl, records } from './model.mjs'
import { tidy } from './tidy.mjs'
import { letter } from './envelope.mjs'
import * as draw from './page/draw.mjs'
import { stampSvg, STAMPS } from './page/stamps.mjs'
import { absolute, NAME, shell } from './page/shell.mjs'
import { addDays, day, esc, kst, letters, nameSlug } from './page/words.mjs'
import { envelope, sendList } from './page/envelope.mjs'
import { homePage } from './page/home.mjs'
import { friendPage } from './page/friend.mjs'
import { questionPage } from './page/question.mjs'
import { namePage } from './page/names.mjs'
import { groupPage, rackPage } from './page/groups.mjs'
import { datePage, openedPage } from './page/opened.mjs'
import { howPage } from './page/how.mjs'
import { printPage } from './page/print.mjs'
import { lostPage } from './page/lost.mjs'

const root = new URL('../', import.meta.url).pathname
const RARE = JSON.parse(await readFile(new URL('../data/rare.json', import.meta.url), 'utf8')) // src/rare.mjs 가 세어 둔 수
const OLD_WEEKS = 8 // 카톡방에 남은 옛 봉투 주소가 끊기지 않게, 지난 주에만 있던 봉투도 이만큼 거슬러 만든다

/** 받아 둔 답만 읽는다. */
async function cached(dir, week, slugs) {
  const got = await Promise.all(slugs.map(async (s) => [s, await readFile(join(dir, week, `${s}.json`), 'utf8').then(JSON.parse, () => null)]))
  return new Map(got.filter(([, r]) => r))
}

/** 쓸 만큼 받아 둔 주, 최근 것부터. 받다가 끊긴 주는 뺀다. */
async function cachedWeeks(dir, slugs) {
  const weeks = (await readdir(dir).catch(() => [])).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort().reverse()
  const have = await Promise.all(weeks.map(async (w) => { const files = new Set(await readdir(join(dir, w))); return slugs.filter((s) => files.has(`${s}.json`)).length }))
  return weeks.filter((_, i) => have[i] && have[i] >= Math.max(...have) * 0.9)
}

/** 오늘보다 앞선 마지막 일요일. 그날 답까지는 나와 있어야 한다. */
export function lastSunday(now = Date.now()) {
  const today = kst(new Date(now).toISOString()).slice(0, 10)
  return addDays(today, -(new Date(today).getUTCDay() || 7))
}

/** 어느 주 답으로 만들지 고른다. API가 안 되면 받아 둔 것 가운데 가장 최근 주로 만든다. */
export async function pickWeek(slugs, cache = CACHE) {
  if (process.env.BONGTU_WEEK) return process.env.BONGTU_WEEK
  const [have] = await cachedWeeks(cache, slugs)
  if (have >= lastSunday() || !process.env.GENRANK_API_KEY) return have
  try {
    const [week] = await finishedWeeks()
    if (!(have >= week)) await results(week, slugs)
    return have >= week ? have : week
  } catch (e) {
    console.warn(`새 답을 받지 못했습니다: ${e.message}`)
    return have
  }
}

/** 한 이름이 어느 질문에서 먼저, 두 번째로, 가끔 나왔는지 모은다. */
function namesOf(chosen, cards, answers, week) {
  const tight = (s) => s.toLowerCase().replace(/\s/g, '')
  const bySlug = new Map(cards.map((c) => [c.slug, c]))
  return chosen.map((e) => {
    const mine = new Set([e.name, e.entity.name, ...e.accept].map(tight))
    const firsts = [...answers].flatMap(([slug, r]) => {
      if (slug === e.slug) return []
      const told = AIS.map((a) => r.responses.find((x) => x.model_id.startsWith(a.id) && x.status === 'ok')).filter(Boolean)
      const hits = told.map((x) => x.entities.some((y) => y.id === e.entity.id) && readAnswer(x, e, r.question.text).hit)
      return hits.some(Boolean) ? [{ slug, question: r.question.text, hits, open: bySlug.has(slug), url: questionUrl(slug) }] : []
    })
    const own = bySlug.get(e.slug)
    const others = cards.filter((c) => c !== own && !firsts.some((f) => f.slug === c.slug))
    return {
      name: e.name, url: own.nameUrl, week,
      firsts: [{ slug: e.slug, question: e.question, hits: own.said.map((s) => s.hit), open: true }, ...firsts.sort((a, b) => b.hits.filter(Boolean).length - a.hits.filter(Boolean).length)],
      second: others.filter((c) => c.runnerUp && mine.has(tight(c.runnerUp))),
      seldom: others.filter((c) => c.seldom.some((s) => mine.has(tight(s.name)))),
    }
  })
}

/** 화면에 적을 수. 손으로 적지 않고 그 주 답에서 센다. */
function countFacts(chosen, cards, answers, looked, rare) {
  const ais = cards.find((c) => c.said.length === AIS.length)?.said ?? cards[0].said
  const told = chosen.flatMap((e) => answers.get(e.slug).responses.filter((x) => x.status === 'ok'))
  // 답이 GenRank.com 을 참고한 자료로 달고 있는 것. 네이버의 두 기능은 한 집으로 센다.
  const citing = Map.groupBy(told.filter((x) => /genrank\.com/i.test(JSON.stringify(x.citations ?? []))), (x) => (x.model_id.includes('naver') ? '네이버' : ais.find((a) => a.key === aiOf(x.model_id).key)?.real ?? aiOf(x.model_id).call))
  const allSix = cards.filter((c) => c.said.length === AIS.length && c.said.every((s) => s.hit)).length
  const naver = cards.flatMap((c) => c.said.filter((s) => s.key.startsWith('naver')).map((s) => ({ ...s, c })))
  const cited = naver.filter((s) => s.cites)
  return { looked, made: chosen.length, allSix, rare, naver: { told: naver.length, cited: cited.length, look: [...new Set(cited.map((s) => s.c))] }, ais, told: told.length, citing: [...citing].map(([who, list]) => [who, list.length]).sort((a, b) => b[1] - a[1]) }
}

/** '달력에 적어 두기'. 월요일 아침마다 지난 일요일 답으로 뜯은 봉투가 올라온다. */
const calendar = (week) => {
  const at = (ymd, time) => `${ymd.replaceAll('-', '')}T${time}Z`
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bongtu//ko', 'BEGIN:VEVENT', 'UID:monday@bongtu', `DTSTAMP:${at(week, '000000')}`,
    `DTSTART:${at(addDays(week, 8), '010000')}`, 'DURATION:PT10M', 'RRULE:FREQ=WEEKLY', `SUMMARY:${NAME} 맞춰 보는 날`, `URL:${absolute('opened/')}`, `DESCRIPTION:${absolute('opened/')}`,
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')
}

/** 측정은 끝났는데 답이 하나도 오지 않은 주는 아직 뜯지 않은 것으로 본다. 봉투 속 이름은 남기지 않는다. */
function shelve({ opened, waiting }) {
  const empty = opened.filter((r) => !r.answers).map(({ opens, sealedAt, basedOn, rule, envelopes }) => ({ opens, sealedAt, basedOn, rule, envelopes: envelopes.map(({ no, slug, question, sha256 }) => ({ no, slug, question, sha256 })) }))
  return { opened: opened.filter((r) => r.answers), waiting: [...waiting, ...empty].sort((a, b) => b.opens.localeCompare(a.opens)) }
}

const drawings = () => [
  ...[1, 2, 3, 4, 5, 6].flatMap((i) => [[`edge${i}`, draw.tornEdge(i)], [`back${i}`, draw.backMask(i)]]),
  ...[1, 2, 3].flatMap((i) => [[`o${i}`, draw.ring(i)], [`x${i}`, draw.slash(i)], [`u${i}`, draw.under(i)]]),
  ['paper', draw.paper()], ['lining', draw.lining()], ['twine', draw.twine()],
  ...STAMPS.map((g) => [`stamp-${nameSlug(g)}`, stampSvg(g)]),
]

/** 사이트에 실을 쪽을 모두 만든다. 파일로 쓰지 않아 시험에서도 부른다. */
export async function makePages({ week, late = false, cache = CACHE, history }) {
  const lists = await loadLists()
  const slugs = [...lists.groupOf.keys()]
  const read = async (w) => {
    const answers = await cached(cache, w, slugs)
    const { chosen } = select(answers, lists)
    return { week: w, answers, chosen, cards: (await cardsFor(chosen, answers)).map((c) => tidy(c, answers.get(c.slug))) }
  }
  const now = await read(week)
  if (!now.cards.length) throw new Error(`${week} 답으로 만들 봉투가 없습니다`)
  const { cards } = now
  const here = new Set(cards.map((c) => c.slug))
  const old = []
  for (const w of (await cachedWeeks(cache, slugs)).filter((w) => w < week).slice(0, OLD_WEEKS)) {
    for (const card of (await read(w)).cards) if (!here.has(card.slug)) { here.add(card.slug); old.push({ card, week: w }) }
  }
  const { opened, waiting } = shelve(history ?? (await records()))
  const groups = Map.groupBy(cards, (c) => c.group)
  const names = new Set(cards.map((c) => c.name))
  const past = (slug) => opened.flatMap((r) => r.envelopes.filter((e) => e.slug === slug && e.said.length).map((e) => ({ opens: r.opens, name: e.name, hits: e.said.map((s) => s.hit) })))
  /** 봉투에 적어 줄 것: 같은 질문으로 봉해 둔 것을 뜯을 날, 그리고 이번 답이 나오기 전에 같은 이름으로 봉해 뒀던 결과 */
  const around = (card, w) => ({
    next: waiting.findLast((s) => s.opens > w && s.envelopes.some((e) => e.slug === card.slug))?.opens,
    past: past(card.slug).find((p) => p.opens === w && p.name === card.name),
  })
  /** 같은 상황에서 그다음에 꽂힌 세 통. 모자라면 다른 상황에서 채운다. */
  const beside = (card) => {
    const mine = groups.get(card.group) ?? []
    const i = mine.findIndex((c) => c.slug === card.slug) + 1
    return [...new Set([...mine.slice(i), ...mine.slice(0, i), ...cards])].filter((c) => c.slug !== card.slug).slice(0, 3)
  }

  const facts = countFacts(now.chosen, cards, now.answers, slugs.length, RARE)
  const front = cards.find((c) => c.first === c.said.length && c.mentions === c.trials) ?? cards[0]
  const pages = [
    homePage({ card: front, groups, week, opened, waiting, envelope, facts, ...around(front, week) }),
    ...[...cards.map((card) => ({ card, week })), ...old].flatMap(({ card, week: w }) => [
      friendPage({ card, week: w, envelope, ...around(card, w) }),
      questionPage({ card, week: w, beside: beside(card), history: past(card.slug), hasName: w === week && names.has(card.name), foldable: w === week, hasGroup: groups.has(card.group) }),
    ]),
    rackPage({ groups, week }),
    ...[...groups].map(([group, list]) => groupPage({ group, cards: list, groups, week })),
    ...namesOf(now.chosen, cards, now.answers, week).map(namePage),
    openedPage({ opened, waiting, week, made: here }),
    ...[...opened, ...waiting].map((r) => datePage(r, week, here)),
    howPage({ week, facts, opened, waiting }),
    printPage({ cards, week }),
    lostPage({ week }),
  ]
  const files = new Map(pages.map((p) => [p.path.endsWith('.html') ? p.path : `${p.path}index.html`, shell({ late, ...p })]))
  for (const [name, svg] of drawings()) files.set(`draw/${name}.svg`, svg)
  for (const r of opened) for (const e of r.envelopes) files.set(`opened/${r.opens}/${e.no}.txt`, letter(r.opens, e))
  for (const r of opened) files.set(`opened/${r.opens}.json`, JSON.stringify(r, null, 1))
  for (const s of waiting) files.set(`seals/${s.opens}.json`, JSON.stringify(s, null, 1))
  files.set('envelopes.json', sendList(cards))
  files.set('next.ics', calendar(week))
  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => !p.noindex).map((p) => `<url><loc>${esc(absolute(p.path))}</loc><lastmod>${p.changed ?? p.week}</lastmod></url>`).join('\n')}\n</urlset>\n`)
  files.set('site.webmanifest', JSON.stringify({ name: NAME, short_name: NAME, lang: 'ko', start_url: './', display: 'minimal-ui', background_color: '#ffffff', theme_color: '#ffffff', icons: [192, 512].map((n) => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })) }))
  files.set('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${absolute('sitemap.xml')}\n`)
  return { files, pages, cards: [...cards.map((card) => ({ card, week })), ...old], groups: [...groups].map(([g, list]) => [g, list.length]), waiting, week }
}

/** quick 이면 오래 걸리는 공유 그림과 글꼴 줄이기를 건너뛴다(시험용). */
export async function build({ out = join(root, 'dist'), quick = false, ...given } = {}) {
  const week = given.week ?? (await pickWeek([...(await loadLists()).groupOf.keys()], given.cache))
  if (!week) throw new Error('받아 둔 답이 없습니다. GENRANK_API_KEY 를 넣고 다시 만들어 주세요.')
  const made = await makePages({ late: week < lastSunday(), ...given, week })
  await rm(out, { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  await cp(join(root, 'site'), out, { recursive: true, filter: (f) => !/\.DS_Store$|\/icons$/.test(f) })
  await cp(join(root, 'site/icons'), out, { recursive: true }) // 아이콘은 브라우저가 찾는 맨 위에 둔다
  if (!quick) {
    const { ogImage } = await import('./og.mjs')
    await Promise.all([
      ...made.cards.flatMap(({ card, week: w }) => [
        [`og/b/${card.slug}.png`, { kind: 'sealed', question: card.question, group: card.group, week: w }],
        [`og/q/${card.slug}.png`, { kind: 'torn', question: card.question, name: card.name, group: card.group, week: w }],
      ]),
      ...made.groups.map(([group, n]) => [`og/c/${nameSlug(group)}.png`, { kind: 'home', title: `${group} 봉투 ${letters(n)}`, group, week }]),
      ...made.waiting.map((s) => [`og/opened/${s.opens}.png`, { kind: 'home', title: `${day(s.opens)} 답으로 뜯을 봉투 ${letters(s.envelopes.length)}`, lead: '이름은 안에 적어서 봉했어', foot: '답이 나오면 뜯어서 맞춰 볼게', week }]),
      ['og/home.png', { kind: 'home', week }],
      ['og/c.png', { kind: 'home', title: '무슨 얘기부터 꺼낼까', lead: `봉투 ${letters(made.groups.reduce((a, [, n]) => a + n, 0))} 중에 골라 봐`, foot: '이름은 안에 적어 놨어', week }],
      ['og/how.png', { kind: 'home', title: '이름을 어떻게 미리 알았냐면', lead: '봉투 속에 적은 이름', foot: 'AI 여섯 곳이 4주 동안 한 답을 셌어', week }],
      ['og/print.png', { kind: 'home', title: '오려서 접으면 진짜 봉투', lead: 'A4 한 장, 가위, 풀', foot: '마주 앉아서 건네는 봉투', week }],
      ['og/pile.png', { kind: 'pile', week }],
    ].map(async ([path, what]) => made.files.set(path, await ogImage(what))))
  }
  for (const [path, body] of made.files) {
    await mkdir(dirname(join(out, path)), { recursive: true })
    await writeFile(join(out, path), body)
  }
  if (!quick) {
    const { buildFonts } = await import('./fonts.mjs')
    await buildFonts(pathToFileURL(`${out}/`), made.cards.map((c) => c.card))
  }
  return made
}

// 파일 이름만 보면 checks/build.mjs 를 돌릴 때도 걸려서, 시험이 올릴 dist/ 를 새로 만들어 버린다.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { files, pages, week } = await build()
  console.log(`${week} 답으로 ${pages.length}쪽, 파일 ${files.size}개를 dist/ 에 만들었습니다.`)
}
