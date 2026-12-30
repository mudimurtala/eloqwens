import type { JobStatus, Result } from './transcripts'

const CHECK_EVERY_MS = 3000
const GIVE_UP_MS = 3 * 60 * 1000
const REQUEST_MS = 20_000
const fallbackMessage = 'We could not turn your words into text this time. Please check your connection and try again.'

// An error whose message is written for the speaker.
export class ResultsError extends Error {}

type Options = { signal: AbortSignal; every?: number; giveUpAfter?: number }

// Works from the file that is already saved, so trying again never records or uploads again.
export async function getResults(key: string, options: Options): Promise<Result> {
  const { signal, every = CHECK_EVERY_MS, giveUpAfter = GIVE_UP_MS } = options
  const limited = () => (AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(REQUEST_MS)]) : signal)

  let response: Response
  try {
    response = await fetch('/api/transcripts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key }),
      signal: limited(),
    })
  } catch {
    throw new ResultsError(fallbackMessage)
  }
  const started = await response.json().catch(() => null)
  if (!response.ok || !started?.id) throw new ResultsError(started?.message ?? fallbackMessage)

  const startedAt = performance.now()
  while (performance.now() - startedAt < giveUpAfter) {
    await wait(every, signal)
    const job = await check(started.id, limited())
    if (signal.aborted) break
    if (job?.status === 'done') return { transcript: job.transcript, measurements: job.measurements }
    if (job?.status === 'failed' || job?.status === 'missing') break
  }
  throw new ResultsError(fallbackMessage)
}

// A dropped connection is normal on a phone, so it counts as "ask again later".
async function check(id: string, signal: AbortSignal): Promise<JobStatus | null> {
  try {
    const response = await fetch(`/api/transcripts/${id}`, { cache: 'no-store', signal })
    return await response.json()
  } catch {
    return null
  }
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal.addEventListener('abort', done)
    if (signal.aborted) done()
  })
}
