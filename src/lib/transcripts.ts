import { HeadObjectCommand, S3Client } from '@aws-sdk/client-s3'
import {
  DeleteTranscriptionJobCommand,
  GetTranscriptionJobCommand,
  ListTranscriptionJobsCommand,
  StartTranscriptionJobCommand,
  TranscribeClient,
  type MediaFormat,
} from '@aws-sdk/client-transcribe'
import { measure, type Measurements, type Word } from './measure'

// British English. See docs/decisions/0006-british-english-for-transcripts.md.
const LANGUAGE = 'en-GB'
const PREFIX = 'eloqwens-'
const OLD_JOB_MS = 60 * 60 * 1000
const uuid = '[0-9a-f-]{36}'
const keyPattern = new RegExp(`^guests/(${uuid})\\.(webm|mp4)$`)
const idPattern = new RegExp(`^${uuid}$`)
const ourJobPattern = new RegExp(`^${PREFIX}${uuid}$`)

export type Result = { transcript: string; measurements: Measurements }
export type JobStatus = { status: 'working' | 'failed' | 'missing' } | ({ status: 'done' } & Result)

type TranscribeOutput = {
  results?: {
    transcripts?: { transcript?: string }[]
    items?: { type: string; start_time?: string; end_time?: string; alternatives?: { content?: string }[] }[]
  }
}

function connect() {
  const bucket = process.env.BUCKET_NAME
  const region = process.env.BUCKET_REGION
  if (!bucket || !region) throw new Error('BUCKET_NAME and BUCKET_REGION are not set')
  return { bucket, s3: new S3Client({ region }), transcribe: new TranscribeClient({ region }) }
}

const nameOf = (error: unknown) => (error instanceof Error ? error.name : '')

// Accepts only a file name that our own upload link could have made.
export function readKey(body: unknown) {
  const { key } = (body ?? {}) as { key?: unknown }
  const match = typeof key === 'string' ? keyPattern.exec(key) : null
  return match && { key: match[0], id: match[1], format: match[2] as MediaFormat }
}

export const isId = (id: string) => idPattern.test(id)

export async function startJob({ key, id, format }: NonNullable<ReturnType<typeof readKey>>) {
  const { bucket, s3, transcribe } = connect()
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
  } catch (error) {
    // The app may not list the bucket, so S3 answers 403 instead of 404 for a file that is not there.
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
    if (status === 403 || status === 404) return false
    throw error
  }

  const name = PREFIX + id
  const start = () =>
    transcribe.send(
      new StartTranscriptionJobCommand({
        TranscriptionJobName: name,
        LanguageCode: LANGUAGE,
        MediaFormat: format,
        Media: { MediaFileUri: `s3://${bucket}/${key}` },
        Tags: [{ Key: 'Project', Value: 'eloqwens' }],
      }),
    )
  try {
    await start()
  } catch (error) {
    if (nameOf(error) !== 'ConflictException') throw error
    // This recording already has a job. Keep it, unless it failed.
    const { TranscriptionJob: job } = await transcribe.send(new GetTranscriptionJobCommand({ TranscriptionJobName: name }))
    if (job?.TranscriptionJobStatus === 'FAILED') {
      await transcribe.send(new DeleteTranscriptionJobCommand({ TranscriptionJobName: name }))
      await start()
    }
  }
  return true
}

export async function checkJob(id: string): Promise<JobStatus> {
  const { transcribe } = connect()
  const name = PREFIX + id
  let job
  try {
    job = (await transcribe.send(new GetTranscriptionJobCommand({ TranscriptionJobName: name }))).TranscriptionJob
  } catch (error) {
    // Transcribe answers BadRequestException for a job that is not there.
    if (['BadRequestException', 'NotFoundException'].includes(nameOf(error))) return { status: 'missing' }
    throw error
  }

  // For privacy, nothing stays in Transcribe once we have an answer. Old jobs are cleared later if this fails.
  const remove = () =>
    transcribe
      .send(new DeleteTranscriptionJobCommand({ TranscriptionJobName: name }))
      .catch((error) => console.error('Could not delete a finished transcription job', error))

  if (job?.TranscriptionJobStatus === 'FAILED') {
    console.error('A transcription job failed', job.FailureReason)
    await remove()
    return { status: 'failed' }
  }
  if (job?.TranscriptionJobStatus !== 'COMPLETED') return { status: 'working' }

  const uri = job.Transcript?.TranscriptFileUri
  if (!uri) throw new Error('The finished job has no transcript')
  const response = await fetch(uri, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`Could not read the transcript: ${response.status}`)
  const result = readOutput(await response.json())
  await remove()
  return { status: 'done', ...result }
}

export function readOutput(output: TranscribeOutput): Result {
  const words: Word[] = (output.results?.items ?? [])
    .filter((item) => item.type === 'pronunciation')
    .map((item) => ({
      text: item.alternatives?.[0]?.content ?? '',
      start: Number(item.start_time),
      end: Number(item.end_time),
    }))
  return { transcript: output.results?.transcripts?.[0]?.transcript?.trim() ?? '', measurements: measure(words) }
}

// Clears finished jobs that were never read, for example because the speaker closed the page.
export async function clearOldJobs(now = Date.now()) {
  const { transcribe } = connect()
  const lists = await Promise.all(
    (['COMPLETED', 'FAILED'] as const).map((Status) =>
      transcribe.send(new ListTranscriptionJobsCommand({ Status, JobNameContains: PREFIX, MaxResults: 100 })),
    ),
  )
  const old = lists
    .flatMap((list) => list.TranscriptionJobSummaries ?? [])
    .filter((job) => ourJobPattern.test(job.TranscriptionJobName ?? ''))
    .filter((job) => job.CompletionTime && now - job.CompletionTime.getTime() > OLD_JOB_MS)
  await Promise.all(
    old.map((job) =>
      transcribe.send(new DeleteTranscriptionJobCommand({ TranscriptionJobName: job.TranscriptionJobName })),
    ),
  )
}
