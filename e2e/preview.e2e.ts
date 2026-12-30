import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { checkScreen, liveDevices, playBack, record, trackDevices } from './helpers'

test.skip(!process.env.E2E_URL, 'This sends a real file, so it needs a deployed site')

// The files it sends are in guests/, so they expire by themselves.
for (const [kind, button] of [
  ['video', 'I agree, open my camera'],
  ['audio', 'I agree, use my voice only'],
] as const) {
  test(`${kind}: consent, record, play back, send, saved, and in the bucket`, async ({ page }) => {
    test.setTimeout(60_000)
    await trackDevices(page)
    await page.goto('/try')
    await checkScreen(page, 'Before you begin')
    await page.getByRole('button', { name: button }).click()
    await checkScreen(page, 'Introduce yourself in 60 seconds.')
    await record(page, 6)
    await checkScreen(page, kind === 'video' ? 'Well done. Have a look.' : 'Well done. Have a listen.')
    expect(await liveDevices(page)).toEqual([])
    await playBack(page, kind)

    const answer = page.waitForResponse('**/api/uploads')
    await page.getByRole('button', { name: 'Send' }).click()
    const response = await answer
    const { key } = await response.json()
    const { size } = response.request().postDataJSON()
    await checkScreen(page, 'Saved privately')

    const stored = JSON.parse(
      execFileSync('aws', [
        's3api', 'head-object', '--bucket', 'eloqwens-media-a646005b', '--key', key,
        '--profile', 'hackathon', '--region', 'eu-west-2', '--output', 'json',
      ], { encoding: 'utf8' }),
    )
    expect(stored.ContentLength).toBe(size)
    expect(stored.ContentType).toBe(`${kind}/webm`)
    console.log(`${kind}: ${size} bytes reached the bucket as ${key}`)
  })
}
