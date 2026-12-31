import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { isNote, titleOf } from '@shared-mind/utils'
import { coreOn, middleOf, project, REACH, REST, spotOf, type Lobe, type Point } from './core3d.ts'
import { FileText, FilePlus, Paperclip, RefreshCw, Trash2, X } from './icons.ts'

const lobes: Lobe[] = ['projects', 'notes', 'people', 'files']
const names: Record<Lobe, string> = { projects: 'Projetos', notes: 'Assuntos', people: 'Pessoas', files: 'Arquivos' }
const lobeOf = (path: string) => lobes.find(lobe => path.startsWith(`${lobe}/`)) ?? 'notes'
/** The summary and the text the app extracts from each file are plumbing, not memories. */
export const isMemory = (path: string) => path !== 'index.md' && !(path.startsWith('files/') && isNote(path))

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const light = () => matchMedia('(prefers-color-scheme: light)').matches

interface Spot { x: number; y: number }
interface Knot extends Spot { px: number; py: number }
/** The fishing line. It goes from a loose card to the core, or from a memory to the outside. */
interface Line { path: string; pulling: 'in' | 'out'; end: Spot; knots: Knot[]; mode: 'drag' | 'back' | 'send'; since: number; broken?: boolean; /** Where it started, for when that card or memory is already gone. */ from?: Spot }

/** At least this long, so that the zeros and ones are seen even when GitHub answers at once. */
const FLOW = 1400
const rest = (since: number) => still() ? 0 : Math.max(0, FLOW - (performance.now() - since))

/** Zeros and ones that run along the line, in drops with a bright head. They grow stronger into the memory, and fade out of it. */
function bits(pen: CanvasRenderingContext2D, knots: Spot[], time: number, { color, head, back, font, out, sending }: { color: string; head: string; back: string; font: string; out: boolean; sending: boolean }) {
  const [gap, drop] = [14, 8]
  const total = knots.slice(1).reduce((sum, knot, i) => sum + Math.hypot(knot.x - knots[i].x, knot.y - knots[i].y), 0)
  const offset = still() ? 0 : time * (sending ? 0.26 : 0.09)
  pen.save()
  pen.font = `700 14px ${font}`
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.lineWidth = 4
  pen.strokeStyle = back
  let [knot, passed] = [1, 0]
  for (let k = Math.ceil((8 - offset) / gap); k * gap + offset < total - 4; k++) {
    const at = k * gap + offset
    let length = 0
    while (knot < knots.length && passed + (length = Math.hypot(knots[knot].x - knots[knot - 1].x, knots[knot].y - knots[knot - 1].y)) < at) { passed += length; knot++ }
    if (knot >= knots.length) break
    const [a, b, t] = [knots[knot - 1], knots[knot], (at - passed) / (length || 1)]
    const place = ((k % drop) + drop) % drop
    const share = at / total
    // The digit keeps its value for a moment and then flips, each one at its own time.
    const flip = still() ? k : Math.floor(time / 170 + k * 0.37) + k * 7
    const digit = (Math.imul(flip, 2654435761) >>> 13) & 1
    pen.globalAlpha = (0.4 + 0.6 * place / (drop - 1)) * (out ? 1 - 0.55 * share : 0.65 + 0.35 * share)
    const [x, y] = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t]
    pen.strokeText(String(digit), x, y)
    pen.fillStyle = place === drop - 1 ? head : color
    pen.fillText(String(digit), x, y)
  }
  pen.restore()
}

export function Core({ repository, paths, links, loose, unsent, busy, fading, onOpen, onCreate, onAttach, onRemember, onForget, onSync }: {
  /** Where the memory lives on GitHub. */
  repository: string
  paths: string[]
  /** Notes that cite each other. */
  links: { from: string; to: string }[]
  loose: string[]
  unsent: string[]
  busy: boolean
  /** The memory that is being forgotten right now. */
  fading?: string
  onOpen(path: string): void
  onCreate(): void
  onAttach(): void
  /** True once GitHub confirmed. */
  onRemember(path: string): Promise<boolean>
  onForget(path: string): void
  onSync(): void
}) {
  const root = useRef<HTMLElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const solid = useRef<HTMLCanvasElement>(null)
  const zone = useRef<HTMLDivElement>(null)
  const ink = useRef<HTMLCanvasElement>(null)
  const tags = useRef<Partial<Record<Lobe, HTMLButtonElement | null>>>({})
  const [lobe, setLobe] = useState<Lobe>()
  const [near, setNear] = useState<string>()
  const [pulling, setPulling] = useState<Line['pulling']>()
  /** The hook is over the place where letting go does something. */
  const [over, setOver] = useState(false)
  const [said, setSaid] = useState('')

  const memories = useMemo(() => paths.filter(path => isMemory(path) && !loose.includes(path)), [paths, loose])
  const waiting = loose.filter(isMemory)
  // What the drawing reads, outside React: it runs at each frame.
  const now = useRef({ waiting: waiting.length, memories, links, unsent, lobe, near })
  now.current = { waiting: waiting.length, memories, links, unsent, lobe, near }
  const pose = useRef({ ...REST })
  const goal = useRef({ ...REST })
  const line = useRef<Line | undefined>(undefined)
  const born = useRef<{ path: string; at: number } | undefined>(undefined)
  const wake = useRef(() => {})
  const press = useRef<{ x: number; y: number; path?: string; from: 'card' | 'spot' | 'brain'; moved: boolean; yaw: number; pitch: number } | undefined>(undefined)

  /** Middle and unit of the core, from the corner of the whole screen. */
  const place = () => {
    const [box, base] = [solid.current!.getBoundingClientRect(), root.current!.getBoundingClientRect()]
    return { x: box.left - base.left + box.width / 2, y: box.top - base.top + box.height / 2, unit: box.width / 2 / REACH }
  }
  const onScreen = (point: Point) => {
    const [{ x, y, unit }, [a, b, depth]] = [place(), project(point, pose.current)]
    return { x: x + a * unit, y: y - b * unit, depth }
  }
  const spot = (path: string) => {
    const { x, y, depth } = onScreen(spotOf(path, lobeOf(path)))
    return { x, y, facing: depth }
  }
  const isOver = ({ x, y }: Spot) => {
    const middle = place()
    return Math.hypot(x - middle.x, y - middle.y) < 1.1 * middle.unit
  }
  const isInZone = ({ x, y }: Spot) => {
    const [box, base] = [zone.current!.getBoundingClientRect(), root.current!.getBoundingClientRect()]
    return x > box.left - base.left - 16 && x < box.right - base.left + 16 && y > box.top - base.top - 16 && y < box.bottom - base.top + 16
  }
  const middleOfZone = () => {
    const [box, base] = [zone.current!.getBoundingClientRect(), root.current!.getBoundingClientRect()]
    return box.width ? { x: box.left - base.left + box.width / 2, y: box.top - base.top + box.height / 2 } : undefined
  }
  const pointer = (event: PointerEvent) => {
    const base = root.current!.getBoundingClientRect()
    return { x: event.clientX - base.left, y: event.clientY - base.top }
  }
  const spotNear = (at: Spot) => {
    let best: { path: string; far: number } | undefined
    for (const path of now.current.memories) {
      const { x, y, facing } = spot(path)
      const far = Math.hypot(x - at.x, y - at.y)
      if (facing > 0 && far < 18 && far < (best?.far ?? Infinity)) best = { path, far }
    }
    return best?.path
  }
  const cardOf = (path: string) => [...root.current!.querySelectorAll<HTMLElement>('.card')].find(card => card.dataset.path === path)
  function anchor({ path, pulling, end, from }: Line): Spot {
    if (pulling === 'out') return spot(path)
    const [hook, base] = [cardOf(path)?.querySelector('.hook')?.getBoundingClientRect(), root.current!.getBoundingClientRect()]
    return hook ? { x: hook.left - base.left + hook.width / 2, y: hook.top - base.top + hook.height / 2 } : from ?? end
  }

  useEffect(() => {
    const paint = coreOn(solid.current!)
    const pen = ink.current!.getContext('2d')!
    let frame = 0
    let before = 0
    let painted = ''
    // A weak device gets a coarser core, and then fewer turns of it, instead of a slow line.
    let quality = 1
    let pace = 33
    let slow = 0
    let seen = true

    function draw(time: number) {
      frame = 0
      if (!root.current || !solid.current || !ink.current) return
      const step = Math.min(0.032, (time - before) / 1000 || 0.016)
      if (time - before > 34 && time - before < 500) slow++
      else slow = 0
      if (slow > 3) {
        if (quality > 0.75) quality = 0.75
        else pace = 120
        slow = 0
      }
      before = time
      let moving = false
      for (const axis of ['yaw', 'pitch'] as const) {
        const left = goal.current[axis] - pose.current[axis]
        if (still() || Math.abs(left) < 0.001) pose.current[axis] = goal.current[axis]
        else { pose.current[axis] += left * (1 - Math.exp(-step * 9)); moving = true }
      }
      const ratio = Math.min(2, devicePixelRatio)
      const size = Math.round(solid.current.clientWidth * Math.min(1.5, ratio) * quality)
      const [wide, high] = [root.current.clientWidth, root.current.clientHeight]
      if (ink.current.width !== Math.round(wide * ratio) || ink.current.height !== Math.round(high * ratio)) {
        ink.current.width = Math.round(wide * ratio)
        ink.current.height = Math.round(high * ratio)
      }

      const on = { projects: 0, people: 0, notes: 0, files: 0 }
      const rope = line.current
      if (now.current.lobe) on[now.current.lobe] = 0.55
      if (rope?.pulling === 'in' && (rope.mode === 'send' || (rope.mode === 'drag' && isOver(rope.end)))) on[lobeOf(rope.path)] = rope.mode === 'send' && !still() ? 0.6 + 0.3 * Math.sin(time / 160) : 0.9
      // The solid is the costly part: painted only when it changed, not at each step of the line.
      const age = born.current ? (time - born.current.at) / 900 : 1
      const wave = age < 1 && !still() ? Math.max(0.01, 1.3 * (1 - age)) : 0
      const full = now.current.memories.length ? Math.min(1, 0.25 + Math.log2(now.current.memories.length + 1) / 8) : 0
      // It turns all the time, at half of the frames: enough for a slow turn, and light on the battery.
      const alive = !still() && !document.hidden && seen
      const turn = alive ? Math.floor(time / pace) * pace / 1000 : 12
      if (alive) moving = true
      const wanted = JSON.stringify([size, pose.current, light(), on, turn, wave, full])
      if (painted !== wanted) {
        painted = wanted
        if (solid.current.width !== size) solid.current.width = solid.current.height = size
        paint?.({ pose: pose.current, light: light(), lit: on, full, time: turn, wave })
      }

      const style = getComputedStyle(root.current)
      const color = (name: string) => style.getPropertyValue(name).trim()
      pen.setTransform(ratio, 0, 0, ratio, 0, 0)
      pen.clearRect(0, 0, wide, high)
      pen.lineCap = pen.lineJoin = 'round'
      const base = root.current.getBoundingClientRect()

      // The dial around the core: the thick part is how much of what was written is already remembered.
      const dial = place()
      const all = now.current.memories.length + now.current.waiting
      const share = all ? now.current.memories.length / all : 0
      const spin = alive ? time / 24000 : 0
      const ring = (radius: number, start: number, end: number, width: number, alpha: number, dash: number[] = []) => {
        pen.globalAlpha = alpha
        pen.lineWidth = width
        pen.setLineDash(dash)
        pen.beginPath()
        pen.arc(dial.x, dial.y, dial.unit * radius, start, end)
        pen.stroke()
      }
      pen.lineCap = 'butt'
      pen.strokeStyle = color('--brand')
      ring(1.02, 0, Math.PI * 2, 1, 0.35)
      ring(1.07, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share, 4, 0.9)
      ring(1.07, -Math.PI / 2 + Math.PI * 2 * share, Math.PI * 1.5, 4, 0.18)
      ring(1.12, spin * 6.28, spin * 6.28 + 6.28, 5, 0.4, [1, 7])
      ring(1.17, -spin * 9, -spin * 9 + 1.3, 1.5, 0.7)
      ring(1.17, -spin * 9 + 3.14, -spin * 9 + 4.1, 1.5, 0.7)
      pen.setLineDash([])
      pen.globalAlpha = 1
      pen.lineCap = 'round'

      // From each name to its region.
      if (getComputedStyle(scene.current!).getPropertyValue('--tags').trim() === 'around') for (const lobe of lobes) {
        const tag = tags.current[lobe]!.getBoundingClientRect()
        const to = onScreen(middleOf(lobe))
        const from = { x: (tag.left + tag.width / 2 < base.left + to.x ? tag.right : tag.left) - base.left, y: tag.top - base.top + tag.height / 2 }
        pen.strokeStyle = color(now.current.lobe === lobe ? '--brand' : '--muted')
        pen.globalAlpha = 0.7
        pen.lineWidth = 1
        pen.beginPath()
        pen.moveTo(from.x, from.y)
        pen.lineTo(to.x, to.y)
        pen.stroke()
        pen.globalAlpha = 1
      }

      pen.strokeStyle = color('--brand')
      pen.lineWidth = 1.25
      const known = new Set(now.current.memories)
      const heart = place()
      for (const { from, to } of now.current.links) {
        if (!known.has(from) || !known.has(to)) continue
        const [a, b] = [spot(from), spot(to)]
        if (a.facing <= 0 || b.facing <= 0) continue
        pen.globalAlpha = now.current.near === from || now.current.near === to ? 1 : 0.55
        pen.beginPath()
        pen.moveTo(a.x, a.y)
        pen.quadraticCurveTo(((a.x + b.x) / 2 + heart.x) / 2, ((a.y + b.y) / 2 + heart.y) / 2, b.x, b.y)
        pen.stroke()
      }
      pen.globalAlpha = 1

      for (const path of now.current.memories) {
        const { x, y, facing } = spot(path)
        if (facing <= 0) continue
        const changed = now.current.unsent.includes(path)
        const age = born.current?.path === path ? (time - born.current.at) / 900 : 1
        const chosen = now.current.near === path
        pen.globalAlpha = Math.min(1, facing * 3)
        if (age < 1 && !still()) {
          moving = true
          pen.strokeStyle = color('--brand')
          pen.lineWidth = 2
          pen.beginPath()
          pen.arc(x, y, 4 + age * 30, 0, 7)
          pen.globalAlpha = 1 - age
          pen.stroke()
          pen.globalAlpha = 1
        }
        pen.beginPath()
        pen.arc(x, y, chosen ? 7 : 4.5, 0, 7)
        pen.fillStyle = changed ? '#1b1113' : '#fff3cf'
        pen.fill()
        pen.strokeStyle = changed ? '#ffd35c' : '#b06f00'
        pen.lineWidth = changed ? 2.5 : 1.5
        pen.stroke()
        pen.globalAlpha = 1
      }

      // The names, as many as fit without covering each other. The one under the mouse goes first.
      const taken: { left: number; right: number; top: number }[] = []
      const order = now.current.near && known.has(now.current.near) ? [now.current.near, ...now.current.memories] : now.current.memories
      pen.font = `500 12px ${style.fontFamily}`
      pen.textBaseline = 'middle'
      for (const path of order.slice(0, 120)) {
        const { x, y, facing } = spot(path)
        if (facing <= 0 || (path === now.current.near && taken.length)) continue
        const name = titleOf(path).length > 22 ? `${titleOf(path).slice(0, 21)}…` : titleOf(path)
        const width = pen.measureText(name).width
        const [before, after] = [x - width - 14, x + 14]
        const box = (x < heart.x ? [before, after] : [after, before]).flatMap(left => [0, -17, 17].map(down => ({ left: left - 5, right: left + width + 5, top: y - 10 + down })))
          .find(box => box.left >= 0 && box.right <= wide && !taken.some(other => box.left < other.right && box.right > other.left && Math.abs(box.top - other.top) < 21))
        if (!box) continue
        taken.push(box)
        pen.globalAlpha = 0.82
        pen.fillStyle = color('--bg')
        pen.beginPath()
        pen.roundRect(box.left, box.top, width + 10, 20, 4)
        pen.fill()
        pen.globalAlpha = 1
        pen.fillStyle = color(path === now.current.near ? '--brand' : '--text')
        pen.fillText(name, box.left + 5, box.top + 10.5)
      }

      if (rope) {
        moving = true
        const from = rope.from = anchor(rope)
        if (rope.mode === 'back') {
          const back = still() ? 1 : 1 - Math.exp(-step * 12)
          rope.end = { x: rope.end.x + (from.x - rope.end.x) * back, y: rope.end.y + (from.y - rope.end.y) * back }
          if (Math.hypot(rope.end.x - from.x, rope.end.y - from.y) < 4 || time - rope.since > 600) line.current = undefined
        }
        if (rope.mode === 'send') {
          const to = rope.pulling === 'in' ? onScreen(spotOf(rope.path, lobeOf(rope.path))) : middleOfZone() ?? rope.end
          const pull = still() ? 1 : 1 - Math.exp(-step * 14)
          rope.end = { x: rope.end.x + (to.x - rope.end.x) * pull, y: rope.end.y + (to.y - rope.end.y) * pull }
        }
        // A rope of knots that fall and keep their distance: slack when near, tight when far.
        const knots = rope.knots
        const far = Math.hypot(rope.end.x - from.x, rope.end.y - from.y)
        const gap = Math.max(far * (rope.mode === 'send' ? 1.01 : 1.05), rope.mode === 'drag' ? 90 : 0) / (knots.length - 1)
        if (still()) knots.forEach((knot, i) => { const t = i / (knots.length - 1); knot.x = from.x + (rope.end.x - from.x) * t; knot.y = from.y + (rope.end.y - from.y) * t })
        else {
          for (const knot of knots) {
            const [vx, vy] = [(knot.x - knot.px) * 0.94, (knot.y - knot.py) * 0.94]
            knot.px = knot.x
            knot.py = knot.y
            knot.x += vx
            knot.y += vy + 1500 * step * step
          }
          for (let pass = 0; pass < 14; pass++) {
            Object.assign(knots[0], from)
            Object.assign(knots.at(-1)!, rope.end)
            for (let i = 1; i < knots.length; i++) {
              const [a, b] = [knots[i - 1], knots[i]]
              const [dx, dy] = [b.x - a.x, b.y - a.y]
              const length = Math.hypot(dx, dy) || 1
              const fix = (length - gap) / length / 2
              a.x += dx * fix; a.y += dy * fix; b.x -= dx * fix; b.y -= dy * fix
            }
          }
          Object.assign(knots[0], from)
          Object.assign(knots.at(-1)!, rope.end)
        }
        pen.strokeStyle = color(rope.broken || rope.pulling === 'out' ? '--danger' : '--brand')
        pen.lineWidth = 1.5
        pen.globalAlpha = rope.mode === 'back' ? 1 : 0.5
        pen.beginPath()
        pen.moveTo(knots[0].x, knots[0].y)
        for (let i = 1; i < knots.length - 1; i++) pen.quadraticCurveTo(knots[i].x, knots[i].y, (knots[i].x + knots[i + 1].x) / 2, (knots[i].y + knots[i + 1].y) / 2)
        pen.lineTo(rope.end.x, rope.end.y)
        pen.stroke()
        pen.globalAlpha = 1
        if (rope.mode !== 'back') bits(pen, knots, time, { color: color(rope.pulling === 'out' ? '--bits-out' : '--bits-in'), head: color(rope.pulling === 'out' ? '--bits-out-head' : '--bits-in-head'), back: color('--bg'), font: color('--mono'), out: rope.pulling === 'out', sending: rope.mode === 'send' })
        // The hook.
        pen.lineWidth = 2.5
        pen.beginPath()
        pen.moveTo(rope.end.x, rope.end.y)
        pen.lineTo(rope.end.x, rope.end.y + 9)
        pen.arc(rope.end.x - 5, rope.end.y + 9, 5, 0, Math.PI * 0.95)
        pen.stroke()
      }
      if (moving) wake.current()
    }
    wake.current = () => { frame ||= requestAnimationFrame(draw) }
    const redraw = () => wake.current()
    const watch = new ResizeObserver(redraw)
    watch.observe(root.current!)
    watch.observe(solid.current!)
    const visible = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; redraw() })
    visible.observe(solid.current!)
    document.addEventListener('visibilitychange', redraw)
    const theme = matchMedia('(prefers-color-scheme: light)')
    theme.addEventListener('change', redraw)
    // A finger on a memory pulls its line. Anywhere else on the core it still scrolls the page.
    const ball = solid.current!
    const hold = (event: TouchEvent) => {
      const [touch, base] = [event.touches[0], root.current!.getBoundingClientRect()]
      if (event.touches.length === 1 && spotNear({ x: touch.clientX - base.left, y: touch.clientY - base.top })) event.preventDefault()
    }
    ball.addEventListener('touchstart', hold, { passive: false })
    const cancel = (event: KeyboardEvent) => { if (event.key === 'Escape') release() }
    addEventListener('keydown', cancel)
    redraw()
    return () => {
      cancelAnimationFrame(frame)
      wake.current = () => {}
      watch.disconnect()
      visible.disconnect()
      ball.removeEventListener('touchstart', hold)
      document.removeEventListener('visibilitychange', redraw)
      theme.removeEventListener('change', redraw)
      removeEventListener('keydown', cancel)
    }
  }, [])
  useEffect(() => wake.current(), [memories, links, unsent, lobe, near, waiting.length])

  function cast(path: string, pulling: Line['pulling'], end?: Spot): Line {
    const made: Line = { path, pulling, end: end ?? { x: 0, y: 0 }, knots: [], mode: 'drag', since: performance.now() }
    const from = anchor(made)
    if (!end) made.end = { ...from }
    made.knots = Array.from({ length: 16 }, () => ({ ...from, px: from.x, py: from.y }))
    line.current = made
    wake.current()
    return made
  }
  function release(broken = false) {
    press.current = undefined
    setPulling(undefined)
    setOver(false)
    goal.current = { ...REST }
    if (line.current && line.current.mode !== 'back') Object.assign(line.current, { mode: 'back', broken, since: performance.now() })
    wake.current()
  }

  async function remember(path: string) {
    const rope = line.current?.path === path && line.current.pulling === 'in' ? line.current : cast(path, 'in')
    press.current = undefined
    setPulling(undefined)
    setOver(false)
    goal.current = { ...REST }
    Object.assign(rope, { mode: 'send', since: performance.now() })
    wake.current()
    setSaid(`Enviando “${titleOf(path)}” ao GitHub…`)
    if (await onRemember(path)) {
      await new Promise(done => setTimeout(done, rest(rope.since)))
      if (line.current === rope) line.current = undefined
      born.current = { path, at: performance.now() }
      navigator.vibrate?.(20)
      setSaid(`Lembrado: “${titleOf(path)}”. As suas IAs já podem ler.`)
      wake.current()
    } else {
      release(true)
      setSaid(`“${titleOf(path)}” não chegou ao GitHub.`)
    }
  }

  // Forgetting was confirmed: the memory runs out through the line, to the zone.
  useEffect(() => {
    if (!fading) return
    const rope = cast(fading, 'out')
    rope.mode = 'send'
    setPulling('out')
    setOver(true)
    return () => {
      setTimeout(() => {
        if (line.current !== rope) return
        line.current = undefined
        setPulling(undefined)
        setOver(false)
        wake.current()
      }, rest(rope.since))
    }
  }, [fading])

  const down = (event: PointerEvent, from: 'card' | 'brain', path?: string) => {
    if (event.button || busy || line.current?.mode === 'send') return
    const at = pointer(event)
    const found = from === 'brain' ? spotNear(at) : path
    press.current = { ...at, path: found, from: from === 'card' ? 'card' : found ? 'spot' : 'brain', moved: false, ...pose.current }
  }
  const move = (event: PointerEvent) => {
    const at = pointer(event)
    const held = press.current
    if (!held) {
      if (event.pointerType !== 'mouse') return
      const { x, y, unit } = place()
      // The core follows the mouse, a little: that is what shows it is solid.
      goal.current = { yaw: REST.yaw + Math.max(-1, Math.min(1, (at.x - x) / unit / 2)) * 0.22, pitch: REST.pitch + Math.max(-1, Math.min(1, (at.y - y) / unit / 2)) * 0.14 }
      setNear(isOver(at) ? spotNear(at) : undefined)
      wake.current()
      return
    }
    if (!held.moved) {
      if (Math.hypot(at.x - held.x, at.y - held.y) < 5) return
      held.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
      if (held.from !== 'brain') {
        cast(held.path!, held.from === 'card' ? 'in' : 'out')
        setPulling(held.from === 'card' ? 'in' : 'out')
      }
    }
    if (held.from === 'brain') {
      goal.current = { yaw: held.yaw + (at.x - held.x) / 160, pitch: Math.max(-0.6, Math.min(1.2, held.pitch + (at.y - held.y) / 200)) }
      if (still()) pose.current = { ...goal.current }
    } else if (line.current) {
      line.current.end = at
      setOver(line.current.pulling === 'in' ? isOver(at) : isInZone(at) && isNote(line.current.path))
    }
    wake.current()
  }
  const up = (event: PointerEvent) => {
    const held = press.current
    if (!held) return
    if (!held.moved) {
      press.current = undefined
      if (held.from === 'spot') onOpen(held.path!)
      else if (held.from === 'brain') {
        const at = pointer(event)
        const far = (lobe: Lobe) => { const to = onScreen(middleOf(lobe)); return Math.hypot(to.x - at.x, to.y - at.y) }
        const best = lobes.toSorted((a, b) => far(a) - far(b))[0]
        if (isOver(at)) setLobe(lobe === best ? undefined : best)
      }
      return
    }
    if (held.from === 'card' && isOver(pointer(event))) remember(held.path!)
    else {
      if (held.from === 'spot' && isInZone(pointer(event)) && isNote(held.path!)) onForget(held.path!)
      release()
    }
  }
  const drag = { onPointerMove: move, onPointerUp: up, onPointerCancel: () => release() }

  const listed = lobe ? memories.filter(path => lobeOf(path) === lobe) : []
  const count = memories.length
  return (
    <section className="core" ref={root} aria-label="Núcleo da memória" data-pulling={pulling} data-over={over || undefined} onPointerMove={event => { if (!press.current) move(event) }} onPointerLeave={() => { if (!press.current) { goal.current = { ...REST }; setNear(undefined); wake.current() } }}>
      <div className="scene" ref={scene}>
        <p className="count"><strong>{count ? `Lembro de ${count} ${count === 1 ? 'coisa' : 'coisas'}` : 'Ainda não lembro de nada'}</strong><span>{
          pulling === 'in' ? (over ? 'Solte para lembrar' : 'Leve a linha até o núcleo')
            : pulling === 'out' ? (line.current?.mode === 'send' ? 'Esquecendo…' : over ? 'Solte para esquecer' : 'Leve a linha até a zona do esquecimento')
            : near ? titleOf(near) : `Conectado a ${repository}. As suas IAs podem ler.`
        }</span></p>
        <canvas className="solid" ref={solid} aria-hidden="true" onPointerDown={event => down(event, 'brain')} {...drag} />
        <div className="lobes" role="group" aria-label="Regiões da memória">
          {lobes.map(name => (
            <button key={name} ref={tag => { tags.current[name] = tag }} className="lobe" data-lobe={name} aria-pressed={lobe === name} onClick={() => setLobe(lobe === name ? undefined : name)}>
              {names[name]} <span className="count-of">{memories.filter(path => lobeOf(path) === name).length}</span>
            </button>
          ))}
        </div>
        <div className="zone" ref={zone}><Trash2 /><span><b>Zona do esquecimento</b>{
          pulling === 'out' && line.current && !isNote(line.current.path) ? 'Arquivo não volta a ser lembrete. Abra e use Apagar.' : 'Arraste para cá o que não quer mais lembrar'
        }</span></div>
        {unsent.some(isMemory) && <button className="button changed" disabled={busy} onClick={onSync}><RefreshCw className={busy ? 'spin' : ''} /> Mudou aqui: sincronizar com a web</button>}
      </div>

      <div className="loose">
        <header><h2>Lembretes soltos <span className="count-of">{waiting.length}</span></h2><button className="button primary" aria-label="Novo lembrete" onClick={onCreate}><FilePlus /> Novo</button></header>
        <p className="hint">{waiting.length ? 'Só neste aparelho. Puxe a linha até o núcleo para virar memória.' : 'O que você escrever aparece aqui, solto. Só vira memória quando você ligar ao núcleo.'}</p>
        <ul>
          {waiting.map(path => (
            <li key={path} className="card" data-path={path} onPointerDown={event => down(event, 'card', path)} {...drag}>
              <button className="open" title={path} onClick={() => onOpen(path)}>{titleOf(path)}</button>
              <button className="button keep" disabled={busy} aria-label={`Lembrar ${titleOf(path)}`} onClick={() => remember(path)}>Lembrar</button>
              <Hook />
            </li>
          ))}
        </ul>
      </div>

      {lobe && (
        <div className="inside" role="region" aria-label={`Memórias em ${names[lobe]}`}>
          <header><h2>{names[lobe]}</h2><button className="icon" aria-label="Fechar lista" onClick={() => setLobe(undefined)}><X /></button></header>
          {lobe === 'files' && <><p className="hint">PDF, Word, Excel, imagens e outros, até 50 MB.</p><button className="button" disabled={busy} onClick={onAttach}><Paperclip /> Adicionar arquivo</button></>}
          {!listed.length && <p className="hint">Nada aqui ainda.</p>}
          <ul>
            {listed.map(path => (
              <li key={path} onPointerEnter={() => setNear(path)} onFocus={() => setNear(path)}>
                <button className="open" title={path} onClick={() => onOpen(path)}><FileText /> <span>{titleOf(path)}</span></button>
                {isNote(path) && <button className="button cut" disabled={busy} aria-label={`Esquecer ${titleOf(path)}`} onClick={() => onForget(path)}>Esquecer</button>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <canvas className="ink" ref={ink} aria-hidden="true" />
      <p className="sr-only" role="status">{said}</p>
    </section>
  )
}

const Hook = () => <span className="hook" aria-hidden="true"><svg viewBox="0 0 16 16"><circle cx="10" cy="2.5" r="1.5" /><path d="M10 4v6.5a3.5 3.5 0 0 1-7 0V8l2 2" /></svg></span>

/** Says what forgetting does and does not do. */
export function Forget({ path, onForget, onClose }: { path: string; onForget(): void; onClose(): void }) {
  const dialog: RefObject<HTMLDialogElement | null> = useRef(null)
  useEffect(() => dialog.current!.showModal(), [])
  return (
    <dialog className="leave" ref={dialog} aria-labelledby="forget-title" onClose={onClose}>
      <h1 id="forget-title">Esquecer “{titleOf(path)}”?</h1>
      <p>Sai da memória e volta a ser um lembrete solto, só neste aparelho. As suas IAs deixam de encontrar.</p>
      <h2>O que não some</h2>
      <p>O histórico do GitHub ainda guarda a versão antiga. Se for uma senha, troque a senha.</p>
      <div className="choices">
        <button type="button" className="button" onClick={() => dialog.current!.close()}>Manter</button>
        <button type="button" className="button risky" onClick={() => { dialog.current!.close(); onForget() }}>Esquecer</button>
      </div>
    </dialog>
  )
}
