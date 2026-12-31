import { useState } from 'react'
import { Check, Copy, X } from './icons.ts'
import { promptFor } from './links.ts'

export function LinkBox({ url, onClose }: { url: string; onClose(): void }) {
  const [copied, setCopied] = useState(false)
  const text = promptFor(url)
  return (
    <section className="box linking" aria-label="Connect an AI">
      <header><strong>Connect your AIs to these notes</strong><button className="icon" aria-label="Close" onClick={onClose}><X /></button></header>
      <div>
        <p>Send this message to each AI you use, such as Claude Code, Copilot, Antigravity CLI (Gemini), or an agent tool running DeepSeek or Grok. It must be able to use Git and have access to this repository.</p>
        <pre>{text}</pre>
        <button className="button" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => {})}>{copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy message'}</button>
      </div>
    </section>
  )
}
