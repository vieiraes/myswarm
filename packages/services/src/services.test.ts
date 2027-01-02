import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import http from 'isomorphic-git/http/node'
import { convert } from './convert.ts'
import { startGitServer, TOKEN } from './git-server.ts'
import { createBrain, type Platform } from './index.ts'
import { mergeText } from './merge.ts'

async function setup(t: TestContext) {
  const server = await startGitServer()
  t.after(server.stop)
  let devices = 0
  const device = (over: Partial<Platform> = {}) => {
    let saved: string | null = null
    const dir = join(server.root, `device${++devices}`)
    return createBrain({ fs, http, dir, author: 'Teste', convert, token: { get: async () => saved, set: async v => { saved = v }, clear: async () => { saved = null } }, ...over })
  }
  const connected = async (over?: Partial<Platform>) => {
    const brain = device(over)
    assert.deepEqual(await brain.connect(server.url, TOKEN), { ok: true, conflicts: [] })
    return brain
  }
  return { server, device, connected }
}
const textIn = async (brain: ReturnType<typeof createBrain>, path: string) => (await brain.load()).find(n => n.path === path)?.text
const done = { ok: true, conflicts: [] }

test('an empty repository gets the default files, readable by plain git', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  assert.equal(await brain.repository(), server.url)
  const ai = server.clone()
  for (const file of ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', 'index.md', 'graph/graph.json', 'graph/REPORT.md', 'people/.gitkeep', 'projects/.gitkeep', 'inbox/.gitkeep', 'notes/.gitkeep'])
    assert.ok(fs.existsSync(join(ai.cwd, file)), file)
  assert.deepEqual((await brain.load()).map(n => n.path), ['index.md'])
  ai.git('fsck', '--strict')
})

test('existing files and other branches names are respected', async t => {
  const { server, connected } = await setup(t)
  const ai = server.clone()
  fs.writeFileSync(join(ai.cwd, 'AGENTS.md'), 'minhas regras')
  fs.mkdirSync(join(ai.cwd, 'people'))
  fs.writeFileSync(join(ai.cwd, 'people/Ana.md'), 'oi')
  fs.writeFileSync(join(ai.cwd, 'foto.png'), Buffer.from([0, 255, 1]))
  ai.push()
  await connected()
  ai.git('pull', '-q', 'origin', 'main')
  assert.equal(fs.readFileSync(join(ai.cwd, 'AGENTS.md'), 'utf8'), 'minhas regras')
  assert.equal(fs.existsSync(join(ai.cwd, 'people/.gitkeep')), false)
  assert.deepEqual([...fs.readFileSync(join(ai.cwd, 'foto.png'))], [0, 255, 1])
})

test('edits travel between the app and the AI, with the map', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  await brain.write('projects/Site.md', '## People\n- [[Ana]]\n')
  await brain.write('people/Ana.md', '')
  assert.deepEqual(await brain.sync(), done)
  const ai = server.clone()
  const map = JSON.parse(fs.readFileSync(join(ai.cwd, 'graph/graph.json'), 'utf8'))
  assert.deepEqual(map.edges, [{ from: 'projects/Site.md', to: 'people/Ana.md', type: 'EXTRACTED' }])
  fs.writeFileSync(join(ai.cwd, 'people/Ana.md'), 'da IA')
  ai.push()
  assert.deepEqual(await brain.pull(), done)
  assert.equal(await textIn(brain, 'people/Ana.md'), 'da IA')
})

test('syncing with nothing new makes no commit', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  const before = server.clone().git('rev-parse', 'HEAD')
  await brain.sync()
  await brain.sync()
  assert.equal(server.clone().git('rev-parse', 'HEAD'), before)
})

test('changes to different lines merge; the same line keeps both versions', async t => {
  const { connected } = await setup(t)
  const a = await connected()
  await a.write('notes/N.md', 'um\ndois\ntrês\nquatro\n')
  await a.sync()
  const b = await connected()
  await a.write('notes/N.md', 'UM\ndois\ntrês\nquatro\n')
  await b.write('notes/N.md', 'um\ndois\ntrês\nQUATRO\n')
  await a.sync()
  assert.deepEqual(await b.sync(), done)
  assert.equal(await textIn(b, 'notes/N.md'), 'UM\ndois\ntrês\nQUATRO\n')

  await a.sync()
  await a.write('notes/N.md', 'de A\n')
  await b.write('notes/N.md', 'de B\n')
  await a.sync()
  const result = await b.sync()
  assert.ok(result.ok && result.conflicts.length === 1)
  assert.match(result.conflicts[0], /^notes\/N \(conflict \d{4}-\d\d-\d\d \d{6}\)\.md$/)
  assert.equal(await textIn(b, 'notes/N.md'), 'de A\n')
  await a.sync()
  assert.equal(await textIn(a, result.conflicts[0]), 'de B\n')
})

test('an edit wins over a deletion, whichever side deleted', async t => {
  const { connected } = await setup(t)
  const a = await connected()
  for (const n of ['x', 'y', 'z']) await a.write(`notes/${n}.md`, 'antes\n')
  await a.sync()
  const b = await connected()
  await a.remove('notes/x.md')
  await a.write('notes/y.md', 'editada\n')
  await a.remove('notes/z.md')
  await b.write('notes/x.md', 'editada\n')
  await b.remove('notes/y.md')
  await a.sync()
  assert.deepEqual(await b.sync(), done)
  assert.deepEqual((await b.load()).map(n => [n.path, n.text]).slice(1), [['notes/x.md', 'editada\n'], ['notes/y.md', 'editada\n']])
})

test('a push that loses the race is retried with the other work merged in', async t => {
  const { server, connected } = await setup(t)
  let raced = false
  let armed = false
  let push = () => {}
  const brain = await connected({
    http: {
      request: async request => {
        if (armed && !raced && request.url.endsWith('/git-receive-pack')) {
          raced = true
          push()
        }
        return http.request(request)
      },
    },
  })
  const ai = server.clone()
  push = () => {
    fs.writeFileSync(join(ai.cwd, 'notes/ia.md'), 'da IA')
    ai.push()
  }
  armed = true
  await brain.write('notes/app.md', 'do app')
  assert.deepEqual(await brain.sync(), done)
  assert.equal(raced, true)
  assert.deepEqual((await brain.load()).map(n => n.path), ['index.md', 'notes/app.md', 'notes/ia.md'])
  assert.ok(fs.existsSync(join(server.clone().cwd, 'notes/app.md')))
})

test('offline and bad-token failures keep the edits for the next sync', async t => {
  const { server, device, connected } = await setup(t)
  let online = true
  const brain = await connected({ http: { request: r => (online ? http.request(r) : Promise.reject(new Error('sem rede'))) } })
  online = false
  await brain.write('notes/n.md', 'guardada')
  const failed = await brain.sync()
  assert.equal(!failed.ok && failed.error, 'offline')
  assert.equal(await textIn(brain, 'notes/n.md'), 'guardada')
  online = true
  const denied = await brain.connect(server.url, 'errado')
  assert.equal(!denied.ok && denied.error, 'auth')
  assert.deepEqual(await brain.connect(server.url, TOKEN), done)
  assert.ok(fs.existsSync(join(server.clone().cwd, 'notes/n.md')))

  const other = await brain.connect('https://github.com/a/b', TOKEN)
  assert.equal(!other.ok && other.error, 'other-repo')
  const fresh = device()
  assert.equal((await fresh.connect(server.url, 'errado')).ok, false)
  assert.equal(await fresh.repository(), null)
  const plain = await fresh.connect('http://github.com/a/b', TOKEN)
  assert.equal(!plain.ok && plain.error, 'not-found')
})

test('the token never reaches the disk', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  await brain.sync()
  const files = fs.readdirSync(server.root, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
  for (const file of files) assert.equal(fs.readFileSync(join(file.parentPath, file.name)).includes(TOKEN), false, file.name)
})

test('rename moves the links, and names that would escape or collide are refused', async t => {
  const { connected } = await setup(t)
  const brain = await connected()
  await brain.write('people/Ana.md', '')
  await brain.write('projects/Site.md', '[[Ana]]')
  await brain.rename('people/Ana.md', 'people/Ana Souza.md')
  assert.equal(await textIn(brain, 'projects/Site.md'), '[[Ana Souza]]')
  await brain.rename('people/Ana Souza.md', 'people/ana souza.md')
  assert.equal(await textIn(brain, 'people/ana souza.md'), '')
  for (const bad of ['../x.md', '.git/x.md', 'x.txt', 'AGENTS.md', 'graph/x.md', 'a:b.md', 'projects/site.md'])
    await assert.rejects(brain.write(bad, ''), Error, bad)
  await assert.rejects(brain.rename('projects/Site.md', 'people/ANA SOUZA.md'))
})

test('history tells what each commit did, by the app and by the AI', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  await brain.write('notes/a.md', 'um\n')
  await brain.sync()
  const ai = server.clone()
  fs.writeFileSync(join(ai.cwd, 'notes/a.md'), 'dois\n')
  fs.writeFileSync(join(ai.cwd, 'notes/b.md'), 'b')
  ai.push()
  await brain.pull()
  const log = await brain.history()
  assert.deepEqual(log.map(c => [c.author, c.message]), [['IA', 'IA'], ['Teste', 'Update a'], ['Teste', 'Set up the memory']])
  // The app notes the milliseconds of its commits. Git alone has only the seconds.
  assert.equal(log[0].date % 1000, 0)
  assert.ok(log.slice(1).some(c => c.date % 1000))
  assert.deepEqual(log[0].changes, [{ path: 'notes/a.md', kind: 'edited' }, { path: 'notes/b.md', kind: 'added' }])
  assert.deepEqual(log[1].changes, [{ path: 'notes/a.md', kind: 'added' }])
  assert.deepEqual(await brain.versions(log[0].id, 'notes/a.md'), { before: 'um\n', after: 'dois\n' })
  assert.deepEqual(await brain.versions(log[2].id, 'index.md').then(v => v.before), '')
  assert.deepEqual((await brain.history(log[0].id)).map(c => c.id), [log[1].id, log[2].id])

  // A new device sees everything that happened before it.
  const seen = (await (await connected()).history()).map(c => c.message)
  assert.deepEqual(seen, ['Update the map', 'IA', 'Update a', 'Set up the memory'])
})

test('mergeText', () => {
  assert.equal(mergeText('a\nb\nc\nX', 'a\nb\nc\nd', 'A\nb\nc\nd'), 'A\nb\nc\nX')
  assert.equal(mergeText('x', 'a', 'y'), undefined)
})

test('attachments get a .desc.md, whether added in the app or pushed by the AI', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  const csv = new TextEncoder().encode('nome,papel\nAna,design\n')
  assert.equal(await brain.attach('Equipe.csv', csv), 'files/Equipe.csv')
  assert.match((await textIn(brain, 'files/Equipe.desc.md'))!, /^---\nsource: Equipe\.csv\n[\s\S]*Ana/)
  assert.equal(await brain.attach('Equipe.csv', csv), 'files/Equipe 2.csv')
  await brain.attach('Equipe.html', new TextEncoder().encode('<h1>Oi</h1>'))
  assert.match((await textIn(brain, 'files/Equipe.html.desc.md'))!, /# Oi/)
  await brain.attach('foto.png', new Uint8Array([0, 255, 7]))
  assert.deepEqual(await brain.sync(), done)
  assert.deepEqual([...(await brain.readFile('files/foto.png'))], [0, 255, 7])

  const ai = server.clone()
  assert.deepEqual([...fs.readFileSync(join(ai.cwd, 'files/foto.png'))], [0, 255, 7])
  fs.writeFileSync(join(ai.cwd, 'notes/Dados.csv'), 'a,b\n1,2\n')
  fs.writeFileSync(join(ai.cwd, 'notes/Ruim.docx'), 'isto não é um docx')
  ai.push()
  assert.deepEqual(await brain.sync(), done)
  assert.match((await textIn(brain, 'notes/Dados.desc.md'))!, /source: Dados\.csv/)
  assert.match((await textIn(brain, 'notes/Ruim.desc.md'))!, /could not be converted/)
  const before = server.clone().git('rev-parse', 'HEAD')
  await brain.sync()
  assert.equal(server.clone().git('rev-parse', 'HEAD'), before)

  await brain.remove('files/Equipe.csv')
  assert.equal((await brain.files()).includes('files/Equipe.csv'), false)
  assert.equal(await textIn(brain, 'files/Equipe.desc.md'), undefined)
})

test('a first connection that fails does not hold the device to that repository', async t => {
  const { server, device } = await setup(t)
  let writable = false
  const brain = device({
    http: { request: async r => (!writable && r.url.includes('receive-pack') ? { url: r.url, statusCode: 403, statusMessage: '', headers: {} } : http.request(r)) },
  })
  assert.equal((await brain.connect(server.url, TOKEN)).ok, false)
  assert.equal(await brain.repository(), null)
  const other = await brain.connect('http://127.0.0.1:1/x', TOKEN)
  assert.equal(!other.ok && other.error, 'offline')
  writable = true
  assert.deepEqual(await brain.connect(server.url, TOKEN), done)
})

test('a refused token does not replace the one that works', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  assert.equal((await brain.connect(server.url, 'errado')).ok, false)
  assert.deepEqual(await brain.sync(), done)
})

test('damaged drafts are set aside and the synced notes still open', async t => {
  const { server, connected } = await setup(t)
  const dir = join(server.root, 'damaged')
  const brain = await connected({ dir })
  await brain.write('notes/a.md', 'salva')
  await brain.sync()
  fs.writeFileSync(join(dir, 'drafts.json'), '')
  assert.equal(await textIn(brain, 'notes/a.md'), 'salva')
  assert.ok(fs.readdirSync(dir).some(name => name.startsWith('drafts.json.damaged-')))
})

test('note names are unique in the whole brain', async t => {
  const { connected } = await setup(t)
  const brain = await connected()
  await brain.write('people/Ana.md', '')
  await assert.rejects(brain.write('inbox/ana.md', ''), /already exists/)
})

test('a conflict is reported even when the push after it fails', async t => {
  const { server, connected } = await setup(t)
  let online = true
  const brain = await connected({ http: { request: r => (online || !r.url.includes('receive-pack') ? http.request(r) : Promise.reject(new Error('caiu'))) } })
  await brain.write('notes/n.md', 'base\n')
  await brain.sync()
  const ai = server.clone()
  fs.writeFileSync(join(ai.cwd, 'notes/n.md'), 'IA\n')
  ai.push()
  await brain.write('notes/n.md', 'app\n')
  online = false
  assert.equal((await brain.sync()).ok, false)
  online = true
  const result = await brain.sync()
  assert.ok(result.ok && result.conflicts.length === 1)
})

test('a description written by hand is recognized and never replaced', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  const ai = server.clone()
  fs.writeFileSync(join(ai.cwd, 'files/foto.png'), 'x')
  fs.writeFileSync(join(ai.cwd, 'files/foto.desc.md'), 'um gato')
  fs.writeFileSync(join(ai.cwd, 'files/dados.csv'), 'a,b')
  fs.writeFileSync(join(ai.cwd, 'files/dados.desc.md'), 'resumo da IA')
  ai.push()
  await brain.sync()
  assert.equal(await textIn(brain, 'files/dados.desc.md'), 'resumo da IA')
  await brain.remove('files/foto.png')
  assert.equal(await textIn(brain, 'files/foto.desc.md'), undefined)
})

test('leaving erases the device and only the device', async t => {
  const { server, device } = await setup(t)
  const dir = join(server.root, 'saida')
  let saved: string | null = null
  const brain = device({ dir, token: { get: async () => saved, set: async v => { saved = v }, clear: async () => { saved = null } } })
  await brain.connect(server.url, TOKEN)
  assert.deepEqual(await brain.unsynced(), [])
  await brain.write('notes/Enviada.md', 'vai')
  await brain.sync()
  assert.deepEqual(await brain.unsynced(), [])

  await brain.write('notes/Enviada.md', 'mudou')
  await brain.write('notes/Presa.md', 'fica')
  assert.deepEqual(await brain.unsynced(), ['notes/Enviada.md', 'notes/Presa.md'])
  // A pull commits the drafts without sending them: they are still only here.
  await brain.pull()
  assert.deepEqual(await brain.unsynced(), ['notes/Enviada.md', 'notes/Presa.md'])
  await brain.remove('notes/Presa.md')
  await brain.write('notes/Enviada.md', 'vai')
  assert.deepEqual(await brain.unsynced(), [])
  await brain.remove('notes/Enviada.md')
  assert.deepEqual(await brain.unsynced(), ['notes/Enviada.md'])

  await brain.disconnect()
  assert.equal(saved, null)
  assert.equal(fs.existsSync(dir), false)
  assert.equal(await brain.repository(), null)
  assert.deepEqual(await brain.load(), [])
  assert.deepEqual(await brain.connect(server.url, TOKEN), done)
  assert.equal(await textIn(brain, 'notes/Enviada.md'), 'vai')
  assert.equal(await textIn(brain, 'notes/Presa.md'), undefined)
})

test('a loose note waits for the person, survives syncs and can be forgotten', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  const onServer = (path: string) => fs.existsSync(join(server.clone().cwd, path))
  await brain.write('inbox/Ideia.md', 'só minha', true)
  await brain.write('notes/Comum.md', 'ver [[Ideia]]')
  assert.deepEqual(await brain.sync(), done)
  assert.equal(onServer('notes/Comum.md'), true)
  assert.equal(onServer('inbox/Ideia.md'), false)
  assert.deepEqual(await brain.loose(), ['inbox/Ideia.md'])
  assert.deepEqual(await brain.unsynced(), ['inbox/Ideia.md'])

  // Editing and renaming do not put it in the memory.
  await brain.write('inbox/Ideia.md', 'mudei')
  await brain.rename('inbox/Ideia.md', 'inbox/Plano.md')
  await brain.sync()
  assert.deepEqual(await brain.loose(), ['inbox/Plano.md'])
  assert.equal(onServer('inbox/Plano.md'), false)
  assert.equal(await textIn(brain, 'notes/Comum.md'), 'ver [[Plano]]')

  assert.deepEqual(await brain.remember('inbox/Plano.md'), done)
  assert.deepEqual(await brain.loose(), [])
  assert.deepEqual(await brain.unsynced(), [])
  assert.equal(fs.readFileSync(join(server.clone().cwd, 'inbox/Plano.md'), 'utf8'), 'mudei')

  assert.deepEqual(await brain.forget('inbox/Plano.md'), done)
  assert.equal(onServer('inbox/Plano.md'), false)
  assert.equal(await textIn(brain, 'inbox/Plano.md'), 'mudei')
  assert.deepEqual(await brain.loose(), ['inbox/Plano.md'])
  await brain.remember('inbox/Plano.md')
  assert.equal(onServer('inbox/Plano.md'), true)

  await brain.write('inbox/Fora.md', 'x', true)
  await brain.remove('inbox/Fora.md')
  assert.equal(await textIn(brain, 'inbox/Fora.md'), undefined)
})

test('a loose note never overwrites one the AI made with the same name', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  await brain.write('notes/Igual.md', 'minha', true)
  const ai = server.clone()
  fs.mkdirSync(join(ai.cwd, 'notes'), { recursive: true })
  fs.writeFileSync(join(ai.cwd, 'notes/Igual.md'), 'da IA')
  ai.push()
  await brain.pull()
  const result = await brain.remember('notes/Igual.md')
  assert.ok(result.ok && result.conflicts.length === 1)
  assert.equal(await textIn(brain, 'notes/Igual.md'), 'da IA')
  assert.equal(await textIn(brain, result.conflicts[0]), 'minha')
})

test('without a connection a loose note stays loose, and a memory stays a memory', async t => {
  let offline = false
  const { connected } = await setup(t)
  const brain = await connected({ http: { request: request => (offline ? Promise.reject(new Error('sem rede')) : http.request(request)) } })
  await brain.write('notes/Guardada.md', 'a')
  await brain.sync()
  await brain.write('notes/Solta.md', 'b', true)
  offline = true
  const results = [await brain.remember('notes/Solta.md'), await brain.forget('notes/Guardada.md')]
  for (const result of results) assert.equal(!result.ok && result.error, 'offline')
  assert.deepEqual(await brain.loose(), ['notes/Solta.md'])
})

const quick = (id: string, text: string, over = {}) => ({ id, text, modified: Date.parse('2027-01-02T12:00:00.123Z'), pinned: false, trashed: false, ...over })

test('quick notes travel between devices and stay out of the memory', async t => {
  const { server, connected } = await setup(t)
  const [phone, computer] = [await connected(), await connected()]
  const before = server.clone().git('rev-parse', 'HEAD')
  await phone.quickSave(quick('a', 'Ideia na rua\n\nlinha ---\n', { pinned: true }), '')
  assert.deepEqual(await phone.quickUnsynced(), ['Ideia na rua'])
  assert.deepEqual(await phone.quickSync(), done)
  assert.deepEqual(await phone.quickUnsynced(), [])
  assert.deepEqual(await computer.quickSync(), done)
  assert.deepEqual(await computer.quickNotes(), [quick('a', 'Ideia na rua\n\nlinha ---\n', { pinned: true })])
  const ai = server.clone()
  assert.equal(ai.git('rev-parse', 'HEAD'), before)
  assert.deepEqual((await phone.load()).map(n => n.path), ['index.md'])
  assert.deepEqual(ai.git('ls-tree', '-r', '--name-only', 'origin/quick-notes').trim(), 'a.md')
  await computer.quickRemove('a')
  await computer.quickSync()
  await phone.quickSync()
  assert.deepEqual(await phone.quickNotes(), [])
})

test('a quick note edited in two places keeps both edits', async t => {
  const { connected } = await setup(t)
  const [a, b] = [await connected(), await connected()]
  await a.quickSave(quick('n', 'um\ndois\ntrês\n'), '')
  await a.quickSync()
  await b.quickSync()
  await a.quickSave(quick('n', 'UM\ndois\ntrês\n', { modified: 1000 }), 'um\ndois\ntrês\n')
  await b.quickSave(quick('n', 'um\ndois\nTRÊS\n', { modified: 2000, pinned: true }), 'um\ndois\ntrês\n')
  await a.quickSync()
  assert.deepEqual(await b.quickSync(), done)
  assert.deepEqual(await b.quickNotes(), [quick('n', 'UM\ndois\nTRÊS\n', { modified: 2000, pinned: true })])
  // The same line on both sides: one version goes to a note of its own.
  await a.quickSync()
  await a.quickSave(quick('n', 'A\ndois\nTRÊS\n'), 'UM\ndois\nTRÊS\n')
  await b.quickSave(quick('n', 'B\ndois\nTRÊS\n'), 'UM\ndois\nTRÊS\n')
  await a.quickSync()
  const result = await b.quickSync()
  assert.equal(result.ok && result.conflicts.length, 1)
  assert.deepEqual((await b.quickNotes()).map(n => n.text[0]).sort(), ['A', 'B'])
})

test('typing over a version that a sync replaced loses nothing', async t => {
  const { connected } = await setup(t)
  const a = await connected()
  await a.quickSave(quick('n', 'um\ndois\nde fora\n'), '')
  // The screen still had the text from before the sync.
  assert.equal((await a.quickSave(quick('n', 'um!\ndois\n'), 'um\ndois\n')).text, 'um!\ndois\nde fora\n')
  await a.quickSave(quick('n', 'outro\ndois\nde fora\n'), 'base\ndois\nde fora\n')
  assert.deepEqual((await a.quickNotes()).map(n => n.text).sort(), ['outro\ndois\nde fora\n', 'um!\ndois\nde fora\n'])
})

test('a quick note becomes a reminder linked to another one', async t => {
  const { server, connected } = await setup(t)
  const brain = await connected()
  await brain.write('projects/Site.md', 'plano')
  await brain.quickSave(quick('n', '# Cor: azul?\n\ntestar no topo\n'), '')
  await brain.quickSave(quick('m', 'Logo novo\nver com a Ana\n'), '')
  assert.equal(await brain.quickConnect('n', 'projects/Site.md'), 'notes/Cor azul.md')
  assert.equal(await brain.quickConnect('m'), 'notes/Logo novo.md')
  assert.equal(await textIn(brain, 'notes/Cor azul.md'), '# Cor: azul?\n\ntestar no topo\n\n[[Site]]\n')
  assert.equal(await textIn(brain, 'notes/Logo novo.md'), 'ver com a Ana\n')
  await brain.sync()
  await brain.quickSync()
  const ai = server.clone()
  assert.ok(JSON.parse(fs.readFileSync(join(ai.cwd, 'graph/graph.json'), 'utf8')).edges.some((e: { from: string; to: string }) => e.from === 'notes/Cor azul.md' && e.to === 'projects/Site.md'))
  // The list follows the reminder.
  await brain.rename('notes/Logo novo.md', 'projects/Marca.md')
  assert.deepEqual((await brain.quickNotes()).map(n => [n.id, n.memory]), [['m', 'projects/Marca.md'], ['n', 'notes/Cor azul.md']])
  await brain.remove('projects/Marca.md')
  assert.deepEqual((await brain.quickNotes()).map(n => n.id), ['n'])
  await assert.rejects(brain.quickSave(quick('n', 'x'), ''))
})

test('leaving erases the quick notes too, and nothing is saved after it', async t => {
  const { connected, server } = await setup(t)
  const brain = await connected()
  await brain.quickSave(quick('n', 'segredo'), '')
  await brain.disconnect()
  assert.equal(fs.existsSync(join(server.root, 'device1/quick')), false)
  await assert.rejects(brain.quickSave(quick('n', 'segredo'), ''))
  await brain.connect(server.url, TOKEN)
  assert.deepEqual(await brain.quickNotes(), [])
})

test('quick notes wait for the connection', async t => {
  const { connected } = await setup(t)
  let down = false
  const brain = await connected({ http: { request: request => (down ? Promise.reject(new Error('sem rede')) : http.request(request)) } })
  down = true
  await brain.quickSave(quick('n', 'sem rede'), '')
  const result = await brain.quickSync()
  assert.equal(!result.ok && result.error, 'offline')
  assert.deepEqual((await brain.quickNotes()).map(n => n.text), ['sem rede'])
  down = false
  assert.deepEqual(await brain.quickSync(), done)
})

test('a repository with code is refused untouched, unless the person is sure', async t => {
  const { server, device } = await setup(t)
  const ai = server.clone()
  fs.mkdirSync(join(ai.cwd, 'src'))
  for (const file of ['README.md', 'package.json', 'src/app.ts', '.gitignore']) fs.writeFileSync(join(ai.cwd, file), 'x')
  ai.push()
  const before = ai.git('rev-parse', 'HEAD')
  const brain = device()
  assert.deepEqual(await brain.connect(server.url, TOKEN), { ok: false, error: 'has-code', message: 'package.json, src/app.ts' })
  assert.equal(server.clone().git('rev-parse', 'HEAD'), before)
  assert.equal(await brain.repository(), null)
  assert.equal(fs.existsSync(join(server.root, 'device1/git')), false)
  assert.deepEqual(await brain.connect(server.url, TOKEN, true), done)
  // Once it is a memory, the other devices are not asked again.
  assert.deepEqual(await device().connect(server.url, TOKEN), done)
})

test('notes with documents and images connect without a question', async t => {
  const { server, device } = await setup(t)
  const ai = server.clone()
  fs.mkdirSync(join(ai.cwd, '.obsidian'))
  for (const file of ['Ideias.md', 'foto.JPG', 'Contrato.pdf', 'LICENSE', '.obsidian/app.json']) fs.writeFileSync(join(ai.cwd, file), 'x')
  ai.push()
  assert.deepEqual(await device().connect(server.url, TOKEN), done)
})
