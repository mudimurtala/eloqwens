import type { ReactNode } from 'react'
import type { Result } from '../../lib/transcripts'
import { Heading, Screen } from './parts'

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

export function Results({ result, actions }: { result: Result; actions: ReactNode }) {
  const { transcript, measurements } = result
  const { words, speakingSeconds, wordsPerMinute, longPauses, longestPauseSeconds, fillers } = measurements

  if (words === 0) {
    return (
      <Screen actions={actions}>
        <Heading>We could not hear any words</Heading>
        <p>Your microphone may have been too far away or covered. Move a little closer and try once more.</p>
      </Screen>
    )
  }

  const fillerCount = fillers.reduce((total, filler) => total + filler.count, 0)
  const numbers: [name: string, value: string, note?: string][] = [
    ['Speaking time', plural(Math.round(speakingSeconds), 'second'), 'From your first word to your last.'],
    ...(wordsPerMinute === null ? [] : [['Pace', `${wordsPerMinute} words a minute`] as [string, string]]),
    [
      'Long pauses',
      String(longPauses),
      longPauses
        ? `Pauses of more than 1.5 seconds. The longest was ${longestPauseSeconds.toFixed(1)} seconds.`
        : 'No pause was longer than 1.5 seconds.',
    ],
    [
      'Filler words',
      String(fillerCount),
      fillerCount ? fillers.map(({ text, count }) => `"${text}" ${plural(count, 'time')}`).join(', ') : undefined,
    ],
  ]

  return (
    <Screen actions={actions}>
      <Heading>Here is what we heard</Heading>
      <p>Well done for speaking today. These numbers are here to help you, not to mark you.</p>
      <section aria-label="Your results" className="flex flex-col gap-3 rounded-card border border-quiet/40 p-2">
        <dl className="flex flex-col gap-2">
          {numbers.map(([name, value, note]) => (
            <div key={name}>
              <dt className="text-quiet">{name}</dt>
              <dd className="text-lead font-semibold">{value}</dd>
              {note && <dd>{note}</dd>}
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-1 border-t border-quiet/40 pt-2">
          <h2 className="text-lead font-semibold">Your words</h2>
          <p className="wrap-anywhere">{transcript}</p>
          <p className="text-quiet">We may mishear some words, above all names and places.</p>
        </div>
      </section>
      <p>We do not keep these results, so take a screenshot if you want to save them.</p>
      <p>We delete guest recordings within 2 days.</p>
    </Screen>
  )
}
