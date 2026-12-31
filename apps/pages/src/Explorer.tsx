import { useState } from 'react'
import { ChevronDown, ChevronRight, FilePlus, FileText, Folder } from './icons.ts'
import { byText, titleOf } from '@shared-mind/utils'

interface Props {
  paths: string[]
  current?: string
  onOpen(path: string): void
  onCreate(folder: string): void
}

const baseFolders = ['files', 'inbox', 'notes', 'people', 'projects']

export function Explorer({ paths, current, onOpen, onCreate }: Props) {
  const [closed, setClosed] = useState(new Set<string>())

  function level(prefix: string, depth: number) {
    const inside = paths.filter(path => path.startsWith(prefix)).map(path => path.slice(prefix.length))
    const folders = new Set(inside.filter(path => path.includes('/')).map(path => path.slice(0, path.indexOf('/'))))
    if (!prefix) baseFolders.forEach(folder => folders.add(folder))
    const indent = { paddingLeft: 8 + depth * 16 }
    return (
      <ul>
        {[...folders].sort(byText).map(folder => {
          const path = prefix + folder
          const open = !closed.has(path)
          return (
            <li key={path}>
              <div className="row">
                <button style={indent} aria-expanded={open} onClick={() => {
                  const next = new Set(closed)
                  if (open) next.add(path)
                  else next.delete(path)
                  setClosed(next)
                }}>
                  {open ? <ChevronDown /> : <ChevronRight />}<Folder /><span>{folder}</span>
                </button>
                {path !== 'files' && <button className="icon add" aria-label={`Novo lembrete em ${path}`} onClick={() => onCreate(path)}><FilePlus /></button>}
              </div>
              {open && level(`${path}/`, depth + 1)}
            </li>
          )
        })}
        {inside.filter(path => !path.includes('/')).sort(byText).map(name => (
          <li key={name}>
            <button className="row file" style={{ paddingLeft: 26 + depth * 16 }} aria-current={prefix + name === current ? 'page' : undefined}
              title={prefix + name} onClick={() => onOpen(prefix + name)}>
              <FileText /><span>{titleOf(name)}</span>
              {!name.endsWith('.md') && <small>{name.slice(name.lastIndexOf('.') + 1)}</small>}
            </button>
          </li>
        ))}
      </ul>
    )
  }
  return <nav className="explorer" aria-label="Memória">{level('', 0)}</nav>
}
