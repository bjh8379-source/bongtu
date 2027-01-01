// 어떤 질문을 봉투로 만들지 고른다. 이름은 사람이 적지 않고 API 응답에서 나온다.

export const RULE = {
  id: 'first-name-1',
  weeks: 4,
  named: 21 / 24, // 네 주 답의 이만큼에 나오고
  meanRank: 1.3, // 평균 자리가 이보다 앞이고
  firstLastWeek: 5, // 마지막 주에는 여섯 곳 중 다섯 곳 넘게 맨 먼저 댄 이름만
}

const round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d

/** 한 질문의 네 주 답을 이름별로 모은다. 많이 나온 차례로 돌려준다. */
export function tally(result) {
  const names = new Map(result.entities.map((e) => [e.id, e]))
  for (const r of result.responses) for (const e of r.entities) if (!names.has(e.id)) names.set(e.id, e)
  const by = new Map()
  for (const c of result.cells_4w?.cells ?? []) {
    const t = by.get(c.entity_id) ?? { id: c.entity_id, name: names.get(c.entity_id)?.name ?? null, slug: names.get(c.entity_id)?.slug ?? null, trials: 0, mentions: 0, sum: 0, models: new Set() }
    t.trials += c.trials
    t.mentions += c.mentions
    t.sum += (c.mean_rank ?? 0) * c.mentions
    t.models.add(c.model_id)
    by.set(c.entity_id, t)
  }
  return [...by.values()]
    .filter((t) => t.name)
    .map((t) => ({ id: t.id, name: t.name, slug: t.slug, trials: t.trials, mentions: t.mentions, models: t.models.size, meanRank: t.mentions ? round(t.sum / t.mentions) : null }))
    .sort((a, b) => b.mentions - a.mentions || (a.meanRank ?? 99) - (b.meanRank ?? 99))
}

/** 네 주 기록만 보고 고른 이름. 기준에 못 미치면 null. 마지막 주 본문 확인은 seal 에서 한다. */
export function candidate(result) {
  if (result.question.status !== 'active') return null
  const ok = result.responses.filter((r) => r.status === 'ok')
  const [top, next] = tally(result)
  if (!top || ok.length < 6 || top.trials < RULE.weeks * 6) return null
  if (top.mentions / top.trials < RULE.named || top.meanRank > RULE.meanRank) return null
  return { ...top, runnerUp: next?.name ?? null }
}
