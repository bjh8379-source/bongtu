// 글꼴 줄이기. 한글 글꼴은 통째로 주면 2MB 가 넘으므로, 쪽에 실제로 쓰인 글자만 남긴 파일을 빌드 때마다 새로 만든다.
//
//   await buildFonts(dist, cards)   dist 에 쪽을 다 쓴 다음 마지막에 한 번 부른다
//     → dist/fonts/fonts.css 와 woff2 들. 글꼴 이름은 'Pen'(손글씨 400)과 'UI'(본문 400, 600)
//
// 파일마다 어떤 글자가 들었는지 unicode-range 로 적어서, 그 글자가 화면에 나올 때만 브라우저가 받는다.
//   pen, ui-400, ui-600   봉투 한 통에 나오는 글자. 봉투를 받은 사람은 이것만 받는다
//   …-more                다른 쪽에 나오는 글자와, 이름에 자주 쓰는 글자
//   pen-full              한글 전체. 보낸 사람 이름은 빌드할 때 알 수 없어서 둔다
// 봉투가 있는 쪽에는 그 봉투 겉에 적힌 글자만 담은 작은 손글씨 'Face' 를 <style> 로 박아, 느린 회선에서도 질문부터 읽힌다.
// 이름을 'Pen' 과 달리한 것은, 같으면 크롬이 큰 파일을 다 받을 때까지 글자를 감추기 때문이다.
import { pathToFileURL } from 'node:url'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import subsetFont from 'subset-font'
import { BETS, noteLines } from '../site/envelope-words.js'

const SOURCE = new URL('../site/fonts/', import.meta.url)
const HANGUL = Array.from({ length: 11172 }, (_, i) => String.fromCharCode(0xac00 + i)).join('')
const BASIC = ' \u00a0' + Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join('') + '·…—‘’“”'
/** 성과 이름, 부르는 말에 자주 쓰는 글자 */
const IN_NAMES = '가각간갈감강개거건검겸경계고곤골곰공과곽관광교구국군권귀규균근금기길김깅꼬꽃꿀나낙난날남납내냥너네노누뉴늘니님다단달담당대댕더덕도돈동두둥듀드득들등디딸땅라락란람랑래량러레려련렬령례로록론롱료루룡류륜률륭르른름릉리린림마막만말맘망매맹머먹멍메면명모목몽묘무문물미민밀바박반밤방배백버벌범베벼변별병보복본봄봉부북분불비빈빙빛빠뽀사산살삼상새색샘생서석선설섬섭성세셀소손솔송쇠수숙순술숨숭슬슴습승시식신실심싱쌍썸쏘씨아악안알암압앙애앤야약양어억언얼엄에엘여역연열염엽영예오옥온올옹와완왕요용우욱운울웅원월위유육윤율융은을음응의이익인일임잉잎자작잔장재쟁저전절점정제젤조족존종좌주준줄중쥬즈지직진질집짱쪼쭈차찬참창채천철첨청체초총최추축춘출충치칠콩쿠쿤크키킴타탁탄탐태터토톡톨통트티파판팔팡팬퍼편평포표푸풀풍프피필하학한할함항해행향허헌혁현혈협형혜호홍화환황회효후훈훤휘휴흑흔흠흥희히힘'

const set = (text) => new Set(text)
const only = (chars, keep) => [...chars].filter(keep).join('')
const isText = (c) => c >= ' ' && !/\p{Extended_Pictographic}/u.test(c)

/** 글자들을 U+AC00-AC05 처럼 이어 적는다. */
export function ranges(chars) {
  const codes = [...set(chars)].map((c) => c.codePointAt(0)).sort((a, b) => a - b)
  const out = []
  for (const c of codes) { const last = out.at(-1); if (last?.[1] === c - 1) last[1] = c; else out.push([c, c]) }
  const hex = (n) => n.toString(16).toUpperCase()
  return out.map(([a, b]) => `U+${hex(a)}${a === b ? '' : '-' + hex(b)}`).join(',')
}

/** HTML 에서 class 에 pen 이 들어간 자리의 글만 모은다. */
export const penText = (html) =>
  [...html.matchAll(/<(\w+)[^>]*class="[^"]*\bpen\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]*>/g, '')).join('')

/** 봉투에 나오는 글자(use)와 그 밖의 글자(more)로 나눈다. friends 는 친구가 받는 쪽들의 HTML */
export function split({ html, friends, script, cards }) {
  const words = BASIC + script.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
  const shared = friends.length ? only(set(friends[0]), (c) => friends.every((f) => f.includes(c))) : ''
  const tiers = (use, all) => { const has = set(use); return { use: only(has, isText), more: only(set(all), (c) => isText(c) && !has.has(c)) } }
  return {
    pen: tiers(words + cards.map((c) => c.question + c.name).join(''), IN_NAMES + penText(html) + cards.flatMap((c) => c.seldom.map((s) => s.name)).join('')),
    ui: tiers(words + shared, IN_NAMES + html + JSON.stringify(cards)),
  }
}

/** 뜯기 전 겉면에 나올 수 있는 말 가운데 HTML 에 pen 으로 적혀 있지 않은 것 */
const ON_FACE = ['여기부터 쭉 뜯어', '심심한김에', '아직뜯지마', '물어보고와', '이제뜯어봐', ...Object.keys(BETS).flatMap((bet) => noteLines(true, bet))].join('')

const face = (family, weight, file, range) =>
  `@font-face{font-family:${family};font-weight:${weight};font-display:${family === 'UI' ? 'swap' : 'block'};src:url(${file}) format("woff2");unicode-range:${range}}`

/** @param {string | URL} folder dist 폴더 */
export async function buildFonts(folder, cards) {
  const dist = folder instanceof URL ? folder : pathToFileURL(`${folder}/`)
  const files = (await readdir(dist, { recursive: true })).filter((f) => /\.(html|js|mjs)$/.test(f))
  const read = (like) => Promise.all(files.filter((f) => like.test(f)).map((f) => readFile(new URL(f.split('/').map(encodeURIComponent).join('/'), dist), 'utf8')))
  const pages = await read(/\.html$/)
  const text = split({ html: pages.join('\n'), friends: await read(/^b\/.*\.html$/), script: (await read(/js$/)).join('\n'), cards })

  const out = new URL('fonts/', dist)
  await mkdir(out, { recursive: true })
  // 글자가 두 파일에 걸치면 브라우저가 둘 다 받기도 해서, 전체 파일에는 나머지 글자만 적는다.
  const css = [face('Pen', 400, 'pen-full.woff2', ranges(only(HANGUL, (c) => !(text.pen.use + text.pen.more).includes(c))))]
  await copyFile(new URL('pen.woff2', SOURCE), new URL('pen-full.woff2', out))
  for (const [family, weight, source, { use, more }] of [['Pen', 400, 'pen', text.pen], ['UI', 400, 'ui-400', text.ui], ['UI', 600, 'ui-600', text.ui]]) {
    const whole = await readFile(new URL(`${source}.woff2`, SOURCE))
    for (const [name, chars] of [[`${source}-more`, more], [source, use]]) {
      if (!chars) continue
      await writeFile(new URL(`${name}.woff2`, out), await subsetFont(whole, chars, { targetFormat: 'woff2' }))
      css.push(face(family, weight, `${name}.woff2`, ranges(chars)))
    }
  }
  await writeFile(new URL('fonts.css', out), css.join('\n') + '\n')
  const pen = await readFile(new URL('pen.woff2', SOURCE))
  for (const f of files.filter((f) => /^(index|b\/.*)\.html$/.test(f))) {
    const html = await readFile(new URL(f, dist), 'utf8')
    const chars = [...set(penText(html.match(/<section class="bongtu[\s\S]*?<\/section>/)?.[0] ?? '') + ON_FACE)].join('')
    const small = await subsetFont(pen, chars, { targetFormat: 'woff2' })
    await writeFile(new URL(f, dist), html.replace('</head>', `<style>${face('Face', 400, `data:font/woff2;base64,${small.toString('base64')}`, ranges(chars))}</style>\n</head>`))
  }
  for (const f of ['OFL-pen.txt', 'OFL-ui.txt']) await copyFile(new URL(f, SOURCE), new URL(f, out))
}
