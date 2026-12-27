import Link from 'next/link'

const steps = [
  'Speak for 60 seconds, on camera or voice only.',
  'Get kind feedback on your words, pace and body language.',
  'See your Day 1 next to today.',
]

export default function HomePage() {
  return (
    <div className="mx-auto flex min-h-svh max-w-4xl flex-col px-3 sm:px-6">
      <main className="flex-1">
        <section className="pt-8 pb-8 sm:pt-12">
          <h1
            lang="yo"
            translate="no"
            className="font-display text-logo font-bold tracking-tight"
          >
            Ẹloqwẹns
          </h1>
          <p className="mt-1 text-heading font-semibold text-gold">
            Practice speaking without fear.
          </p>
          <p className="mt-3 max-w-xl text-lead">
            Record yourself, get kind feedback, and watch yourself grow. Made in Nigeria for anyone
            who has ever held back their voice.
          </p>
          <Link
            href="/try"
            className="mt-4 inline-flex min-h-7 items-center justify-center rounded-button bg-gold px-4 py-2 text-lead font-semibold text-forest"
          >
            Try it in 60 seconds
          </Link>
        </section>

        <section aria-labelledby="how-it-works" className="pb-8">
          <h2 id="how-it-works" className="text-heading font-semibold">
            How it works
          </h2>
          <ol className="mt-3 grid gap-2 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step} className="rounded-card border border-quiet/40 p-3">
                <span aria-hidden="true" className="text-heading font-semibold text-gold">
                  {index + 1}
                </span>
                <p className="mt-1 text-lead">{step}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="py-4 text-quiet">Built on AWS Amplify</footer>
    </div>
  )
}
