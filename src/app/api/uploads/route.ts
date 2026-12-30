import { checkUpload, createUploadLink } from '../../../lib/uploads'

const noStore = { 'Cache-Control': 'no-store' }

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  const checked = checkUpload(body)
  if (!checked.ok) {
    return Response.json({ message: checked.message }, { status: checked.status, headers: noStore })
  }

  try {
    return Response.json(await createUploadLink(checked.upload), { status: 201, headers: noStore })
  } catch (error) {
    console.error('Could not create an upload link', error)
    return Response.json(
      { message: 'We could not get ready for your recording. Please try again.' },
      { status: 500, headers: noStore },
    )
  }
}
