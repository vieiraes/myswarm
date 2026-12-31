import Graph from 'graphology'
import louvain from 'graphology-communities-louvain'
import type { BrainMap, MapEdge, Note } from '@shared-mind/model'
import { linkResolver, maskCode, parseLinks } from './links.ts'
import { byText, isNote, titleOf } from './paths.ts'

const words = (text: string) => text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

/** Links notes by [[link]] and by mention. Same notes in, same map out: it is committed to git. */
export function buildMap(all: Note[], files: string[] = []): BrainMap {
  const notes = all.filter(note => isNote(note.path)).sort((a, b) => byText(a.path, b.path))
  const resolve = linkResolver(notes.map(note => note.path))
  const resolveFile = linkResolver(files)
  const edges = new Map<string, MapEdge>()
  const broken = new Map<string, { from: string; target: string }>()

  for (const { path: from, text } of notes) {
    for (const { target } of parseLinks(text)) {
      const to = resolve(target)
      if (!to) resolveFile(target) || broken.set(`${from}\n${target}`, { from, target })
      else if (to !== from) edges.set(`${from}\n${to}`, { from, to, type: 'EXTRACTED' })
    }
  }

  // Titles indexed by first word, so finding mentions costs one pass over each text.
  const titles = new Map<string, { path: string; words: string[] }[]>()
  for (const { path } of notes) {
    const title = words(titleOf(path))
    const [first] = title
    if (!first || path === 'index.md' || title.join('').length < 4) continue
    titles.set(first, [...(titles.get(first) ?? []), { path, words: title }])
  }
  for (const { path: from, text } of notes) {
    const said = words(maskCode(text).replace(/\[\[[^\]\n]*\]\]/g, ' | '))
    said.forEach((word, i) => {
      for (const title of titles.get(word) ?? []) {
        const to = title.path
        if (to === from || edges.has(`${from}\n${to}`) || edges.has(`${to}\n${from}`)) continue
        if (title.words.every((w, j) => said[i + j] === w)) edges.set(`${from}\n${to}`, { from, to, type: 'INFERRED' })
      }
    })
  }

  const sorted = [...edges.values()].sort((a, b) => byText(a.from, b.from) || byText(a.to, b.to))
  const graph = new Graph({ type: 'undirected' })
  for (const { path } of notes) graph.addNode(path)
  for (const { from, to, type } of sorted) {
    if (!graph.hasEdge(from, to)) graph.addEdge(from, to, { weight: type === 'EXTRACTED' ? 1 : 0.25 })
  }
  let seed = 1
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const community = graph.size ? louvain(graph, { rng }) : {}

  // Biggest group first, so group numbers (and colors) stay put when a small one appears.
  const members = new Map<number | string, string[]>()
  for (const { path } of notes) {
    const id = community[path] ?? path
    members.set(id, [...(members.get(id) ?? []), path])
  }
  const group = new Map<string, number>()
  ;[...members.values()]
    .sort((a, b) => b.length - a.length || byText(a[0], b[0]))
    .forEach((paths, i) => paths.forEach(path => group.set(path, i)))

  return {
    nodes: notes.map(({ path }) => ({ path, title: titleOf(path), group: group.get(path)!, degree: graph.degree(path) })),
    edges: sorted,
    broken: [...broken.values()],
  }
}

export function mapFiles(map: BrainMap): Note[] {
  const link = (path: string) => `[[${path.replace(/\.md$/i, '')}|${titleOf(path)}]]`
  const list = (items: string[]) => (items.length ? items.map(item => `- ${item}`).join('\n') : 'Nada aqui.')
  const top = map.nodes.filter(n => n.degree).sort((a, b) => b.degree - a.degree || byText(a.path, b.path)).slice(0, 15)
  const groups = new Map<number, string[]>()
  for (const node of map.nodes) if (node.degree) groups.set(node.group, [...(groups.get(node.group) ?? []), node.path])
  const report = `# Mapa do cérebro

Gerado pelo app Memória Web. Não edite: em caso de diferença, valem as notas.

${map.nodes.length} notas, ${map.edges.filter(e => e.type === 'EXTRACTED').length} ligações, ${map.edges.filter(e => e.type === 'INFERRED').length} sugestões.

## Notas mais ligadas

${list(top.map(n => `${link(n.path)}: ${n.degree}`))}

## Grupos

${list([...groups].sort((a, b) => a[0] - b[0]).map(([, paths]) => paths.map(link).join(', ')))}

## Notas soltas

${list(map.nodes.filter(n => !n.degree).map(n => link(n.path)))}

## Links quebrados

${list(map.broken.map(b => `${link(b.from)} aponta para "${b.target}", que não existe`))}

## Ligações sugeridas

${list(map.edges.filter(e => e.type === 'INFERRED').map(e => `${link(e.from)} cita ${link(e.to)}`))}
`
  return [
    { path: 'graph/graph.json', text: JSON.stringify(map, null, 1) + '\n' },
    { path: 'graph/REPORT.md', text: report },
  ]
}
