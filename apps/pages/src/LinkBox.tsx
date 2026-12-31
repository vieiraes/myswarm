import { useState } from 'react'
import { Check, Copy, X } from './icons.ts'
import { promptFor } from './links.ts'

export function LinkBox({ url, onClose }: { url: string; onClose(): void }) {
  const [copied, setCopied] = useState(false)
  const text = promptFor(url)
  return (
    <section className="box linking" aria-label="Ligar uma IA">
      <header><strong>Ligue as suas IAs a estas notas</strong><button className="icon" aria-label="Fechar" onClick={onClose}><X /></button></header>
      <div>
        <p>Mande esta mensagem para cada IA que você usa, como Claude Code, Antigravity CLI (Gemini) ou Copilot. Ela precisa conseguir usar o Git e ter acesso a este repositório.</p>
        <pre>{text}</pre>
        <button className="button" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => {})}>{copied ? <Check /> : <Copy />} {copied ? 'Copiado' : 'Copiar mensagem'}</button>
      </div>
    </section>
  )
}
