// The core: shells of light arcs that turn around a sphere, drawn with plain WebGL. No model file and no 3D library.
export type Lobe = 'projects' | 'people' | 'notes' | 'files'
export type Point = [number, number, number]
export interface Pose { yaw: number; pitch: number }
export const REST: Pose = { yaw: 0, pitch: 0 }
/** Half of the drawing, in radiuses of the sphere, that must fit the canvas. */
export const REACH = 1.3

/** Where a point lands: x and y from the middle of the canvas, z towards the eye. */
export function project([x, y, z]: Point, { yaw, pitch }: Pose): Point {
  const [c, s, k, r] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)]
  const [a, b] = [c * x + s * z, -s * x + c * z]
  return [a, k * y - r * b, r * y + k * b]
}

/** Each region is a quarter of the side that faces the person. */
const corner: Record<Lobe, [number, number]> = { projects: [-1, 1], notes: [1, 1], people: [-1, -1], files: [1, -1] }
export const middleOf = (lobe: Lobe): Point => [corner[lobe][0] * 0.5, corner[lobe][1] * 0.5, 0.6]
/** The same path always lights the same spot. */
export function spotOf(path: string, lobe: Lobe): Point {
  let hash = 2166136261
  for (const letter of path) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619)
  const next = () => { hash = Math.imul(hash ^ (hash >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32 }
  next()
  const [turn, far] = [(0.12 + 0.76 * next()) * Math.PI / 2, 0.88 * Math.sqrt(0.12 + 0.88 * next())]
  return [corner[lobe][0] * Math.cos(turn) * far, corner[lobe][1] * Math.sin(turn) * far, Math.sqrt(1 - far * far)]
}

/** Place, speed of its shell and rank of each vertex. The rank says how full the memory must be to light it. */
function build() {
  let seed = 7
  const random = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((seed ^ (seed >>> 14)) >>> 0) / 2 ** 32 }
  const lines: number[] = []
  const dots: number[] = []
  const shells = [[0.5, 0.5], [0.66, -0.32], [0.8, 0.2], [0.9, -0.13], [1, 0.08]]
  for (let i = 0; i < 620; i++) {
    const [radius, speed] = shells[Math.floor(random() ** 0.7 * shells.length)]
    const [height, start, long, rank] = [(random() * 2 - 1) * 0.96, random() * 6.283, 0.12 + random() ** 3 * 1.7, random()]
    // Most arcs follow the parallels, some climb: that is what makes it look machined and not like dust.
    const climb = random() < 0.22 ? (random() - 0.5) * 1.6 : 0
    const steps = Math.ceil(long * 14)
    const at = (step: number) => {
      const h = Math.max(-0.99, Math.min(0.99, height + climb * long * step / steps * 0.5))
      const [flat, turn] = [Math.sqrt(1 - h * h), start + long * step / steps]
      return [Math.cos(turn) * flat * radius, h * radius, Math.sin(turn) * flat * radius, speed, rank]
    }
    for (let step = 0; step < steps; step++) lines.push(...at(step), ...at(step + 1))
  }
  for (let i = 0; i < 900; i++) {
    const [radius, speed] = shells[Math.floor(random() * shells.length)]
    const [h, turn] = [random() * 2 - 1, random() * 6.283]
    const flat = Math.sqrt(1 - h * h)
    dots.push(Math.cos(turn) * flat * radius, h * radius, Math.sin(turn) * flat * radius, speed, random())
  }
  // A ring with marks, tilted, that crosses the core.
  for (const [radius, tilt, speed, marks] of [[0.97, 0.3, 0.05, 120]]) {
    const at = (turn: number, r: number) => [Math.cos(turn) * r, Math.sin(turn) * r * tilt, Math.sin(turn) * r * Math.sqrt(1 - tilt * tilt), speed, 0.05]
    for (let i = 0; i < 180; i++) if (i % 45 > 5) lines.push(...at(i * Math.PI / 90, radius), ...at((i + 1) * Math.PI / 90, radius))
    for (let i = 0; i < marks; i++) lines.push(...at(i * 6.2832 / marks, radius), ...at(i * 6.2832 / marks, radius + (i % 6 ? 0.018 : 0.045)))
  }
  return { lines: new Float32Array(lines), dots: new Float32Array(dots) }
}

/** Two triangles for each dot. The points of WebGL come out square, or not at all, on some graphics cards. */
const squares = (dots: Float32Array) => {
  const out: number[] = []
  for (let i = 0; i < dots.length; i += 5) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) out.push(...dots.subarray(i, i + 5), x, y)
  return new Float32Array(out)
}

const vertex = `
attribute vec3 at; attribute float speed; attribute float rank; attribute vec2 corner;
uniform vec4 turn; uniform vec4 lit; uniform float time; uniform float full; uniform float size; uniform float reach; uniform float wave;
varying float power; varying vec2 inside;
void main() {
  float a = time * speed; vec3 p = vec3(cos(a)*at.x + sin(a)*at.z, at.y, -sin(a)*at.x + cos(a)*at.z);
  float x = turn.x*p.x + turn.y*p.z, b = -turn.y*p.x + turn.x*p.z;
  vec3 s = vec3(x, turn.z*p.y - turn.w*b, turn.w*p.y + turn.z*b);
  inside = corner;
  gl_Position = vec4(s.xy / reach + corner * size * (1.0 + 1.6*fract(rank*17.0)), 0.0, 1.0);
  float on = p.x < 0.0 ? (p.y > 0.0 ? lit.x : lit.y) : (p.y > 0.0 ? lit.z : lit.w);
  power = mix(0.13, 1.0, smoothstep(rank - 0.06, rank + 0.02, full)) * mix(0.22, 0.85, smoothstep(-0.9, 0.9, s.z));
  power += on * 0.55 * smoothstep(-0.1, 0.5, s.z);
  float r = length(at);
  float far = (r - wave) / 0.09;
  power += wave > 0.0 ? 0.9 * exp(-far * far) : 0.0;
}`
const fragment = `
precision mediump float; varying float power; varying vec2 inside; uniform vec3 color; uniform float kind; uniform float strength;
void main() {
  float a = power;
  if (kind > 0.5) { float d = min(length(inside), 1.0); a = kind > 1.5 ? strength * pow(1.0 - d, 2.2) : power * (1.0 - d*d); }
  a = clamp(a, 0.0, 1.0);
  gl_FragColor = vec4(color * a, a);
}`

export interface Scene { pose: Pose; light: boolean; lit: Record<Lobe, number>; /** 0 empty, 1 full */ full: number; /** Seconds */ time: number; /** Radius of a pulse, 0 for none */ wave: number }
/** Null where the browser has no WebGL: the screen still works by the names and buttons. */
export function coreOn(canvas: HTMLCanvasElement) {
  // Kept between draws, because the line moves over it without painting it again.
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  if (!gl) return null
  const program = gl.createProgram()!
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  const { lines, dots } = build()
  const parts = [[gl.LINES, lines, 0, 5], [gl.TRIANGLES, squares(dots), 1, 7], [gl.TRIANGLES, squares(new Float32Array(5)), 2, 7]] as const
  const buffers = parts.map(([, data]) => {
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    return buffer
  })
  gl.enable(gl.BLEND)
  const at = (name: string) => gl.getUniformLocation(program, name)
  const [turn, lit, time, full, size, reach, wave, color, kind, strength] = ['turn', 'lit', 'time', 'full', 'size', 'reach', 'wave', 'color', 'kind', 'strength'].map(at)
  return (scene: Scene) => {
    const { pose, lit: on } = scene
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    // Light adds up on a dark page. On a white one it is ink.
    gl.blendFunc(gl.ONE, scene.light ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE)
    gl.uniform4f(turn, Math.cos(pose.yaw), Math.sin(pose.yaw), Math.cos(pose.pitch), Math.sin(pose.pitch))
    gl.uniform4f(lit, on.projects, on.people, on.notes, on.files)
    gl.uniform1f(time, scene.time)
    gl.uniform1f(full, scene.full)
    gl.uniform1f(reach, REACH)
    gl.uniform1f(wave, scene.wave)
    parts.forEach(([mode, data, which, each], i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i])
      for (const [name, length, offset] of [['at', 3, 0], ['speed', 1, 12], ['rank', 1, 16]] as const) {
        const place = gl.getAttribLocation(program, name)
        gl.enableVertexAttribArray(place)
        gl.vertexAttribPointer(place, length, gl.FLOAT, false, each * 4, offset)
      }
      const place = gl.getAttribLocation(program, 'corner')
      if (each === 7) {
        gl.enableVertexAttribArray(place)
        gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 28, 20)
      } else {
        gl.disableVertexAttribArray(place)
        gl.vertexAttrib2f(place, 0, 0)
      }
      gl.uniform1f(kind, which)
      gl.uniform1f(size, which === 2 ? 0.62 : 1 / 260)
      gl.uniform1f(strength, (scene.light ? 0.35 : 0.3) + 0.45 * scene.full)
      if (scene.light) gl.uniform3f(color, 0.68, which === 2 ? 0.5 : 0.36, which === 2 ? 0.1 : 0)
      else gl.uniform3f(color, 1, which === 2 ? 0.55 : 0.66, which === 2 ? 0.14 : 0.24)
      gl.drawArrays(mode, 0, data.length / each)
    })
  }
}
