import { useEffect, useRef, useState } from 'react'
import { titleOf } from '@myswarm/utils'
import { Alert, RefreshCw } from './icons.ts'

/** Says what leaving erases before it does. `onLeave` returns the reason when it could not leave. */
export function Leave({ place, repository, busy, check, onLeave, onClose }: {
  place: string
  repository: string
  busy: boolean
  /** Paths changed here that GitHub does not have yet. */
  check(): Promise<string[]>
  onLeave(syncFirst: boolean): Promise<string | undefined>
  onClose(): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [unsynced, setUnsynced] = useState<string[]>()
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState('')
  const look = () => check().then(setUnsynced, error => setError((error as Error).message))
  useEffect(() => {
    dialog.current!.showModal()
    // The focus goes to Cancel, at the end, and on a small phone it would hide the start of the warning.
    dialog.current!.scrollTop = 0
    look()
  }, [])

  async function leave(syncFirst: boolean) {
    setLeaving(true)
    setError('')
    const problem = await onLeave(syncFirst)
    if (!problem) return
    setError(problem)
    await look()
    setLeaving(false)
  }

  const count = unsynced?.length ?? 0
  const names = unsynced?.slice(0, 5).map(titleOf).join(', ')
  const waiting = busy || leaving || !unsynced
  return (
    <dialog className="leave" ref={dialog} aria-labelledby="leave-title" onClose={onClose} onCancel={e => { if (leaving) e.preventDefault() }}>
      <h1 id="leave-title">Sign out of MySwarm?</h1>
      {error && <p className="flash danger" role="alert"><Alert /><span>{error}</span></p>}
      <h2>What will be erased from this {place}</h2>
      <ul>
        <li>The copy of your reminders and files</li>
        <li>The access token</li>
      </ul>
      <h2>What you lose</h2>
      {!unsynced ? <p>{error ? 'Could not check.' : 'Checking that everything is on GitHub…'}</p>
        : !count ? <p>Nothing. Everything is already on GitHub.</p>
        : (
          <p className="flash danger"><Alert /><span>
            {count === 1 ? '1 change has not reached GitHub yet' : `${count} changes have not reached GitHub yet`}: <b>{names}{count > 5 && ` and ${count - 5} more`}</b>. If you sign out without saving, {count === 1 ? 'it is' : 'they are'} lost for good. Saving puts loose reminders into the memory.
          </span></p>
        )}
      <h2>What stays on GitHub</h2>
      <ul>
        <li>What is already in the memory, in <b>{repository}</b></li>
        <li>The token, valid until it expires or you delete it there</li>
      </ul>
      <h2>To sign in again</h2>
      <p>You will paste the repository address and the token. GitHub shows a token only once: if you did not save it, you will need to create another.</p>
      <div className="choices">
        <button type="button" className="button" disabled={leaving} onClick={() => dialog.current!.close()}>Cancel</button>
        {count > 0 && <button type="button" className="button risky" disabled={waiting} onClick={() => leave(false)}>Sign out without saving</button>}
        <button type="button" className="button primary" disabled={waiting} onClick={() => leave(count > 0)}>
          {leaving && <RefreshCw className="spin" />}{leaving ? 'Signing out…' : count ? 'Save everything and sign out' : 'Sign out'}
        </button>
      </div>
    </dialog>
  )
}
