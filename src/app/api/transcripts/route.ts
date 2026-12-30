import { clearOldJobs, readKey, startJob } from '../../../lib/transcripts'

const noStore = { 'Cache-Control': 'no-store' }

export async function POST(request: Request) {
  const recording = readKey(await request.json().catch(() => null))
  if (!recording) {
    return Response.json({ message: 'We could not find that recording.' }, { status: 400, headers: noStore })
  }

  try {
    const [started] = await Promise.all([
      startJob(recording),
      clearOldJobs().catch((error) => console.error('Could not clear old transcription jobs', error)),
    ])
    if (!started) {
      return Response.json(
        { message: 'We could not find your recording. Please record again.' },
        { status: 404, headers: noStore },
      )
    }
    return Response.json({ id: recording.id }, { status: 202, headers: noStore })
  } catch (error) {
    console.error('Could not start a transcription job', error)
    return Response.json(
      { message: 'We could not start listening to your recording. Please try again.' },
      { status: 500, headers: noStore },
    )
  }
}
