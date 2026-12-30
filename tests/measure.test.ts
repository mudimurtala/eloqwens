import { describe, expect, it } from 'vitest'
import { countFillers, measure, type Word } from '../src/lib/measure'

// Each word is [text, start, end].
const words = (...list: [string, number, number][]): Word[] => list.map(([text, start, end]) => ({ text, start, end }))
const counted = (sentence: string) => Object.fromEntries(countFillers(sentence.split(' ')).map((f) => [f.text, f.count]))

describe('time and pace', () => {
  it('measures from the first word to the last, not the whole file', () => {
    const result = measure(words(['My', 2, 2.3], ['name', 2.3, 3], ['is', 3.1, 4], ['Ada', 4.1, 8]))
    expect(result).toMatchObject({ words: 4, speakingSeconds: 6, wordsPerMinute: 40 })
  })

  it('gives 120 words a minute for 2 words a second', () => {
    const steady = Array.from({ length: 60 }, (_, i): [string, number, number] => ['word', i / 2, i / 2 + 0.5])
    expect(measure(words(...steady))).toMatchObject({ speakingSeconds: 30, wordsPerMinute: 120, longPauses: 0 })
  })

  it('gives no pace for a word or two', () => {
    expect(measure(words(['Hello', 1, 1.4])).wordsPerMinute).toBeNull()
  })

  it('copes with no words at all', () => {
    expect(measure([])).toEqual({
      words: 0, speakingSeconds: 0, wordsPerMinute: null, longPauses: 0, longestPauseSeconds: 0, fillers: [],
    })
  })
})

describe('pauses', () => {
  it('counts only gaps over 1.5 seconds and finds the longest', () => {
    const result = measure(words(['a', 0, 1], ['b', 2.5, 3], ['c', 4.51, 5], ['d', 8, 9]))
    expect(result).toMatchObject({ longPauses: 2, longestPauseSeconds: 3 })
  })

  it('does not count exactly 1.5 seconds, even with awkward decimals', () => {
    expect(8.2 - 6.7).toBeGreaterThanOrEqual(1.4999)
    expect(measure(words(['a', 0, 6.7], ['b', 8.2, 9])).longPauses).toBe(0)
    expect(measure(words(['a', 0, 1.1], ['b', 2.6, 3])).longPauses).toBe(0)
  })

  it('does not count silence before the first word', () => {
    expect(measure(words(['a', 10, 11], ['b', 11, 12])).longPauses).toBe(0)
  })

  it('treats words that overlap as no pause', () => {
    expect(measure(words(['a', 0, 2], ['b', 1.9, 3])).longestPauseSeconds).toBe(0)
  })
})

describe('filler words', () => {
  it('finds each filler, whatever its capitals or punctuation', () => {
    expect(counted('Um, I um am er. Uh em ehm...')).toEqual({ um: 2, er: 1, uh: 1, em: 1, ehm: 1 })
  })

  it('does not find fillers inside other words', () => {
    expect(counted('The umbrella and her error, them and the emblem')).toEqual({})
  })

  it('leaves "like" out', () => {
    expect(counted('I like rice and it was, like, big')).toEqual({})
  })

  it('counts "you know" as a filler', () => {
    expect(counted('It was, you know, a long day. You know?')).toEqual({ 'you know': 2 })
  })

  it.each(['Do you know him', "Don't you know", 'I will let you know', 'as you know', 'if you know the way', 'You knew', 'you'])(
    'does not count "%s"',
    (sentence) => expect(counted(sentence)).toEqual({}),
  )

  it('puts the most used first', () => {
    expect(countFillers(['uh', 'um', 'um'])).toEqual([{ text: 'um', count: 2 }, { text: 'uh', count: 1 }])
  })
})
