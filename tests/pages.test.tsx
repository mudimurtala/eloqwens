import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import HomePage from '../src/app/page'
import TryPage from '../src/app/try/page'

describe('landing page', () => {
  const html = renderToStaticMarkup(<HomePage />)

  it.each([
    'Ẹloqwẹns',
    'Practice speaking without fear.',
    'Record yourself, get kind feedback, and watch yourself grow. Made in Nigeria for anyone who has ever held back their voice.',
    'How it works',
    'Speak for 60 seconds, on camera or voice only.',
    'Get kind feedback on your words, pace and body language.',
    'See your Day 1 next to today.',
    'Built on AWS Amplify',
  ])('shows "%s"', (text) => {
    expect(html).toContain(text)
  })

  it('links the main button to /try', () => {
    expect(html).toMatch(/<a [^>]*href="\/try"[^>]*>Try it in 60 seconds<\/a>/)
  })
})

describe('try page', () => {
  const html = renderToStaticMarkup(<TryPage />)

  it.each([
    'We need your camera and microphone',
    'Your video is private.',
    'We turn your words into text so we can show you your results.',
    'We delete guest videos within 2 days.',
    'It may process your video in other EU regions.',
    'I agree, open my camera',
  ])('asks for consent first: "%s"', (text) => {
    expect(html).toContain(text)
  })

  it('never promises 24 hours', () => {
    expect(html).not.toMatch(/24 hours|1 day/)
  })
})
