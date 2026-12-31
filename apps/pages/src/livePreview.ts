import { syntaxTree } from '@codemirror/language'
import type { Range } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view'
import { parseLinks } from '@myswarm/utils'

class Text extends WidgetType {
  readonly text: string
  readonly name: string
  constructor(text: string, name: string) {
    super()
    this.text = text
    this.name = name
  }
  eq(other: Text) {
    return other.text === this.text && other.name === this.name
  }
  toDOM() {
    const span = document.createElement('span')
    span.className = this.name
    span.textContent = this.text
    return span
  }
}

class Checkbox extends WidgetType {
  readonly checked: boolean
  readonly at: number
  constructor(checked: boolean, at: number) {
    super()
    this.checked = checked
    this.at = at
  }
  eq(other: Checkbox) {
    return other.checked === this.checked && other.at === this.at
  }
  toDOM(view: EditorView) {
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = this.checked
    box.setAttribute('aria-label', 'Task')
    box.onclick = event => {
      event.preventDefault()
      if (!view.state.readOnly) view.dispatch({ changes: { from: this.at + 1, to: this.at + 2, insert: this.checked ? ' ' : 'x' } })
    }
    return box
  }
  ignoreEvent() {
    return true
  }
}

const hidden = Decoration.replace({})
const marks = new Set(['HeaderMark', 'EmphasisMark', 'CodeMark', 'StrikethroughMark', 'QuoteMark'])

function decorate(view: EditorView, exists: (target: string) => boolean): DecorationSet {
  const { state } = view
  const out: Range<Decoration>[] = []
  // Like Obsidian, the line with the cursor shows its Markdown.
  const editing = (from: number, to: number) =>
    view.hasFocus && state.selection.ranges.some(r => r.to >= state.doc.lineAt(from).from && r.from <= state.doc.lineAt(to).to)

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from, to,
      enter: ({ name, from, to, node }) => {
        const line = state.doc.lineAt(from)
        const heading = /^ATXHeading(\d)$/.exec(name)
        if (heading) out.push(Decoration.line({ class: `cm-h cm-h${heading[1]}` }).range(line.from))
        if (name === 'Blockquote' || name === 'FencedCode') {
          for (let n = line.number; n <= state.doc.lineAt(to).number; n++)
            out.push(Decoration.line({ class: name === 'Blockquote' ? 'cm-quote' : 'cm-codeblock' }).range(state.doc.line(n).from))
        }
        if (editing(from, to)) return
        if (marks.has(name) && node.parent?.name !== 'FencedCode') {
          const space = (name === 'HeaderMark' || name === 'QuoteMark') && state.sliceDoc(to, to + 1) === ' ' ? 1 : 0
          if (to + space > from) out.push(hidden.range(from, to + space))
        }
        if (name === 'TaskMarker') out.push(Decoration.replace({ widget: new Checkbox(/x/i.test(state.sliceDoc(from, to)), from) }).range(from, to))
        if (name === 'ListMark' && node.parent?.parent?.name === 'BulletList') {
          const task = node.parent.getChild('Task')
          out.push(Decoration.replace({ widget: new Text(task ? '' : '•', 'cm-bullet') }).range(from, to))
        }
        if (name === 'HorizontalRule') out.push(Decoration.replace({ widget: new Text('', 'cm-hr') }).range(from, to))
      },
    })
  }
  for (const link of parseLinks(state.doc.toString())) {
    const attributes = { 'data-target': link.target }
    const name = `cm-wikilink${exists(link.target) ? '' : ' missing'}`
    if (editing(link.start, link.end)) out.push(Decoration.mark({ class: `${name} raw`, attributes }).range(link.start, link.end))
    else {
      const from = state.sliceDoc(link.start, link.end).lastIndexOf('|') + 1 || 2
      const to = link.end - 2
      out.push(hidden.range(link.start, link.start + from), hidden.range(to, link.end))
      if (link.start + from < to) out.push(Decoration.mark({ class: name, attributes }).range(link.start + from, to))
    }
  }
  return Decoration.set(out, true)
}

export const livePreview = (exists: (target: string) => boolean, open: (target: string) => void) =>
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = decorate(view, exists)
      }
      update(update: ViewUpdate) {
        if (update.docChanged || update.selectionSet || update.viewportChanged || update.focusChanged || syntaxTree(update.startState) !== syntaxTree(update.state))
          this.decorations = decorate(update.view, exists)
      }
    },
    {
      decorations: plugin => plugin.decorations,
      eventHandlers: {
        mousedown(event) {
          const link = (event.target as HTMLElement).closest<HTMLElement>('.cm-wikilink')
          if (!link || event.button !== 0) return false
          // On the line being edited a click places the cursor, to fix the link.
          if (link.classList.contains('raw') && !event.ctrlKey && !event.metaKey) return false
          event.preventDefault()
          open(link.dataset.target!)
          return true
        },
      },
    },
  )
