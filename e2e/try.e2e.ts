import { expect, test, type Page } from '@playwright/test'
import { checkScreen, failDevices, liveDevices, playBack, record, trackDevices } from './helpers'

test.skip(!!process.env.E2E_URL, 'These use a pretend bucket, so they run on a local build only')

const bucket = 'https://bucket.test/guests/test.webm'
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'PUT',
}

async function pretendBucket(page: Page, answers: number[]) {
  const links: { type: string; size: number }[] = []
  await page.route('**/api/uploads', (route) => {
    links.push(route.request().postDataJSON())
    return route.fulfill({ status: 201, json: { url: bucket, key: 'guests/test.webm', headers: { 'Content-Type': 'video/webm', 'If-None-Match': '*' } } })
  })
  await page.route(bucket, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    return route.fulfill({ status: answers.shift() ?? 200, headers: cors })
  })
  return links
}

const results = {
  transcript: 'Um, my name is Ada. I am learning to speak, you know, in front of people.',
  measurements: {
    words: 16, speakingSeconds: 12.4, wordsPerMinute: 77, longPauses: 1, longestPauseSeconds: 2.24,
    fillers: [{ text: 'um', count: 1 }, { text: 'you know', count: 1 }],
  },
}

// Each answer is what one check of the job says. Returns the keys that were asked for.
async function pretendTranscripts(page: Page, answers: object[]) {
  const keys: string[] = []
  await page.route('**/api/transcripts', (route) => {
    keys.push(route.request().postDataJSON().key)
    return route.fulfill({ status: 202, json: { id: 'test' } })
  })
  await page.route('**/api/transcripts/test', (route) => route.fulfill({ json: answers.shift() ?? { status: 'working' } }))
  return keys
}

test('video: a failed upload can be sent again without recording again', async ({ page }) => {
  await trackDevices(page)
  const links = await pretendBucket(page, [500, 200])
  const keys = await pretendTranscripts(page, [
    { status: 'working' }, { status: 'failed' }, { status: 'done', ...results },
  ])
  await page.goto('/try')
  await checkScreen(page, 'Before you begin')
  expect(await liveDevices(page)).toEqual([])

  await page.getByRole('button', { name: 'I agree, open my camera' }).click()
  await checkScreen(page, 'Introduce yourself in 60 seconds.')
  expect(await liveDevices(page)).toEqual(['audio', 'video'])

  // Stopping too soon keeps recording and asks for a little more.
  await record(page, 1)
  await expect(page.getByText('Please speak a little longer')).toBeVisible()
  await page.waitForTimeout(5000)
  await page.getByRole('button', { name: 'Stop recording' }).click()

  await checkScreen(page, 'Well done. Have a look.')
  expect(await liveDevices(page)).toEqual([])
  await expect(page.getByText(/seconds, [\d.]+ (KB|MB) to send/)).toBeVisible()
  await playBack(page, 'video')

  await page.getByRole('button', { name: 'Send' }).click()
  await checkScreen(page, 'Not sent yet')
  await page.getByRole('button', { name: 'Try again' }).click()
  await checkScreen(page, 'Listening to you...')
  await expect(page.getByText('Saved privately')).toBeVisible()
  expect(links).toHaveLength(2)
  expect(links[1]).toEqual(links[0])
  expect(links[0].type).toContain('video/webm')

  // Listening fails once. Trying again uses the saved file, with no new recording or upload.
  await checkScreen(page, 'No results yet')
  await page.getByRole('button', { name: 'Try again' }).click()
  await checkScreen(page, 'Listening to you...')
  await checkScreen(page, 'Here is what we heard')
  expect(keys).toEqual(['guests/test.webm', 'guests/test.webm'])
  expect(links).toHaveLength(2)
  expect(await liveDevices(page)).toEqual([])

  const card = page.getByRole('region', { name: 'Your results' })
  for (const text of ['12 seconds', '77 words a minute', 'The longest was 2.2 seconds.', '"um" 1 time, "you know" 1 time']) {
    await expect(card.getByText(text)).toBeVisible()
  }
  await expect(card.getByText(results.transcript)).toBeVisible()
  await page.screenshot({ path: 'test-results/screens/results-full.png', fullPage: true })
})

test('says so kindly when no words were heard', async ({ page }) => {
  await pretendBucket(page, [200])
  const measurements = { words: 0, speakingSeconds: 0, wordsPerMinute: null, longPauses: 0, longestPauseSeconds: 0, fillers: [] }
  await pretendTranscripts(page, [{ status: 'done', transcript: '', measurements }])
  await page.goto('/try')
  await page.getByRole('button', { name: 'I agree, use my voice only' }).click()
  await record(page, 6)
  await page.getByRole('button', { name: 'Send' }).click()
  await checkScreen(page, 'We could not hear any words')
  await expect(page.getByRole('button', { name: 'Record again' })).toBeVisible()
})

test('voice only: the switch turns the camera off and keeps the microphone', async ({ page }) => {
  await trackDevices(page)
  const links = await pretendBucket(page, [200])
  await pretendTranscripts(page, [])
  await page.goto('/try')
  await page.getByRole('button', { name: 'I agree, open my camera' }).click()
  await page.getByRole('switch', { name: 'Camera' }).click()
  await expect(page.getByText('Voice only. Your camera is off.')).toBeVisible()
  await checkScreen(page, 'Introduce yourself in 60 seconds.')
  expect(await liveDevices(page)).toEqual(['audio'])

  await record(page, 6)
  await checkScreen(page, 'Well done. Have a listen.')
  expect(await liveDevices(page)).toEqual([])
  await playBack(page, 'audio')
  await page.getByRole('button', { name: 'Send' }).click()
  await checkScreen(page, 'Listening to you...')
  await expect(page.getByText('Saved privately')).toBeVisible()
  expect(links[0].type).toContain('audio/webm')
})

test('stops by itself at 60 seconds with a modest file', async ({ page }) => {
  test.setTimeout(100_000)
  const links = await pretendBucket(page, [200])
  await pretendTranscripts(page, [])
  await page.goto('/try')
  await page.getByRole('button', { name: 'I agree, open my camera' }).click()
  await page.getByRole('button', { name: 'Start recording' }).click()
  await expect(page.getByRole('heading', { name: 'Well done. Have a look.' })).toBeVisible({ timeout: 70_000 })
  await expect(page.getByText('60 seconds,')).toBeVisible()
  await page.getByRole('button', { name: 'Send' }).click()
  await checkScreen(page, 'Listening to you...')
  await expect(page.getByText('Saved privately')).toBeVisible()
  console.log(`60 seconds is ${(links[0].size / 1024 / 1024).toFixed(1)} MB`)
  expect(links[0].size).toBeLessThan(10 * 1024 * 1024)
})

test('leaving the page closes the camera', async ({ page }) => {
  await trackDevices(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Try it in 60 seconds' }).click()
  await page.getByRole('button', { name: 'I agree, open my camera' }).click()
  await page.getByRole('button', { name: 'Start recording' }).click()
  await expect(page.getByText('Recording', { exact: true })).toBeVisible()
  // The page was opened from a link, so this leaves /try without a full page load.
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible()
  expect(await liveDevices(page)).toEqual([])
})

// What the page sees when a call comes in or the speaker opens another app.
const hidePage = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Reflect.deleteProperty(document, 'visibilityState')
  })

test('an interruption keeps the recording, or asks again if it was too short', async ({ page }) => {
  await trackDevices(page)
  await page.goto('/try')
  await page.getByRole('button', { name: 'I agree, open my camera' }).click()
  await page.getByRole('button', { name: 'Start recording' }).click()
  await page.waitForTimeout(1000)
  await checkScreen(page, 'Introduce yourself in 60 seconds.')
  await hidePage(page)
  await checkScreen(page, 'Let us try that again')
  expect(await liveDevices(page)).toEqual([])

  await page.getByRole('button', { name: 'Record again' }).click()
  await page.getByRole('button', { name: 'Start recording' }).click()
  await page.waitForTimeout(6000)
  await hidePage(page)
  await checkScreen(page, 'Well done. Have a look.')
})

test('the waiting screens fit', async ({ page }) => {
  await page.goto('/try')
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      return original(constraints)
    }
  })
  await page.route('**/api/uploads', () => {})
  await page.getByRole('button', { name: 'I agree, open my camera' }).click()
  await checkScreen(page, 'Opening your camera')
  await record(page, 6)
  await page.getByRole('button', { name: 'Send' }).click()
  await checkScreen(page, 'Sending your recording')
  await expect(page.getByRole('progressbar', { name: 'Sending' })).toBeVisible()
})

test('explains how to allow a blocked camera', async ({ page }) => {
  await failDevices(page, 'NotAllowedError')
  await page.goto('/try')
  await page.getByRole('button', { name: 'I agree, open my camera' }).click()
  await checkScreen(page, 'Your camera or microphone is blocked')
})

test('offers voice only when there is no camera', async ({ page }) => {
  await failDevices(page, 'NotFoundError', true)
  await page.goto('/try')
  await page.getByRole('button', { name: 'I agree, open my camera' }).click()
  await checkScreen(page, 'We could not find a camera')
  await page.getByRole('button', { name: 'Use my voice only' }).click()
  await expect(page.getByText('Voice only. Your camera is off.')).toBeVisible()
})

for (const [error, heading] of [
  ['NotFoundError', 'We could not find a microphone'],
  ['NotReadableError', 'We could not open your microphone'],
]) {
  test(`voice only with ${error}`, async ({ page }) => {
    await failDevices(page, error)
    await page.goto('/try')
    await page.getByRole('button', { name: 'I agree, use my voice only' }).click()
    await checkScreen(page, heading)
  })
}

test('says so when the browser cannot record', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'MediaRecorder'))
  await page.goto('/try')
  await page.getByRole('button', { name: 'I agree, open my camera' }).click()
  await checkScreen(page, 'This browser cannot record')
})

test.describe('inside WhatsApp', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36' })
  test('asks to open the link in Chrome', async ({ page }) => {
    await page.goto('/try')
    await expect(page.getByRole('note')).toContainText('open this link in Chrome')
    await page.screenshot({ path: 'test-results/screens/whatsapp.png' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })
})
