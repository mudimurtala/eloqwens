import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const tokensFile = join('src', 'styles', 'tokens.css')
const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .map((file) => join('src', file))
  .filter((file) => /\.(css|tsx?)$/.test(file))

const hardcoded: [string, RegExp][] = [
  ['a hex colour', /#[0-9a-f]{3,8}\b/i],
  ['a colour function', /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i],
  ['a font family', /font-family|fontFamily/],
  ['a one-off Tailwind value', /-\[[^\]]+\]/],
]

describe('source files', () => {
  it('finds the source files', () => {
    expect(files).toContain(tokensFile)
    expect(files.length).toBeGreaterThan(3)
  })

  it.each(files.filter((file) => file !== tokensFile))('%s takes its styles from the tokens', (file) => {
    const text = readFileSync(file, 'utf8')
    const found = hardcoded.filter(([, pattern]) => pattern.test(text)).map(([name]) => name)
    expect(found).toEqual([])
  })

  it.each(files)('%s has no long dashes', (file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(/[\u2013\u2014]/)
  })
})
