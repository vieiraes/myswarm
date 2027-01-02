import type { QuickNote } from '@myswarm/model'

const blank: Omit<QuickNote, 'id' | 'text'> = { modified: 0, pinned: false, trashed: false }

/** The first line with something in it, which is how a quick note is known. */
export const quickTitle = (text: string) => (text.split('\n').find(line => line.trim()) ?? '').replace(/^\s*#{1,6}\s+/, '').trim()

/** The title as a file name every system accepts. */
export const quickName = (text: string) =>
  quickTitle(text).replace(/[\\/:*?"<>|#^[\]\0-\x1f]+/g, ' ').replace(/\s+/g, ' ').slice(0, 80).replace(/^[ .]+|[ .]+$/g, '') || 'Quick note'

/** Sorts by time as a name, and the last letters keep two devices apart. */
export const quickId = (now = new Date()) => `${now.toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`

/** A quick note in its file: a header with what is not text, then the text untouched. */
export function readQuick(id: string, file: string): QuickNote {
  const found = /^---\n(modified: [\s\S]*?)\n---\n\n/.exec(file)
  if (!found) return { id, ...blank, text: file }
  const fields = new Map(found[1].split('\n').map(line => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]))
  return {
    id, text: file.slice(found[0].length), modified: Date.parse(fields.get('modified')!) || 0,
    pinned: fields.get('pinned') === 'true', trashed: fields.get('trashed') === 'true',
    ...(fields.get('memory') && { memory: fields.get('memory') }),
  }
}

export const writeQuick = ({ text, modified, pinned, trashed, memory }: QuickNote) =>
  `---\nmodified: ${new Date(modified).toISOString()}\n${pinned ? 'pinned: true\n' : ''}${trashed ? 'trashed: true\n' : ''}${memory ? `memory: ${memory}\n` : ''}---\n\n${text}`
