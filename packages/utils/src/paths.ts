export const titleOf = (path: string) => path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/i, '')

export const folderOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')))

export const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** Notes the person sees: every .md except the AI instructions and the generated map. */
export const isNote = (path: string) =>
  /\.md$/i.test(path) && !path.startsWith('graph/') && path !== 'AGENTS.md' && path !== 'CLAUDE.md' && path !== 'GEMINI.md'

/** Trust boundary: false for anything that could leave the vault or reach .git. */
export const isSafePath = (path: string) =>
  path !== '' &&
  !/[\\\0]|^[a-z]:/i.test(path) &&
  // git~1 and trailing dots or spaces are Windows aliases of .git
  path.split('/').every(part => part !== '' && part !== '.' && part !== '..' && !/^(\.git|git~\d+)[ .]*$/i.test(part))

/** A file name every system accepts and a [[link]] can point to. */
export const isValidName = (name: string) =>
  name.trim() === name && name !== '' && !/[\\/:*?"<>|#^[\]\0-\x1f]|^\.|\.$/.test(name)

/** What the app can turn into Markdown without an AI. */
export const isConvertible = (path: string) => /\.(pdf|docx|xlsx|pptx|html?|csv|ipynb)$/i.test(path)

export const isAttachment = (path: string) =>
  !/\.md$/i.test(path) && !path.startsWith('graph/') && !/(^|\/)\./.test(path)

/** What a folder of notes may have: text, documents, media, and hidden files of the tools. */
const ofNotes = /(^|\/)\.|(^|\/)licen[sc]e$|\.(md|txt|canvas|base|pdf|docx?|xlsx?|pptx?|odt|ods|odp|csv|png|jpe?g|gif|webp|svg|heic|mp3|m4a|wav|ogg|mp4|mov|webm)$/i

/** Files that say a repository holds a project and not notes. Empty for one the app already set up. */
export const codeIn = (paths: string[]) => (paths.includes('graph/graph.json') ? [] : paths.filter(path => !ofNotes.test(path)).sort((a, b) => a.split('/').length - b.split('/').length || byText(a, b)))

/**
 * Where the description of a file is, or should go: Contrato.pdf has Contrato.desc.md,
 * or Contrato.pdf.desc.md when that name describes another file.
 */
export function descriptionOf(path: string, textAt: (path: string) => string | undefined) {
  const name = path.slice(path.lastIndexOf('/') + 1)
  const options = [`${path.replace(/\.[^./]+$/, '')}.desc.md`, `${path}.desc.md`]
  const source = (text: string) => /^---\r?\nsource: (.*?)\r?\n/.exec(text)?.[1]
  // One written by the AI may have no header, and then its name is enough.
  return options.find(option => (source(textAt(option) ?? '') ?? name) === name && textAt(option) !== undefined)
    ?? options.find(option => textAt(option) === undefined)
}
