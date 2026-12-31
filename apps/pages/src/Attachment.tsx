import { useEffect, useState } from 'react'
import { titleOf } from '@myswarm/utils'

const images: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }

export function Attachment({ path, description, onOpen }: { path: string; description?: string; onOpen(path: string): void }) {
  const [url, setUrl] = useState('')
  const type = images[path.slice(path.lastIndexOf('.') + 1).toLowerCase()]

  useEffect(() => {
    let made = ''
    let gone = false
    window.brain.readFile(path).then(bytes => {
      if (gone) return
      made = URL.createObjectURL(new Blob([bytes as BlobPart], { type: type ?? 'application/octet-stream' }))
      setUrl(made)
    }, () => {})
    return () => {
      gone = true
      URL.revokeObjectURL(made)
    }
  }, [path])

  return (
    <div className="attachment">
      {url && type && <img src={url} alt={titleOf(path)} />}
      <p>
        {description && <button className="primary" onClick={() => onOpen(description)}>Read as Markdown</button>}
        {window.brain.share && <button className="button" onClick={() => window.brain.share!(path).catch(error => alert(`Could not share: ${error.message}`))}>Share original</button>}
        {url && !window.brain.share && <a className="button" href={url} download={path.slice(path.lastIndexOf('/') + 1)}>Download original</a>}
      </p>
      {!description && <p className="hint">No description yet. Your AI can create the .desc.md file next to this one.</p>}
    </div>
  )
}
