// 모든 쪽의 바깥 틀: 머리글, 바닥글, 검색과 공유에 쓰는 정보.
import { day, esc } from './words.mjs'

export const ORIGIN = (process.env.SITE_ORIGIN ?? 'https://bjh8379-source.github.io/bongtu/').replace(/\/*$/, '/')
export const REPO = 'https://github.com/bjh8379-source/bongtu'
export const NAME = '뻔한 봉투'

/** 그 쪽에서 사이트 안 다른 파일로 가는 상대 주소. 404 만은 어느 깊이에서 뜰지 몰라 절대 주소를 쓴다. */
export const hrefFrom = (path) => {
  const up = path === '404.html' ? new URL(ORIGIN).pathname : '../'.repeat(path.split('/').length - 1) || './'
  return (to) => (to === '' ? up : up === './' ? to : up + to).replace(/[^\x21-\x7e]+/g, encodeURIComponent)
}
export const absolute = (path) => new URL(path.split('/').map(encodeURIComponent).join('/'), ORIGIN).href

const NAV = [['c/', '고르기'], ['opened/', '뜯은 봉투'], ['how/', '어떻게 알아요?']]

// 검색 도구에 사이트 주인임을 알리는 값. 저장소 변수로 넣으면 첫 화면에만 적는다.
const verify = () => [['google-site-verification', process.env.GOOGLE_VERIFY], ['naver-site-verification', process.env.NAVER_VERIFY]]
  .filter(([, v]) => v).map(([name, v]) => `<meta name="${name}" content="${esc(v)}">\n`).join('')

/**
 * @param {{title: string, desc: string, path: string, og?: string, head?: string, body: string, noindex?: boolean,
 *          bare?: boolean, data?: object, week?: string, late?: boolean}} page
 *   path 는 사이트 뿌리에서 본 주소('q/abc/'), og 는 그림 파일 주소, bare 면 봉투가 화면을 다 쓰므로 머리글을 뺀다.
 */
export function shell({ title, desc, path, og = 'og/home.png', head = '', body, noindex = false, bare = false, data, week, late = false }) {
  const href = hrefFrom(path)
  const url = absolute(path)
  const full = title.includes(NAME) ? title : `${title} | ${NAME}`
  const here = (to) => (path.startsWith(to) ? ' aria-current="page"' : '')
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex,follow">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${absolute(og)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
${path ? '' : verify()}<link rel="icon" href="${href('favicon.ico')}" sizes="32x32">
<link rel="icon" href="${href('favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${href('apple-touch-icon.png')}">
<link rel="manifest" href="${href('site.webmanifest')}">
<link rel="stylesheet" href="${href('fonts/fonts.css')}">
<link rel="stylesheet" href="${href('page.css')}">
${bare ? '' : `<script type="module" src="${href('page.js')}"></script>\n`}${head}${data ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [data].flat() }).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body${path ? '' : ' class="home"'}>
${bare ? '' : `<a class="skip" href="#main">본문으로</a>
<header class="top">
<a class="logo" href="${href('')}" aria-label="${NAME} 첫 화면"><i>뻔</i><i>한</i><i>봉</i><i>투</i></a>
<nav aria-label="메뉴">${NAV.map(([to, text]) => `<a href="${href(to)}"${here(to)}>${text}</a>`).join('')}</nav>
</header>
`}${body}
<footer class="bottom">
<p>출처: <a href="https://www.genrank.com/ko-kr" rel="noopener">GenRank.com</a>${week ? `. ${day(week)}에 나온 답이에요.` : ''}${late ? ' 그 뒤에 나온 답은 아직 받지 못했어요.' : ''}</p>
<p><a href="${href('')}">첫 화면</a> <a href="${href('c/')}">봉투 고르기</a> <a href="${href('opened/')}">뜯은 봉투</a> <a href="${href('how/')}">어떻게 알아요?</a> <a href="${REPO}" rel="noopener">코드</a></p>
</footer>
</body>
</html>
`
}

/** 검색 결과에 보이는 길 안내 */
export const crumbs = (...steps) => ({
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absolute(path) })),
})
