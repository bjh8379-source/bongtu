// 답에서 맨 먼저 나온 이름을 읽는다. 봉투가 맞았는지는 이 파일 하나로만 가린다.
//
// 규칙
//  1. 이름은 GenRank.com이 그 답에서 찾아 둔 이름(entities)만 센다.
//  2. 질문에 이미 들어 있는 낱말(예: "식물")은 이름으로 치지 않는다.
//     봉투에 미리 적어 둔 '같은 집 이름'(예: 핑계고가 올라오는 채널 뜬뜬)도 다른 이름으로 치지 않는다.
//  3. 봉투 속 이름이 답 본문에서 다른 어떤 이름보다 앞에 나오면 맞은 것이다.
//  4. GenRank.com이 더 앞에 둔 이름을 본문에서 찾지 못하면, 봉투에 불리하게 빗나간 것으로 센다.

// 줄표와 따옴표의 모양 차이는 무시한다. 글자 수가 바뀌지 않아야 자리를 그대로 쓸 수 있다.
const squash = (s) => s.normalize('NFC').toLowerCase().replace(/[\u2010-\u2015]/g, '-').replace(/[\u2018\u2019]/g, "'")
const tight = (s) => squash(s).replace(/\s/g, '')
const latin = (c) => c !== undefined && /[a-z0-9]/.test(c)

/** 본문에서 표기 하나가 처음 나오는 자리. 영문은 낱말 가운데서 걸리지 않게 한다. */
function indexOfName(text, name, blocked) {
  const n = squash(name).trim()
  if (!n) return -1
  for (let i = text.indexOf(n); i !== -1; i = text.indexOf(n, i + 1)) {
    if (latin(n[0]) && latin(text[i - 1])) continue
    if (latin(n.at(-1)) && latin(text[i + n.length])) continue
    if (blocked.some(([a, b]) => i >= a && i < b)) continue
    return i
  }
  return -1
}

function spans(text, names) {
  const out = []
  for (const raw of names) {
    const n = squash(raw)
    for (let i = text.indexOf(n); n && i !== -1; i = text.indexOf(n, i + 1)) out.push([i, i + n.length])
  }
  return out
}

export const spellingsOf = (name) => {
  const base = name.replace(/\s*[(（].*?[)）]\s*/g, ' ').trim()
  // 괄호 안은 영문 표기일 때만 이름으로 본다. "(유튜브 채널)", "(소설)" 같은 설명은 이름이 아니다.
  const inside = [...name.matchAll(/[(（](.*?)[)）]/g)].map((m) => m[1].trim()).filter((x) => /^[A-Za-z][A-Za-z0-9 .&'+-]+$/.test(x))
  return [...new Set([name, base, ...inside])].filter(Boolean)
}

/**
 * @param {{response_text: string, entities: {name: string, rank: number}[]}} answer
 * @param {{name: string, accept: string[], reject?: string[], ignore?: string[]}} card
 * @param {string} question
 * @returns {{hit: boolean, named: boolean, first: string|null, at: number}}
 */
export function readAnswer(answer, card, question) {
  // 강조 표시는 지우되 자리는 지킨다. 링크 주소 속 이름은 세지 않는다.
  const text = squash(answer.response_text || '').replace(/\]\(https?:[^)]*\)/g, (m) => ' '.repeat(m.length)).replace(/https?:\/\/\S+/g, (m) => ' '.repeat(m.length))
  const q = tight(question)
  const mine = new Set(card.accept.map(tight))
  const ignore = new Set((card.ignore ?? []).map(tight))
  const isMine = (name) => spellingsOf(name).some((s) => mine.has(tight(s)))
  const others = answer.entities.filter((e) => !isMine(e.name))

  // '일본어' 속의 '일본', '보석금전수' 속의 '금전수'처럼 더 긴 다른 이름의 일부는 세지 않는다.
  const longer = others.flatMap((e) => spellingsOf(e.name)).filter((n) => card.accept.some((a) => tight(n) !== tight(a) && tight(n).includes(tight(a))))
  const blocked = spans(text, [...(card.reject ?? []), ...longer])
  const at = Math.min(...card.accept.map((a) => indexOfName(text, a, blocked)).filter((i) => i >= 0), Infinity)
  const myRank = Math.min(...answer.entities.filter((e) => isMine(e.name)).map((e) => e.rank), Infinity)

  // 거꾸로 'Visual Studio Code' 속의 'Visual Studio'를 다른 이름으로 세지도 않는다.
  const own = spans(text, card.accept)
  let first = null
  let firstAt = Infinity
  let firstRank = Infinity
  let lost = null
  for (const e of others) {
    const ways = spellingsOf(e.name)
    if (ways.some((s) => ignore.has(tight(s)) || q.includes(tight(s)))) continue
    const i = Math.min(...ways.map((s) => indexOfName(text, s, own)).filter((x) => x >= 0), Infinity)
    if (i === Infinity) { if (e.rank < myRank && (!lost || e.rank < lost.rank)) lost = e; continue }
    if (i < firstAt) { first = e.name; firstAt = i; firstRank = e.rank }
  }
  const hit = at < firstAt && !lost
  return { hit, named: at !== Infinity, first: hit ? card.name : lost && lost.rank < firstRank ? lost.name : first, at: at === Infinity ? -1 : at }
}
