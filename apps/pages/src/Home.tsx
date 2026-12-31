import { useEffect, useState } from 'react'
import { diffLines } from 'diff'
import type { Change, Commit } from '@shared-mind/model'
import { folderOf, isAttachment, titleOf } from '@shared-mind/utils'
import { FileText, GitCommit } from './icons.ts'

const relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto', style: 'short' })
function ago(date: Commit['date']) {
  const minutes = Math.round((new Date(date).getTime() - Date.now()) / 60_000)
  if (minutes > -1) return 'agora'
  if (minutes > -60) return relative.format(minutes, 'minute')
  if (minutes > -1440) return relative.format(Math.round(minutes / 60), 'hour')
  return relative.format(Math.round(minutes / 1440), 'day')
}

/** Always with milliseconds. They are 000 in the commits of others, because Git keeps only the seconds. */
const clock = (date: Commit['date']) => new Date(date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 })

const kinds = { added: 'criado', edited: 'editado', removed: 'apagado' }

export function Home({ version, exists, onOpen }: { version: number; exists(path: string): boolean; onOpen(path: string): void }) {
  const [commits, setCommits] = useState<Commit[]>()
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')

  async function load(after?: string) {
    try {
      const page = await window.brain.history(after)
      setCommits(commits => (after ? [...(commits ?? []), ...page] : page))
      setMore(page.length === 30)
    } catch (error) {
      setError((error as Error).message)
    }
  }
  useEffect(() => { load() }, [version])

  // The last change of each note that still exists. The files the app keeps for itself are not notes to go back to.
  const seen = new Set<string>()
  const recent = (commits ?? []).flatMap(commit => commit.changes.map(change => ({ path: change.path, date: commit.date })))
    .filter(({ path }) => path.endsWith('.md') && !/^(AGENTS|CLAUDE|GEMINI|index)\.md$|^graph\//.test(path) && exists(path) && !seen.has(path) && seen.add(path))
    .slice(0, 8)

  let day = ''
  return (
    <div className="dash">
    <section className="box recent" aria-label="Lembranças recentes">
      <header><h2 className="box-title">Lembranças recentes</h2></header>
      {commits && recent.length === 0 && <p className="empty">Nenhuma lembrança ainda. Escreva um lembrete ou peça para uma IA anotar algo.</p>}
      <ul>{recent.map(({ path, date }) => (
        <li key={path}><button title={path} onClick={() => onOpen(path)}><FileText /><span>{titleOf(path)}</span><small>{folderOf(path)} · {ago(date)}, {clock(date)}</small></button></li>
      ))}</ul>
    </section>
    <section className="box log" aria-label="Histórico de alterações">
      <header><h1>Histórico de alterações</h1></header>
      <div>
      {error && <p role="alert">Não foi possível ler o histórico: {error}</p>}
      {commits?.length === 0 && <p className="hint">Nada sincronizado ainda.</p>}
      {commits?.map(commit => {
        const date = new Date(commit.date).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
        const heading = date !== day && <h2>{date}</h2>
        day = date
        return <div key={commit.id}>{heading}<Entry commit={commit} exists={exists} onOpen={onOpen} /></div>
      })}
      {more && <button onClick={() => load(commits!.at(-1)!.id)}>Mostrar mais antigos</button>}
      </div>
    </section>
    </div>
  )
}

function Entry({ commit, exists, onOpen }: { commit: Commit; exists(path: string): boolean; onOpen(path: string): void }) {
  const [open, setOpen] = useState(false)
  const { changes } = commit
  const time = clock(commit.date)
  return (
    <div className="commit">
      <GitCommit />
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        <strong>{commit.message.split('\n')[0]}</strong>
        <small>{commit.author}, {time}, {changes.length ? `${changes.length} ${changes.length === 1 ? 'arquivo' : 'arquivos'}` : 'só o mapa foi refeito'}</small>
      </button>
      {open && <ul>{changes.map(change => <Row key={change.path} commit={commit.id} change={change} canOpen={exists(change.path)} onOpen={onOpen} />)}</ul>}
    </div>
  )
}

function Row({ commit, change, canOpen, onOpen }: { commit: string; change: Change; canOpen: boolean; onOpen(path: string): void }) {
  const [open, setOpen] = useState(false)
  const label = <><span className={`kind ${change.kind}`}>{kinds[change.kind]}</span> {change.path}</>
  return (
    <li>
      <div className="change">
        <button aria-expanded={open} disabled={isAttachment(change.path)} onClick={() => setOpen(!open)}>{label}</button>
        {canOpen && <button onClick={() => onOpen(change.path)}>Abrir</button>}
      </div>
      {open && <Diff commit={commit} path={change.path} />}
    </li>
  )
}

function Diff({ commit, path }: { commit: string; path: string }) {
  const [lines, setLines] = useState<{ text: string; kind: string }[]>()
  const [note, setNote] = useState('Carregando…')

  useEffect(() => {
    window.brain.versions(commit, path).then(({ before, after }) => {
      const parts = diffLines(before, after, { timeout: 2000 })
      if (!parts) return setNote('A mudança é grande demais para mostrar aqui.')
      const all = parts.flatMap(part =>
        part.value.replace(/\n$/, '').split('\n').map(text => ({ text, kind: part.added ? 'added' : part.removed ? 'removed' : '' })))
      // Only the lines around each change, like a git diff.
      const near = all.map((_, i) => all.slice(Math.max(0, i - 2), i + 3).some(line => line.kind))
      setLines(all.flatMap((line, i) => (near[i] ? [line] : near[i - 1] ? [{ text: '…', kind: 'gap' }] : [])).slice(0, 500))
      setNote(before === after || all.every(line => !line.kind) ? 'O arquivo está vazio.' : '')
    }, error => setNote(`Não foi possível ler: ${error.message}`))
  }, [commit, path])

  if (note) return <p className="hint">{note}</p>
  const sign: Record<string, string> = { added: '+ ', removed: '- ' }
  return <div className="diff" aria-label={`Mudanças em ${path}`}>{lines!.map((line, i) => <div key={i} className={line.kind}>{sign[line.kind] ?? '  '}{line.text}</div>)}</div>
}
