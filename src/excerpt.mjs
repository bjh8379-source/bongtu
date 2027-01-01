// 답 원문 전체를 옮기지 않고, 맨 먼저 나온 이름이 든 문장만 짧게 따온다.

const ROW = '\u0001' // 표의 한 줄이었다는 표시

/** 마크다운과 각주를 지운 한 줄 글. */
export function plain(md) {
  return md
    .replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\[\s*\d+(?:\s*,\s*\d+)*\s*\]/g, '')
    .replace(/^[ \t]*\|?[ \t:|-]+\|?[ \t]*$/gm, '')
    .replace(/^[ \t]*(?:#{1,6}|[-*+]|\d+[.)]|>)[ \t]+/gm, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/\*(?=\S)|(?<=\S)\*/g, '')
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row) => ROW + row.split('|').map((x) => x.trim()).filter(Boolean).join(' / '))
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([,.)])/g, '$1')
}

/**
 * 이름이 처음 나오는 문장 하나를 앞뒤로 잘라 돌려준다.
 * 이름이 표 안에서 처음 나오면 table 만 참으로 하고 이름만 준다.
 * @returns {{before: string, name: string, after: string, table: boolean} | null}
 */
export function excerpt(md, ways, max = 110) {
  const text = plain(md)
  const low = text.toLowerCase()
  let at = -1
  let len = 0
  for (const w of ways) {
    const i = low.indexOf(w.toLowerCase())
    if (i !== -1 && (at === -1 || i < at || (i === at && w.length > len))) { at = i; len = w.length }
  }
  if (at === -1) return null
  const stop = /[\n。]|(?<![A-Z])[.!?](?=\s)/g
  let start = 0
  let end = text.length
  for (const m of text.matchAll(stop)) {
    if (m.index < at) start = m.index + 1
    else if (m.index >= at + len) { end = m.index + (m[0] === '\n' ? 0 : 1); break }
  }
  if (text.slice(start, at).includes(ROW)) return { before: '', name: text.slice(at, at + len), after: '', table: true }
  let before = text.slice(start, at).replace(/^[\s—–·:,'"‘’“”-]+/, '')
  let after = text.slice(at + len, end).trimEnd()
  const room = max - len
  if (before.length > room * 0.55) { const cut = before.slice(-Math.round(room * 0.55)); before = '… ' + cut.slice(cut.indexOf(' ') + 1) }
  if (before.length + after.length > room) { const cut = after.slice(0, Math.max(20, room - before.length)); after = cut.slice(0, Math.max(cut.lastIndexOf(' '), 10)) + ' …' }
  return { before, name: text.slice(at, at + len), after, table: false }
}
