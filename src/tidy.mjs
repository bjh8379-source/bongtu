// 답에서 나온 이름을 화면에 적기 좋게 다듬는다. 봉투를 고르거나 봉하거나 채점할 때는 쓰지 않는다.
import { readFileSync } from 'node:fs'
import { tally } from './pick.mjs'
import { aiOf } from './model.mjs'

const tight = (s) => s.toLowerCase().replace(/\s/g, '')
const { names } = JSON.parse(readFileSync(new URL('../data/spellings.json', import.meta.url), 'utf8'))

/** 봉투에 든 적이 없어 data/spellings.json 에 없는 이름을 한글로. 같은 이름의 다른 표기는 오른쪽이 같다. */
const SPOKEN = {
  'Korean Air': '대한항공', 'Samsung Electronics': '삼성전자', Samsung: '삼성', POSTECH: '포스텍', Victor: '빅터', Kawai: '가와이', Ergobaby: '에르고베이비', Oa: '오아',
  Roland: '롤랜드', Bösendorfer: '뵈젠도르퍼', 'C.Bechstein': '벡슈타인', Babolat: '바볼랏', Panasonic: '파나소닉', 'Panasonic Doltz': '파나소닉', Parklon: '파크론', Daiichi: '다이이치',
  Skechers: '스케쳐스', Osulloc: '오설록', Gaggenau: '가게나우', 가겐나우: '가게나우', 'Cuckoo Electronics': '쿠쿠', 쿠쿠홈시스: '쿠쿠', 'Dongkook Pharm Dentrix electric toothbrush': '동국제약 덴트릭스',
  'Google Gemini': '제미나이', 'Microsoft Edge': '엣지', OneDrive: '원드라이브', JavaScript: '자바스크립트', DeepL: '딥엘', 'Adobe Illustrator': '일러스트레이터', 'Autodesk Maya': '마야',
  Wavve: '웨이브', Discord: '디스코드', YouTube: '유튜브', Reddit: '레딧', Waze: '웨이즈', 'Uber Eats': '우버이츠', 'Coupang Marketplace': '쿠팡', 'Gaode Map': '고덕지도', Amap: '고덕지도',
  '네이버 MYBOX': '네이버 마이박스', 'Subway Korea': '지하철 종결자', 'TOZ Study Cafe': '토즈', 큐이디: 'QED', '피커스 클라이밍': '피커스', 리디: '리디셀렉트', 한샘몰: '한샘', 평창수: '강원평창수', 알집: '알집매트',
  '오뚜기 열라면': '열라면', '바이오 하자드 빌리지': '바이오하자드 빌리지 VR', '구스타프 말러': '말러', '삼프로TV_경제의 신과 함께': '삼프로TV', 'Planet Money': '플래닛 머니',
  'Counter-Strike 2': '카운터 스트라이크 2', 'Path of Exile 2': '패스 오브 엑자일 2', 'Diablo IV': '디아블로 4',
  'Real Madrid': '레알 마드리드', 'Lionel Messi': '리오넬 메시', '엘론 머스크': '일론 머스크', IShowSpeed: '아이쇼스피드', Shakira: '샤키라', Beyoncé: '비욘세', Madonna: '마돈나', Juanes: '후아네스', 'Luis Fonsi': '루이스 폰시',
  'Whitney Houston': '휘트니 휴스턴', 'Stevie Wonder': '스티비 원더', 'The Rolling Stones': '롤링 스톤스', Eagles: '이글스', Metallica: '메탈리카', 'Maroon 5': '마룬 5', Rain: '가수 비',
  'Big Bang': '빅뱅', BLACKPINK: '블랙핑크', aespa: '에스파', KATSEYE: '캣츠아이', ENHYPEN: '엔하이픈', ATEEZ: '에이티즈',
}
/** 드물게 나온 이름에서 뺄 것: 여러 나무를 아우르는 말, 수입차를 물었을 때 나온 국산차 */
const NOT_ANSWERS = ['고무나무', '현대자동차', '기아', '제네시스']

/** 사람들이 부르는 대로. 설명으로 붙은 괄호도 뗀다. 'Korean Air' → '대한항공', '빈 (Vienna)' → '빈' */
export function spoken(name) {
  if (!name) return name
  const base = name.replace(/\s*[(（][^)）]*[)）]\s*$/, '')
  return SPOKEN[base] ?? names.find((n) => n.accept.some((a) => tight(a) === tight(base)))?.show ?? base
}

const words = (name) => ` ${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
/** '벤츠'와 '메르세데스-벤츠'처럼 같은 이름이 나뉘어 세어졌으면 드물게 나온 것이 아니다. */
const counted = (rare, all) => all.filter((t) => spoken(t.name) === spoken(rare.name)).length > 1 || all.some((t) => t.mentions > rare.times && words(t.name).includes(words(rare.name)))

/** 글머리표에서 이름만 빠진 채로 온 답. 그 뒤에 나온 이름을 맨 먼저 댄 이름이라고 적을 수 없다. */
const nameless = (text, quote) => {
  const gap = text.search(/^\s*[-*•]\s*:/m)
  return gap >= 0 && !(quote && text.indexOf(quote.name) < gap)
}

export function tidy(card, result) {
  const all = tally(result)
  const textOf = (s) => result.responses.find((x) => x.status === 'ok' && aiOf(x.model_id).key === s.key).response_text
  return {
    ...card, runnerUp: spoken(card.runnerUp),
    said: card.said.map((s) => (s.hit ? s : nameless(textOf(s), s.quote) ? { ...s, first: null, quote: null } : { ...s, first: spoken(s.first) })),
    seldom: card.seldom.filter((s) => !NOT_ANSWERS.includes(s.name) && !counted(s, all)).map((s) => ({ ...s, name: spoken(s.name) })),
  }
}
