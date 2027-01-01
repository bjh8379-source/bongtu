// 화면에 적는 말. 숫자와 조사, 근거 문장은 봉투와 똑같이 적히도록 봉투 쪽 것을 같이 쓴다.
import { closed, josa, koreanDay, monthDay as day, proof, times as count } from '../../site/envelope-words.js'

export { count, day, josa, koreanDay, proof }
/** 봉투 세는 말. 열한 통, 104통 */
export const letters = (n) => (n > 99 ? `${n}통` : `${count(n)} 통`)

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ESC[c])

/** 조사만. 이름에 태그를 입힐 때 쓴다. */
export const tail = (word, withJong, without) => (closed(word) ? withJong : without)

export const fullDay = (ymd) => `${ymd.slice(0, 4)}년 ${day(ymd)}`
/** 자료의 시각은 세계 표준시라서 한국 날짜로 바꾼다. */
export const kst = (iso) => new Date(Date.parse(iso) + 9 * 3600e3).toISOString()
export const clock = (iso) => { const t = kst(iso); const min = Number(t.slice(14, 16)); return `${day(t.slice(0, 10))} ${Number(t.slice(11, 13))}시${min ? ` ${min}분` : ''}` }
export const addDays = (ymd, n) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10)

/** 질문 여러 개를 이어 적는다. 물음표가 없는 질문도 어디서 끝나는지 보이게 따옴표로 묶는다. */
export const quoted = (questions) => questions.map((q) => `‘${q}’`).join(', ')

/** 주소에 쓰는 이름. '하프라이프: 알릭스' → '하프라이프-알릭스' */
export const nameSlug = (name) => name.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
