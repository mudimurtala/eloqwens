import { checkJob, isId } from '../../../../lib/transcripts'

const noStore = { 'Cache-Control': 'no-store' }

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isId(id)) return Response.json({ status: 'missing' }, { status: 404, headers: noStore })

  try {
    const job = await checkJob(id)
    return Response.json(job, { status: job.status === 'missing' ? 404 : 200, headers: noStore })
  } catch (error) {
    // The page asks again in a few seconds, so one bad answer does not end the wait.
    console.error('Could not check a transcription job', error)
    return Response.json({ status: 'working' }, { status: 503, headers: noStore })
  }
}
