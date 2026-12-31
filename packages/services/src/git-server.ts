// Test helper: a real git server over HTTP, with a token, like GitHub's.
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const TOKEN = 'test-token'

export async function startGitServer({ open = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'shared-mind-'))
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=IA', '-c', 'user.email=ia@localhost', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  git(root, 'init', '-q', '--bare', '-b', 'main', 'brain.git')
  git(join(root, 'brain.git'), 'config', 'http.receivepack', 'true')

  const server = createServer((req, res) => {
    // The phone build runs in a browser during tests, where git needs CORS.
    for (const [name, value] of [['Origin', '*'], ['Headers', '*, Authorization']]) res.setHeader(`Access-Control-Allow-${name}`, value)
    if (req.method === 'OPTIONS') return void res.writeHead(204).end()
    const url = new URL(req.url!, 'http://localhost')
    const password = Buffer.from(req.headers.authorization?.split(' ')[1] ?? '', 'base64').toString().split(':')[1]
    if (password !== TOKEN && !(open && !req.headers.authorization)) return void res.writeHead(401, { 'WWW-Authenticate': 'Basic' }).end()
    const cgi = spawn('git', ['http-backend'], {
      env: {
        ...process.env, GIT_PROJECT_ROOT: root, GIT_HTTP_EXPORT_ALL: '1', PATH_INFO: url.pathname, QUERY_STRING: url.search.slice(1),
        REQUEST_METHOD: req.method, CONTENT_TYPE: req.headers['content-type'] ?? '', REMOTE_USER: 'test',
        GIT_PROTOCOL: String(req.headers['git-protocol'] ?? ''), HTTP_CONTENT_ENCODING: String(req.headers['content-encoding'] ?? ''),
      },
    })
    req.pipe(cgi.stdin)
    const chunks: Buffer[] = []
    cgi.stdout.on('data', chunk => chunks.push(chunk))
    cgi.on('close', () => {
      const out = Buffer.concat(chunks)
      const split = out.indexOf('\r\n\r\n')
      const headers = Object.fromEntries(out.subarray(0, split).toString().split('\r\n').map(line => line.split(': ')))
      const status = parseInt(headers.Status ?? '200')
      delete headers.Status
      res.writeHead(status, headers).end(out.subarray(split + 4))
    })
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  let clones = 0
  return {
    root,
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/brain.git`,
    /** A plain git clone, which is how an AI works on the brain. */
    clone() {
      const name = `clone${++clones}`
      git(root, 'clone', '-q', 'brain.git', name)
      const cwd = join(root, name)
      return {
        cwd,
        git: (...args: string[]) => git(cwd, ...args),
        push() {
          git(cwd, 'add', '-A')
          git(cwd, 'commit', '-qm', 'IA')
          git(cwd, 'push', '-q', 'origin', 'HEAD:main')
        },
      }
    },
    stop() {
      server.closeAllConnections()
      server.close()
      rmSync(root, { recursive: true, force: true })
    },
  }
}
