// 없는 주소(404). 되돌아온 봉투로 보여 준다.
import { boxes } from './parts.mjs'
import { hrefFrom } from './shell.mjs'

export function lostPage({ week }) {
  const path = '404.html'
  const href = hrefFrom(path)
  return {
    path, week, noindex: true, title: '되돌아온 봉투', desc: '주소에 맞는 봉투가 없어요.',
    body: `<main id="main" class="page">
<div class="returned"><span class="pen">이 주소로 보냈는데…</span>${boxes('어디갔지')}
<p class="label"><b>되돌려 보냄</b><span>이사 감</span><span>문 닫힘</span><span class="ticked">없는 주소</span></p></div>
<h1>이 주소에는 봉투가 없어요</h1>
<p>주소가 잘렸거나, 그 질문에 AI들 답이 갈리기 시작해서 봉투에서 뺐을 수 있어요.</p>
<p class="more"><a href="${href('c/')}">봉투 고르기</a> <a href="${href('')}">첫 화면</a></p>
</main>`,
  }
}
