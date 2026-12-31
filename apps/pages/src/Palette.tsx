import { useEffect, useRef, useState } from 'react'

export interface Choice {
  label: string
  detail?: string
  run(): void
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function Palette({ hint, choices, onClose, onCreate }: { hint: string; choices: Choice[]; onClose(): void; onCreate?(name: string): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  useEffect(() => dialog.current!.showModal(), [])

  const wanted = plain(query).split(/\s+/)
  const shown = choices.filter(c => wanted.every(w => plain(`${c.detail ?? ''} ${c.label}`).includes(w))).slice(0, 50)
  if (onCreate && query.trim() && !shown.some(c => plain(c.label) === plain(query.trim()))) {
    shown.push({ label: `Create "${query.trim()}"`, run: () => onCreate(query.trim()) })
  }
  const pick = (choice?: Choice) => {
    if (!choice) return
    onClose()
    choice.run()
  }

  return (
    <dialog className="palette" ref={dialog} onClose={onClose} onClick={e => e.target === dialog.current && onClose()} aria-label={hint}>
      <input
        autoFocus placeholder={hint} aria-label={hint} value={query}
        role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={shown.length ? `choice-${index}` : undefined}
        onChange={e => { setQuery(e.target.value); setIndex(0) }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            if (shown.length) setIndex((index + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length)
          }
          if (e.key === 'Enter') { e.preventDefault(); pick(shown[index]) }
        }}
      />
      <ul id="palette-list" role="listbox">
        {shown.map((choice, i) => (
          <li key={`${choice.detail}/${choice.label}`} id={`choice-${i}`} role="option" aria-selected={i === index}
            ref={li => { if (i === index) li?.scrollIntoView({ block: 'nearest' }) }}
            onClick={() => pick(choice)}>
            {choice.label}{choice.detail && <small>{choice.detail}</small>}
          </li>
        ))}
      </ul>
    </dialog>
  )
}
