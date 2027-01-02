import { useEffect, useRef, useState } from 'react'
import type { QuickNote, SyncResult } from '@myswarm/model'

/** What was typed and is not in the storage yet. Written at once, so closing the page in the middle loses nothing. */
const JOURNAL = 'myswarm-quick'
const SAVE_AFTER = 300
const SYNC_AFTER = 2_000
const LOOK_EVERY = 30_000
/** An open page nobody touches stops asking: each look wakes up the server. */
const IDLE_AFTER = 5 * 60_000

export type QuickState = 'saving' | 'saved' | 'syncing' | 'synced' | 'offline' | 'failed'

/** Quick notes save and sync by themselves. `open` while the person is looking at them. */
export function useQuick({ connected, open, onResult }: { connected: boolean; open: boolean; onResult(result: SyncResult): void }) {
  const [notes, setNotes] = useState<QuickNote[]>([])
  const [state, setState] = useState<QuickState>('saved')
  const [syncedAt, setSyncedAt] = useState<number>()
  const shown = useRef(notes)
  const pending = useRef(new Map<string, QuickNote>())
  /** The text each edit started from. */
  const bases = useRef(new Map<string, string>())
  const saving = useRef<Promise<unknown>>(Promise.resolve())
  const syncing = useRef(false)
  const again = useRef(false)
  const live = useRef(false)
  const touched = useRef(Date.now())
  const timers = useRef({ save: 0, sync: 0 })
  const told = useRef('')
  const report = useRef(onResult)
  report.current = onResult

  const put = (next: QuickNote[]) => {
    shown.current = next.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.modified - a.modified)
    setNotes(shown.current)
  }
  const journal = () => {
    try {
      if (pending.current.size) localStorage.setItem(JOURNAL, JSON.stringify([...pending.current].map(([id, note]) => [note, bases.current.get(id) ?? ''])))
      else localStorage.removeItem(JOURNAL)
    } catch { /* No room for the copy: the normal save still runs. */ }
  }

  async function reload() {
    const saved = await window.brain.quickNotes()
    // What is being typed is newer than the disk, and keeps the text it started from.
    for (const note of saved) if (!pending.current.has(note.id)) bases.current.set(note.id, note.text)
    put([...saved.filter(note => !pending.current.has(note.id)), ...pending.current.values()])
  }

  const save = () => {
    clearTimeout(timers.current.save)
    const run = async () => {
      for (const [id, note] of [...pending.current]) {
        const saved = await window.brain.quickSave(note, bases.current.get(id) ?? '')
        // Typed again meanwhile: the next save starts from what this one sent.
        bases.current.set(id, pending.current.get(id) === note ? saved.text : note.text)
        if (pending.current.get(id) !== note) continue
        pending.current.delete(id)
        if (saved.text !== note.text) put(shown.current.map(other => (other.id === id ? saved : other)))
      }
      journal()
    }
    const result = saving.current.then(run)
    saving.current = result.catch(() => {})
    return result
  }

  async function sync() {
    if (!live.current) return
    clearTimeout(timers.current.sync)
    if (syncing.current) { again.current = true; return }
    syncing.current = true
    try {
      await save()
      setState('syncing')
      const result = await window.brain.quickSync()
      if (!live.current) return
      await reload()
      if (result.ok) {
        setSyncedAt(Date.now())
        setState('synced')
      } else setState(result.error === 'offline' ? 'offline' : 'failed')
      // The same problem on every look is said once.
      const problem = result.ok ? '' : result.error
      if (result.ok ? result.conflicts.length : problem !== 'offline' && problem !== told.current) report.current(result)
      told.current = problem
    } catch (error) {
      if (!live.current) return
      setState('failed')
      report.current({ ok: false, error: 'failed', message: (error as Error).message })
    } finally {
      syncing.current = false
      if (again.current) { again.current = false; soon() }
    }
  }
  const soon = () => {
    clearTimeout(timers.current.sync)
    timers.current.sync = window.setTimeout(sync, SYNC_AFTER)
  }

  function change(note: QuickNote) {
    touched.current = Date.now()
    pending.current.set(note.id, note)
    put([...shown.current.filter(other => other.id !== note.id), note])
    journal()
    setState('saving')
    clearTimeout(timers.current.save)
    timers.current.save = window.setTimeout(() => save().then(() => setState(state => (state === 'saving' ? 'saved' : state)), () => setState('failed')), SAVE_AFTER)
    soon()
  }

  async function remove(id: string) {
    await save()
    await window.brain.quickRemove(id)
    bases.current.delete(id)
    await reload()
    soon()
  }

  /** Forgets everything, for signing out. */
  function reset() {
    live.current = false
    clearTimeout(timers.current.save)
    clearTimeout(timers.current.sync)
    pending.current.clear()
    bases.current.clear()
    journal()
    put([])
    setState('saved')
    setSyncedAt(undefined)
  }

  useEffect(() => {
    if (!connected) return
    live.current = true
    try {
      for (const [note, base] of JSON.parse(localStorage.getItem(JOURNAL) ?? '[]') as [QuickNote, string][]) {
        pending.current.set(note.id, note)
        bases.current.set(note.id, base)
      }
    } catch { localStorage.removeItem(JOURNAL) }
    reload().then(() => sync(), () => setState('failed'))
    const leave = () => { if (document.visibilityState === 'hidden') save().then(sync, () => {}) }
    const hide = () => { save().catch(() => {}) }
    const back = () => { sync() }
    document.addEventListener('visibilitychange', leave)
    addEventListener('pagehide', hide)
    addEventListener('online', back)
    return () => {
      document.removeEventListener('visibilitychange', leave)
      removeEventListener('pagehide', hide)
      removeEventListener('online', back)
    }
  }, [connected])

  // While the person looks at the list, what another device wrote shows up by itself.
  useEffect(() => {
    if (!connected || !open) return
    touched.current = Date.now()
    sync()
    const look = () => {
      if (document.visibilityState !== 'visible') return
      touched.current = Date.now()
      sync()
    }
    const touch = () => { touched.current = Date.now() }
    const timer = setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - touched.current < IDLE_AFTER) sync() }, LOOK_EVERY)
    addEventListener('focus', look)
    document.addEventListener('visibilitychange', look)
    addEventListener('pointerdown', touch)
    return () => {
      clearInterval(timer)
      removeEventListener('focus', look)
      document.removeEventListener('visibilitychange', look)
      removeEventListener('pointerdown', touch)
    }
  }, [connected, open])

  return { notes, state, syncedAt, change, remove, save, sync, reload, reset }
}
export type Quick = ReturnType<typeof useQuick>
