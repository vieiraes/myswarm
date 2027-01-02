import diff3Merge from 'diff3'
import { readQuick, writeQuick } from '@myswarm/utils'

/** Merges by line. Undefined when both sides changed the same lines. */
export function mergeText(ours: string, base: string, theirs: string): string | undefined {
  const lines = (text: string) => text.split(/(?<=\n)/)
  let merged = ''
  for (const part of diff3Merge(lines(ours), lines(base), lines(theirs))) {
    if (!part.ok) return undefined
    merged += part.ok.join('')
  }
  return merged
}

/** The header of a quick note changes on every save, so only the text can conflict. */
export function mergeQuick(ours: string, base: string, theirs: string): string | undefined {
  const [o, b, t] = [ours, base, theirs].map(file => readQuick('', file))
  const pick = <K extends 'pinned' | 'trashed' | 'memory'>(key: K) => (o[key] === b[key] ? t[key] : o[key])
  const text = mergeText(o.text, b.text, t.text)
  if (text === undefined) return undefined
  return writeQuick({ id: '', text, modified: Math.max(o.modified, t.modified), pinned: pick('pinned'), trashed: pick('trashed'), memory: pick('memory') })
}

/** Free name for our version of a note that conflicted. */
export function conflictPath(path: string, taken: (path: string) => boolean, now = new Date()) {
  const two = (n: number) => String(n).padStart(2, '0')
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
  const time = two(now.getHours()) + two(now.getMinutes()) + two(now.getSeconds())
  const [, name, extension] = /^(.*?)(\.[^./]*)?$/s.exec(path)!
  for (let i = 1; ; i++) {
    const copy = `${name} (conflict ${day} ${time}${i > 1 ? ` ${i}` : ''})${extension ?? ''}`
    if (!taken(copy)) return copy
  }
}
