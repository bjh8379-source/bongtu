// 친구가 받는 봉투(/b/). 뜯기 전에는 이름이 글로도 주소로도 보이면 안 된다.
import { hrefFrom } from './shell.mjs'

export function friendPage({ card, week, envelope, next, past }) {
  const path = `b/${card.slug}/`
  const { head, body } = envelope({ card, week, mode: 'friend', href: hrefFrom(path), next, past })
  return {
    path, week, head, body: `<main id="main">${body}</main>`, bare: true, noindex: true, og: `og/b/${card.slug}.png`,
    title: `봉투가 왔어요. ${card.question}`,
    desc: '겉에 적힌 말을 네 AI한테 그대로 물어봐. 맨 먼저 댈 이름을 안에 적어 놨어.',
  }
}
