import type { Metadata } from 'next'
import { Recorder } from './recorder'

export const metadata: Metadata = {
  title: 'Try it in 60 seconds | Ẹloqwẹns',
}

export default function TryPage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col px-3 py-3">
      <Recorder />
    </main>
  )
}
