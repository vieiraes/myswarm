import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { QuickNote } from '@myswarm/model'
import { folderOf, quickId, quickTitle, titleOf } from '@myswarm/utils'
import { Back, FilePlus, Link, Pin, Restore, Trash2 } from './icons.ts'
import { Palette } from './Palette.tsx'
import type { Quick } from './useQuick.ts'

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const time = (at: number, seconds = false) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', ...(seconds && { second: '2-digit', fractionalSecondDigits: 3 }) })
const when = (at: number) => (new Date(at).toDateString() === new Date().toDateString() ? time(at) : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))

/** Notes to write and forget about: no title to fill in, no button to save. */
export function QuickNotes({ quick, reminders, busy, onOpen, onConnect }: {
  quick: Quick
  /** Paths a note can be connected to. */
  reminders: string[]
  busy: boolean
  onOpen(path: string): void
  onConnect(id: string, target?: string): void
}) {
  const [current, setCurrent] = useState<string>()
  const [query, setQuery] = useState('')
  const [trash, setTrash] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const latest = useRef(quick)
  latest.current = quick

  const found = quick.notes.find(note => note.id === current)
  // A new note exists only on the screen until the first letter.
  const note: QuickNote | undefined = current === undefined || found?.memory ? undefined : found ?? { id: current, text: '', modified: 0, pinned: false, trashed: false }

  // A note left without any text goes away, as an empty sheet would.
  useEffect(() => () => {
    const left = latest.current.notes.find(note => note.id === current)
    if (left && !left.memory && !left.text.trim()) latest.current.remove(left.id)
  }, [current])

  const wanted = plain(query).split(/\s+/)
  const list = quick.notes.filter(note => note.trashed === trash && wanted.every(word => plain(note.text).includes(word)))
  const thrown = quick.notes.filter(note => note.trashed).length
  const create = () => { setTrash(false); setQuery(''); setCurrent(quickId()) }
  const status = {
    saving: 'Saving…', saved: 'Saved on this device', syncing: 'Syncing…', synced: `Synced at ${quick.syncedAt ? time(quick.syncedAt, true) : ''}`,
    offline: 'Offline. Saved on this device, and it syncs by itself later', failed: 'Not synced. Saved on this device',
  }[quick.state]

  return (
    <section className="quick" data-open={note ? true : undefined} aria-label="Quick notes">
      <div className="quick-list">
        <div className="quick-top">
          <input type="search" placeholder="Search quick notes" aria-label="Search quick notes" value={query} onChange={e => setQuery(e.target.value)} />
          <button className="button primary" onClick={create}><FilePlus /> New note</button>
        </div>
        <ul aria-label={trash ? 'Trash' : 'Notes'}>
          {list.map(item => {
            const title = quickTitle(item.text) || 'New note'
            const rest = item.text.slice(item.text.indexOf(title) + title.length).trim().slice(0, 120)
            return (
              <li key={item.id}>
                <button aria-current={item.id === current || undefined} onClick={() => (item.memory ? onOpen(item.memory) : setCurrent(item.id))}>
                  <strong>{item.pinned && <Pin aria-label="Pinned" />}<span>{title}</span></strong>
                  <small className="rest">{rest}</small>
                  <small>{item.memory ? <span className="in-memory"><Link /> In memory</span> : when(item.modified)}</small>
                </button>
              </li>
            )
          })}
        </ul>
        {!list.length && (
          <p className="empty">{query ? 'Nothing found.' : trash ? 'The trash is empty.' : 'Write down an idea. It saves and syncs by itself, and stays out of your memory until you connect it.'}</p>
        )}
        {(trash || thrown > 0) && (
          <button className="quick-trash" aria-pressed={trash} onClick={() => { setTrash(!trash); setCurrent(undefined) }}>{trash ? <Back /> : <Trash2 />} {trash ? 'Back to the notes' : `Trash (${thrown})`}</button>
        )}
      </div>

      <div className="quick-note">
        {!note ? <p className="empty">Choose a note, or start a new one.</p> : (
          <>
            <div className="quick-bar">
              <button className="button back" onClick={() => setCurrent(undefined)}><Back /> Notes</button>
              {note.trashed ? (
                <>
                  <button className="button" onClick={() => { quick.change({ ...note, trashed: false }); setCurrent(undefined) }}><Restore /> Restore</button>
                  <button className="button risky" onClick={() => { if (confirm(`Delete "${quickTitle(note.text)}" for good?`)) { setCurrent(undefined); quick.remove(note.id) } }}><Trash2 /> Delete for good</button>
                </>
              ) : (
                <>
                  <button className="button" disabled={!note.text.trim() || busy} onClick={() => setChoosing(true)}><Link /> Connect to memory</button>
                  <button className="button" aria-pressed={note.pinned} disabled={!note.text.trim()} onClick={() => quick.change({ ...note, pinned: !note.pinned })}><Pin /> {note.pinned ? 'Unpin' : 'Pin'}</button>
                  <button className="button" disabled={!note.text.trim()} onClick={() => { quick.change({ ...note, trashed: true, pinned: false }); setCurrent(undefined) }}><Trash2 /> Delete</button>
                </>
              )}
            </div>
            <Sheet key={note.id} text={note.text} readOnly={note.trashed} onChange={text => quick.change({ ...note, text, modified: Date.now() })} />
          </>
        )}
        <p className="quick-state" role="status" data-state={quick.state}>{status}</p>
      </div>

      {choosing && note && (
        <Palette hint="Connect to which memory?" onClose={() => setChoosing(false)} choices={[
          { label: 'Remember it without a link', run: () => onConnect(note.id) },
          ...reminders.map(path => ({ label: titleOf(path), detail: folderOf(path), run: () => onConnect(note.id, path) })),
        ]} />
      )}
    </section>
  )
}

/** Plain text. When a sync changes it, the cursor stays by the same words. */
function Sheet({ text, readOnly, onChange }: { text: string; readOnly: boolean; onChange(text: string): void }) {
  const area = useRef<HTMLTextAreaElement>(null)
  const last = useRef({ text, start: text.length, end: text.length })
  const look = () => { last.current = { text: last.current.text, start: area.current!.selectionStart, end: area.current!.selectionEnd } }
  useEffect(() => { if (!text) area.current!.focus() }, [])
  useLayoutEffect(() => {
    const { text: old, start, end } = last.current
    if (old === text) return
    let same = 0
    while (same < old.length && old[same] === text[same]) same++
    const move = (at: number) => (at <= same ? at : Math.max(same, at + text.length - old.length))
    last.current = { text, start: move(start), end: move(end) }
    if (document.activeElement === area.current) area.current!.setSelectionRange(move(start), move(end))
  }, [text])
  return (
    <textarea ref={area} aria-label="Quick note text" placeholder="Write here" value={text} readOnly={readOnly} spellCheck onSelect={look}
      onChange={e => { last.current = { text: e.target.value, start: e.target.selectionStart, end: e.target.selectionEnd }; onChange(e.target.value) }} />
  )
}
