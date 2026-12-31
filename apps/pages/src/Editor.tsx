import { useEffect, useRef } from 'react'
import { autocompletion, type CompletionContext } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { Annotation, Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap, placeholder } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import { livePreview } from './livePreview.ts'

const highlight = HighlightStyle.define([
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: tags.monospace, class: 'cm-mono' },
  { tag: [tags.link, tags.url], color: 'var(--accent)' },
  { tag: tags.processingInstruction, color: 'var(--faint)' },
])

const external = Annotation.define<boolean>()

interface Props {
  text: string
  titles: string[]
  readOnly: boolean
  /** Changes when `text` was replaced from outside, by a sync. */
  revision: number
  exists(target: string): boolean
  onOpen(target: string): void
  onChange(text: string): void
}

export function Editor(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView>(null)
  const lock = useRef(new Compartment())
  // The editor outlives renders, so its callbacks read the latest props from here.
  const latest = useRef(props)
  latest.current = props

  useEffect(() => {
    const complete = (context: CompletionContext) => {
      const typed = context.matchBefore(/\[\[[^\]\n]*/)
      if (!typed) return null
      return {
        from: typed.from + 2,
        validFor: /^[^\]\n]*$/,
        options: latest.current.titles.map(label => ({
          label,
          apply: (v: EditorView, _: unknown, from: number, to: number) => {
            const closed = v.state.sliceDoc(to, to + 2) === ']]'
            v.dispatch({ changes: { from, to, insert: closed ? label : `${label}]]` }, selection: { anchor: from + label.length + 2 } })
          },
        })),
      }
    }
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: latest.current.text,
        extensions: [
          history(),
          autocompletion({ override: [complete], icons: false }),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          markdown({ base: markdownLanguage }),
          syntaxHighlighting(highlight),
          EditorView.lineWrapping,
          // Files belong to the app, which attaches them. The editor would paste their text.
          EditorView.domEventHandlers({ drop: event => !!event.dataTransfer?.files.length }),
          EditorView.contentAttributes.of({ 'aria-label': 'Texto do lembrete', spellcheck: 'true' }),
          placeholder('Comece a escrever…'),
          livePreview(target => latest.current.exists(target), target => latest.current.onOpen(target)),
          lock.current.of(EditorState.readOnly.of(latest.current.readOnly)),
          EditorView.updateListener.of(update => {
            if (update.docChanged && !update.transactions.some(tr => tr.annotation(external))) {
              const text = update.state.doc.toString()
              // Keeps Windows line endings, or one edit would rewrite every line and conflict with the AI's.
              latest.current.onChange(latest.current.text.includes('\r\n') ? text.replaceAll('\n', '\r\n') : text)
            }
          }),
        ],
      }),
    })
    view.current = editor
    return () => editor.destroy()
  }, [])

  // Not on every new text: a render can carry text older than what was typed since, and would erase it.
  useEffect(() => {
    const editor = view.current!
    if (editor.state.doc.toString() !== props.text.replaceAll('\r\n', '\n')) editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: props.text }, annotations: external.of(true) })
  }, [props.revision])

  useEffect(() => {
    view.current!.dispatch({ effects: lock.current.reconfigure(EditorState.readOnly.of(props.readOnly)) })
  }, [props.readOnly])

  return <div className="editor" ref={host} />
}
