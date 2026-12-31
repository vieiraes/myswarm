'use client'
import { useEffect, useRef, useState } from 'react'

/** The recording of the real app. It only plays by itself for who did not ask for less motion. */
export function Demo() {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) video.current?.play().catch(() => {})
  }, [])
  const toggle = () => (video.current?.paused ? video.current.play().catch(() => {}) : video.current?.pause())
  return (
    <figure className="demo">
      <video ref={video} src="/remember.mp4" poster="/remember.webp" width={1120} height={700} muted loop playsInline preload="metadata"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        aria-label="Recording of the app: a reminder is linked to the core and becomes memory" />
      <figcaption>
        <span>Recorded in the app, with sample notes.</span>
        <button type="button" className="button" onClick={toggle}>{playing ? 'Pause' : 'Play'}</button>
      </figcaption>
    </figure>
  )
}
