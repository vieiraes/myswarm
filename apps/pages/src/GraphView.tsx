import { useEffect, useRef, useState } from 'react'
import ForceGraph, { type LinkObject, type NodeObject } from 'force-graph'
import type { BrainMap } from '@myswarm/model'

interface Dot extends NodeObject {
  id: string
  title: string
  group: number
  degree: number
  missing?: boolean
}
interface Line extends LinkObject<Dot> {
  inferred: boolean
}

const colors = ['#a882ff', '#53dfdd', '#fb464c', '#e9973f', '#44cf6e', '#e0de71', '#fa99cd', '#027aff']
const idOf = (end: Line['source']) => (typeof end === 'object' ? end.id : end) as string

export function GraphView({ map, current, onOpen }: { map: BrainMap; current?: string; onOpen(target: string): void }) {
  const host = useRef<HTMLDivElement>(null)
  const graph = useRef<ForceGraph<Dot, Line>>(null)
  const dots = useRef(new Map<string, Dot>())
  const [suggested, setSuggested] = useState(true)
  const latest = useRef({ onOpen, current })
  latest.current = { onOpen, current }

  useEffect(() => {
    const element = host.current!
    const css = getComputedStyle(element)
    const color = (name: string) => css.getPropertyValue(name)
    let near: Set<string> | undefined
    const instance = new ForceGraph<Dot, Line>(element)
    graph.current = instance
      .nodeLabel(() => '')
      .nodeCanvasObject((dot, ctx, scale) => {
        const radius = 3 + Math.sqrt(dot.degree) * 1.6
        const dim = near && !near.has(dot.id)
        ctx.globalAlpha = dim ? 0.15 : dot.missing ? 0.45 : 1
        ctx.fillStyle = dot.missing || !dot.degree ? color('--faint') : colors[dot.group % colors.length]
        ctx.beginPath()
        ctx.arc(dot.x!, dot.y!, radius, 0, 2 * Math.PI)
        ctx.fill()
        if (dot.id === latest.current.current) {
          ctx.strokeStyle = color('--text')
          ctx.lineWidth = 1.5 / scale
          ctx.stroke()
        }
        // Names fade in while zooming, as in Obsidian.
        const visible = near?.has(dot.id) ? 1 : Math.min(1, Math.max(0, (scale - 0.8) / 0.8))
        if (visible && !dim) {
          ctx.globalAlpha = visible
          ctx.fillStyle = color('--text')
          ctx.font = `${12 / scale}px sans-serif`
          ctx.textAlign = 'center'
          ctx.fillText(dot.title, dot.x!, dot.y! + radius + 13 / scale)
        }
        ctx.globalAlpha = 1
      })
      .nodePointerAreaPaint((dot, paint, ctx, scale) => {
        ctx.fillStyle = paint
        ctx.beginPath()
        ctx.arc(dot.x!, dot.y!, Math.max(3 + Math.sqrt(dot.degree) * 1.6, 10 / scale), 0, 2 * Math.PI)
        ctx.fill()
      })
      .linkColor(line => (near && !(near.has(idOf(line.source)) && near.has(idOf(line.target))) ? 'transparent' : color('--line')))
      .linkLineDash(line => (line.inferred ? [2, 3] : null))
      .onNodeHover(dot => {
        element.style.cursor = dot ? 'pointer' : ''
        near = dot
          ? new Set([dot.id, ...instance.graphData().links.flatMap(l => {
              const ends = [idOf(l.source), idOf(l.target)]
              return ends.includes(dot.id) ? ends : []
            })])
          : undefined
      })
      .onNodeClick(dot => latest.current.onOpen(dot.id))
      .autoPauseRedraw(false)
      .cooldownTime(8000)
    const fit = setTimeout(() => instance.zoomToFit(400, 80), 700)
    const resize = new ResizeObserver(() => instance.width(element.clientWidth).height(element.clientHeight))
    resize.observe(element)
    return () => {
      clearTimeout(fit)
      resize.disconnect()
      graph.current = null
      instance._destructor()
    }
  }, [])

  useEffect(() => {
    const missing = [...new Set(map.broken.map(b => b.target))]
    const next: Dot[] = [
      ...map.nodes.map(n => ({ id: n.path, title: n.title, group: n.group, degree: n.degree })),
      ...missing.map(title => ({ id: title, title, group: 0, degree: 0, missing: true })),
    ]
    // Keep each dot's object, so an edit does not throw the drawing around.
    dots.current = new Map(next.map(dot => [dot.id, Object.assign(dots.current.get(dot.id) ?? {}, { missing: false }, dot)]))
    graph.current!.graphData({
      nodes: [...dots.current.values()],
      links: [
        ...map.edges.filter(e => suggested || e.type === 'EXTRACTED').map(e => ({ source: e.from, target: e.to, inferred: e.type === 'INFERRED' })),
        ...map.broken.map(b => ({ source: b.from, target: b.target, inferred: false })),
      ],
    })
  }, [map, suggested])

  return (
    <section className="graph" aria-label="Graph">
      <div ref={host} aria-hidden="true" />
      <label className="graph-options">
        <input type="checkbox" checked={suggested} onChange={e => setSuggested(e.target.checked)} /> Suggested links
      </label>
      <ul className="sr-only" aria-label="Notes in the graph">
        {map.nodes.map(n => (
          <li key={n.path}><button onClick={() => onOpen(n.path)}>{`${n.title}, ${n.degree} links`}</button></li>
        ))}
      </ul>
    </section>
  )
}
