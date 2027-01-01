// 상황마다 다른 우표. 옛날 우표처럼 가는 선만으로 음영을 넣는다.
import { engraved, line, plate, RED } from '../../site/envelope-ink.js'

const white = (d) => `<path d="${d}" fill="#fff"/>`
const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`
const box = (x, y, w, h, r = 0) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`

const PICTURES = {
  선물: () => engraved(box(22, 42, 40, 27), { from: 40, to: 64 }) + engraved(box(18, 33, 48, 10), { from: 44, to: 68 }) +
    white(box(38.5, 33, 7, 36)) + engraved('M42 33C34 31 25 28 27 21C29 15 39 20 42 33Z', { from: 26, to: 42, max: 0.7 }) + engraved('M42 33C50 31 59 28 57 21C55 15 45 20 42 33Z', { from: 44, to: 58, max: 0.9 }),
  여행: () => engraved('M34 30V22H50V30') + engraved(box(16, 29, 52, 39, 4), { from: 34, to: 70 }) +
    white(box(25, 29, 6, 39)) + white(box(53, 29, 6, 39)) + white(box(37, 41, 10, 7, 1)) + line('M42 44.5V48'),
  '볼 것': () => line('M42 30L30 15M42 30L55 13', 1.3) + engraved(box(16, 29, 52, 35, 4)) + engraved(box(21, 34, 33, 25, 5), { from: 26, to: 56, lean: -10 }) +
    line(`${circle(61, 39, 2.6)}${circle(61, 47, 2.6)}M58.5 54H63.5M58.5 57H63.5`) + line('M25 64L22 71M59 64L62 71', 1.6),
  '읽을 것': () => engraved('M42 30C34 23 22 23 13 26V63C22 60 34 60 42 67C50 60 62 60 71 63V26C62 23 50 23 42 30Z') +
    line('M42 30V67', 1.4) + line('M18 31.5C26 30 32 31 38 34.5M18 37C26 35.5 32 36.5 38 40M18 42.5C26 41 32 42 38 45.5M18 48C26 46.5 32 47.5 38 51M18 53.5C26 52 32 53 38 56.5', 0.9) +
    line('M66 31.5C58 30 52 31 46 34.5M66 37C58 35.5 52 36.5 46 40M66 42.5C58 41 52 42 46 45.5M66 48C58 46.5 52 47.5 46 51M66 53.5C58 52 52 53 46 56.5', 1.7),
  '들을 것': () => engraved(circle(39, 45, 26)) + line([23.5, 21.2, 18.9, 16.6, 14.3, 12].map((r) => circle(39, 45, r)).join(''), 0.8) +
    white(circle(39, 45, 8.5)) + line(circle(39, 45, 1.6), 1.3) + engraved('M66 14L69 17L63 47L55 57L52.5 55L60 45Z', { from: 56, to: 70 }),
  // 갓 쓴 사람
  사람: () => engraved('M12 78C13 64 24 59 34 57V50H50V57C60 59 71 64 72 78Z', { from: 36, to: 76 }) +
    engraved('M30 32V41C30 49 36 55 42 55C48 55 54 49 54 41V32Z', { from: 40, to: 56, max: 0.8 }) + line('M35 58L42 66L49 58M42 66V78', 1.2) +
    engraved('M32 31L34 14C38 12 46 12 50 14L52 31Z', { from: 30, to: 52, step: 1.5, max: 1.3 }) + engraved('M14 32C14 28.5 28 27 42 27C56 27 70 28.5 70 32C70 35.5 56 37 42 37C28 37 14 35.5 14 32Z', { from: 14, to: 70, step: 1.7, max: 1 }) +
    line('M31 36C32 52 38 60 42 62C46 60 52 52 53 36', 0.9),
  스포츠: () => engraved(circle(42, 43, 27), { from: 40, to: 70, lean: -4 }) + line('M42 16V70M15 43H69M23 24C33 33 33 53 23 62M61 24C51 33 51 53 61 62', 1.7),
  게임: () => engraved('M26 30H58C67 30 71 41 72 53C73 64 64 67 58 58L55 54H29L26 58C20 67 11 64 12 53C13 41 17 30 26 30Z', { from: 44, to: 74 }) +
    white(box(22, 36.5, 14, 14, 7)) + line('M29 39V48M24.5 43.5H33.5', 2.2) + white(circle(56, 39.5, 3.4) + circle(56, 47.5, 3.4)) + line(circle(56, 39.5, 2.4) + circle(56, 47.5, 2.4)),
  앱: () => engraved(box(26, 13, 32, 60, 5), { from: 46, to: 60, max: 0.9 }) + white(box(29.5, 20, 25, 44)) + line(box(29.5, 20, 25, 44), 0.9) +
    line([0, 1, 2, 3].flatMap((r) => [0, 1, 2].map((c) => box(32 + c * 7.3, 23.5 + r * 9.5, 5, 5, 1))).join(''), 1.2) + line('M39 68.5H45M40 16.5H44', 1.2),
  '말과 공부': () => engraved('M60 15L70 25L31 64L17 69L21 54Z') + line('M55 20L65 30M52 23L62 33', 1.2) + line('M25.5 50L35.5 60M28.8 53.3L60.8 21.3M32.2 56.7L64.2 24.7', 0.9) + line('M21 54L24.5 55.5L26 59.5L31 64', 1) + `<path d="M17 69L18.6 63.4L22.6 67.2Z" fill="${RED}"/>` + line('M36 71C44 68 50 73 58 70', 1.3),
  세상: () => engraved(circle(42, 40, 25), { from: 50, to: 68, step: 1.8, max: 0.8 }) + line('M42 15V65M17 40H67M20.5 27.5H63.5M20.5 52.5H63.5M42 15C26 27 26 53 42 65M42 15C58 27 58 53 42 65', 0.95) + line('M60 15C76 31 76 52 58 66M42 70V74M32 75H52', 1.5),
  동물: () => engraved('M33 72C22 72 21 60 26 50C29 44 29.5 40 28.5 34C27 27 27 20 27.5 14L35 20C38 19 42 19 45 20L52.5 14C53 20 53 27 51.5 34C51 40 53 44 56 50C60 58 59 72 48 72Z', { from: 38, to: 60 }) +
    line('M48 72C60 74 68 68 66 58C65 52 69 49 71 53', 3.2) + `<path d="M48 72C60 74 68 68 66 58C65 52 69 49 71 53" stroke="#fff" stroke-width="1.1"/>` + line('M40 48C38.5 56 39 64 40.5 72', 0.9),
  물건: () => `<path d="M25 41C20 12 62 12 57 41" stroke="#fff" stroke-width="6"/>` + line('M25 41C20 12 62 12 57 41M28 40C24 16.5 58 16.5 54 40') +
    engraved('M58 47L70 33.5L75 35.5L66 58Z') + engraved('M22 39H60C67 47 67 58 61 68H21C15 58 15 47 22 39Z', { from: 34, to: 66 }) +
    engraved('M26 39C28 32 54 32 56 39Z', { from: 40, to: 57 }) + engraved(circle(41, 30.5, 2.4)) + line('M18.5 61H63.8', 0.9),
  '가게와 서비스': () => engraved(box(18, 40, 48, 31)) + line('M24 47H42V63H24ZM48 71V47H60V71', 1.1) + line('M27 60L36 50M32 61L40 52M57 59V61', 0.9) +
    engraved('M19 20H65L72 40C72 46 62 46 62 40C62 46 52 46 52 40C52 46 42 46 42 40C42 46 32 46 32 40C32 46 22 46 22 40C22 46 12 46 12 40Z') +
    `<path d="M28.2 20H37.4L32 40C32 46 22 46 22 40ZM42 20H50L52 40C52 46 42 46 42 40ZM65 20L72 40C72 46 62 46 62 40L55.8 20Z" fill="${RED}"/>`,
}

/** 우표 그림. 상황 이름은 글꼴을 쓸 수 있게 HTML 로 얹는다. */
export const stampSvg = (group) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 88 107"><filter id="s" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy=".7" stdDeviation=".7" flood-opacity=".34"/></filter><clipPath id="w"><path d="M8 8H76V78H8Z"/></clipPath>` +
  `<g filter="url(#s)">${plate(`<g clip-path="url(#w)">${(PICTURES[group] ?? PICTURES['선물'])()}</g>`)}</g></svg>`
export const STAMPS = Object.keys(PICTURES)
