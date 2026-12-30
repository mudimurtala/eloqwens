import { afterEach, describe, expect, it, vi } from 'vitest'
import { SendError, sendRecording } from '../src/lib/send-recording'

const recording = new Blob(['hello'], { type: 'video/webm;codecs=vp8,opus' })
const options = { onProgress: () => {}, signal: new AbortController().signal }
const linkNumber = (n: number) => Response.json({ url: `https://bucket.test/${n}`, key: `guests/${n}.webm`, headers: {} }, { status: 201 })

afterEach(() => vi.unstubAllGlobals())

describe('sending a recording', () => {
  it('sends the same recording with a new link after a failure', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(linkNumber(1)).mockResolvedValueOnce(linkNumber(2))
    vi.stubGlobal('fetch', fetch)
    const upload = vi.fn().mockRejectedValueOnce(new SendError('No connection')).mockResolvedValueOnce(undefined)

    await expect(sendRecording(recording, options, upload)).rejects.toThrow('No connection')
    expect(await sendRecording(recording, options, upload)).toBe('guests/2.webm')

    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ type: recording.type, size: 5 })
    expect(upload.mock.calls.map(([link, blob]) => [link.url, blob])).toEqual([
      ['https://bucket.test/1', recording],
      ['https://bucket.test/2', recording],
    ])
  })

  it('passes on the message from our server and uploads nothing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ message: 'Too big.' }, { status: 413 })))
    const upload = vi.fn()
    await expect(sendRecording(recording, options, upload)).rejects.toThrow('Too big.')
    expect(upload).not.toHaveBeenCalled()
  })

  it('has a plain message when there is no connection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(sendRecording(recording, options, vi.fn())).rejects.toThrow('Please check your connection')
  })
})
