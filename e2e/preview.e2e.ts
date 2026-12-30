import { execFileSync } from 'node:child_process'
import { expect, test, type Page } from '@playwright/test'
import { checkScreen, liveDevices, playBack, record, trackDevices } from './helpers'

test.skip(!process.env.E2E_URL, 'This sends a real file, so it needs a deployed site')

const aws = (...args: string[]) =>
  JSON.parse(
    execFileSync('aws', [...args, '--profile', 'hackathon', '--region', 'eu-west-2', '--output', 'json'], { encoding: 'utf8' }),
  )

// Waits for the results card and returns how many seconds "Listening to you..." was on the screen.
async function waitForResults(page: Page) {
  await checkScreen(page, 'Listening to you...')
  const startedAt = Date.now()
  await expect(page.getByRole('heading', { name: 'Here is what we heard' })).toBeVisible({ timeout: 90_000 })
  return (Date.now() - startedAt) / 1000
}

// The files it sends are in guests/, so they expire by themselves.
for (const [kind, button] of [
  ['video', 'I agree, open my camera'],
  ['audio', 'I agree, use my voice only'],
] as const) {
  test(`${kind}: from consent to the results card`, async ({ page }) => {
    test.setTimeout(150_000)
    await trackDevices(page)
    await page.goto('/try')
    await checkScreen(page, 'Before you begin')
    await page.getByRole('button', { name: button }).click()
    await checkScreen(page, 'Introduce yourself in 60 seconds.')
    // The clip lasts 14 seconds, so this hears all of it.
    await record(page, 16)
    await checkScreen(page, kind === 'video' ? 'Well done. Have a look.' : 'Well done. Have a listen.')
    expect(await liveDevices(page)).toEqual([])
    await playBack(page, kind)

    const answer = page.waitForResponse('**/api/uploads')
    await page.getByRole('button', { name: 'Send' }).click()
    const response = await answer
    const { key } = await response.json()
    const { size } = response.request().postDataJSON()
    const seconds = await waitForResults(page)
    await checkScreen(page, 'Here is what we heard')

    const card = page.getByRole('region', { name: 'Your results' })
    await expect(card).toContainText(/my name is/i)
    await expect(card).toContainText('words a minute')
    await expect(card).toContainText('The longest was')
    await page.screenshot({ path: `test-results/screens/results-${kind}.png`, fullPage: true })
    console.log(`${kind}: results after ${seconds} seconds\n${await card.innerText()}`)

    // For privacy, the job must be gone from Transcribe.
    const id = key.replace(/^guests\/|\.\w+$/g, '')
    expect(aws('transcribe', 'list-transcription-jobs', '--job-name-contains', id).TranscriptionJobSummaries).toEqual([])

    const stored = aws('s3api', 'head-object', '--bucket', 'eloqwens-media-a646005b', '--key', key)
    expect(stored.ContentLength).toBe(size)
    expect(stored.ContentType).toBe(`${kind}/webm`)
    console.log(`${kind}: ${size} bytes reached the bucket as ${key}`)
  })
}

// For several timings at once: E2E_URL=... npm run test:e2e -- -g "60 second" --repeat-each=2
for (const button of ['I agree, open my camera', 'I agree, use my voice only']) {
  test(`time for a 60 second clip: ${button}`, async ({ page }) => {
    test.setTimeout(200_000)
    await page.goto('/try')
    await page.getByRole('button', { name: button }).click()
    await page.getByRole('button', { name: 'Start recording' }).click()
    await expect(page.getByText('60 seconds,')).toBeVisible({ timeout: 70_000 })
    await page.getByRole('button', { name: 'Send' }).click()
    const seconds = await waitForResults(page)
    // A quick answer only counts if the whole clip was heard.
    const card = await page.getByRole('region', { name: 'Your results' }).innerText()
    const heard = Number(/(\d+) seconds/.exec(card)?.[1])
    console.log(`60 second clip, "${button}": results after ${seconds} seconds, ${heard} seconds of speech\n${card}`)
    expect(heard).toBeGreaterThan(50)
  })
}
