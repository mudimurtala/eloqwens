export const LONG_PAUSE_SECONDS = 1.5
// A pace worked out from a second or two of speech would mean nothing.
const MIN_SECONDS_FOR_PACE = 3

// "like" is left out on purpose. Word timings cannot tell "I like rice" from "it was, like, big".
const singleFillers = new Set(['em', 'ehm', 'uh', 'um', 'er'])
// After these words, "you know" is usually part of the sentence, as in "do you know" or "let you know".
const notFillerAfter = new Set([
  'do', "don't", 'did', "didn't", 'if', 'as', 'let', 'what', 'who', 'how', 'when', 'where', 'why', 'that', 'whether',
  'because', 'once', 'before', 'until', 'since', 'all', 'everything', 'something', 'anything', 'someone', 'anyone',
])

export type Word = { text: string; start: number; end: number }
export type Filler = { text: string; count: number }
export type Measurements = {
  words: number
  // From the start of the first word to the end of the last one, pauses included.
  speakingSeconds: number
  wordsPerMinute: number | null
  longPauses: number
  longestPauseSeconds: number
  fillers: Filler[]
}

export function measure(words: Word[]): Measurements {
  const speakingSeconds = words.length ? round(words[words.length - 1].end - words[0].start) : 0
  const pauses = words.slice(1).map((word, i) => Math.max(0, round(word.start - words[i].end)))
  return {
    words: words.length,
    speakingSeconds,
    wordsPerMinute: speakingSeconds < MIN_SECONDS_FOR_PACE ? null : Math.round((words.length / speakingSeconds) * 60),
    longPauses: pauses.filter((pause) => pause > LONG_PAUSE_SECONDS).length,
    longestPauseSeconds: Math.max(0, ...pauses),
    fillers: countFillers(words.map((word) => word.text)),
  }
}

export function countFillers(texts: string[]): Filler[] {
  const plain = texts.map((text) => text.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}']/gu, ''))
  const counts = new Map<string, number>()
  const add = (text: string) => counts.set(text, (counts.get(text) ?? 0) + 1)
  plain.forEach((text, i) => {
    if (singleFillers.has(text)) add(text)
    if (text === 'you' && plain[i + 1] === 'know' && !notFillerAfter.has(plain[i - 1])) add('you know')
  })
  return [...counts].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count)
}

// Transcribe gives times to a hundredth or thousandth of a second. This stops 1.5 turning into 1.5000000000000002.
function round(seconds: number) {
  return Math.round(seconds * 1000) / 1000
}
