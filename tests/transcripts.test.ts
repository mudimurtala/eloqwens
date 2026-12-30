import { S3Client } from '@aws-sdk/client-s3'
import { TranscribeClient } from '@aws-sdk/client-transcribe'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../src/app/api/transcripts/[id]/route'
import { POST } from '../src/app/api/transcripts/route'

const id = '0c078dc8-2c62-48a4-a35b-212dd3ae2bab'
const name = `eloqwens-${id}`
const key = `guests/${id}.webm`
const hours = (n: number) => new Date(Date.now() - n * 60 * 60 * 1000)

type Sent = { type: string; input: Record<string, unknown> }
type Answer = unknown | ((input: Record<string, unknown>) => unknown)
let sent: Sent[]
let answers: Record<string, Answer>

const failure = (errorName: string, httpStatusCode = 400) =>
  Object.assign(new Error(errorName), { name: errorName, $metadata: { httpStatusCode } })
const inputs = (type: string) => sent.filter((command) => command.type === type).map((command) => command.input)

const post = (body: unknown) =>
  POST(new Request('http://localhost/api/transcripts', { method: 'POST', body: JSON.stringify(body) }))
const get = (jobId: string) => GET(new Request('http://localhost'), { params: Promise.resolve({ id: jobId }) })

beforeEach(() => {
  vi.stubEnv('BUCKET_NAME', 'eloqwens-media-test')
  vi.stubEnv('BUCKET_REGION', 'eu-west-2')
  sent = []
  answers = {}
  // Nothing here calls AWS.
  const send = async (command: { constructor: { name: string }; input: object }) => {
    const type = command.constructor.name.replace('Command', '')
    const input = command.input as Record<string, unknown>
    sent.push({ type, input })
    const answer = answers[type]
    const value = typeof answer === 'function' ? answer(input) : answer
    if (value instanceof Error) throw value
    return value ?? {}
  }
  vi.spyOn(S3Client.prototype, 'send').mockImplementation(send as never)
  vi.spyOn(TranscribeClient.prototype, 'send').mockImplementation(send as never)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('POST /api/transcripts', () => {
  it('starts a tagged British English job on the saved file, with managed output', async () => {
    const response = await post({ key })
    expect(response.status).toBe(202)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ id })
    expect(inputs('StartTranscriptionJob')).toEqual([
      {
        TranscriptionJobName: name,
        LanguageCode: 'en-GB',
        MediaFormat: 'webm',
        Media: { MediaFileUri: `s3://eloqwens-media-test/${key}` },
        Tags: [{ Key: 'Project', Value: 'eloqwens' }],
      },
    ])
  })

  it('reads MP4 files from iPhones too', async () => {
    await post({ key: `guests/${id}.mp4` })
    expect(inputs('StartTranscriptionJob')[0].MediaFormat).toBe('mp4')
  })

  it.each([
    undefined, 7, '', 'guests/mine.webm', `attempts/${id}.webm`, `guests/${id}.mov`, `guests/../${id}.webm`, `x/${key}`, `${key}\n`,
  ])('refuses the key %j without calling AWS', async (bad) => {
    expect((await post({ key: bad })).status).toBe(400)
    expect(sent).toEqual([])
  })

  it.each([403, 404])('says so when the file never arrived (%i)', async (status) => {
    answers.HeadObject = failure('NotFound', status)
    expect((await post({ key })).status).toBe(404)
    expect(inputs('StartTranscriptionJob')).toEqual([])
  })

  it('does not start a second job for the same recording', async () => {
    answers.StartTranscriptionJob = failure('ConflictException')
    answers.GetTranscriptionJob = { TranscriptionJob: { TranscriptionJobStatus: 'IN_PROGRESS' } }
    expect((await post({ key })).status).toBe(202)
    expect(inputs('DeleteTranscriptionJob')).toEqual([])
    expect(inputs('StartTranscriptionJob')).toHaveLength(1)
  })

  it('replaces a job that failed', async () => {
    let tries = 0
    answers.StartTranscriptionJob = () => (tries++ ? {} : failure('ConflictException'))
    answers.GetTranscriptionJob = { TranscriptionJob: { TranscriptionJobStatus: 'FAILED' } }
    expect((await post({ key })).status).toBe(202)
    expect(inputs('DeleteTranscriptionJob')).toEqual([{ TranscriptionJobName: name }])
    expect(tries).toBe(2)
  })

  it('clears only our own finished jobs older than an hour', async () => {
    const other = '19bd744d-3943-465d-9441-1333075554c0'
    answers.ListTranscriptionJobs = ({ Status }: Record<string, unknown>) => ({
      TranscriptionJobSummaries:
        Status === 'FAILED'
          ? []
          : [
              { TranscriptionJobName: `eloqwens-${other}`, CompletionTime: hours(2) },
              { TranscriptionJobName: name, CompletionTime: hours(0.5) },
              { TranscriptionJobName: `shoppilot-eloqwens-${other}`, CompletionTime: hours(2) },
            ],
    })
    await post({ key })
    expect(inputs('DeleteTranscriptionJob')).toEqual([{ TranscriptionJobName: `eloqwens-${other}` }])
  })

  it('still starts when clearing old jobs fails', async () => {
    answers.ListTranscriptionJobs = failure('AccessDeniedException')
    expect((await post({ key })).status).toBe(202)
  })

  it('answers plainly when Transcribe refuses', async () => {
    answers.StartTranscriptionJob = failure('AccessDeniedException')
    const response = await post({ key })
    expect(response.status).toBe(500)
    expect((await response.json()).message).toContain('Please try again')
  })
})

describe('GET /api/transcripts/[id]', () => {
  const finished = { TranscriptionJob: { TranscriptionJobStatus: 'COMPLETED', Transcript: { TranscriptFileUri: 'https://result.test' } } }
  const output = {
    results: {
      transcripts: [{ transcript: 'Um, hello.' }],
      items: [
        { type: 'pronunciation', start_time: '1.0', end_time: '1.5', alternatives: [{ content: 'Um' }] },
        { type: 'punctuation', alternatives: [{ content: ',' }] },
        { type: 'pronunciation', start_time: '4.0', end_time: '7.0', alternatives: [{ content: 'hello' }] },
      ],
    },
  }

  it('says "working" while the job runs', async () => {
    answers.GetTranscriptionJob = { TranscriptionJob: { TranscriptionJobStatus: 'IN_PROGRESS' } }
    expect(await (await get(id)).json()).toEqual({ status: 'working' })
    expect(inputs('DeleteTranscriptionJob')).toEqual([])
  })

  it('returns the words and numbers, then deletes the job', async () => {
    answers.GetTranscriptionJob = finished
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(output)))
    const response = await get(id)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({
      status: 'done',
      transcript: 'Um, hello.',
      measurements: {
        words: 2, speakingSeconds: 6, wordsPerMinute: 20, longPauses: 1, longestPauseSeconds: 2.5,
        fillers: [{ text: 'um', count: 1 }],
      },
    })
    expect(inputs('DeleteTranscriptionJob')).toEqual([{ TranscriptionJobName: name }])
  })

  it('keeps the job when the result could not be read, so the next check can', async () => {
    answers.GetTranscriptionJob = finished
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 500 })))
    const response = await get(id)
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ status: 'working' })
    expect(inputs('DeleteTranscriptionJob')).toEqual([])
  })

  it('still answers when the job cannot be deleted', async () => {
    answers.GetTranscriptionJob = finished
    answers.DeleteTranscriptionJob = failure('LimitExceededException')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(output)))
    expect((await (await get(id)).json()).status).toBe('done')
  })

  it('deletes a failed job', async () => {
    answers.GetTranscriptionJob = { TranscriptionJob: { TranscriptionJobStatus: 'FAILED', FailureReason: 'Test' } }
    expect(await (await get(id)).json()).toEqual({ status: 'failed' })
    expect(inputs('DeleteTranscriptionJob')).toHaveLength(1)
  })

  it('says "missing" for a job that is not there', async () => {
    answers.GetTranscriptionJob = failure('BadRequestException')
    expect((await get(id)).status).toBe(404)
  })

  it('refuses an id we could not have made, without calling AWS', async () => {
    expect((await get('compare-1')).status).toBe(404)
    expect(sent).toEqual([])
  })
})
