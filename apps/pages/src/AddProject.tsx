import { useEffect, useRef, useState } from 'react'
import { isValidName, parseProject } from '@myswarm/utils'
import { Alert } from './icons.ts'

const KEPT = 'myswarm-project'
/** An address pasted where the notes repository goes. It waits here until there is a memory to add it to. */
export const keepProject = (address: string) => { const project = parseProject(address); if (project) sessionStorage.setItem(KEPT, project.url); return !!project }
export const keptProject = () => sessionStorage.getItem(KEPT) ?? undefined
export const dropProject = () => sessionStorage.removeItem(KEPT)

/** A project enters the memory by its address. Nothing is read from it or written to it. */
export function AddProject({ address, onAdd, onClose }: {
  address: string
  /** Returns the reason when it could not add. */
  onAdd(url: string, name: string): Promise<string | undefined>
  onClose(): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [url, setUrl] = useState(address)
  /** Undefined while the name follows the address. */
  const [typed, setTyped] = useState<string>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => dialog.current!.showModal(), [])
  const project = parseProject(url)
  const name = typed ?? project?.name ?? ''

  async function add() {
    if (!project) return setError('This is not the address of a repository. It looks like https://github.com/your-username/your-project')
    if (!isValidName(name.trim())) return setError('Give it a name without \\ / : * ? " < > | # ^ [ ], and that does not start or end with a dot.')
    setBusy(true)
    setError('')
    const problem = await onAdd(project.url, name.trim())
    setBusy(false)
    if (problem) setError(problem)
    else onClose()
  }

  return (
    <dialog className="leave adding" ref={dialog} aria-labelledby="adding-title" onClose={onClose}>
      <form noValidate onSubmit={e => { e.preventDefault(); add() }}>
        <h1 id="adding-title">Add a project</h1>
        <p>Public or private, in any Git service. Its memory goes to your private notes repository, and nothing is written in the project.</p>
        {error && <p className="flash danger" role="alert"><Alert /><span>{error}</span></p>}
        <label>Project address<input autoFocus type="text" inputMode="url" placeholder="https://github.com/your-username/your-project" autoComplete="off" autoCapitalize="off" spellCheck={false} value={url} onChange={e => { setUrl(e.target.value); setError('') }} /></label>
        <label>Name in the memory<input type="text" autoComplete="off" value={name} onChange={e => { setTyped(e.target.value); setError('') }} /></label>
        <div className="choices">
          <button type="button" className="button" disabled={busy} onClick={() => dialog.current!.close()}>Cancel</button>
          <button className="button primary" disabled={busy || !url.trim()}>Add project</button>
        </div>
      </form>
    </dialog>
  )
}
