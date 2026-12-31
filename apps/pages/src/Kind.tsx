import { useEffect, useRef } from 'react'

const kinds = [['notes', 'Assunto'], ['projects', 'Projeto'], ['people', 'Pessoa']] as const
export type KindFolder = typeof kinds[number][0]

/** Folder of a reminder, as the question shows it. What is in the inbox was not sorted yet, so it counts as a subject. */
export const kindOf = (path: string) => kinds.find(([folder]) => path.startsWith(`${folder}/`))?.[0] ?? (path.startsWith('inbox/') ? 'notes' : undefined)

/** Changing the answer moves the note, and the screen of the note starts again: the arrows of the keyboard must not lose their place. */
let byKeyboard = false

export function Kind({ value, onChoose }: { value: KindFolder; onChoose(folder: KindFolder): void }) {
  const group = useRef<HTMLFieldSetElement>(null)
  useEffect(() => {
    if (byKeyboard) group.current!.querySelector<HTMLInputElement>('input:checked')!.focus()
    byKeyboard = false
  }, [])
  return (
    // The click must not take the focus from the title before the answer is read: a rename would replace the button under the mouse.
    <fieldset className="kind" ref={group} onMouseDown={e => e.preventDefault()} onKeyDown={e => { byKeyboard = e.key.startsWith('Arrow') }}>
      <legend>Isso é sobre:</legend>
      {kinds.map(([folder, name]) => (
        <label key={folder}><input type="radio" name="kind" checked={folder === value} onChange={() => onChoose(folder)} /><span>{name}</span></label>
      ))}
    </fieldset>
  )
}
