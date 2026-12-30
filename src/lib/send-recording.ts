const STALLED_MS = 60_000
const fallbackMessage = 'Your recording did not go through. Please check your connection and try again.'

type Link = { url: string; key: string; headers: Record<string, string> }
type Options = { onProgress: (percent: number) => void; signal: AbortSignal }

// An error whose message is written for the speaker.
export class SendError extends Error {}

export async function sendRecording(recording: Blob, options: Options, upload = uploadWithProgress) {
  // Every try asks for a new link, because a link works once and lasts 5 minutes.
  const link = await askForLink(recording, options.signal)
  await upload(link, recording, options)
  return link.key
}

async function askForLink(recording: Blob, signal: AbortSignal): Promise<Link> {
  let response: Response
  try {
    response = await fetch('/api/uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: recording.type, size: recording.size }),
      signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(STALLED_MS)]) : signal,
    })
  } catch {
    throw new SendError(fallbackMessage)
  }
  const body = await response.json().catch(() => null)
  if (!response.ok || !body?.url) throw new SendError(body?.message ?? fallbackMessage)
  return body
}

// fetch cannot report upload progress, so this uses XMLHttpRequest.
function uploadWithProgress(link: Link, recording: Blob, { onProgress, signal }: Options) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    const abort = () => request.abort()
    let stalled = setTimeout(abort, STALLED_MS)

    request.upload.onprogress = (event) => {
      clearTimeout(stalled)
      stalled = setTimeout(abort, STALLED_MS)
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onloadend = () => {
      clearTimeout(stalled)
      signal.removeEventListener('abort', abort)
      // Only a 2xx answer from storage means the file is safe. A failed request has status 0.
      if (request.status >= 200 && request.status < 300) resolve()
      else reject(new SendError(fallbackMessage))
    }
    signal.addEventListener('abort', abort)

    request.open('PUT', link.url)
    for (const [name, value] of Object.entries(link.headers)) request.setRequestHeader(name, value)
    request.send(recording)
  })
}
