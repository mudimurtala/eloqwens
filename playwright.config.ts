import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

// Runs against a local build, or against a deployed site when E2E_URL is set:
// E2E_URL=https://... npm run test:e2e
const deployed = process.env.E2E_URL
const speech = fileURLToPath(new URL('e2e/speech.wav', import.meta.url))
const local = 'http://localhost:3100'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: {
    baseURL: deployed ?? local,
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    permissions: ['camera', 'microphone'],
    screenshot: 'only-on-failure',
    launchOptions: {
      args: [
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        // Transcribe needs real words, so the pretend microphone plays a clip of a computer voice.
        ...(deployed ? [`--use-file-for-fake-audio-capture=${speech}`] : []),
      ],
    },
  },
  webServer: deployed ? undefined : { command: 'npm start -- -p 3100', url: local },
})
