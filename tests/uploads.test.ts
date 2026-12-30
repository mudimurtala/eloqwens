import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '../src/app/api/uploads/route'

const MAX = 25 * 1024 * 1024
const post = (body: unknown) =>
  POST(
    new Request('http://localhost:3000/api/uploads', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )

beforeEach(() => {
  vi.stubEnv('BUCKET_NAME', 'eloqwens-media-test')
  vi.stubEnv('BUCKET_REGION', 'eu-west-2')
  // Made-up values. Signing happens on this machine and never calls AWS.
  vi.stubEnv('AWS_ACCESS_KEY_ID', 'test')
  vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'test')
  vi.stubEnv('AWS_SESSION_TOKEN', '')
  vi.stubEnv('AWS_PROFILE', undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('POST /api/uploads', () => {
  it.each([
    ['video/webm', 'webm'],
    ['video/mp4', 'mp4'],
    ['audio/webm', 'webm'],
    ['audio/mp4', 'mp4'],
  ])('gives a link for %s', async (type, extension) => {
    const response = await post({ type, size: 1000 })
    const { url, key, headers } = await response.json()
    expect(response.status).toBe(201)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(key).toMatch(new RegExp(`^guests/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\\.${extension}$`))
    expect(new URL(url).pathname).toBe(`/${key}`)
    expect(headers).toEqual({ 'Content-Type': type, 'If-None-Match': '*' })
  })

  it('ignores the codec a phone adds to the type', async () => {
    const response = await post({ type: 'video/webm;codecs=vp9,opus', size: 1000 })
    expect(response.status).toBe(201)
    expect((await response.json()).headers['Content-Type']).toBe('video/webm')
  })

  it.each(['image/png', 'video/quicktime', 'text/html', 'video/webmx', '', undefined, 7])(
    'refuses the type %s',
    async (type) => {
      const response = await post({ type, size: 1000 })
      expect(response.status).toBe(415)
      expect(await response.json()).toEqual({ message: 'Please send a WebM or MP4 recording.' })
    },
  )

  it('allows exactly 25 MB and refuses one byte more', async () => {
    expect((await post({ type: 'video/mp4', size: MAX })).status).toBe(201)
    const response = await post({ type: 'video/mp4', size: MAX + 1 })
    expect(response.status).toBe(413)
    expect((await response.json()).message).toContain('25 MB')
  })

  it.each([0, -1, 1.5, '1000', null, undefined])('refuses the size %s', async (size) => {
    expect((await post({ type: 'video/mp4', size })).status).toBe(400)
  })

  it.each(['', 'not json', 'null', '[]'])('refuses the body %j', async (body) => {
    expect((await post(body)).status).toBe(415)
  })

  it('locks the type, size and single use into a 5 minute link', async () => {
    const { url } = await (await post({ type: 'audio/webm', size: 1000 })).json()
    const query = new URL(url).searchParams
    expect(query.get('X-Amz-Expires')).toBe('300')
    expect(query.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host;if-none-match')
    expect([...query.keys()].join()).not.toMatch(/checksum/i)
  })

  it('never uses a file name sent by the phone, and never repeats a key', async () => {
    const body = { type: 'video/mp4', size: 1000, key: 'attempts/mine.mp4', name: 'mine.mp4' }
    const first = await (await post(body)).json()
    const second = await (await post(body)).json()
    expect(first.key).toMatch(/^guests\//)
    expect(first.key).not.toContain('mine')
    expect(first.key).not.toBe(second.key)
  })

  it('answers plainly when the bucket is not connected', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('BUCKET_NAME', '')
    const response = await post({ type: 'video/mp4', size: 1000 })
    expect(response.status).toBe(500)
    expect((await response.json()).message).not.toContain('BUCKET')
    expect(log).toHaveBeenCalled()
  })
})
