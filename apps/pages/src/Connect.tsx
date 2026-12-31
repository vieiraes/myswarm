import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { SyncResult } from '@shared-mind/model'
import { Alert, Check, Eye, RefreshCw } from './icons.ts'
import { Brand } from './Brand.tsx'
import { EXAMPLE, NEW_TOKEN } from './links.ts'
import { RepositoryStep, TokenStep } from './TokenGuide.tsx'

export const explain = (result: SyncResult & { ok: false }) =>
  ({
    offline: 'Sem conexão. Suas notas estão salvas neste aparelho.',
    auth: 'O GitHub recusou o token. Informe um token válido.',
    'not-found': 'Repositório não encontrado. Confira o endereço e o acesso do token.',
    public: 'Esse repositório é público: qualquer pessoa leria as suas notas.',
    'other-repo': result.message,
    failed: `Não foi possível sincronizar: ${result.message}`,
  })[result.error]

const problem = (result: SyncResult & { ok: false }): ReactNode =>
  ({
    offline: <><b>Sem conexão.</b> Confira a internet e tente de novo.</>,
    auth: <><b>O GitHub recusou o token.</b> Confira se ele não venceu, se o repositório das notas foi escolhido e se Contents está em Read and write. <a href={NEW_TOKEN} target="_blank" rel="noreferrer">Criar outro token</a></>,
    'not-found': <><b>Repositório não encontrado.</b> Confira o endereço, que começa com https://. Se ele estiver certo, o token não tem acesso a esse repositório: crie outro e escolha ele.</>,
    public: <><b>Esse repositório é público.</b> Qualquer pessoa leria as suas notas. No GitHub, abra Settings, depois Change visibility, e marque como privado. Ou crie um repositório novo.</>,
    'other-repo': <><b>{result.message}.</b> Para trocar de repositório, cancele, clique em Sair e conecte o outro.</>,
    failed: <><b>Não foi possível conectar.</b> {result.message}</>,
  })[result.error]

const STEP = 'memoria-web-step'
const titles = ['Crie um repositório só para as notas', 'Crie um token só para esse repositório', 'Cole os dois aqui']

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
        Repositório
        <input name="url" type="url" required placeholder={EXAMPLE} autoComplete="off" autoCapitalize="off" spellCheck={false} defaultValue={url} readOnly={!!url || busy} />
      </label>
      <div className="secret">
        <label>
          Token de acesso
          <input name="token" type={visible ? 'text' : 'password'} required placeholder="github_pat_…" autoFocus={!!url} autoComplete="off" autoCapitalize="off" spellCheck={false} readOnly={busy} />
        </label>
        <button type="button" className="button" aria-pressed={visible} onClick={() => setVisible(!visible)}><Eye /> {visible ? 'Esconder' : 'Mostrar'}</button>
      </div>
      <button className="button primary wide" disabled={busy}>{busy && <RefreshCw className="spin" />}{busy ? 'Conectando…' : 'Conectar'}</button>
      {onCancel && <button type="button" className="button wide" onClick={onCancel}>Cancelar</button>}
      <p className="hint">O token vale como uma senha e fica guardado só neste aparelho. Não envie a ninguém.</p>
    </form>
  )

  const top = <header className="topbar"><Brand />{help && <a className="button" href={help} target="_blank">Ajuda</a>}</header>
  const foot = <p className="hint independent">Memória Web é um projeto independente, sem vínculo com o GitHub.</p>

  if (url) return <main className="connect">{top}<div className="known"><h1>Informe um novo token</h1><div className="box"><div>{form}</div></div>{foot}</div></main>

  const panels = [<RepositoryStep next={() => go(1)} />, <TokenStep next={() => go(2)} />, form]
  return (
    <main className="connect">
      {top}
      <div className="columns">
        <div className="pitch">
          <h1>Um caderno para você e as suas IAs.</h1>
          <p className="lead">O que uma anota, a outra lê. Você não precisa explicar tudo de novo.</p>
          <p><b>As notas são suas.</b> Ficam num repositório privado da sua conta do GitHub. Elas não vêm para quem fez este site. Sem cadastro e sem senha.</p>
          {help && <p className="hint">Na versão web, a sincronização passa pelo servidor deste site, que apenas repassa ao GitHub e não guarda nada.</p>}
        </div>
        <div className="box steps">
          <ol>
            {titles.map((title, i) => (
              <li key={title} data-state={i < step ? 'done' : i === step ? 'open' : 'next'}>
                <span className="number" aria-hidden="true">{i < step ? <Check /> : i + 1}</span>
                <h2><button type="button" ref={i === step ? heading : undefined} aria-expanded={i === step} onClick={() => go(i)}>{title}{i < step && <span className="sr-only">, concluído</span>}</button></h2>
                {i === step && <div className="panel">{panels[i]}</div>}
              </li>
            ))}
          </ol>
          {step < 2 && <button type="button" className="skip" onClick={() => go(2)}>Já tenho o endereço e o token</button>}
        </div>
      </div>
      {foot}
    </main>
  )
}
