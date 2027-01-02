export interface Note {
  path: string
  text: string
}

export type SyncError = 'offline' | 'auth' | 'not-found' | 'public' | 'other-repo' | 'has-code' | 'failed'

// A plain value, not an exception: error classes do not survive Electron IPC.
export type SyncResult =
  | { ok: true; conflicts: string[] }
  | { ok: false; error: SyncError; message: string }

export interface Change {
  path: string
  kind: 'added' | 'edited' | 'removed'
}

export interface Commit {
  id: string
  message: string
  author: string
  /** Milliseconds, as Date takes. */
  date: number
  /** What it did, without the generated map. */
  changes: Change[]
}

/** A note outside the memory: it saves and syncs by itself, and no AI reads it as memory. */
export interface QuickNote {
  id: string
  text: string
  /** Milliseconds, as Date takes. */
  modified: number
  pinned: boolean
  trashed: boolean
  /** Name of the reminder this note became. Its text lives there. */
  memory?: string
}

export interface BrainApi {
  /** Address of the connected repository, or null before the first connection. */
  repository(): Promise<string | null>
  /** Refuses with `has-code` a repository that looks like a project, unless the person is sure. */
  connect(url: string, token: string, sure?: boolean): Promise<SyncResult>
  load(): Promise<Note[]>
  /** A new note written as loose stays on this device until `remember`. */
  write(path: string, text: string, loose?: boolean): Promise<void>
  /** Notes that no sync sends. */
  loose(): Promise<string[]>
  /** Puts a loose note in the memory and sends it. Without a connection it stays loose. */
  remember(path: string): Promise<SyncResult>
  /** Takes a note out of the memory and keeps it here, loose. The history of the repository still has it. */
  forget(path: string): Promise<SyncResult>
  rename(from: string, to: string): Promise<void>
  remove(path: string): Promise<void>
  /** Paths of everything that is not a note: PDFs, documents, images. */
  files(): Promise<string[]>
  readFile(path: string): Promise<Uint8Array>
  /** Adds a file and its .desc.md. Returns the path it got. */
  attach(name: string, bytes: Uint8Array): Promise<string>
  /** Hands a file to another app. Only where download links do not work. */
  share?(path: string): Promise<void>
  /** Newest first. Pass the last id received to get the next page. */
  history(after?: string): Promise<Commit[]>
  /** Text of a file before and after a commit. */
  versions(commit: string, path: string): Promise<{ before: string; after: string }>
  /** Paths changed here that the repository does not have yet. */
  unsynced(): Promise<string[]>
  /** Erases the local copy and the token. The repository is not touched. */
  disconnect(): Promise<void>
  pull(): Promise<SyncResult>
  sync(): Promise<SyncResult>
  quickNotes(): Promise<QuickNote[]>
  /** Saves a quick note. `base` is the text the edit started from: what a sync brought meanwhile is merged in. */
  quickSave(note: QuickNote, base: string): Promise<QuickNote>
  quickRemove(id: string): Promise<void>
  /** Turns a quick note into a reminder, linked to another one when `target` is given. Returns its path. */
  quickConnect(id: string, target?: string): Promise<string>
  /** Titles of the quick notes the repository does not have yet. */
  quickUnsynced(): Promise<string[]>
  quickSync(): Promise<SyncResult>
}

export interface MapNode {
  path: string
  title: string
  group: number
  degree: number
}

export interface MapEdge {
  from: string
  to: string
  type: 'EXTRACTED' | 'INFERRED'
}

export interface BrainMap {
  nodes: MapNode[]
  edges: MapEdge[]
  broken: { from: string; target: string }[]
}

declare global {
  interface Window {
    brain: BrainApi
  }
}
