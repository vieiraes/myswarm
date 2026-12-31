import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { SyncResult } from '@myswarm/model'
import { Alert, Check, Eye, RefreshCw } from './icons.ts'
import { Brand } from './Brand.tsx'
import { EXAMPLE, NEW_TOKEN } from './links.ts'
import { RepositoryStep, TokenStep } from './TokenGuide.tsx'

export const explain = (result: SyncResult & { ok: false }) =>
  ({
    offline: 'You are offline. Your notes are saved on this device.',
    auth: 'GitHub refused the token. Enter a valid one.',
    'not-found': 'Repository not found. Check the address and what the token can access.',
    public: 'This repository is public: anyone could read your notes.',
    'other-repo': result.message,
    failed: `Could not sync: ${result.message}`,
  })[result.error]

const problem = (result: SyncResult & { ok: false }): ReactNode =>
  ({
    offline: <><b>You are offline.</b> Check your internet connection and try again.</>,
    auth: <><b>GitHub refused the token.</b> Check that it has not expired, that the notes repository was selected and that Contents is set to Read and write. <a href={NEW_TOKEN} target="_blank" rel="noreferrer">Create another token</a></>,
    'not-found': <><b>Repository not found.</b> Check the address, which starts with https://. If it is right, the token cannot access this repository: create another token and select the repository.</>,
    public: <><b>This repository is public.</b> Anyone could read your notes. On GitHub, open Settings, then Change visibility, and make it private. Or create a new repository.</>,
    'other-repo': <><b>{result.message}.</b> To switch repositories, cancel, click Sign out and connect the other one.</>,
    failed: <><b>Could not connect.</b> {result.message}</>,
  })[result.error]

const STEP = 'myswarm-step'
const titles = ['Create a repository just for your notes', 'Create a token just for that repository', 'Paste both here']

/** `help` is the address of the help page. Only the web version has one, and only there the sync passes through a server. */
export function Connect({ help, url, reason, onDone, onCancel }: { help?: string; url?: string; reason?: string; onDone(result: SyncResult & { ok: true }): void; onCancel?(): void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ReactNode>(reason ?? '')
  const [visible, setVisible] = useState(false)
  // Coming back from the GitHub tab must land on the same step.
  const [step, setStep] = useState(() => (url ? 2 : Math.min(2, Number(sessionStorage.getItem(STEP)) || 0)))
  const heading = useRef<HTMLButtonElement>(null)
  const moved = useRef(false)

  function go(to: number) {
    moved.current = true
    sessionStorage.setItem(STEP, String(to))
    setStep(to)
  }
  useEffect(() => { if (moved.current) heading.current?.focus() }, [step])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    const result = await window.brain.connect(String(data.get('url')), String(data.get('token')))
    setBusy(false)
    if (result.ok) {
      sessionStorage.removeItem(STEP)
      onDone(result)
    } else setError(problem(result))
  }

  const form = (
    <form onSubmit={submit}>
      {error && <p className="flash danger" role="alert"><Alert /><span>{error}</span></p>}
      <label>
        Repository
        <input name="url" type="url" required placeholder={EXAMPLE} autoComplete="off" autoCapitalize="off" spellCheck={false} defaultValue={url} readOnly={!!url || busy} />
      </label>
      <div className="secret">
        <label>
          Access token
          <input name="token" type={visible ? 'text' : 'password'} required placeholder="github_pat_…" autoFocus={!!url} autoComplete="off" autoCapitalize="off" spellCheck={false} readOnly={busy} />
        </label>
        <button type="button" className="button" aria-pressed={visible} onClick={() => setVisible(!visible)}><Eye /> {visible ? 'Hide' : 'Show'}</button>
      </div>
      <button className="button primary wide" disabled={busy}>{busy && <RefreshCw className="spin" />}{busy ? 'Connecting…' : 'Connect'}</button>
      {onCancel && <button type="button" className="button wide" onClick={onCancel}>Cancel</button>}
      <p className="hint">The token works like a password and is stored only on this device. Do not share it.</p>
    </form>
  )

  const top = <header className="topbar"><Brand />{help && <a className="button" href={help} target="_blank">Help</a>}</header>
  const foot = <p className="hint independent">MySwarm is an independent project, not affiliated with GitHub.</p>

  if (url) return <main className="connect">{top}<div className="known"><h1>Enter a new token</h1><div className="box"><div>{form}</div></div>{foot}</div></main>

  const panels = [<RepositoryStep next={() => go(1)} />, <TokenStep next={() => go(2)} />, form]
  return (
    <main className="connect">
      {top}
      <div className="columns">
        <div className="pitch">
          <h1>One memory for all your AIs.</h1>
          <p className="lead">A single knowledge base for your projects. What one AI writes down, all of them can read.</p>
          <p><b>The notes are yours.</b> They live in a private repository in your GitHub account, not with whoever made this site. No sign-up, no password.</p>
          {help && <p className="hint">On the web, syncing goes through this site’s server, which only forwards it to GitHub and stores nothing.</p>}
        </div>
        <div className="box steps">
          <ol>
            {titles.map((title, i) => (
              <li key={title} data-state={i < step ? 'done' : i === step ? 'open' : 'next'}>
                <span className="number" aria-hidden="true">{i < step ? <Check /> : i + 1}</span>
                <h2><button type="button" ref={i === step ? heading : undefined} aria-expanded={i === step} onClick={() => go(i)}>{title}{i < step && <span className="sr-only">, done</span>}</button></h2>
                {i === step && <div className="panel">{panels[i]}</div>}
              </li>
            ))}
          </ol>
          {step < 2 && <button type="button" className="skip" onClick={() => go(2)}>I already have the address and the token</button>}
        </div>
      </div>
      {foot}
    </main>
  )
}
