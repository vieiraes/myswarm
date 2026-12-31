import { useEffect, useRef, useState } from 'react'
import { titleOf } from '@shared-mind/utils'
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
    // The focus goes to Cancelar, at the end, and on a small phone it would hide the start of the warning.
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
      <h1 id="leave-title">Sair da Memória Web?</h1>
      {error && <p className="flash danger" role="alert"><Alert /><span>{error}</span></p>}
      <h2>O que será apagado deste {place}</h2>
      <ul>
        <li>A cópia dos lembretes e dos arquivos</li>
        <li>O token de acesso</li>
      </ul>
      <h2>O que você perde</h2>
      {!unsynced ? <p>{error ? 'Não foi possível conferir.' : 'Conferindo se está tudo no GitHub…'}</p>
        : !count ? <p>Nada. Tudo já está no GitHub.</p>
        : (
          <p className="flash danger"><Alert /><span>
            {count === 1 ? '1 alteração ainda não foi para o GitHub' : `${count} alterações ainda não foram para o GitHub`}: <b>{names}{count > 5 && ` e mais ${count - 5}`}</b>. Se sair sem guardar, {count === 1 ? 'ela se perde' : 'elas se perdem'} para sempre. Ao guardar, os lembretes soltos entram na memória.
          </span></p>
        )}
      <h2>O que continua no GitHub</h2>
      <ul>
        <li>O que já está na memória, em <b>{repository}</b></li>
        <li>O token, que vale até vencer ou até você apagar lá</li>
      </ul>
      <h2>Para entrar de novo</h2>
      <p>Você vai colar o endereço do repositório e o token. O GitHub só mostra o token uma vez: se não guardou, terá de criar outro.</p>
      <div className="choices">
        <button type="button" className="button" disabled={leaving} onClick={() => dialog.current!.close()}>Cancelar</button>
        {count > 0 && <button type="button" className="button risky" disabled={waiting} onClick={() => leave(false)}>Sair sem guardar</button>}
        <button type="button" className="button primary" disabled={waiting} onClick={() => leave(count > 0)}>
          {leaving && <RefreshCw className="spin" />}{leaving ? 'Saindo…' : count ? 'Guardar tudo e sair' : 'Sair'}
        </button>
      </div>
    </dialog>
  )
}
