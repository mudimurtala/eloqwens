'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  AUDIO_BITS_PER_SECOND,
  MAX_SECONDS,
  MIN_SECONDS,
  VIDEO_BITS_PER_SECOND,
  formatSize,
  isApple,
  isInsideApp,
  isLongEnough,
  pickFormat,
  problemFrom,
  secondsLeft,
  type Problem,
} from '../../lib/recording'
import { ResultsError, getResults } from '../../lib/get-results'
import { SendError, sendRecording } from '../../lib/send-recording'
import type { Result } from '../../lib/transcripts'
import { Heading, LivePreview, MainButton, Playback, QuietButton, Screen, SoftWaves } from './parts'
import { Results } from './results'

type Step =
  | 'consent'
  | 'opening'
  | 'ready'
  | 'recording'
  | 'short'
  | 'review'
  | 'sending'
  | 'failed'
  | 'listening'
  | 'not-heard'
  | 'results'
  | Problem
type Recording = { blob: Blob; url: string; seconds: number; camera: boolean }

const noChanges = () => () => {}

export function Recorder() {
  const [step, setStep] = useState<Step>('consent')
  const [camera, setCamera] = useState(true)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [stoppedEarly, setStoppedEarly] = useState(false)
  const [recording, setRecording] = useState<Recording | null>(null)
  const [percent, setPercent] = useState(0)
  const [message, setMessage] = useState('')
  const [savedKey, setSavedKey] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const userAgent = useSyncExternalStore(noChanges, () => navigator.userAgent, () => '')

  const live = useRef<MediaStream | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const openCount = useRef(0)
  const playbackUrl = useRef('')
  const sending = useRef<AbortController | null>(null)

  // Turns the camera and microphone off, and cancels any that are still opening.
  const release = useCallback(() => {
    openCount.current += 1
    live.current?.getTracks().forEach((track) => track.stop())
    live.current = null
    setStream(null)
  }, [])

  const forget = useCallback(() => {
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current)
    playbackUrl.current = ''
    setRecording(null)
  }, [])

  const stop = useCallback(() => {
    if (recorder.current?.state === 'recording') recorder.current.stop()
  }, [])

  useEffect(() => {
    // Phones stop the camera when a call comes in or another app opens, so keep what we have.
    const onHidden = () => {
      if (document.visibilityState === 'hidden') stop()
    }
    // The browser may keep this page and show it again on "back", so the camera must close here too.
    const onLeave = () => {
      stop()
      release()
      setStep((now) => (now === 'ready' || now === 'opening' ? 'consent' : now))
    }
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', onLeave)
    return () => {
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', onLeave)
      if (recorder.current) recorder.current.onstop = null
      stop()
      release()
      forget()
      sending.current?.abort()
    }
  }, [stop, release, forget])

  // Leaving now would lose the recording, so let the browser ask first.
  const unsaved = step === 'review' || step === 'sending' || step === 'failed'
  useEffect(() => {
    if (!unsaved) return
    const ask = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [unsaved])

  async function open(withCamera: boolean) {
    release()
    forget()
    setCamera(withCamera)
    const canRecord = typeof MediaRecorder !== 'undefined' && navigator.mediaDevices
    if (!canRecord || !pickFormat(withCamera, (type) => MediaRecorder.isTypeSupported(type))) {
      setStep('unsupported')
      return
    }

    setStep('opening')
    const request = openCount.current
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: withCamera && { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } },
      })
      if (request !== openCount.current) {
        opened.getTracks().forEach((track) => track.stop())
        return
      }
      live.current = opened
      setStream(opened)
      setElapsed(0)
      setStep('ready')
    } catch (error) {
      if (request === openCount.current) setStep(problemFrom(error, withCamera))
    }
  }

  function switchCamera() {
    if (!camera) {
      void open(true)
      return
    }
    // Keep the microphone, so the phone does not ask for permission again.
    live.current?.getVideoTracks().forEach((track) => {
      track.stop()
      live.current?.removeTrack(track)
    })
    setCamera(false)
  }

  function start() {
    const source = live.current
    const format = pickFormat(camera, (type) => MediaRecorder.isTypeSupported(type))
    if (!source || !format) return

    let active: MediaRecorder
    try {
      active = new MediaRecorder(source, {
        mimeType: format,
        audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
        ...(camera && { videoBitsPerSecond: VIDEO_BITS_PER_SECOND }),
      })
      active.start()
    } catch {
      release()
      setStep('busy')
      return
    }

    const chunks: Blob[] = []
    const startedAt = performance.now()
    const timer = setInterval(() => {
      const now = performance.now() - startedAt
      setElapsed(now)
      if (now >= MAX_SECONDS * 1000) stop()
    }, 100)
    // Without this, the screen could go dark in the middle of a recording. Not every browser has it.
    const awake = navigator.wakeLock?.request('screen').catch(() => null)
    const settle = () => {
      clearInterval(timer)
      void awake?.then((lock) => lock?.release())
    }

    active.ondataavailable = (event) => chunks.push(event.data)
    active.onstop = () => {
      const length = performance.now() - startedAt
      const blob = new Blob(chunks, { type: active.mimeType || format })
      release()
      if (!isLongEnough(length) || blob.size === 0) {
        setStep('short')
        return
      }
      playbackUrl.current = URL.createObjectURL(blob)
      setRecording({
        blob,
        url: playbackUrl.current,
        seconds: Math.min(MAX_SECONDS, Math.round(length / 1000)),
        camera,
      })
      setStep('review')
    }
    // Runs even when the page is left and onstop has been taken away.
    active.addEventListener('stop', settle)

    recorder.current = active
    setElapsed(0)
    setStoppedEarly(false)
    setStep('recording')
  }

  function finish() {
    if (isLongEnough(elapsed)) stop()
    else setStoppedEarly(true)
  }

  async function send() {
    if (!recording) return
    const controller = new AbortController()
    sending.current = controller
    setPercent(0)
    setStep('sending')
    try {
      const key = await sendRecording(recording.blob, { onProgress: setPercent, signal: controller.signal })
      if (controller.signal.aborted) return
      forget()
      setSavedKey(key)
      void listen(key)
    } catch (error) {
      if (controller.signal.aborted) return
      setMessage(error instanceof SendError ? error.message : 'Something went wrong on our side. Please try again.')
      setStep('failed')
    }
  }

  async function listen(key: string) {
    const controller = new AbortController()
    sending.current = controller
    setStep('listening')
    try {
      const found = await getResults(key, { signal: controller.signal })
      if (controller.signal.aborted) return
      setResult(found)
      setStep('results')
    } catch (error) {
      if (controller.signal.aborted) return
      setMessage(error instanceof ResultsError ? error.message : 'Something went wrong on our side. Please try again.')
      setStep('not-heard')
    }
  }

  const voiceOnly = <QuietButton onClick={() => open(false)}>Use my voice only</QuietButton>
  const homeLink = (
    <Link href="/" className="inline-flex min-h-6 items-center justify-center text-gold underline">
      Back to home
    </Link>
  )
  const browserName = isApple(userAgent) ? 'Safari or Chrome' : 'Chrome'

  switch (step) {
    case 'consent':
      return (
        <Screen
          actions={
            <>
              <MainButton onClick={() => open(true)}>I agree, open my camera</MainButton>
              <QuietButton onClick={() => open(false)}>I agree, use my voice only</QuietButton>
              {homeLink}
            </>
          }
        >
          {isInsideApp(userAgent) && (
            <p role="note" className="rounded-card border border-gold p-2">
              It looks like you opened this inside another app, such as WhatsApp. If the camera does not work here,
              open this link in {browserName}.
            </p>
          )}
          <Heading focus={false}>Before you begin</Heading>
          <ul className="flex list-disc flex-col gap-1 pl-3">
            <li>We need your camera and microphone to record you. You can also use your voice only.</li>
            <li>Your video is private.</li>
            <li>We turn your words into text so we can show you your results.</li>
            <li>We delete guest videos within 2 days.</li>
            <li>An AI watches your video to help with feedback. It may process your video in other EU regions.</li>
          </ul>
        </Screen>
      )

    case 'opening':
      return (
        <Screen>
          <Heading>{camera ? 'Opening your camera' : 'Opening your microphone'}</Heading>
          <p>If your browser asks, please choose Allow.</p>
        </Screen>
      )

    case 'ready':
    case 'recording': {
      const isRecording = step === 'recording'
      return (
        <>
          <Heading>Introduce yourself in 60 seconds.</Heading>
          <div className="relative mt-2 flex min-h-30 flex-1 items-center justify-center overflow-hidden rounded-card border border-quiet/40">
            {camera && stream ? (
              <LivePreview stream={stream} />
            ) : (
              <p className="p-3 text-center text-lead">Voice only. Your camera is off.</p>
            )}
          </div>
          <div className="sticky bottom-0 flex flex-col items-center gap-1 bg-forest pt-2 pb-1">
            <div className="flex min-h-6 w-full items-center justify-between gap-2">
              <p role="timer" className="text-heading font-semibold tabular-nums">
                {secondsLeft(elapsed)}
                <span className="text-body font-normal"> seconds left</span>
              </p>
              {isRecording ? (
                <p className="font-semibold text-gold">Recording</p>
              ) : (
                <button
                  type="button"
                  role="switch"
                  aria-checked={camera}
                  onClick={switchCamera}
                  className="inline-flex min-h-6 items-center gap-1"
                >
                  Camera
                  <span
                    aria-hidden="true"
                    className={`flex w-6 rounded-button border border-quiet p-0.5 ${camera ? 'justify-end bg-gold' : 'justify-start'}`}
                  >
                    <span className={`size-2.5 rounded-button ${camera ? 'bg-forest' : 'bg-quiet'}`} />
                  </span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={isRecording ? finish : start}
              aria-label={isRecording ? 'Stop recording' : 'Start recording'}
              className="flex size-10 items-center justify-center rounded-button border-4 border-cream"
            >
              <span className={`bg-gold ${isRecording ? 'size-4' : 'size-8 rounded-button'}`} />
            </button>
            <p role="status" className="min-h-6 text-center">
              {isRecording && stoppedEarly && !isLongEnough(elapsed)
                ? `You are doing well. Please speak a little longer, at least ${MIN_SECONDS} seconds.`
                : isRecording
                  ? 'Tap to stop when you are done.'
                  : 'Tap to start when you are ready.'}
            </p>
          </div>
        </>
      )
    }

    case 'short':
      return (
        <Screen actions={<MainButton onClick={() => open(camera)}>Record again</MainButton>}>
          <Heading>Let us try that again</Heading>
          <p>The recording stopped before {MIN_SECONDS} seconds. Please speak a little longer this time.</p>
        </Screen>
      )

    case 'review':
      if (!recording) return null
      return (
        <Screen
          actions={
            <>
              <MainButton onClick={send}>Send</MainButton>
              <QuietButton onClick={() => open(recording.camera)}>Record again</QuietButton>
            </>
          }
        >
          <Heading>{recording.camera ? 'Well done. Have a look.' : 'Well done. Have a listen.'}</Heading>
          <Playback url={recording.url} camera={recording.camera} />
          <p>
            {recording.seconds} seconds, {formatSize(recording.blob.size)} to send.
          </p>
        </Screen>
      )

    case 'sending':
      return (
        <Screen>
          <Heading>Sending your recording</Heading>
          <div
            role="progressbar"
            aria-label="Sending"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="overflow-hidden rounded-button border border-quiet"
          >
            <div className="h-2 bg-gold" style={{ width: `${percent}%` }} />
          </div>
          <p>{percent < 100 ? `${percent}% sent. Please keep this page open.` : 'Almost there.'}</p>
        </Screen>
      )

    case 'failed':
      return (
        <Screen actions={<MainButton onClick={send}>Try again</MainButton>}>
          <Heading>Not sent yet</Heading>
          <p>{message}</p>
          <p>Your recording is still here. You do not need to record again. Please keep this page open.</p>
        </Screen>
      )

    case 'listening':
      return (
        <Screen>
          <p className="font-semibold text-gold">Saved privately</p>
          <Heading>Listening to you...</Heading>
          <SoftWaves />
          <p className="text-lead">Well done for speaking today.</p>
          <p>We are writing down your words. This usually takes less than a minute. Please keep this page open.</p>
        </Screen>
      )

    case 'not-heard':
      return (
        <Screen
          actions={
            <>
              <MainButton onClick={() => listen(savedKey)}>Try again</MainButton>
              {homeLink}
            </>
          }
        >
          <Heading>No results yet</Heading>
          <p>{message}</p>
          <p>Your recording is saved. You do not need to record or send it again.</p>
        </Screen>
      )

    case 'results':
      if (!result) return null
      return (
        <Results
          result={result}
          actions={
            <>
              <MainButton onClick={() => open(camera)}>Record again</MainButton>
              {homeLink}
            </>
          }
        />
      )

    case 'denied':
      return (
        <Screen
          actions={
            <>
              <MainButton onClick={() => open(camera)}>Try again</MainButton>
              {camera && voiceOnly}
            </>
          }
        >
          <Heading>{camera ? 'Your camera or microphone is blocked' : 'Your microphone is blocked'}</Heading>
          <p>You can allow {camera ? 'them' : 'it'} in a few steps:</p>
          <ol className="flex list-decimal flex-col gap-1 pl-3">
            <li>Tap the small icon beside the web address.</li>
            <li>{isApple(userAgent) ? 'Open the website settings.' : 'Open Permissions or Site settings.'}</li>
            <li>Choose Allow for {camera ? 'camera and microphone' : 'microphone'}.</li>
            <li>Come back here and tap Try again.</li>
          </ol>
          <p>If you opened this from WhatsApp or another app, open the link in {browserName}.</p>
        </Screen>
      )

    case 'no-camera':
      return (
        <Screen
          actions={
            <>
              <MainButton onClick={() => open(false)}>Use my voice only</MainButton>
              <QuietButton onClick={() => open(true)}>Look for my camera again</QuietButton>
            </>
          }
        >
          <Heading>We could not find a camera</Heading>
          <p>That is fine. You can practise with your voice only.</p>
        </Screen>
      )

    case 'no-microphone':
      return (
        <Screen actions={<MainButton onClick={() => open(camera)}>Try again</MainButton>}>
          <Heading>We could not find a microphone</Heading>
          <p>Please connect a microphone or headset, then try again.</p>
        </Screen>
      )

    case 'busy':
      return (
        <Screen
          actions={
            <>
              <MainButton onClick={() => open(camera)}>Try again</MainButton>
              {camera && voiceOnly}
            </>
          }
        >
          <Heading>{camera ? 'We could not open your camera' : 'We could not open your microphone'}</Heading>
          <p>Another app may be using it. Please close other apps, then try again.</p>
        </Screen>
      )

    case 'unsupported':
      return (
        <Screen>
          <Heading>This browser cannot record</Heading>
          <p>Please open this link in the latest {browserName}.</p>
        </Screen>
      )
  }
}
