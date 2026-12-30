import { expect, type Page } from '@playwright/test'

type Tracked = typeof globalThis & { openedTracks: MediaStreamTrack[] }

// Remembers every camera and microphone the page opens, so a test can check that they were closed.
export async function trackDevices(page: Page) {
  await page.addInitScript(() => {
    const tracked = globalThis as Tracked
    tracked.openedTracks = []
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await original(constraints)
      tracked.openedTracks.push(...stream.getTracks())
      return stream
    }
  })
}

export const liveDevices = (page: Page) =>
  page.evaluate(() =>
    (globalThis as Tracked).openedTracks.filter((track) => track.readyState === 'live').map((track) => track.kind).sort(),
  )

export async function failDevices(page: Page, name: string, onlyCamera = false) {
  await page.addInitScript(
    ([errorName, cameraOnly]) => {
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        if (cameraOnly && !constraints?.video) return original(constraints)
        throw new DOMException('Test', errorName as string)
      }
    },
    [name, onlyCamera] as const,
  )
}

// Checks the heading and that nothing scrolls sideways, then keeps a picture of the screen.
export async function checkScreen(page: Page, heading: string) {
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible({ timeout: 10_000 })
  const width = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: window.innerWidth }))
  expect(width.screen).toBe(360)
  expect(width.page).toBeLessThanOrEqual(width.screen)
  await page.screenshot({ path: `test-results/screens/${heading.replace(/\W+/g, '-').toLowerCase()}.png` })
}

export async function record(page: Page, seconds: number) {
  await page.getByRole('button', { name: 'Start recording' }).click()
  await expect(page.getByText('Recording', { exact: true })).toBeVisible()
  await page.waitForTimeout(seconds * 1000)
  await page.getByRole('button', { name: 'Stop recording' }).click()
}

export async function playBack(page: Page, kind: 'video' | 'audio') {
  const player = page.locator(`${kind}[controls]`)
  await expect.poll(() => player.evaluate((element: HTMLMediaElement) => element.duration)).toBeGreaterThan(4)
  await expect.poll(() => player.evaluate((element: HTMLMediaElement) => element.duration)).toBeLessThan(62)
  await player.evaluate((element: HTMLMediaElement) => element.play())
  await expect.poll(() => player.evaluate((element: HTMLMediaElement) => element.currentTime)).toBeGreaterThan(0.5)
}
