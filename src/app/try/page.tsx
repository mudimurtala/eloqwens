import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Try it in 60 seconds | Ẹloqwẹns',
}

export default function TryPage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-4xl flex-col items-start justify-center px-3 py-8 sm:px-6">
      <h1 className="text-heading font-semibold">Coming very soon</h1>
      <Link href="/" className="mt-2 inline-flex min-h-6 items-center text-gold underline">
        Back to home
      </Link>
    </main>
  )
}
