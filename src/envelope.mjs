// 봉투 한 통을 글로 적고, 그 글의 지문(SHA-256)을 만든다.
// 지문은 측정 전에 공개하고 글은 측정 뒤에 공개한다. 글에 난수가 들어 있어 지문만 보고 이름을 맞혀 볼 수 없다.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

export const sha256 = (s) => createHash('sha256').update(s).digest('hex')
export const newSalt = () => randomBytes(16).toString('hex')

/** 누구나 `shasum -a 256` 으로 다시 재 볼 수 있게 한 줄에 하나씩 적는다. 줄 차례와 낱말을 바꾸면 안 된다. */
export function letter(opens, e) {
  return [
    `여는 날: ${opens}`,
    `질문: ${e.question}`,
    `이름: ${e.name}`,
    `맞은 것으로 볼 표기: ${e.accept.join(' | ')}`,
    `비슷하지만 다른 이름: ${(e.reject ?? []).join(' | ') || '없음'}`,
    `다른 답으로 치지 않을 이름: ${(e.ignore ?? []).join(' | ') || '없음'}`,
    `근거: ${e.from} ~ ${e.to}, 답 ${e.trials}개 중 ${e.mentions}개`,
    `난수: ${e.salt}`,
  ].join('\n')
}

const keyOf = (secret) => createHash('sha256').update('bongtu:' + secret).digest()

export function lock(text, secret) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', keyOf(secret), iv)
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64').replace(/(.{100})/g, '$1\n') + '\n'
}

export function unlock(b64, secret) {
  const b = Buffer.from(b64, 'base64')
  const d = createDecipheriv('aes-256-gcm', keyOf(secret), b.subarray(0, 12))
  d.setAuthTag(b.subarray(12, 28))
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')
}
