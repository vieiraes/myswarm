import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildMap, isNote, isSafePath, isValidName, linkResolver, mapFiles, parseLinks, parseProject, projectNote, renameLinks } from './index.ts'

test('parseLinks reads target, section and label, and skips code', () => {
  const text = 'a [[Um]] [[p/Dois|dois]] [[Três#sec]] `[[x]]`\n```\n[[y]]\n```\n[[Fim]]\n~~~\n[[z]]'
  assert.deepEqual(parseLinks(text).map(l => [l.target, l.label]), [
    ['Um', 'Um'], ['p/Dois', 'dois'], ['Três', 'Três#sec'], ['Fim', 'Fim'],
  ])
  const [first] = parseLinks(text)
  assert.equal(text.slice(first.start, first.end), '[[Um]]')
})

test('linkResolver ignores case and accents encoding, and takes the first path', () => {
  const resolve = linkResolver(['b/Café.md', 'a/Café.md', 'x.md'])
  assert.equal(resolve('cafe\u0301'), 'a/Café.md')
  assert.equal(resolve('b/café'), 'b/Café.md')
  assert.equal(resolve('nada'), undefined)
})

test('renameLinks keeps section and label, and leaves other links and code alone', () => {
  const paths = ['notes/A.md', 'notes/B.md']
  assert.equal(
    renameLinks('[[a]] [[A#s|t]] [[B]] `[[A]]`', 'notes/A.md', 'notes/C $& d.md', paths),
    '[[C $& d]] [[C $& d#s|t]] [[B]] `[[A]]`',
  )
  assert.equal(renameLinks('[[A]]', 'notes/A.md', 'z/B.md', paths), '[[z/B]]')
})

test('isSafePath refuses everything outside the vault', () => {
  for (const bad of ['', '/etc/x', '../x', 'a/../../x', 'a//b', '.git/config', 'a/.GIT/x', '.git./x', 'git~1/x', 'C:/x', 'a\\b', 'a\0'])
    assert.equal(isSafePath(bad), false, bad)
  for (const good of ['a.md', 'notes/é b.md', '.gitkeep', 'notes/.gitkeep']) assert.equal(isSafePath(good), true, good)
})

test('isValidName and isNote', () => {
  for (const bad of ['', ' a', 'a/b', 'a:b', 'a?', '.a', 'a.', 'a#b', 'a]']) assert.equal(isValidName(bad), false, bad)
  assert.equal(isValidName('Ideia (conflict 2026-12-30 101010)'), true)
  assert.deepEqual(['a.md', 'AGENTS.md', 'graph/REPORT.md', 'a.png', 'notes/AGENTS.md'].filter(isNote), ['a.md', 'notes/AGENTS.md'])
})

const notes = [
  { path: 'notes/Gato.md', text: '[[Cachorro]] e [[Sumido]]' },
  { path: 'notes/Cachorro.md', text: 'fala do gato' },
  { path: 'notes/Plano de voo.md', text: 'nada' },
  { path: 'notes/Avião.md', text: 'Precisa de um plano de voo. `Cachorro`' },
  { path: 'notes/Só.md', text: 'sozinha, com planos de voo' },
  { path: 'AGENTS.md', text: '[[Gato]]' },
]

test('buildMap separates explicit, inferred, broken and loose', () => {
  const map = buildMap(notes)
  assert.deepEqual(map.edges, [
    { from: 'notes/Avião.md', to: 'notes/Plano de voo.md', type: 'INFERRED' },
    { from: 'notes/Gato.md', to: 'notes/Cachorro.md', type: 'EXTRACTED' },
  ])
  assert.deepEqual(map.broken, [{ from: 'notes/Gato.md', target: 'Sumido' }])
  const of = (title: string) => map.nodes.find(n => n.title === title)!
  assert.equal(of('Gato').group, of('Cachorro').group)
  assert.notEqual(of('Gato').group, of('Avião').group)
  assert.equal(of('Só').degree, 0)
})

test('a link to an attachment is not broken', () => {
  assert.deepEqual(buildMap([{ path: 'a.md', text: '[[x.pdf]] [[y.pdf]]' }], ['files/x.pdf']).broken, [{ from: 'a.md', target: 'y.pdf' }])
})

test('the map files do not depend on note order, and an empty brain works', () => {
  assert.deepEqual(mapFiles(buildMap(notes)), mapFiles(buildMap([...notes].reverse())))
  assert.match(mapFiles(buildMap([]))[1].text, /0 notes/)
})

test('inline triple backticks do not swallow the links after them', () => {
  assert.deepEqual(parseLinks('```npm i``` instala\n[[Ana]]\n   ```js\n[[x]]\n   ```\n[[Fim]]').map(l => l.target), ['Ana', 'Fim'])
})

test('the address of a project is read however it was copied', () => {
  const site = { url: 'https://github.com/ana/site', name: 'site' }
  for (const address of ['https://github.com/ana/site', ' https://github.com/ana/site.git ', 'git@github.com:ana/site.git', 'ssh://git@github.com/ana/site.git', 'github.com/ana/site/', 'https://www.github.com/ana/site/issues/3?x=1', 'https://token@github.com/ana/site'])
    assert.deepEqual(parseProject(address), site, address)
  assert.deepEqual(parseProject('https://gitlab.com/time/web/loja/-/tree/main'), { url: 'https://gitlab.com/time/web/loja', name: 'loja' })
  for (const wrong of ['', 'site', 'ana/site', 'https://github.com/ana', 'javascript:alert(1)', 'https://']) assert.equal(parseProject(wrong), undefined, wrong)
})

test('the note of a project is found by its address', () => {
  const notes = [{ path: 'notes/a.md', text: 'https://github.com/ana/site' }, { path: 'projects/Loja.md', text: '# Loja\n\nRepository: git@github.com:Ana/Site.git\n' }]
  assert.equal(projectNote(notes, 'https://github.com/ana/site'), 'projects/Loja.md')
  assert.equal(projectNote(notes, 'https://github.com/ana/site2'), undefined)
})
