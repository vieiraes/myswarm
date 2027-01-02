import type { Note } from '@myswarm/model'

/** The address of a project as people copy it: from the browser, from git clone, with or without https. */
export function parseProject(address: string): { url: string; name: string } | undefined {
  const typed = address.trim()
  const ssh = /^(?:ssh:\/\/)?git@([^:/\s]+)(?::\d+\/|[:/])(\S+)$/.exec(typed)
  const full = ssh ? `https://${ssh[1]}/${ssh[2]}` : /^https?:\/\//i.test(typed) ? typed : /^[\w-]+(\.[\w-]+)+\//.test(typed) ? `https://${typed}` : ''
  if (!full || !URL.canParse(full)) return undefined
  const { protocol, host, pathname } = new URL(full)
  // The page of a file or of an issue still says which project it is.
  const parts = pathname.split('/-/')[0].split('/').filter(Boolean)
  const path = /^(www\.)?(github\.com|bitbucket\.org)$/.test(host) ? (parts.length < 2 ? [] : parts.slice(0, 2)) : parts
  if (!path.length) return undefined
  path.push(path.pop()!.replace(/\.git$/i, ''))
  const name = decodeURIComponent(path.at(-1)!)
  return name ? { url: `${protocol}//${host.replace(/^www\./, '')}/${path.join('/')}`, name } : undefined
}

const line = /^Repository: *<?(\S+?)>?\s*$/im

/** The note that holds the memory of a project, found by the address written in it. */
export const projectNote = (notes: Note[], url: string) =>
  notes.find(note => parseProject(line.exec(note.text)?.[1] ?? '')?.url.toLowerCase() === url.toLowerCase())?.path

export const projectText = (url: string) => `Repository: ${url}\n`
