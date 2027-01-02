// 봉투에 적는 말. 화면을 건드리지 않아서 node --test 로 그대로 시험한다.

const nb = '\u00a0' // 줄이 바뀌면 안 되는 자리
const ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉']
const TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']
/** 24 → 스물네, 20 → 스무 (뒤에 '번'이 온다) */
export const times = (n) => (n === 20 ? '스무' : n > 99 ? String(n) : TENS[Math.floor(n / 10)] + ONES[n % 10])

/** 마지막 소리에 받침이 있는지. 영문 약자와 숫자는 읽는 소리로 본다(SWOT 분석, MBTI, VS). */
export function closed(word) {
  const last = word.replace(/[^가-힣A-Za-z0-9]+$/, '').at(-1) ?? ''
  const code = last.charCodeAt(0) - 0xac00
  if (code >= 0 && code < 11172) return code % 28 > 0
  if (/[0-9]/.test(last)) return '013678'.includes(last)
  return /[LMNRlmn]/.test(last)
}
/** josa('민수', '이', '가') → 민수가 */
export const josa = (word, withEnd, without) => word + (closed(word) ? withEnd : without)

/** 주소에 적힌 이름에서 글자만 남긴다. 화면에는 늘 textContent 로만 넣는다. */
export const cleanName = (s) => (s ?? '').normalize('NFC').replace(/[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8).trim()

export const monthDay = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${m}월 ${d}일` }
/** 측정 시각은 세계시로 적혀 있다. 한국 날짜로 바꾼다. */
export const koreanDay = (at) => monthDay(new Date(Date.parse(at) + 9 * 3600e3).toISOString().slice(0, 10))

export const proof = ({ trials, mentions }, week) =>
  `GenRank.com이 ${monthDay(week)}까지 4주 동안 AI 여섯 곳에 ${times(trials)}${nb}번 물었고, ${times(trials)}${nb}번 ` +
  (mentions === trials ? '다 이 이름이 나왔어요.' : `중 ${times(mentions)}${nb}번 이 이름이 나왔어요.`)

/** 거는 것. 안 걸면 인정을 받는다. choices 는 빗나갔을 때 이긴 사람이 동그라미 치는 것. */
export const BETS = {
  coffee: { label: '커피', stamp: '커피 한 잔', thing: '커피', saved: '커피값 굳었다.', coupon: '커피 한 잔', slip: '커피 주문표', ask: '마실 것', choices: ['아메리카노', '라떼', '제일 비싼 거'] },
  lunch: { label: '점심', stamp: '점심 한 끼', thing: '점심', saved: '점심값 굳었다.', coupon: '점심 한 끼', slip: '점심 주문표', ask: '먹을 것', choices: ['국밥', '돈가스', '제일 비싼 거'] },
  ice: { label: '아이스크림', stamp: '아이스크림', thing: '아이스크림', saved: '아이스크림값 굳었다.', coupon: '아이스크림 하나', slip: '아이스크림 주문표', ask: '먹을 것', choices: ['막대', '콘', '제일 비싼 거'] },
  none: { label: '안 걸기', stamp: '뻔한 봉투', thing: '', saved: '뻔하다니까.', coupon: '인정한다.', slip: '인정서', ask: '들을 말', choices: ['네가 이겼어', '내가 졌어', '잘났어 정말'] },
}
export const betOf = (id) => (Object.hasOwn(BETS, id) ? id : 'none')

/** 봉투 겉에 친구가 적은 말. 보낸 사람이 없으면 뻔한 봉투가 보낸 것이라 아무것도 걸지 않는다. */
export function noteLines(sent, bet) {
  const first = ['AI가 댈 이름,', '안에 미리 적어 놨어.']
  if (!sent) return [...first, '물어보고 나서 뜯어 봐.']
  return [...first, bet === 'none' ? '틀리면 깨끗이 인정할게.' : `틀리면 ${josa(BETS[bet].thing, '은', '는')} 내가 살게.`]
}

/** 추신을 빼는 상황: 사람과 세상일에는 '드물게 나온 이름'을 권하지 않는다. */
export const NO_POSTSCRIPT = ['사람', '세상', '말과 공부']
export const postscript = (name, group) =>
  group === '선물'
    ? `추신. 다들 ${josa(name, '을', '를')} 고를 테니 안 겹칠 이름도 적어 둘게.`
    : `추신. AI마다 ${josa(name, '을', '를')} 대길래 드물게 나온 이름도 적어 둘게.`

/** 숨긴 자료. 비밀이 아니라 스포일러 막기라서 slug 로 가볍게 섞기만 한다. */
const mix = (bytes, slug) => { const key = new TextEncoder().encode(slug); return bytes.map((b, i) => b ^ key[i % key.length]) }
export const hide = (data, slug) => btoa(String.fromCharCode(...mix(new TextEncoder().encode(JSON.stringify(data)), slug)))
export const reveal = (text, slug) => JSON.parse(new TextDecoder().decode(mix(Uint8Array.from(atob(text.trim()), (c) => c.charCodeAt(0)), slug)))
