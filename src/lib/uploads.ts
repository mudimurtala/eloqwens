import { randomUUID } from 'node:crypto'
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024
export const LINK_SECONDS = 5 * 60

const extensions = new Map([
  ['video/webm', 'webm'],
  ['video/mp4', 'mp4'],
  ['audio/webm', 'webm'],
  ['audio/mp4', 'mp4'],
])

export type UploadRequest = { type: string; size: number }
export type Checked = { ok: true; upload: UploadRequest } | { ok: false; status: number; message: string }

export function checkUpload(body: unknown): Checked {
  const { type, size } = (body ?? {}) as { type?: unknown; size?: unknown }

  // Phones often add the codec, as in "video/webm;codecs=vp9,opus". Only the part before it matters.
  const plainType = typeof type === 'string' ? type.split(';')[0].trim().toLowerCase() : ''
  if (!extensions.has(plainType)) {
    return { ok: false, status: 415, message: 'Please send a WebM or MP4 recording.' }
  }
  if (typeof size !== 'number' || !Number.isSafeInteger(size) || size < 1) {
    return { ok: false, status: 400, message: 'This recording looks empty. Please try again.' }
  }
  if (size > MAX_UPLOAD_BYTES) {
    return { ok: false, status: 413, message: 'This recording is over 25 MB. Please try a shorter one.' }
  }
  return { ok: true, upload: { type: plainType, size } }
}

export async function createUploadLink({ type, size }: UploadRequest) {
  const bucket = process.env.BUCKET_NAME
  const region = process.env.BUCKET_REGION
  if (!bucket || !region) throw new Error('BUCKET_NAME and BUCKET_REGION are not set')

  // Every upload is a guest upload until sign-in exists.
  const key = `guests/${randomUUID()}.${extensions.get(type)}`
  // Without WHEN_REQUIRED the link would carry the checksum of an empty file.
  const s3 = new S3Client({ region, requestChecksumCalculation: 'WHEN_REQUIRED' })
  const url = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: type, ContentLength: size, IfNoneMatch: '*' }),
    {
      expiresIn: LINK_SECONDS,
      // Signed headers must be sent exactly as they are, so S3 refuses another type or size.
      // If-None-Match refuses a second upload to the same key.
      signableHeaders: new Set(['host', 'content-type', 'content-length', 'if-none-match']),
      unhoistableHeaders: new Set(['if-none-match']),
    },
  )

  return { url, key, headers: { 'Content-Type': type, 'If-None-Match': '*' }, expiresIn: LINK_SECONDS }
}
