import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Brand } from './Brand.tsx'
import { LinkBox } from './LinkBox.tsx'
import { Core, Forget } from './Core.tsx'
import { Kind, kindOf, type KindFolder } from './Kind.tsx'
import { Leave } from './Leave.tsx'
import { Command, FilePlus, Files, GitFork, House, LogOut, Menu, Note as Sheet, PanelLeft, PanelRight, Paperclip, RefreshCw, Repo, Search, Trash2, X } from './icons.ts'
import type { Note, SyncResult } from '@myswarm/model'
import { buildMap, descriptionOf, folderOf, isNote, isValidName, linkResolver, maskCode, projectNote, projectText, titleOf } from '@myswarm/utils'
import { AddProject, dropProject, keptProject } from './AddProject.tsx'
import { Attachment } from './Attachment.tsx'
import { Connect, explain } from './Connect.tsx'
import { Editor } from './Editor.tsx'
import { Explorer } from './Explorer.tsx'
import { GraphView } from './GraphView.tsx'
import { Home } from './Home.tsx'
import { Palette, type Choice } from './Palette.tsx'
import { QuickNotes } from './QuickNotes.tsx'
import { useQuick } from './useQuick.ts'

const GRAPH = 'graph:'
const QUICK = 'quick:'
/** Tabs that are not a file. */
const isScreen = (tab: string) => tab === GRAPH || tab === QUICK
const isLeftover = (note: Note) => /(^|\/)(Untitled|Sem título)( \d+)?\.md$/.test(note.path) && !note.text.trim()
const small = () => matchMedia('(max-width: 768px)').matches
/** A typed name becomes one file: a slash in it would silently make a folder. */
function pathOf(folder: string, name: string) {
  if (!isValidName(name)) throw new Error(`The name "${name}" cannot contain \\ / : * ? " < > | # ^ [ ] or start or end with a dot`)
  return `${folder && `${folder}/`}${name}.md`
}
const messageOf = (error: unknown) => (error as Error).message.replace(/^Error invoking remote method '[^']*': (Error: )?/, '')

/** `help` is the address of the help page, where there is one. */
export function App({ help }: { help?: string }) {
  const [linking, setLinking] = useState(false)
  const [leaving, setLeaving] = useState(false)
  /** Address in the window that adds a project, while it is open. */
  const [adding, setAdding] = useState<string>()
  /** Notes only on this device, by choice, and memories changed here that GitHub does not have yet. */
  const [loose, setLoose] = useState<string[]>([])
  const [unsent, setUnsent] = useState<string[]>([])
  const [forgetting, setForgetting] = useState<string>()
  const [fading, setFading] = useState<string>()
  /** The rename in course, and where the last one took the note. */
  const moving = useRef<Promise<unknown>>(undefined)
  const settled = useRef<{ from: string; to: string }>(undefined)
  const [url, setUrl] = useState<string | null>()
  const [asking, setAsking] = useState(false)
  const [notes, setNotes] = useState<Note[]>([])
  const [files, setFiles] = useState<string[]>([])
  const [tabs, setTabs] = useState<string[]>([])
  const [active, setActive] = useState<string>()
  const [left, setLeft] = useState<'files' | 'search' | null>(null)
  const [right, setRight] = useState(() => matchMedia('(min-width: 1100px)').matches)
  const [palette, setPalette] = useState<'notes' | 'commands'>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [version, setVersion] = useState(0)
  const [revision, setRevision] = useState(0)
  const [fresh, setFresh] = useState<string>()
  const pending = useRef(new Map<string, string>())
  const timer = useRef(0)
  const creating = useRef(false)
  const syncing = useRef(false)
  const asked = useRef(false)
  const [created, setCreated] = useState(0)
  const picker = useRef<HTMLInputElement>(null)

  const paths = useMemo(() => [...notes.map(n => n.path), ...files], [notes, files])
  const resolve = useMemo(() => linkResolver(paths), [paths])
  // The map reads every note, too slow for each key on a phone. It follows the saves instead.
  const [mapped, setMapped] = useState<Note[]>([])
  const shown = useRef(notes)
  shown.current = notes
  const map = useMemo(() => buildMap(mapped, files), [mapped, files])
  const cited = useMemo(() => map.edges.filter(e => e.type === 'EXTRACTED'), [map])
  const current = useRef(active)
  current.current = active
  const note = notes.find(n => n.path === active)
  const quick = useQuick({
    connected: !!url, open: active === QUICK && !asking,
    onResult: result => {
      if (result.ok) return setNotice('A quick note was changed in two places at once. Both versions are in the list.')
      if (result.error === 'auth') setAsking(true)
      setNotice(explain(result))
    },
  })

  async function reload() {
    const [nextNotes, nextFiles] = [await window.brain.load(), await window.brain.files()]
    const [nextLoose, waiting] = [await window.brain.loose(), await window.brain.unsynced()]
    setLoose(nextLoose)
    setUnsent([...new Set([...waiting, ...pending.current.keys()])].filter(path => !nextLoose.includes(path)))
    const known = new Set([...nextNotes.map(n => n.path), ...nextFiles, GRAPH, QUICK])
    // What is being typed is newer than the disk.
    const current = nextNotes.map(note => ({ ...note, text: pending.current.get(note.path) ?? note.text }))
    setNotes(current)
    setMapped(current)
    setFiles(nextFiles)
    setVersion(version => version + 1)
    setTabs(tabs => tabs.filter(tab => known.has(tab)))
    setActive(active => (active && known.has(active) ? active : undefined))
  }

  /** Writes what was typed. An edit stays pending until the write succeeds. */
  async function flush() {
    clearTimeout(timer.current)
    if (pending.current.size) setMapped(shown.current)
    // All at once, not one after the other: the app may be closing.
    await Promise.all([...pending.current].map(async ([path, text]) => {
      await window.brain.write(path, text)
      if (pending.current.get(path) === text) pending.current.delete(path)
    }))
  }

  const attempt = async (action: () => Promise<unknown>) => {
    try {
      await flush()
      await action()
    } catch (error) {
      setNotice(messageOf(error))
    }
  }

  function edit(path: string, text: string) {
    pending.current.set(path, text)
    if (!loose.includes(path)) setUnsent(unsent => (unsent.includes(path) ? unsent : [...unsent, path]))
    setNotes(notes => notes.map(n => (n.path === path ? { path, text } : n)))
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => attempt(async () => {}), 500)
  }

  function finished(result: SyncResult) {
    if (result.ok) {
      setStatus(`Synced at ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 })}`)
      if (result.conflicts.length) setNotice(`There was a conflict. Your version was kept in: ${result.conflicts.map(titleOf).join(', ')}`)
    } else {
      setStatus(result.error === 'offline' ? 'Offline' : 'Not synced')
      if (result.error === 'auth') setAsking(true)
      setNotice(explain(result))
    }
  }

  async function sync(how: 'pull' | 'sync' = 'sync') {
    if (busy) {
      // A click during a rename must not be lost: it runs as soon as the app is free.
      if (how === 'sync' && !syncing.current) asked.current = true
      return
    }
    // Locked before the first wait, so nothing is typed over a version about to change.
    setBusy(true)
    syncing.current = true
    setStatus('Syncing…')
    await attempt(async () => {
      finished(await window.brain[how]())
      await reload()
      setRevision(revision => revision + 1)
    })
    syncing.current = false
    setBusy(false)
  }
  useEffect(() => {
    if (busy || !asked.current) return
    asked.current = false
    if (url) sync()
  }, [busy, url])

  /** Puts a note in the memory, or takes it out. True once GitHub confirmed. */
  async function connect(path: string, how: 'remember' | 'forget') {
    if (busy) return false
    setBusy(true)
    if (how === 'forget') setFading(path)
    setStatus(how === 'remember' ? 'Sending to GitHub…' : 'Forgetting…')
    let done = false
    await attempt(async () => {
      const result = await window.brain[how](path)
      finished(result)
      done = result.ok
      if (done) setStatus(how === 'remember' ? 'Remembered. Your AIs can read it now.' : 'Forgotten. The GitHub history still keeps the old version.')
      await reload()
      setRevision(revision => revision + 1)
    })
    setFading(undefined)
    setBusy(false)
    return done
  }

  /** Erases this device's copy and goes back to the connection. Returns the reason when it stays. */
  async function leave(syncFirst: boolean) {
    setBusy(true)
    try {
      if (syncFirst) {
        await flush()
        await quick.save()
        const sent = await window.brain.quickSync()
        if (!sent.ok) return `Nothing was erased. ${explain(sent)}`
        // Leaving erases the loose ones too, so keeping everything means remembering them first.
        let result = await window.brain.sync()
        for (const path of await window.brain.loose()) if (result.ok && !result.conflicts.length) result = await window.brain.remember(path)
        if (!result.ok || result.conflicts.length) {
          await reload()
          setRevision(revision => revision + 1)
          return result.ok
            ? `Everything was synced, but there was a conflict. Your version was kept in: ${result.conflicts.map(titleOf).join(', ')}. Check it before you sign out.`
            : `Nothing was erased. ${explain(result)}`
        }
      }
      clearTimeout(timer.current)
      pending.current.clear()
      quick.reset()
      await window.brain.disconnect()
      setLeaving(false)
      setLinking(false)
      setActive(undefined)
      setTabs([])
      setNotes([])
      setMapped([])
      setFiles([])
      setQuery('')
      setStatus('')
      setNotice('')
      setLeft(null)
      setLoose([])
      setUnsent([])
      setUrl(null)
    } catch (error) {
      return messageOf(error)
    } finally {
      setBusy(false)
    }
  }

  function show(tab?: string) {
    if (tab) setTabs(tabs => (tabs.includes(tab) ? tabs : [...tabs, tab]))
    setActive(tab)
    if (small()) {
      setLeft(null)
      setRight(false)
    }
  }

  async function create(path: string) {
    creating.current = true
    await attempt(async () => {
      // Asks the disk, not the screen: writing over a note that is not on screen yet would erase it.
      const existing = linkResolver((await window.brain.load()).map(n => n.path))(titleOf(path))
      if (!existing) await window.brain.write(path, '', true)
      await reload()
      show(existing ?? path)
    })
    creating.current = false
    setCreated(created => created + 1)
  }

  // A note nobody named and nobody wrote in is a leftover of "New reminder": it goes away once the person leaves it.
  // An empty note with a name, or one that another note links to, stays: the name already says something.
  useEffect(() => {
    if (busy || !url || creating.current) return
    const leftovers = notes.filter(n => n.path !== active && isLeftover(n) && !map.edges.some(e => e.to === n.path && e.type === 'EXTRACTED')).map(n => n.path)
    if (!leftovers.length) return
    attempt(async () => {
      // The disk decides, not the screen: something may have been written there meanwhile.
      const saved = (await window.brain.load()).filter(isLeftover).map(n => n.path)
      for (const path of leftovers) if (!creating.current && path !== current.current && !pending.current.has(path) && saved.includes(path)) await window.brain.remove(path)
      await reload()
    })
  }, [notes, active, busy, url, created])

  function createIn(folder: string) {
    let path = `${folder}/Untitled.md`
    for (let i = 2; resolve(titleOf(path)); i++) path = `${folder}/Untitled ${i}.md`
    setFresh(path)
    create(path)
  }

  /** Writes the memory of a project, or opens the one it has. Returns the reason when it cannot. */
  async function addProject(url: string, name: string) {
    if (busy) return 'The app is syncing. Try again in a moment.'
    try {
      await flush()
      // Asks the disk, not the screen, as create does.
      const existing = projectNote(await window.brain.load(), url)
      const path = existing ?? pathOf('projects', name)
      if (!existing) {
        if ((await window.brain.load()).some(n => titleOf(n.path).toLowerCase() === name.toLowerCase())) return `There is already a reminder called "${name}". Choose another name.`
        await window.brain.write(path, projectText(url))
        await reload()
        sync()
      }
      show(path)
    } catch (error) {
      return messageOf(error)
    }
  }

  /** A quick note becomes a reminder, linked to the chosen one, and goes to GitHub. */
  async function remember(id: string, target?: string) {
    if (busy) return
    setBusy(true)
    await attempt(async () => {
      await quick.save()
      const path = await window.brain.quickConnect(id, target)
      await reload()
      await quick.reload()
      show(path)
      // Runs as soon as the app is free.
      asked.current = true
      quick.sync()
    })
    setBusy(false)
  }

  function open(target: string) {
    const path = paths.includes(target) ? target : resolve(target)
    if (path) show(path)
    else create(`${target.includes('/') ? '' : 'notes/'}${target}.md`)
  }

  function close(tab: string) {
    const rest = tabs.filter(t => t !== tab)
    setTabs(rest)
    if (active === tab) setActive(rest[Math.min(tabs.indexOf(tab), rest.length - 1)])
  }

  const move = (from: string, to: string) => attempt(async () => {
    // Locked, or a letter typed meanwhile would be saved under the old name.
    setBusy(true)
    try {
      await window.brain.rename(from, to)
      setTabs(tabs => tabs.map(t => (t === from ? to : t)))
      setActive(active => (active === from ? to : active))
      settled.current = { from, to }
      await reload()
    } finally {
      setBusy(false)
    }
  })
  const rename = (from: string, name: string) => { moving.current = attempt(async () => { await move(from, pathOf(folderOf(from), name)) }) }

  /** The answer to "This is about": the folder where the reminder will be remembered. */
  async function choose(path: string, folder: KindFolder) {
    // A title still being typed is kept first.
    settled.current = undefined
    if (document.activeElement instanceof HTMLInputElement && document.activeElement.classList.contains('title')) document.activeElement.blur()
    await moving.current
    const last = settled.current as { from: string; to: string } | undefined
    const from = last?.from === path ? last.to : path
    if (from === fresh) setFresh(pathOf(folder, titleOf(from)))
    await move(from, pathOf(folder, titleOf(from)))
  }

  const remove = (path: string) => confirm(`Delete "${titleOf(path)}"?`) && attempt(async () => {
    close(path)
    await window.brain.remove(path)
    await reload()
  })

  const attach = (list: Iterable<File>) => attempt(async () => {
    const chosen = [...list]
    if (!chosen.length) return
    setBusy(true)
    setStatus('Converting…')
    try {
      let added = ''
      const refused: string[] = []
      for (const file of chosen) {
        try {
          if (isNote(file.name)) {
            const taken = linkResolver((await window.brain.load()).map(n => n.path))
            let path = `notes/${file.name}`
            for (let i = 2; taken(titleOf(path)); i++) path = `notes/${titleOf(file.name)} ${i}.md`
            await window.brain.write(path, await file.text(), true)
            added = path
          } else added = await window.brain.attach(file.name, new Uint8Array(await file.arrayBuffer()))
        } catch (error) {
          refused.push(messageOf(error))
        }
      }
      await reload()
      if (added) show(added)
      if (refused.length) setNotice(refused.join('. '))
    } finally {
      setStatus('')
      setBusy(false)
    }
  })

  useEffect(() => {
    window.brain.repository().then(async url => {
      if (url) await reload()
      // An address to keep on the home screen of the phone: it opens ready to write.
      if (url && location.hash === '#quick') show(QUICK)
      setUrl(url)
      if (url) sync('pull')
    }).catch(error => setNotice(messageOf(error)))
    const leave = () => { attempt(async () => {}) }
    document.addEventListener('visibilitychange', leave)
    addEventListener('pagehide', leave)
    return () => {
      document.removeEventListener('visibilitychange', leave)
      removeEventListener('pagehide', leave)
    }
  }, [])

  const commands: (Choice & { key?: string })[] = [
    { label: 'Home', run: () => show() },
    { label: 'New reminder', key: 'n', run: () => createIn('notes') },
    { label: 'Quick notes', run: () => show(QUICK) },
    { label: 'Add project', run: () => setAdding('') },
    { label: 'Open reminder', key: 'o', run: () => setPalette('notes') },
    { label: 'Open graph', key: 'g', run: () => show(GRAPH) },
    { label: 'Search all reminders', key: 'shift+f', run: () => setLeft('search') },
    { label: 'Sync this device with the web', key: 'shift+s', run: () => sync() },
    { label: 'Add file', run: () => picker.current!.click() },
    { label: 'Show or hide memory', run: () => setLeft(left ? null : 'files') },
    { label: 'Show or hide links', run: () => setRight(!right) },
    { label: 'Close tab', key: 'w', run: () => active && close(active) },
    ...(active && !isScreen(active) ? [{ label: 'Delete current file', run: () => { remove(active) } }] : []),
    { label: 'Change GitHub token', run: () => { setNotice(''); setAsking(true) } },
    { label: 'Sign out', run: () => setLeaving(true) },
  ]
  const latest = useRef(commands)
  latest.current = commands
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || document.querySelector('dialog[open], .connect')) return
      const key = (event.shiftKey ? 'shift+' : '') + event.key.toLowerCase()
      const command = key === 'p' ? { run: () => setPalette('commands') } : latest.current.find(c => c.key === key)
      if (!command) return
      event.preventDefault()
      // React drops the blur of a field it removes, and with it a title typed and not confirmed.
      if (document.activeElement?.matches('input.title')) (document.activeElement as HTMLElement).blur()
      command.run()
    }
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  }, [])

  const toast = notice && (
    <div className="notice" role="alert"><span>{notice}</span><button className="icon" aria-label="Dismiss notice" onClick={() => setNotice('')}><X /></button></div>
  )
  if (url === undefined) return <>{toast}</>
  if (!url || asking) {
    return (
      <Connect
        help={help}
        url={url ?? undefined}
        reason={notice}
        onCancel={asking ? () => { setAsking(false); setNotice('') } : undefined}
        onDone={async result => {
          // Notes first: on an empty screen, opening a note by name would create a duplicate.
          await reload()
          setUrl(await window.brain.repository())
          if (!asking) {
            setLinking(true)
            setAdding(keptProject())
          }
          dropProject()
          setAsking(false)
          setNotice('')
          finished(result)
        }}
      />
    )
  }

  const outgoing = map.edges.filter(e => e.from === active && e.type === 'EXTRACTED')
  const backlinks = map.edges.filter(e => e.to === active && e.type === 'EXTRACTED')
  const suggested = map.edges.filter(e => (e.from === active || e.to === active) && e.type === 'INFERRED')
  const words = note ? (maskCode(note.text).match(/[\p{L}\p{N}]+/gu)?.length ?? 0) : 0
  const links = (title: string, items: string[]) => (
    <section>
      <h2>{title} <span className="count">{items.length}</span></h2>
      <ul>{items.map(path => <li key={path}><button className="row" title={path} onClick={() => open(path)}>{titleOf(path)}</button></li>)}</ul>
    </section>
  )
  const repository = new URL(url).pathname.slice(1).replace(/\.git$/, '')
  const nameOf = (tab: string) => (tab === GRAPH ? 'Graph' : tab === QUICK ? 'Quick notes' : titleOf(tab))
  const icon = (label: string, picture: ReactNode, run: () => void, pressed?: boolean, short = label) => (
    <button className="icon named" aria-label={label} title={label} aria-pressed={pressed} onClick={run}>{picture}<span>{short}</span></button>
  )
  const syncIcon = <RefreshCw className={busy ? 'spin' : ''} />

  return (
    <div className="app" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); attach(e.dataTransfer.files) }}>
      <input ref={picker} type="file" multiple hidden aria-label="Choose files" onChange={e => { attach(e.target.files!).then(() => { if (picker.current) picker.current.value = '' }) }} />

      <header className="topbar">
        <Brand />
        <p className="repo"><Repo /><span>{repository}</span></p>
        <button className="button jump" onClick={() => setPalette('notes')}><Search /> Go to a reminder <kbd>Ctrl O</kbd></button>
        {help && <a className="button" href={help} target="_blank">Help</a>}
        <button className="button" onClick={() => setLeaving(true)}><LogOut /> Sign out</button>
      </header>
      <div className="ribbon" role="toolbar" aria-label="Actions">
        {icon('Home', <House />, () => show(), !active)}
        {icon('Memory', <PanelLeft />, () => setLeft(left === 'files' ? null : 'files'), left === 'files')}
        {icon('Search', <Search />, () => setLeft(left === 'search' ? null : 'search'), left === 'search')}
        {icon('New reminder', <FilePlus />, () => createIn('notes'))}
        {icon('Quick notes', <Sheet />, () => show(QUICK), active === QUICK)}
        {icon('Graph', <GitFork />, () => show(GRAPH), active === GRAPH)}
        {icon('Add file', <Paperclip />, () => picker.current!.click())}
        {icon('Commands', <Command />, () => setPalette('commands'))}
        {icon('Sync', syncIcon, () => sync())}
      </div>

      {(left || (right && note)) && <div className="shade" onClick={() => { setLeft(null); setRight(false) }} />}

      {left && (
        <aside className="left" aria-label={left === 'files' ? 'Memory panel' : 'Search panel'}>
          {left === 'files' ? <Explorer paths={paths} current={active} onOpen={show} onCreate={createIn} /> : (
            <SearchPanel notes={notes} query={query} onQuery={setQuery} onOpen={show} />
          )}
        </aside>
      )}

      <main>
        <div className="tabs" role="tablist" aria-label="Tabs">
          {tabs.map(tab => (
            <div key={tab} className="tab" data-active={tab === active || undefined} onAuxClick={e => e.button === 1 && close(tab)}>
              <button role="tab" aria-selected={tab === active} onClick={() => setActive(tab)}>{nameOf(tab)}</button>
              <button className="icon" aria-label={`Close ${nameOf(tab)}`} onClick={() => close(tab)}><X /></button>
            </div>
          ))}
        </div>
        <header>
          <span className="menu">{icon('Menu', <Menu />, () => setLeft('files'))}</span>
          <span className="where">{active && isScreen(active) ? nameOf(active) : !active ? 'Home' : active.replace(/\.md$/, '').split('/').join(' / ')}</span>
          {active && !isScreen(active) && icon('Delete', <Trash2 />, () => remove(active))}
          <span className="menu">{icon('Commands', <Command />, () => setPalette('commands'))}</span>
          {note && icon('Links', <PanelRight />, () => setRight(!right), right)}
        </header>

        {active === GRAPH && <GraphView map={map} onOpen={open} current={tabs.findLast(t => !isScreen(t))} />}
        {active === QUICK && <QuickNotes quick={quick} reminders={notes.map(n => n.path)} busy={busy} onOpen={show} onConnect={remember} />}
        {note && (
          <article key={note.path}>
            <div className="thread" data-state={loose.includes(note.path) ? 'loose' : unsent.includes(note.path) ? 'changed' : 'kept'}>
              <span>{loose.includes(note.path) ? 'Loose: only on this device. Your AIs cannot read it yet.' : unsent.includes(note.path) ? 'Changed here. Your AIs still read the previous version.' : 'In memory. Your AIs can read it.'}</span>
              {loose.includes(note.path) ? <button className="button primary" disabled={busy} onClick={() => connect(note.path, 'remember')}>Remember</button>
                : unsent.includes(note.path) ? <button className="button" disabled={busy} onClick={() => sync()}>Sync</button>
                : <button className="button" disabled={busy} onClick={() => setForgetting(note.path)}>Forget</button>}
            </div>
            <Title value={titleOf(note.path)} fresh={note.path === fresh} disabled={busy} onRename={name => rename(note.path, name)} />
            {loose.includes(note.path) && kindOf(note.path) && <Kind value={kindOf(note.path)!} onChoose={folder => choose(note.path, folder)} />}
            <Editor text={note.text} revision={revision} readOnly={busy} titles={notes.map(n => titleOf(n.path))} exists={target => !!resolve(target)} onOpen={open} onChange={text => edit(note.path, text)} />
          </article>
        )}
        {active && files.includes(active) && (
          <article key={active}>
            <h1 className="title">{titleOf(active)}</h1>
            <Attachment path={active} onOpen={show}
              description={notes.find(n => n.path === descriptionOf(active, at => notes.find(n => n.path === at)?.text))?.path} />
          </article>
        )}
        {!active && (
          <article className="home">
            <Core repository={repository} paths={paths} links={cited} loose={loose} unsent={unsent} busy={busy} fading={fading} onOpen={show} onCreate={() => createIn('notes')} onAttach={() => picker.current!.click()}
              onRemember={path => connect(path, 'remember')} onForget={setForgetting} onSync={() => sync()} />
            <div className="actions">
              <button className="button" onClick={() => setAdding('')}><Repo /> Add project</button>
              {!linking && <button className="button" onClick={() => setLinking(true)}>Connect an AI</button>}
              <button className="button only-small" onClick={() => setLeaving(true)}><LogOut /> Sign out</button>
            </div>
            {linking && <LinkBox url={url} onClose={() => setLinking(false)} />}
            <Home version={version} exists={path => paths.includes(path)} onOpen={show} />
          </article>
        )}
      </main>

      {right && note && (
        <aside className="right" aria-label="Reminder links">
          {links('Mentioned by', backlinks.map(e => e.from))}
          {links('Links', outgoing.map(e => e.to))}
          {links('Suggested links', suggested.map(e => (e.from === active ? e.to : e.from)))}
        </aside>
      )}

      <footer>
        <span role="status">{status}</span>
        {note && <span>{backlinks.length} mentions</span>}
        {note && <span>{words} words</span>}
      </footer>

      <nav className="bottom" aria-label="Navigation">
        {icon('Home', <House />, () => show(), !active)}
        {icon('Memory', <Files />, () => setLeft('files'))}
        {icon('Search', <Search />, () => setLeft('search'))}
        {icon('New reminder', <FilePlus />, () => createIn('notes'), undefined, 'New')}
        {icon('Quick notes', <Sheet />, () => show(QUICK), active === QUICK, 'Quick')}
        {icon('Graph', <GitFork />, () => show(GRAPH))}
        {icon('Sync', syncIcon, () => sync())}
      </nav>

      {palette === 'notes' && (
        <Palette hint="Open or create a reminder" onClose={() => setPalette(undefined)} onCreate={name => attempt(async () => create(pathOf('notes', name)))}
          choices={paths.map(path => ({ label: titleOf(path), detail: folderOf(path), run: () => show(path) }))} />
      )}
      {palette === 'commands' && <Palette hint="Choose a command" onClose={() => setPalette(undefined)} choices={commands} />}
      {forgetting && <Forget path={forgetting} onClose={() => setForgetting(undefined)} onForget={() => connect(forgetting, 'forget')} />}
      {adding !== undefined && <AddProject address={adding} onAdd={addProject} onClose={() => setAdding(undefined)} />}
      {leaving && (
        <Leave place={help ? 'browser' : 'device'} repository={repository} busy={busy} onLeave={leave} onClose={() => setLeaving(false)}
          check={async () => { await flush(); await quick.save(); return [...await window.brain.unsynced(), ...await window.brain.quickUnsynced()] }} />
      )}
      {toast}
    </div>
  )
}

function Title({ value, fresh, disabled, onRename }: { value: string; fresh: boolean; disabled: boolean; onRename(name: string): void }) {
  const [text, setText] = useState(value)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (fresh) input.current!.select() }, [])
  const done = () => {
    const name = text.trim()
    if (name && name !== value) onRename(name)
    // Shows the current name until the rename lands, or for good if it is refused.
    setText(value)
  }
  return (
    <input ref={input} className="title" aria-label="Title" value={text} disabled={disabled} onChange={e => setText(e.target.value)} onBlur={done}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') setText(value)
      }} />
  )
}

function SearchPanel({ notes, query, onQuery, onOpen }: { notes: Note[]; query: string; onQuery(q: string): void; onOpen(path: string): void }) {
  const wanted = query.trim().toLowerCase()
  const found = !wanted ? [] : notes.flatMap(({ path, text }) => {
    const at = text.toLowerCase().indexOf(wanted)
    if (at < 0 && !titleOf(path).toLowerCase().includes(wanted)) return []
    return [{ path, piece: at < 0 ? '' : text.slice(Math.max(0, at - 40), at + wanted.length + 60) }]
  })
  return (
    <div className="search">
      <input autoFocus type="search" placeholder="Search" aria-label="Search reminders" value={query} onChange={e => onQuery(e.target.value)} />
      {wanted && <p className="hint">{found.length} {found.length === 1 ? 'result' : 'results'}</p>}
      <ul aria-label="Results">
        {found.slice(0, 100).map(({ path, piece }) => (
          <li key={path}><button onClick={() => onOpen(path)}><strong>{titleOf(path)}</strong><small>{piece}</small></button></li>
        ))}
      </ul>
    </div>
  )
}
