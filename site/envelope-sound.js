// 종이 찢는 소리. 잡음을 잘게 잘라 만든다. 작게 내고, 손이 멎으면 바로 멎는다.

const VOLUME = 0.3
const KEY = 'bongtu-mute'
const store = (v) => { try { return v === undefined ? localStorage[KEY] : (localStorage[KEY] = v) } catch { return undefined } }

let ctx, out, noise, bed, bedTone, sleeper
let muted = store() === '1'
const between = (a, b) => a + Math.random() * (b - a)

/** 소리 장치를 만들기만 한다. 수백 ms 걸리기도 해서, 손이 쉬는 동안 미리 부른다. */
function prepare() {
  const Audio = window.AudioContext ?? window.webkitAudioContext
  if (!muted && Audio) ctx ??= new Audio()
}
/** 손짓이 있을 때와 종이가 찢기는 동안 부른다. 오래 멈췄다가 이어서 뜯으면 다시 깨운다. 브라우저가 아직 소리를 허락하지 않았으면 아무것도 하지 않는다. */
function wake() {
  if (muted || navigator.userActivation?.hasBeenActive === false) return
  prepare()
  if (!ctx) return
  if (!out) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0, low = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; low = low * 0.72 + w * 0.28; d[i] = w * 0.5 + low * 0.9 }
    out = ctx.createGain()
    out.gain.value = VOLUME
    out.connect(ctx.destination)
    // 찢는 동안 밑에 깔리는 소리. bed() 가 부를 때만 열렸다가 저절로 닫힌다.
    const src = ctx.createBufferSource()
    src.buffer = noise
    src.loop = true
    const high = ctx.createBiquadFilter()
    high.type = 'highpass'
    high.frequency.value = 900
    bedTone = ctx.createBiquadFilter()
    bedTone.type = 'lowpass'
    bed = ctx.createGain()
    bed.gain.value = 0
    src.connect(high).connect(bedTone).connect(bed).connect(out)
    src.start()
  }
  if (ctx.state !== 'running') ctx.resume()
  rest()
}
/** 마지막 소리에서 2.4초 뒤에 소리 장치를 멈춘다. */
function rest() {
  clearTimeout(sleeper)
  sleeper = setTimeout(() => ctx?.suspend(), 2400)
}
const ready = () => !muted && ctx?.state === 'running'

/** 섬유 한 가닥이 끊기는 소리 */
function grain(loud, freq, len, delay = 0) {
  if (!ready()) return
  const t = ctx.currentTime + delay + Math.random() * 0.012
  const src = ctx.createBufferSource()
  src.buffer = noise
  src.playbackRate.value = between(0.7, 1.4)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = freq
  band.Q.value = 0.8
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(loud, t + 0.0012)
  gain.gain.exponentialRampToValueAtTime(0.0008, t + len)
  src.connect(band).connect(gain).connect(out)
  src.start(t, Math.random() * 0.9, len + 0.02)
}

export const sound = {
  prepare,
  wake,
  get muted() { return muted },
  toggle() {
    muted = !muted
    store(muted ? '1' : '0')
    if (muted) ctx?.suspend(); else wake()
    return muted
  },
  /** 찢는 빠르기(px/ms)에 맞춰 바탕 소리를 연다. 다시 부르지 않으면 0.1초 뒤 닫힌다. */
  bed(speed) {
    if (!ready() || speed < 0.02) return
    const t = ctx.currentTime
    bed.gain.cancelScheduledValues(t)
    bed.gain.setTargetAtTime(Math.min(0.2, speed * 0.11), t, 0.018)
    bed.gain.setTargetAtTime(0, t + 0.1, 0.025)
    bedTone.frequency.setTargetAtTime(2200 + Math.min(speed, 3) * 2400, t, 0.03)
  },
  rip(px, speed) {
    const v = Math.min(speed, 2)
    const n = Math.min(6, 1 + Math.floor(px / 3.2))
    for (let i = 0; i < n; i++) grain(between(0.16, 0.5) * (0.55 + v * 0.35), between(1700, 5200) + v * 900, between(0.007, 0.026))
  },
  /** 띠가 다 떨어질 때 */
  snap() {
    if (!ready()) return
    bed.gain.cancelScheduledValues(ctx.currentTime)
    bed.gain.setTargetAtTime(0, ctx.currentTime, 0.015)
    grain(0.7, 480, 0.06)
    for (let i = 0; i < 5; i++) grain(0.4 - i * 0.06, between(1800, 4200), 0.02, i * 0.014)
  },
  /** 쿠폰의 구멍 하나 */
  tick() { grain(0.5, between(2600, 3800), 0.012); grain(0.25, 900, 0.018) },
  /** 색연필. 획 길이(초)만큼 사각거린다. */
  scratch(len) { if (!muted && out) ctx.resume().then(() => { for (let t = 0; t < len; t += 0.028) grain(between(0.05, 0.13), between(2600, 4000), 0.03, t) }) },
}

export const buzz = (ms) => { if (navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(ms) } catch {} }
document.addEventListener('visibilitychange', () => { if (document.hidden) ctx?.suspend() })
