export const MAX_SECONDS = 60
export const MIN_SECONDS = 5

// 60 seconds at these rates is about 8 MB.
export const VIDEO_BITS_PER_SECOND = 1_000_000
export const AUDIO_BITS_PER_SECOND = 64_000

const formats = {
  video: ['video/webm', 'video/mp4'],
  audio: ['audio/webm', 'audio/mp4'],
}

export function pickFormat(camera: boolean, isSupported: (type: string) => boolean) {
  return formats[camera ? 'video' : 'audio'].find(isSupported)
}

export function secondsLeft(elapsedMs: number) {
  return Math.min(MAX_SECONDS, Math.max(0, Math.ceil(MAX_SECONDS - elapsedMs / 1000)))
}

export function isLongEnough(elapsedMs: number) {
  return elapsedMs >= MIN_SECONDS * 1000
}

export function formatSize(bytes: number) {
  const kilobytes = bytes / 1024
  if (kilobytes < 1000) return `${Math.max(1, Math.round(kilobytes))} KB`
  return `${(kilobytes / 1024).toFixed(1)} MB`
}

export function isApple(userAgent: string) {
  return /iPhone|iPad|iPod/.test(userAgent)
}

// Apps such as WhatsApp can open links in their own small browser, where the camera may not work.
// They do not all give their name, so this also looks for the usual signs of a browser inside an app.
export function isInsideApp(userAgent: string) {
  if (/WhatsApp/i.test(userAgent)) return true
  if (/Android/.test(userAgent)) return /; wv\)/.test(userAgent)
  return isApple(userAgent) && !/Safari\//.test(userAgent)
}

export type Problem = 'denied' | 'no-camera' | 'no-microphone' | 'busy' | 'unsupported'

export function problemFrom(error: unknown, camera: boolean): Problem {
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return camera ? 'no-camera' : 'no-microphone'
  return 'busy'
}
