'use client'
import { useState } from 'react'

export function Copy({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  async function copy() {
    const ok = await navigator.clipboard.writeText(text).then(() => true, () => false)
    setState(ok ? 'done' : 'failed')
    setTimeout(() => setState('idle'), 2500)
  }
  return <button type="button" className="button" onClick={copy} aria-live="polite">{{ idle: 'Copy', done: 'Copied', failed: 'Select and copy by hand' }[state]}</button>
}
