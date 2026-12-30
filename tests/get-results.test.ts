import { afterEach, describe, expect, it, vi } from 'vitest'
import { getResults } from '../src/lib/get-results'

const options = () => ({ signal: new AbortController().signal, every: 1, giveUpAfter: 200 })
const started = () => Response.json({ id: 'one' }, { status: 202 })
const working = () => Response.json({ status: 'working' })

afterEach(() => vi.unstubAllGlobals())

describe('waiting for results', () => {
  it('keeps asking until the results are ready, through a dropped connection', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(started())
      .mockResolvedValueOnce(working())
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(Response.json({ status: 'done', transcript: 'Hello.', measurements: { words: 1 } }))
    vi.stubGlobal('fetch', fetch)
    expect(await getResults('guests/one.webm', options())).toEqual({ transcript: 'Hello.', measurements: { words: 1 } })
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/transcripts', ...Array(3).fill('/api/transcripts/one')])
  })

  it.each(['failed', 'missing'])('stops with a plain message when the job is %s', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(started()).mockResolvedValueOnce(Response.json({ status })))
    await expect(getResults('key', options())).rejects.toThrow('Please check your connection and try again.')
  })

  it('gives up after a while', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/api/transcripts' ? started() : working())))
    await expect(getResults('key', { ...options(), giveUpAfter: 20 })).rejects.toThrow('try again')
  })

  it('passes on the message from our server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ message: 'Please record again.' }, { status: 404 })))
    await expect(getResults('key', options())).rejects.toThrow('Please record again.')
  })

  it('stops asking when the page is left', async () => {
    const controller = new AbortController()
    const fetch = vi.fn().mockResolvedValueOnce(started())
    vi.stubGlobal('fetch', fetch)
    const waiting = getResults('key', { signal: controller.signal, every: 60_000 })
    setTimeout(() => controller.abort(), 5)
    await expect(waiting).rejects.toThrow()
    expect(fetch.mock.calls.length).toBeLessThanOrEqual(2)
  })
})
