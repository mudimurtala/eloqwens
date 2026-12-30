import { describe, expect, it } from 'vitest'
import { formatSize, isInsideApp, isLongEnough, pickFormat, problemFrom, secondsLeft } from '../src/lib/recording'

const only = (...types: string[]) => (type: string) => types.includes(type)

describe('format choice', () => {
  it.each([
    ['WebM video first', true, only('video/webm', 'video/mp4'), 'video/webm'],
    ['MP4 video when WebM is missing', true, only('video/mp4', 'audio/mp4'), 'video/mp4'],
    ['WebM audio first', false, only('audio/webm', 'audio/mp4'), 'audio/webm'],
    ['MP4 audio when WebM is missing', false, only('video/mp4', 'audio/mp4'), 'audio/mp4'],
    ['nothing when nothing works', true, only(), undefined],
  ])('picks %s', (_name, camera, isSupported, expected) => {
    expect(pickFormat(camera, isSupported)).toBe(expected)
  })
})

describe('timer limits', () => {
  it.each([[0, 60], [1, 60], [1000, 59], [59_001, 1], [60_000, 0], [60_100, 0]])(
    'after %i ms shows %i seconds left',
    (elapsed, left) => expect(secondsLeft(elapsed)).toBe(left),
  )

  it('needs at least 5 seconds', () => {
    expect(isLongEnough(4999)).toBe(false)
    expect(isLongEnough(5000)).toBe(true)
  })
})

describe('size display', () => {
  it.each([
    [1, '1 KB'],
    [480 * 1024, '480 KB'],
    [1000 * 1024, '1.0 MB'],
    [7.98 * 1024 * 1024, '8.0 MB'],
  ])('shows %i bytes as %s', (bytes, text) => expect(formatSize(bytes)).toBe(text))
})

describe('browsers inside other apps', () => {
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8'
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
  it.each([
    ['Chrome on Android', `${android}) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36`, false],
    ['an Android app', `${android}; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36`, true],
    ['WhatsApp by name', `${android}) WhatsApp/2.25`, true],
    ['Safari on iPhone', `${iphone} Version/18.5 Mobile/15E148 Safari/604.1`, false],
    ['Chrome on iPhone', `${iphone} CriOS/140.0 Mobile/15E148 Safari/604.1`, false],
    ['an iPhone app', `${iphone} Mobile/15E148`, true],
    ['the server, which does not know yet', '', false],
  ])('checks %s', (_name, userAgent, expected) => expect(isInsideApp(userAgent)).toBe(expected))
})

describe('camera problems', () => {
  it.each([
    ['NotAllowedError', true, 'denied'],
    ['NotFoundError', true, 'no-camera'],
    ['NotFoundError', false, 'no-microphone'],
    ['NotReadableError', true, 'busy'],
  ])('%s with camera %s is %s', (name, camera, problem) => {
    expect(problemFrom(Object.assign(new Error(), { name }), camera)).toBe(problem)
  })
})
