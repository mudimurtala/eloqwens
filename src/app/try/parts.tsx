'use client'

import { useEffect, useRef, type ReactNode } from 'react'

const buttonBase =
  'inline-flex min-h-7 w-full items-center justify-center rounded-button px-3 py-1 text-center text-lead font-semibold'

export function MainButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`${buttonBase} bg-gold text-forest`}>
      {children}
    </button>
  )
}

export function QuietButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`${buttonBase} border border-quiet text-cream`}>
      {children}
    </button>
  )
}

// Moves focus to the new heading when the screen changes, so screen readers announce it.
export function Heading({ focus = true, children }: { focus?: boolean; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focus) heading.current?.focus()
  }, [focus])
  return (
    <h1 ref={heading} tabIndex={-1} className="text-heading font-semibold outline-none">
      {children}
    </h1>
  )
}

export function Screen({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <>
      <div className="flex flex-1 flex-col justify-center gap-2 py-2">{children}</div>
      {actions && <div className="flex flex-col gap-2 pb-2">{actions}</div>}
    </>
  )
}

export function LivePreview({ stream }: { stream: MediaStream }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (video.current) video.current.srcObject = stream
  }, [stream])
  return (
    <video
      ref={video}
      autoPlay
      muted
      playsInline
      aria-label="Live view of your camera"
      className="absolute inset-0 size-full -scale-x-100 object-cover"
    />
  )
}

export function Playback({ url, camera }: { url: string; camera: boolean }) {
  // Chrome leaves the length out of its recordings. Jumping to the end makes the browser work it out.
  const findLength = (player: HTMLMediaElement) => {
    if (player.duration !== Infinity) return
    player.addEventListener('durationchange', () => (player.currentTime = 0), { once: true })
    player.currentTime = Number.MAX_SAFE_INTEGER
  }
  if (!camera) {
    return (
      <audio
        src={url}
        controls
        aria-label="Your recording"
        onLoadedMetadata={(event) => findLength(event.currentTarget)}
        className="w-full"
      />
    )
  }
  return (
    <video
      src={url}
      controls
      playsInline
      aria-label="Your recording"
      onLoadedMetadata={(event) => findLength(event.currentTarget)}
      className="max-h-60 w-full rounded-card border border-quiet/40"
    />
  )
}

// Shows that work is going on. It stays still for people who ask their phone for less movement.
export function SoftWaves() {
  return (
    <div aria-hidden="true" className="flex h-6 items-center gap-1">
      {['h-2', 'h-4', 'h-6', 'h-3', 'h-5', 'h-2'].map((height, i) => (
        <span
          key={i}
          className={`w-1 animate-pulse rounded-button bg-gold motion-reduce:animate-none ${height}`}
          style={{ animationDelay: `${i * 200}ms` }}
        />
      ))}
    </div>
  )
}
