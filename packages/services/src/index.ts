import git, { type HttpClient, type PromiseFsClient } from 'isomorphic-git'
import type { BrainApi, Change, Note, SyncError, SyncResult } from '@myswarm/model'
import { buildMap, byText, codeIn, descriptionOf, isAttachment, isConvertible, isNote, isSafePath, isValidName, linkResolver, mapFiles, quickName, quickTitle, readQuick, renameLinks, titleOf, writeQuick } from '@myswarm/utils'
import { defaultFiles } from './defaults.ts'
import { conflictPath, mergeQuick, mergeText } from './merge.ts'

export interface Platform {
  /** Node's fs, or anything with the same promise calls. */
  fs: PromiseFsClient
  http: HttpClient
  /** Folder that holds the local copy. */
  dir: string
  /** Commit author, so history shows which device wrote. */
  author: string
  /** Turns a document into Markdown. */
  convert(bytes: Uint8Array, extension: string): Promise<string>
  token: { get(): Promise<string | null>; set(token: string): Promise<void>; clear(): Promise<void> }
}

interface Entry {
  oid: string
  mode: string
}
type Files = Map<string, Entry>
/** A note the person did not put in the memory. `forget` while the repository still has to lose it. */
interface Loose {
  text: string
  forget?: boolean
}
/** Text of a note, null when deleted, a loose note, or the git object of an attachment. */
type Drafts = Record<string, string | null | Loose | { oid: string }>
const isLoose = (draft: Drafts[string] | undefined): draft is Loose => typeof draft === 'object' && draft !== null && 'text' in draft
/** What the draft says, for the drafts of notes. */
const draftText = (draft: Drafts[string] | undefined) => (typeof draft === 'string' ? draft : isLoose(draft) ? draft.text : undefined)

class BrainError extends Error {
  readonly kind: SyncError
  constructor(kind: SyncError, message: string) {
    super(message)
    this.kind = kind
  }
}

/**
 * Notes live in git objects, with unsynced edits in one drafts file. There is no working tree:
 * thousands of small files are slow on a phone, and names from the AI may not be valid on this system.
 * shortcut: loose objects are never packed, add a re-clone if a brain gets slow after years of edits.
 */
/** Git keeps the date of a commit in whole seconds. The exact time goes in the last line of the message. */
const exact = /\n+(?:Exact-Time|Hora-Exata): (\S+)\s*$/

type QuickApi = Extract<keyof BrainApi, `quick${string}`>

/** One branch of the repository, with its local copy. `plain` holds only notes: no default files and no map. */
function createStore({ fs, http, dir, author, token, convert }: Platform, plain = false) {
  const merge = plain ? mergeQuick : mergeText
  const io = fs.promises as typeof fs.promises & { rename(from: string, to: string): Promise<void>; rm(path: string, options: { recursive: true; force: true }): Promise<void> }
  const gitdir = `${dir}/git`
  const draftsFile = `${dir}/drafts.json`
  const remote = 'origin'
  const cache: Record<PropertyKey, unknown> = {}
  const repo = { fs, gitdir, cache }
  const texts = new Map<string, string>()
  /** Commits this app made since the last push, still free to be replaced. */
  const unpushed = new Set<string>()
  /** Conflict copies the person was not told about yet, because the sync failed after making them. */
  const unreported: string[] = []

  // One operation at a time: a write in the middle of a sync could be based on a replaced version.
  let last: Promise<unknown> = Promise.resolve()
  const exclusive = <T>(run: () => Promise<T>): Promise<T> => {
    const result = last.then(run)
    last = result.catch(() => {})
    return result
  }

  const network = {
    ...repo,
    http: {
      request: (request => http.request(request).catch(error => {
        throw new BrainError('offline', String(error?.message ?? error))
      })) as HttpClient['request'],
    },
    onAuth: async () => ({ username: 'x-access-token', password: (await token.get()) ?? '' }),
  }

  const config = (path: string): Promise<string | undefined> => git.getConfig({ ...repo, path }).catch(() => undefined)
  const oidOf = (ref: string) => git.resolveRef({ ...repo, ref }).catch(() => undefined)
  const branch = async () => (await config('sharedmind.branch')) ?? 'main'
  const head = async () => oidOf(`refs/heads/${await branch()}`)

  async function filesOf(commit: string | undefined): Promise<Files> {
    const files: Files = new Map()
    const walk = async (oid: string, prefix: string) => {
      for (const entry of (await git.readTree({ ...repo, oid })).tree) {
        if (entry.type === 'tree') await walk(entry.oid, `${prefix}${entry.path}/`)
        else files.set(prefix + entry.path, { oid: entry.oid, mode: entry.mode })
      }
    }
    if (commit) await walk(commit, '')
    return files
  }

  async function textOf(oid: string) {
    const known = texts.get(oid)
    if (known !== undefined) return known
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode((await git.readBlob({ ...repo, oid })).blob)
    texts.set(oid, text)
    return text
  }

  async function entryOf(text: string): Promise<Entry> {
    const oid = await git.writeBlob({ ...repo, blob: new TextEncoder().encode(text) })
    texts.set(oid, text)
    return { oid, mode: '100644' }
  }

  async function writeTree(files: Files): Promise<string> {
    const here: { path: string; oid: string; mode: string; type: 'blob' | 'tree' | 'commit' }[] = []
    const folders = new Map<string, Files>()
    for (const [path, entry] of files) {
      const slash = path.indexOf('/')
      if (slash < 0) {
        here.push({ path, ...entry, type: entry.mode === '160000' ? 'commit' : 'blob' })
        continue
      }
      const folder = path.slice(0, slash)
      if (!folders.has(folder)) folders.set(folder, new Map())
      folders.get(folder)!.set(path.slice(slash + 1), entry)
    }
    for (const [path, inside] of folders) here.push({ path, oid: await writeTree(inside), mode: '040000', type: 'tree' })
    return git.writeTree({ ...repo, tree: here })
  }

  /** Commits only when there is something new, so equal maps do not fill the history. */
  async function commit(files: Files, message: string, parent: string[]) {
    const tree = await writeTree(files)
    if (parent.length === 1 && (await git.readCommit({ ...repo, oid: parent[0] })).commit.tree === tree) return
    const now = new Date()
    unpushed.add(await git.commit({
      ...repo, message: `${message.replace(exact, '')}\n\nExact-Time: ${now.toISOString()}`, tree, parent,
      ref: `refs/heads/${await branch()}`,
      author: { name: author, email: 'myswarm@localhost', timestamp: Math.floor(now.getTime() / 1000) },
    }))
  }

  const isMissing = (error: unknown) => (error as { code?: string }).code === 'ENOENT'
  async function readDrafts(): Promise<Drafts> {
    // The .new file is the only copy if the app died between the two steps of a rename.
    for (const file of [draftsFile, `${draftsFile}.new`]) {
      try {
        return JSON.parse(await io.readFile(file, 'utf8'))
      } catch (error) {
        // A power cut can leave the file empty. Set it aside: the synced notes must still open.
        if (error instanceof SyntaxError) await io.rename(file, `${draftsFile}.damaged-${Date.now()}`)
        else if (!isMissing(error)) throw error
      }
    }
    return {}
  }
  async function writeDrafts(drafts: Drafts) {
    await io.writeFile(`${draftsFile}.new`, JSON.stringify(drafts), 'utf8')
    await io.rename(`${draftsFile}.new`, draftsFile)
  }

  async function notesIn(files: Files): Promise<Note[]> {
    const notes: Note[] = []
    for (const [path, { oid, mode }] of files) {
      if (isNote(path) && mode.startsWith('100')) notes.push({ path, text: await textOf(oid) })
    }
    return notes
  }

  async function load(): Promise<Note[]> {
    const drafts = await readDrafts()
    const saved = (await notesIn(await filesOf(await head()))).filter(note => !(note.path in drafts))
    const edited = Object.entries(drafts).flatMap(([path, draft]) => {
      const text = draftText(draft)
      return text === undefined ? [] : [{ path, text }]
    })
    return [...saved, ...edited].sort((a, b) => byText(a.path, b.path))
  }

  /** Every path in the brain, with the drafts applied. */
  async function present(): Promise<Files> {
    const files = await filesOf(await head())
    for (const [path, draft] of Object.entries(await readDrafts())) {
      if (draft === null) files.delete(path)
      else files.set(path, { oid: typeof draft === 'object' && 'oid' in draft ? draft.oid : '', mode: '100644' })
    }
    return files
  }

  async function describe(path: string, oid: string) {
    const name = path.slice(path.lastIndexOf('/') + 1)
    let body: string
    try {
      body = (await convert((await git.readBlob({ ...repo, oid })).blob, name.slice(name.lastIndexOf('.')).toLowerCase())).trim()
      if (!body) body = '_This file has no text that can be extracted. It may be a scan._'
    } catch {
      // One broken document must not stop the sync, nor be retried on every one.
      // The library's message repeats the whole file, so it stays out of the note.
      body = '_This file could not be converted._'
    }
    return `---\nsource: ${name}\nsource-hash: ${oid}\n---\n\n${body}\n`
  }

  function checkNew(path: string, notes: Note[], replacing?: string) {
    if (!isSafePath(path) || !isNote(path) || !path.split('/').every(isValidName)) throw new Error(`Invalid note name: ${path}`)
    // Unique in the whole brain: links carry only the name, and a second one would steal them.
    const same = linkResolver(notes.map(note => note.path).filter(other => other !== replacing))(titleOf(path))
    if (same) throw new Error(`A note with this name already exists: ${same}`)
  }

  async function commitDrafts() {
    const drafts = await readDrafts()
    const kept = Object.fromEntries(Object.entries(drafts).flatMap(([path, draft]) => (isLoose(draft) ? [[path, { text: draft.text }]] : [])))
    const paths = Object.keys(drafts).filter(path => { const draft = drafts[path]; return !isLoose(draft) || draft.forget })
    if (!paths.length) return
    const parent = await head()
    const files = await filesOf(parent)
    for (const path of paths) {
      const text = drafts[path]
      if (text === null || isLoose(text)) files.delete(path)
      else files.set(path, typeof text === 'string' ? await entryOf(text) : { oid: text.oid, mode: '100644' })
    }
    const message = paths.length === 1 ? `Update ${titleOf(paths[0])}` : `Update ${paths.length} notes`
    await commit(files, message, parent ? [parent] : [])
    await writeDrafts(kept)
  }

  /** Brings the remote branch in. Returns the copies made for conflicting notes. */
  async function mergeRemote(): Promise<string[]> {
    const name = await branch()
    const theirs = await oidOf(`refs/remotes/${remote}/${name}`)
    const ours = await head()
    if (!theirs || theirs === ours) return []
    const adopt = () => git.writeRef({ ...repo, ref: `refs/heads/${name}`, value: theirs, force: true })
    if (!ours) return adopt().then(() => [])
    // No common history gives an empty base: every difference becomes a copy, nothing is dropped.
    const [base] = (await git.findMergeBase({ ...repo, oids: [ours, theirs] })) as string[]
    if (base === theirs) return []
    if (base === ours) return adopt().then(() => [])

    const [our, old, their] = [await filesOf(ours), await filesOf(base), await filesOf(theirs)]
    const merged: Files = new Map(their)
    const copies: string[] = []
    for (const path of new Set([...our.keys(), ...old.keys()])) {
      const [o, b, t] = [our.get(path), old.get(path), their.get(path)]
      if (o?.oid === b?.oid || o?.oid === t?.oid) continue
      if (!o) {
        if (t?.oid === b?.oid) merged.delete(path)
        continue
      }
      if (!t || t.oid === b?.oid || path.startsWith('graph/')) {
        merged.set(path, o)
        continue
      }
      const text = isNote(path) ? merge(await textOf(o.oid), b ? await textOf(b.oid) : '', await textOf(t.oid)) : undefined
      if (text !== undefined) {
        merged.set(path, await entryOf(text))
        continue
      }
      const copy = conflictPath(path, other => merged.has(other) || our.has(other))
      merged.set(copy, o)
      copies.push(copy)
    }
    await commit(merged, 'Merge changes from GitHub', [ours, theirs])
    return copies
  }

  async function writeGenerated(withDefaults: boolean) {
    const parent = await head()
    const files = await filesOf(parent)
    let added = false
    if (withDefaults) {
      for (const { path, text } of defaultFiles) {
        const folder = path.endsWith('/.gitkeep') && path.slice(0, -'.gitkeep'.length)
        if (![...files.keys()].some(file => file === path || (folder && file.startsWith(folder)))) {
          files.set(path, await entryOf(text))
          added = true
        }
      }
    }
    const notes = new Map((await notesIn(files)).map(note => [note.path, note.text]))
    for (const [path, { oid }] of [...files].filter(([path]) => isAttachment(path) && isConvertible(path))) {
      const description = descriptionOf(path, at => notes.get(at))
      const known = description && notes.get(description)
      // Without a hash someone wrote it by hand, and it is not ours to replace.
      if (!description || (known !== undefined && (!known.includes('\nsource-hash: ') || known.includes(`\nsource-hash: ${oid}\n`)))) continue
      const text = await describe(path, oid)
      notes.set(description, text)
      files.set(description, await entryOf(text))
    }
    for (const { path, text } of mapFiles(buildMap(await notesIn(files), [...files.keys()].filter(isAttachment)))) files.set(path, await entryOf(text))
    if (parent && unpushed.has(parent)) {
      // The map goes in the commit that changed it, so history has one entry per change.
      const made = (await git.readCommit({ ...repo, oid: parent })).commit
      if ((await writeTree(files)) !== made.tree) await commit(files, made.message.trim(), made.parent)
    } else await commit(files, added ? 'Set up the memory' : 'Update the map', parent ? [parent] : [])
  }

  async function fetch() {
    const name = await branch()
    const refs = await git.listServerRefs({ ...network, url: (await config(`remote.${remote}.url`))!, prefix: `refs/heads/${name}` })
    // An empty repository has nothing to fetch, and git.fetch fails on it.
    if (!refs.some(ref => ref.ref === `refs/heads/${name}`)) return
    await git.fetch({ ...network, remote, ref: name, singleBranch: true, tags: false })
  }

  async function run(push: boolean, withDefaults = false): Promise<SyncResult> {
    try {
      if (!(await config(`remote.${remote}.url`))) throw new BrainError('failed', 'No repository connected')
      await commitDrafts()
      for (let attempt = 1; ; attempt++) {
        await fetch()
        unreported.push(...(await mergeRemote()))
        if (!push) break
        if (!plain) await writeGenerated(withDefaults)
        const name = await branch()
        if ((await head()) === (await oidOf(`refs/remotes/${remote}/${name}`))) break
        try {
          await git.push({ ...network, remote, ref: name })
          unpushed.clear()
          break
        } catch (error) {
          // Someone pushed first: take their work in and try again.
          if (attempt === 3 || !['PushRejectedError', 'GitPushError'].includes((error as { code: string }).code)) throw error
        }
      }
      return { ok: true, conflicts: unreported.splice(0) }
    } catch (error) {
      return failure(error)
    }
  }

  return {
    /** Points an empty store at a branch of a repository that is already connected. */
    prepare: (url: string, name: string) => exclusive(async () => {
      if (await config(`remote.${remote}.url`)) return
      await io.mkdir(dir, { recursive: true })
      await git.init({ ...repo, bare: true, defaultBranch: name })
      await git.setConfig({ ...repo, path: 'sharedmind.branch', value: name })
      await git.addRemote({ ...repo, remote, url, force: true })
    }),

    repository: () => exclusive(async () => ((await head()) && (await config(`remote.${remote}.url`))) || null),

    connect: (address, newToken, sure = false) => exclusive(async () => {
      const previous = await token.get().catch(() => null)
      const connected = await head()
      const attempt = async (): Promise<SyncResult> => {
        const url = cleanUrl(address)
        const current = connected && (await config(`remote.${remote}.url`))
        if (current && current !== url) throw new BrainError('other-repo', `This device already uses ${current}`)
        if (await isPublic(http, url)) throw new BrainError('public', 'The repository is public')
        await token.set(newToken.trim())
        const refs = await git.listServerRefs({ ...network, url, prefix: 'HEAD', symrefs: true })
        if (!current) {
          const name = refs.find(ref => ref.ref === 'HEAD')?.target?.replace('refs/heads/', '') ?? 'main'
          await io.mkdir(dir, { recursive: true })
          await git.init({ ...repo, bare: true, defaultBranch: name })
          await git.addRemote({ ...repo, remote, url, force: true })
          await git.setConfig({ ...repo, path: 'sharedmind.branch', value: name })
          // Looked at before anything is written: the folders of the memory have no place among someone's code.
          if (!sure) {
            await fetch()
            const code = codeIn([...(await filesOf(await oidOf(`refs/remotes/${remote}/${name}`))).keys()])
            if (code.length) throw new BrainError('has-code', code.slice(0, 3).join(', '))
          }
        }
        return run(true, true)
      }
      const result = await attempt().catch(failure)
      if (!result.ok) {
        // A refused token must not replace the one that works, nor a mistyped address hold the device.
        if (previous) await token.set(previous)
        if (!connected) for (const ref of await git.listRefs({ ...repo, filepath: 'refs' }).catch(() => [])) await git.deleteRef({ ...repo, ref: `refs/${ref}` })
        if (!connected && result.error === 'has-code') {
          // Nobody asked for a copy of that project here.
          await io.rm(gitdir, { recursive: true, force: true })
          for (const key of Reflect.ownKeys(cache)) delete cache[key]
        }
      }
      return result
    }),

    load: () => exclusive(load),

    write: (path, text, loose = false) => exclusive(async () => {
      const notes = await load()
      const isNew = !notes.some(note => note.path === path)
      if (isNew) checkNew(path, notes)
      const drafts = await readDrafts()
      const draft = drafts[path]
      await writeDrafts({ ...drafts, [path]: isLoose(draft) ? { ...draft, text } : isNew && loose ? { text } : text })
    }),

    loose: () => exclusive(async () => Object.entries(await readDrafts()).flatMap(([path, draft]) => (isLoose(draft) ? [path] : []))),

    remember: path => exclusive(async () => {
      try {
        // Asked before anything changes, so that without a connection the note is still loose.
        await fetch()
        const drafts = await readDrafts()
        const draft = drafts[path]
        if (isLoose(draft)) {
          const files = await filesOf(await head())
          let target = path
          // Someone made a note with this name after the loose one: keep both. A note being forgotten is its own.
          if (files.has(path) && !draft.forget) {
            target = conflictPath(path, other => files.has(other) || other in drafts)
            unreported.push(target)
          }
          delete drafts[path]
          await writeDrafts({ ...drafts, [target]: draft.text })
        }
      } catch (error) {
        return failure(error)
      }
      return run(true)
    }),

    forget: path => exclusive(async () => {
      try {
        await fetch()
        const note = (await load()).find(note => note.path === path)
        if (!note) throw new Error(`Note not found: ${path}`)
        const drafts = await readDrafts()
        if (!isLoose(drafts[path])) await writeDrafts({ ...drafts, [path]: { text: note.text, forget: true } })
      } catch (error) {
        return failure(error)
      }
      return run(true)
    }),

    rename: (from, to) => exclusive(async () => {
      const notes = await load()
      if (!notes.some(note => note.path === from)) throw new Error(`Note not found: ${from}`)
      if (from === to) return
      checkNew(to, notes, from)
      const drafts: Drafts = await readDrafts()
      const moved = drafts[from]
      // A loose note is in no commit: there is nothing to delete, unless it is still being forgotten.
      if (isLoose(moved) && !moved.forget) delete drafts[from]
      else drafts[from] = null
      const paths = notes.map(note => note.path)
      for (const note of notes) {
        const text = renameLinks(note.text, from, to, paths)
        const other = drafts[note.path]
        if (note.path === from) drafts[to] = isLoose(moved) ? { text } : text
        else if (text !== note.text) drafts[note.path] = isLoose(other) ? { ...other, text } : text
      }
      await writeDrafts(drafts)
    }),

    remove: path => exclusive(async () => {
      if (!(await present()).has(path) || !(isNote(path) || isAttachment(path))) return
      const drafts: Drafts = await readDrafts()
      const old = drafts[path]
      if (isLoose(old) && !old.forget) delete drafts[path]
      else drafts[path] = null
      if (isAttachment(path)) {
        const notes = new Map((await load()).map(note => [note.path, note.text]))
        const description = descriptionOf(path, at => notes.get(at))
        if (description && notes.has(description)) drafts[description] = null
      }
      await writeDrafts(drafts)
    }),

    files: () => exclusive(async () => [...(await present()).keys()].filter(isAttachment).sort(byText)),

    readFile: path => exclusive(async () => {
      const file = (await present()).get(path)
      if (!file || !isAttachment(path)) throw new Error(`File not found: ${path}`)
      return (await git.readBlob({ ...repo, oid: file.oid })).blob
    }),

    attach: (name, bytes) => exclusive(async () => {
      if (!isValidName(name) || !isAttachment(name)) throw new Error(`Invalid file name: ${name}`)
      if (bytes.length > 50 * 1024 * 1024) throw new Error('The file is larger than 50 MB')
      const taken = new Set([...(await present()).keys()].map(path => path.toLowerCase()))
      const dot = name.lastIndexOf('.') < 1 ? name.length : name.lastIndexOf('.')
      let path = `files/${name}`
      for (let i = 2; taken.has(path.toLowerCase()); i++) path = `files/${name.slice(0, dot)} ${i}${name.slice(dot)}`
      const oid = await git.writeBlob({ ...repo, blob: bytes })
      const drafts: Drafts = { ...(await readDrafts()), [path]: { oid } }
      if (isConvertible(path)) {
        const notes = new Map((await load()).map(note => [note.path, note.text]))
        const description = descriptionOf(path, at => notes.get(at))
        if (description) drafts[description] = await describe(path, oid)
      }
      await writeDrafts(drafts)
      return path
    }),

    history: after => exclusive(async () => {
      const start = await head()
      if (!start) return []
      const page = 30
      const all = await git.log({ ...repo, ref: start })
      const from = after ? all.findIndex(entry => entry.oid === after) + 1 : 0
      return Promise.all(all.slice(from, from + page).map(async ({ oid, commit }) => {
        const [now, old] = [await filesOf(oid), await filesOf(commit.parent[0])]
        const changes: Change[] = []
        for (const path of new Set([...now.keys(), ...old.keys()])) {
          const [a, b] = [old.get(path)?.oid, now.get(path)?.oid]
          if (a !== b && !path.startsWith('graph/')) changes.push({ path, kind: !a ? 'added' : !b ? 'removed' : 'edited' })
        }
        const seconds = commit.author.timestamp * 1000
        const noted = Date.parse(exact.exec(commit.message)?.[1] ?? '')
        return {
          id: oid, message: commit.message.replace(exact, '').trim(), author: commit.author.name,
          date: Math.floor(noted / 1000) * 1000 === seconds ? noted : seconds,
          changes: changes.sort((a, b) => byText(a.path, b.path)),
        }
      }))
    }),

    versions: (oid, path) => exclusive(async () => {
      const { commit } = await git.readCommit({ ...repo, oid })
      const at = async (id: string | undefined) => {
        const file = (await filesOf(id)).get(path)
        return file ? textOf(file.oid) : ''
      }
      return { before: await at(commit.parent[0]), after: await at(oid) }
    }),

    unsynced: () => exclusive(async () => {
      const [here, there] = [await present(), await filesOf(await oidOf(`refs/remotes/${remote}/${await branch()}`))]
      const drafts = await readDrafts()
      const changed: string[] = []
      for (const path of new Set([...here.keys(), ...there.keys()])) {
        if (path.startsWith('graph/')) continue
        const [mine, theirs, draft] = [here.get(path), there.get(path), drafts[path]]
        // A draft has no object yet, so its text is what tells an edit that was undone.
        const same = draftText(draft) !== undefined ? !!theirs && (await textOf(theirs.oid)) === draftText(draft) : mine?.oid === theirs?.oid
        if (!same) changed.push(path)
      }
      return changed.sort(byText)
    }),

    disconnect: () => exclusive(async () => {
      await token.clear()
      // Drafts first: left behind by a failure, they would enter the next repository.
      for (const path of [draftsFile, `${draftsFile}.new`, dir]) await io.rm(path, { recursive: true, force: true })
      for (const key of Reflect.ownKeys(cache)) delete cache[key]
      texts.clear()
      unpushed.clear()
      unreported.length = 0
    }),

    pull: () => exclusive(() => run(false)),
    sync: () => exclusive(() => run(true)),
  } satisfies Omit<BrainApi, QuickApi | 'share'> & Record<string, unknown>
}

/** Another branch: an AI that opens the repository does not see it, and the history of the memory stays clean. */
const QUICK = 'quick-notes'

export function createBrain(platform: Platform): BrainApi {
  const { prepare: _, ...memory } = createStore(platform)
  // Inside the folder of the memory, so that erasing one erases both.
  const quick = createStore({ ...platform, dir: `${platform.dir}/quick` }, true)
  const pathOf = (id: string) => `${id}.md`

  let prepared: Promise<void> | undefined
  const ready = () => prepared ??= (async () => {
    const url = await memory.repository()
    if (!url) throw new Error('No repository connected')
    await quick.prepare(url, QUICK)
  })().catch(error => { prepared = undefined; throw error })

  const all = async () => {
    await ready()
    return (await quick.load()).map(({ path, text }) => readQuick(titleOf(path), text))
  }
  /** The quick notes that became the reminder at `path`. */
  const pointing = async (path: string) => {
    const resolve = linkResolver((await memory.load()).map(note => note.path))
    return (await all()).filter(note => note.memory && resolve(note.memory) === path)
  }

  return {
    ...memory,

    rename: async (from, to) => {
      const notes = await pointing(from)
      await memory.rename(from, to)
      for (const note of notes) await quick.write(pathOf(note.id), writeQuick({ ...note, memory: titleOf(to) }))
    },

    remove: async path => {
      const notes = await pointing(path)
      await memory.remove(path)
      for (const note of notes) await quick.remove(pathOf(note.id))
    },

    disconnect: async () => {
      prepared = undefined
      await quick.disconnect()
      await memory.disconnect()
    },

    quickNotes: async () => {
      const notes = await all()
      const reminders = await memory.load()
      const resolve = linkResolver(reminders.map(note => note.path))
      return notes.flatMap(note => {
        if (!note.memory) return [note]
        // Another device may not have the reminder yet, and an AI may have renamed it.
        const path = resolve(note.memory)
        return path ? [{ ...note, memory: path, text: `${titleOf(path)}\n${reminders.find(reminder => reminder.path === path)!.text}` }] : []
      })
    },

    quickSave: async (note, base) => {
      const now = (await all()).find(other => other.id === note.id)
      if (now?.memory) throw new Error('This note is already in the memory')
      let text = note.text
      if (now && now.text !== base && now.text !== text) {
        const merged = mergeText(text, base, now.text)
        // Both sides changed the same lines: the version that came from the sync goes to a note of its own.
        if (merged === undefined) await quick.write(conflictPath(pathOf(note.id), () => false), writeQuick({ ...now, pinned: false }))
        else text = merged
      }
      const saved = { ...note, text }
      await quick.write(pathOf(note.id), writeQuick(saved))
      return saved
    },

    quickRemove: async id => {
      await ready()
      await quick.remove(pathOf(id))
    },

    quickConnect: async (id, target) => {
      const note = (await all()).find(note => note.id === id)
      if (!note || note.memory) throw new Error('Note not found')
      const paths = (await memory.load()).map(note => note.path)
      const resolve = linkResolver(paths)
      const name = quickName(note.text)
      let path = `notes/${name}.md`
      for (let i = 2; resolve(titleOf(path)); i++) path = `notes/${name} ${i}.md`
      // The file name already says the first line, unless it had to be cut or changed.
      const first = note.text.split('\n').findIndex(line => line.trim())
      const body = quickTitle(note.text) === name ? note.text.split('\n').slice(first + 1).join('\n').replace(/^\n+/, '') : note.text
      const link = target && `[[${resolve(titleOf(target)) === target ? titleOf(target) : target.replace(/\.md$/i, '')}]]`
      // The reminder first: if the app dies here the note is in both places, and not in none.
      await memory.write(path, link ? `${body.trimEnd()}${body.trim() && '\n\n'}${link}\n` : body)
      await quick.write(pathOf(id), writeQuick({ ...note, text: '', memory: titleOf(path) }))
      return path
    },

    quickUnsynced: async () => {
      const notes = new Map((await all()).map(note => [note.id, note.memory ?? quickName(note.text)]))
      return (await quick.unsynced()).map(path => notes.get(titleOf(path)) ?? 'Deleted quick note')
    },

    quickSync: async () => {
      try {
        await ready()
      } catch (error) {
        return failure(error)
      }
      return quick.sync()
    },
  }
}

/** GitHub lists the branches of a public repository to anyone, and answers 401 for a private one. */
async function isPublic(http: Platform['http'], url: string) {
  try {
    const answer = await http.request({ url: `${url}/info/refs?service=git-upload-pack`, method: 'GET', headers: {} })
    return answer.statusCode === 200
  } catch {
    return false // The connection that follows explains a network failure better.
  }
}

function cleanUrl(address: string) {
  const url = URL.canParse(address.trim()) ? new URL(address.trim()) : undefined
  const local = url?.hostname === 'localhost' || url?.hostname === '127.0.0.1'
  if (!url || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) {
    throw new BrainError('not-found', 'Use the HTTPS address of the repository')
  }
  return url.origin + url.pathname.replace(/\/+$/, '').replace(/\.git$/, '') + '.git'
}

function failure(error: unknown): SyncResult {
  const { message, kind, data } = error as { message: string; kind?: SyncError; data?: { statusCode?: number } }
  const status = data?.statusCode
  const byStatus: SyncError = status === 401 || status === 403 ? 'auth' : status === 404 ? 'not-found' : 'failed'
  return { ok: false, error: kind ?? byStatus, message }
}
