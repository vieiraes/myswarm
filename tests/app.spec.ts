// The phone app in a browser: real interface, real services, real git server.
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test as base, type Page } from '@playwright/test'
import { startGitServer, TOKEN } from '../packages/services/src/git-server.ts'
import { project, REACH, REST, spotOf } from '../apps/pages/src/core3d.ts'
import { samples } from '../packages/services/src/samples.ts'

type Server = Awaited<ReturnType<typeof startGitServer>>
const test = base.extend<{ server: Server; seed: Record<string, string>; app: Page }>({
  seed: [{}, { option: true }],
  server: async ({}, use) => {
    const server = await startGitServer()
    await use(server)
    server.stop()
  },
  app: async ({ page, server }, use) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const ai = server.clone()
    ai.git('checkout', '-q', '-B', 'main')
    const { mkdirSync } = await import('node:fs')
    for (const folder of ['notes', 'people', 'projects']) mkdirSync(join(ai.cwd, folder))
    writeFileSync(join(ai.cwd, 'projects/Site novo.md'), '# Plano\n\nTexto **forte** e `código`.\n\n## People\n\n- [[Ana Souza]]: design\n- [ ] ligar\n')
    writeFileSync(join(ai.cwd, 'people/Ana Souza.md'), 'Gosta de tipografia.\n')
    writeFileSync(join(ai.cwd, 'notes/Fontes.md'), 'Perguntar para Ana Souza.\n')
    ai.push()
    await page.goto(start())
    await page.getByRole('button', { name: 'I already have the address and the token' }).click()
    await page.getByLabel('Repository').fill(server.url)
    await page.getByLabel('Access token').fill(TOKEN)
    await page.getByRole('button', { name: 'Connect' }).click()
    await expect(page.getByRole('heading', { name: 'Change history' })).toBeVisible()
    await use(page)
    expect(errors).toEqual([])
  },
})

/** On the web the app lives in /app, after the presentation page. */
const start = () => (test.info().project.name.startsWith('web') ? '/app' : '/')
const isSmall = (page: Page) => page.viewportSize()!.width <= 768
/** Presses a button of the side ribbon or of the bottom bar, whichever the size shows. */
const press = (page: Page, name: string) =>
  page.getByRole(isSmall(page) ? 'navigation' : 'toolbar', { name: isSmall(page) ? 'Navigation' : 'Actions' }).getByRole('button', { name, exact: true }).click()
async function openNote(page: Page, name: string) {
  await expect(page.locator('main > header')).toBeVisible()
  await page.keyboard.press('Control+o')
  await page.getByRole('combobox').fill(name)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(name)
}
const editor = (page: Page) => page.getByLabel('Reminder text')
async function sync(page: Page) {
  // The time on screen has milliseconds: a new one says that this sync ended, and not the one before.
  // Read even where it is hidden, as on a phone.
  const times = async () => (await page.locator('[role=status]').allTextContents()).filter(text => text.startsWith('Synced at')).join()
  const before = await times()
  await press(page, 'Sync')
  await expect.poll(async () => { const now = await times(); return now !== '' && now !== before }).toBe(true)
  await expect(page.locator('.spin')).toHaveCount(0)
}
async function fits(page: Page) {
  const wide = await page.evaluate(() => {
    const out = [...document.querySelectorAll('body *')].filter(e => {
      const box = e.getBoundingClientRect()
      if (!box.width || e.closest('.sr-only, .tabs, .cm-tooltip, .loose ul')) return false
      return box.right > innerWidth + 1 || box.left < -1
    })
    return out.map(e => `${e.tagName}.${e.className}`)
  })
  expect(wide).toEqual([])
}

test('a refused token is explained', async ({ page, server }) => {
  await page.goto(start())
  await page.getByRole('button', { name: 'I already have the address and the token' }).click()
  await page.getByLabel('Repository').fill(server.url)
  await page.getByLabel('Access token').fill('errado')
  await page.getByRole('button', { name: 'Connect' }).click()
  await expect(page.locator('.connect [role=alert]')).toContainText('refused the token')
  await fits(page)
})

test('the three steps of the connection', async ({ page }) => {
  await page.goto(start())
  const repository = page.getByRole('link', { name: 'Create repository on GitHub' })
  await expect(repository).toHaveAttribute('href', /github\.com\/new\?.*visibility=private/)
  if (page.viewportSize()!.height >= 800) await expect(repository).toBeInViewport()
  await fits(page)
  await page.getByRole('button', { name: 'Done, next' }).click()
  await expect(page.getByRole('link', { name: 'Create token on GitHub' })).toHaveAttribute('href', /personal-access-tokens\/new\?.*contents=write/)
  await page.getByText('See what the GitHub screen looks like').click()
  await expect(page.getByRole('img', { name: /Only select repositories/ })).toBeVisible()
  await fits(page)
  // The person goes to another tab and may come back to a page the browser reloaded.
  await page.reload()
  await page.getByRole('button', { name: 'Copied, next' }).click()
  await expect(page.getByLabel('Access token')).toBeVisible()
  await page.getByRole('button', { name: /Create a repository/ }).click()
  await expect(repository).toBeVisible()
  await fits(page)
})

test('a repository with code asks before anything is written', async ({ page, server }) => {
  const ai = server.clone()
  writeFileSync(join(ai.cwd, 'package.json'), '{}')
  ai.push()
  const files = () => server.clone().git('ls-files').trim()
  await page.goto(start())
  await page.getByRole('button', { name: 'I already have the address and the token' }).click()
  await page.getByLabel('Repository').fill(server.url)
  await page.getByLabel('Access token').fill(TOKEN)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(page.locator('.connect [role=alert]')).toContainText('looks like the repository of a project. It has package.json.')
  expect(files()).toBe('package.json')
  await fits(page)
  await page.screenshot({ path: `test-results/telas/${test.info().project.name}-codigo.png` })
  // Another address is another question.
  const anyway = page.getByRole('button', { name: 'Connect to it anyway' })
  await page.getByLabel('Repository').fill(`${server.url}x`)
  await expect(anyway).toHaveCount(0)
  await page.getByLabel('Repository').fill(server.url)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await anyway.click()
  await expect(page.getByRole('heading', { name: 'Change history' })).toBeVisible()
  expect(files()).toContain('AGENTS.md')
})

test('a public project enters a private memory, and is not touched', async ({ page, server }) => {
  const project = await startGitServer({ open: true })
  const code = project.clone()
  writeFileSync(join(code.cwd, 'index.js'), '')
  code.push()
  const head = () => project.clone().git('rev-parse', 'HEAD')
  const before = head()
  // Pasted in the wrong place, as people do.
  await page.goto(start())
  await page.getByRole('button', { name: 'I already have the address and the token' }).click()
  await page.getByLabel('Notes repository').fill(project.url)
  await page.getByLabel('Access token').fill(TOKEN)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(page.locator('.connect [role=alert]')).toContainText('you can add it as a project')
  await page.getByLabel('Notes repository').fill(server.url)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  // The address was kept.
  const dialog = page.getByRole('dialog', { name: 'Add a project' })
  await expect(dialog.getByLabel('Project address')).toHaveValue(project.url.replace(/\.git$/, ''))
  await expect(dialog.getByLabel('Name in the memory')).toHaveValue('brain')
  await dialog.getByLabel('Name in the memory').fill('Site')
  await fits(page)
  await page.screenshot({ path: `test-results/telas/${test.info().project.name}-projeto.png` })
  await dialog.getByRole('button', { name: 'Add project' }).click()
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Site')
  await expect.poll(() => { try { return server.clone().git('show', 'HEAD:projects/Site.md') } catch { return '' } }, { timeout: 10_000 }).toContain(`Repository: ${project.url.replace(/\.git$/, '')}`)
  expect(head()).toBe(before)
  // The same address opens the note it already has, and something else is explained.
  await press(page, 'Home')
  await page.getByRole('button', { name: 'Add project' }).click()
  await dialog.getByLabel('Project address').fill('não sei')
  await dialog.getByRole('button', { name: 'Add project' }).click()
  await expect(dialog.getByRole('alert')).toContainText('not the address of a repository')
  await dialog.getByLabel('Project address').fill(project.url)
  await dialog.getByRole('button', { name: 'Add project' }).click()
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Site')
  project.stop()
})

test('a public repository is refused', async ({ page }) => {
  const server = await startGitServer({ open: true })
  await page.goto(start())
  await page.getByRole('button', { name: 'I already have the address and the token' }).click()
  await page.getByLabel('Repository').fill(server.url)
  await page.getByLabel('Access token').fill(TOKEN)
  await page.getByRole('button', { name: 'Connect' }).click()
  await expect(page.locator('.connect [role=alert]')).toContainText('This repository is public')
  await expect(page.locator('.connect [role=alert]').getByRole('link', { name: 'Create the notes repository' })).toHaveAttribute('href', /visibility=private/)
  await expect(page.getByLabel('Notes repository')).toHaveAccessibleDescription(/not the one with your project’s code/)
  await fits(page)
  await page.screenshot({ path: `test-results/telas/${test.info().project.name}-publico.png` })
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(TOKEN)
  server.stop()
})

test('home shows each commit and what it did', async ({ app, server }) => {
  const ai = server.clone()
  writeFileSync(join(ai.cwd, 'notes/Fontes.md'), 'Usar Inter.\n')
  ai.push()
  await sync(app)
  const history = app.getByLabel('Change history')
  await expect(history.getByRole('button', { name: /^Set up the memory/ })).toBeVisible()
  await expect(history.getByRole('button', { name: /^Set up the memory.* \d\d:\d\d:\d\d\.\d{3},/ })).toBeVisible()
  await history.getByRole('button', { name: /^IA.* 1 file$/ }).click()
  await history.getByRole('button', { name: 'edited notes/Fontes.md' }).click()
  const diff = app.getByLabel('Changes in notes/Fontes.md')
  await expect(diff.locator('.removed')).toHaveText('- Perguntar para Ana Souza.')
  await expect(diff.locator('.added')).toHaveText('+ Usar Inter.')
  await fits(app)
  await history.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Fontes')
})

test('live preview hides the Markdown, links people to projects and navigates', async ({ app }) => {
  await openNote(app, 'Site novo')
  await expect(editor(app).locator('.cm-h1')).toHaveText('Plano')
  await expect(editor(app)).toContainText('Texto forte e código.')
  await editor(app).getByRole('checkbox').click()
  await expect(editor(app).getByRole('checkbox')).toBeChecked()
  await fits(app)
  await editor(app).getByText('Ana Souza').click()
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Ana Souza')
  const links = app.getByLabel('Reminder links')
  if (!(await links.isVisible())) await app.getByRole('banner').or(app.locator('main > header')).getByRole('button', { name: 'Links' }).first().click()
  await expect(links.getByRole('button', { name: 'Site novo' })).toBeVisible()
  await expect(links.getByRole('button', { name: 'Fontes' })).toBeVisible()
  await fits(app)
})

test('a note is written, completed, renamed, synced and survives a reload', async ({ app, server }) => {
  await press(app, 'New reminder')
  await expect(app.getByRole('textbox', { name: 'Title' })).toBeFocused()
  await app.keyboard.type('Reunião')
  await app.keyboard.press('Enter')
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Reunião')
  await editor(app).click()
  await app.keyboard.type('Falar com [[Ana')
  await app.getByRole('option', { name: 'Ana Souza' }).click()
  await app.keyboard.type(' amanhã')
  await app.locator('.thread').getByRole('button', { name: 'Remember' }).click()
  await expect(app.locator('.thread')).toContainText('In memory')
  await expect(editor(app)).toContainText('Ana Souza amanhã')
  const ai = server.clone()
  expect(readFileSync(join(ai.cwd, 'notes/Reunião.md'), 'utf8')).toBe('Falar com [[Ana Souza]] amanhã')
  expect(readFileSync(join(ai.cwd, 'graph/REPORT.md'), 'utf8')).toContain('Reunião')

  await openNote(app, 'Ana Souza')
  await app.getByRole('textbox', { name: 'Title' }).fill('Ana Lima')
  await app.keyboard.press('Enter')
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Ana Lima')
  await app.waitForTimeout(300)
  await app.reload()
  await openNote(app, 'Reunião')
  await expect(editor(app)).toContainText('Ana Lima amanhã')
})

test('fast typing on a slow device loses nothing', async ({ app }) => {
  test.slow() // The device is made six times slower on purpose.
  await openNote(app, 'Fontes')
  const slow = await app.context().newCDPSession(app)
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 6 })
  await editor(app).click()
  await app.keyboard.press('Control+a')
  const text = 'o rato roeu a roupa do rei de roma e a rainha remendou '.repeat(3).trim()
  await app.keyboard.type(text)
  await expect(editor(app)).toHaveText(text)
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  await app.waitForTimeout(800)
  await app.reload()
  await openNote(app, 'Fontes')
  await expect(editor(app)).toHaveText(text)
})

test('an untitled note left empty goes away, and nothing else does', async ({ app, server }) => {
  const untitled = app.getByRole('textbox', { name: 'Title' })
  const saved = () => app.evaluate(async () => (await window.brain.load()).map(n => n.path).filter(path => path.startsWith('notes/')).sort())
  // Left empty: gone from the screen and from the disk.
  await app.keyboard.press('Control+n')
  await expect(untitled).toHaveValue('Untitled')
  expect(await saved()).toContain('notes/Untitled.md')
  await openNote(app, 'Fontes')
  await expect.poll(saved).toEqual(['notes/Fontes.md'])
  await app.waitForTimeout(300) // The list on screen follows the disk.
  // Two in a row: the first goes away and the second stays open.
  await app.keyboard.press('Control+n')
  await expect(untitled).toHaveValue('Untitled')
  await app.keyboard.press('Control+n')
  await expect(untitled).toHaveValue('Untitled 2')
  await expect.poll(saved).toEqual(['notes/Fontes.md', 'notes/Untitled 2.md'])
  await expect(untitled).toHaveValue('Untitled 2')
  await openNote(app, 'Fontes')
  await expect.poll(saved).toEqual(['notes/Fontes.md'])
  await app.waitForTimeout(300)
  // With text it stays, even when left before the half second the app waits to write.
  await app.keyboard.press('Control+n')
  await expect(untitled).toHaveValue('Untitled')
  await editor(app).click()
  await app.keyboard.type('lembrar')
  await openNote(app, 'Fontes')
  await expect(editor(app)).not.toContainText('lembrar')
  await expect.poll(() => app.evaluate(async () => (await window.brain.load()).find(n => n.path === 'notes/Untitled.md')?.text)).toBe('lembrar')
  // With a name and no text it stays too.
  await app.keyboard.press('Control+n')
  await expect(untitled).toHaveValue('Untitled 2')
  await untitled.fill('Comprar leite')
  await app.keyboard.press('Enter')
  await expect.poll(saved).toContain('notes/Comprar leite.md')
  await openNote(app, 'Fontes')
  // Several left by an older version, coming from GitHub, are cleaned after the sync.
  const ai = server.clone()
  for (const name of ['Untitled 3', 'Untitled 4']) writeFileSync(join(ai.cwd, `notes/${name}.md`), '\n')
  ai.push()
  await sync(app)
  await expect.poll(saved).toEqual(['notes/Comprar leite.md', 'notes/Fontes.md', 'notes/Untitled.md'])
  await sync(app)
  expect(server.clone().git('ls-files', 'notes').trim().split('\n').filter(path => path.endsWith('.md"') || path.endsWith('.md'))).toEqual(['notes/Fontes.md'])
})

test('a sync asked for during a rename is not lost', async ({ app, server }) => {
  await openNote(app, 'Fontes')
  // A slow device: the new name takes a while to be saved.
  await app.evaluate(() => {
    const rename = window.brain.rename
    window.brain.rename = async (from, to) => { await new Promise(done => setTimeout(done, 700)); return rename(from, to) }
  })
  const title = app.getByRole('textbox', { name: 'Title' })
  await title.fill('Fonts')
  await title.press('Enter')
  await sync(app)
  expect(existsSync(join(server.clone().cwd, 'notes/Fonts.md'))).toBe(true)
})

test('creating a note with a taken name opens the existing one', async ({ app }) => {
  await app.keyboard.press('Control+n')
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Untitled')
  await editor(app).click()
  await app.keyboard.type('importante')
  await app.waitForTimeout(700)
  await app.keyboard.press('Control+o')
  await app.getByRole('combobox').fill('sem titulo')
  await expect(app.getByRole('option')).toHaveCount(1)
  await app.keyboard.press('Enter')
  await expect(editor(app)).toHaveText('importante')
})

test('a conflict keeps both versions and says so', async ({ app, server }) => {
  await openNote(app, 'Fontes')
  await editor(app).click()
  await app.keyboard.press('Control+a')
  await app.keyboard.type('do app')
  const ai = server.clone()
  writeFileSync(join(ai.cwd, 'notes/Fontes.md'), 'da IA\n')
  ai.push()
  await sync(app)
  await expect(app.locator('.notice')).toContainText('Fontes (conflict')
  await expect(editor(app)).toHaveText('da IA')
  await fits(app)
})

test('explorer, search and graph', async ({ app }) => {
  const files = app.getByLabel('Memory panel')
  if (!(await files.isVisible())) await press(app, 'Memory')
  await expect(files.getByRole('button', { name: 'people', exact: true })).toBeVisible()
  await files.getByRole('button', { name: 'Fontes' }).click()
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Fontes')
  if (isSmall(app)) await expect(files).toBeHidden()

  await press(app, 'Search')
  await app.getByLabel('Search reminders').fill('TIPOGRAFIA')
  await expect(app.getByText('1 result')).toBeVisible()
  await fits(app)
  await app.getByLabel('Results').getByRole('button').click()
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Ana Souza')

  if (!isSmall(app)) await press(app, 'Search')
  await press(app, 'Graph')
  const graph = app.getByLabel('Graph', { exact: true }).and(app.locator('section'))
  await expect(graph.getByRole('button', { name: 'Ana Souza, 2 links' })).toHaveCount(1)
  await app.waitForTimeout(1500)
  const painted = await graph.locator('canvas').last().evaluate((canvas: HTMLCanvasElement) =>
    canvas.width > 0 && canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.some(v => v))
  expect(painted).toBe(true)
  await fits(app)
  await app.screenshot({ path: `test-results/telas/${test.info().project.name}-grafo.png` })
})

test('documents become .desc.md', async ({ app, server }) => {
  const choose = app.getByLabel('Choose files')
  for (const extension of ['.pdf', '.docx', '.xlsx', '.pptx']) {
    await choose.setInputFiles({ name: `Doc${extension.slice(1)}${extension}`, mimeType: 'application/octet-stream', buffer: Buffer.from(await samples[extension]()) })
    await app.getByRole('button', { name: 'Read as Markdown' }).click()
    await expect(editor(app)).toContainText('Reuniao com Ana')
    await expect(editor(app)).not.toContainText('could not be converted')
  }
  await fits(app)
  await sync(app)
  const ai = server.clone()
  expect(readFileSync(join(ai.cwd, 'files/Docpdf.desc.md'), 'utf8')).toContain('source: Docpdf.pdf')
  expect(existsSync(join(ai.cwd, 'files/Docpdf.pdf'))).toBe(true)
  for (const name of ['docx', 'xlsx', 'pptx']) expect(readFileSync(join(ai.cwd, `files/Doc${name}.desc.md`), 'utf8')).toMatch(/source-hash: \w+\n---\n\n.{0,40}Reuniao com Ana/s)
})

test('touch targets and screens on this size', async ({ app }) => {
  await expect(app.getByRole('region', { name: 'Recent memories' }).getByRole('button').first()).toBeVisible()
  await app.screenshot({ path: `test-results/telas/${test.info().project.name}-inicio.png` })
  await openNote(app, 'Site novo')
  await app.screenshot({ path: `test-results/telas/${test.info().project.name}-nota.png` })
  // Every action shows its name, whole, and not only the drawing.
  for (const name of ['Home', 'Memory', 'Search', isSmall(app) ? 'New' : 'New reminder', 'Graph', 'Sync']) {
    const text = app.locator(isSmall(app) ? '.bottom' : '.ribbon').getByText(name, { exact: true })
    await expect(text).toBeVisible()
    expect(await text.evaluate(e => e.getBoundingClientRect().width <= e.parentElement!.getBoundingClientRect().width), name).toBe(true)
  }
  if (!isSmall(app)) return
  for (const button of await app.locator('.bottom button, main > header button').all()) {
    const box = await button.boundingBox()
    if (box) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  }
  await press(app, 'Memory')
  await fits(app)
  await app.screenshot({ path: `test-results/telas/${test.info().project.name}-arquivos.png` })
})

test('a title with a slash is refused, and one left by a shortcut is kept', async ({ app }) => {
  const title = app.getByRole('textbox', { name: 'Title' })
  await openNote(app, 'Fontes')
  await title.fill('Reunião 12/05')
  await title.press('Enter')
  await expect(app.locator('.notice')).toContainText('cannot contain')
  await expect(title).toHaveValue('Fontes')
  await title.fill('Tipos')
  await app.keyboard.press('Control+g')
  await openNote(app, 'Tipos')
})

test('a dropped file is attached and not pasted into the note', async ({ app }) => {
  await openNote(app, 'Fontes')
  const files = await app.evaluateHandle(() => {
    const data = new DataTransfer()
    data.items.add(new File(['nome,papel'], 'Equipe.csv'))
    data.items.add(new File(['x'], 'ruim #1.csv'))
    return data
  })
  await editor(app).dispatchEvent('drop', { dataTransfer: files })
  await expect(app.locator('.notice')).toContainText('ruim #1.csv')
  await expect(app.getByRole('button', { name: 'Read as Markdown' })).toBeVisible()
  await openNote(app, 'Fontes')
  await expect(editor(app)).toHaveText('Perguntar para Ana Souza.')
})

test('a link being edited can be clicked to be fixed', async ({ app }) => {
  await openNote(app, 'Fontes')
  await editor(app).click()
  await app.keyboard.press('Control+a')
  await app.keyboard.type('ver [[Ana Suza]] ')
  await editor(app).getByText('Ana Suza').click()
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Fontes')
})

const askToLeave = async (page: Page) => {
  await page.keyboard.press('Control+p')
  await page.getByRole('combobox').fill('Sign out')
  await page.keyboard.press('Enter')
  return page.getByRole('dialog', { name: 'Sign out of MySwarm?' })
}

test('leaving warns, syncs what is missing and erases this device', async ({ app, server }) => {
  if (isSmall(app)) await press(app, 'Home')
  await app.getByRole('button', { name: 'Sign out', exact: true }).click()
  let dialog = app.getByRole('dialog', { name: 'Sign out of MySwarm?' })
  await expect(dialog).toContainText('Nothing. Everything is already on GitHub.')
  await fits(app)
  await app.screenshot({ path: `test-results/telas/${test.info().project.name}-sair.png` })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)

  await openNote(app, 'Fontes')
  await editor(app).click()
  await app.keyboard.press('Control+a')
  await app.keyboard.type('Escrita antes de sair.')
  await expect(editor(app)).toHaveText('Escrita antes de sair.')
  dialog = await askToLeave(app)
  await expect(dialog).toContainText('1 change has not reached GitHub yet: Fontes')
  await fits(app)
  await app.screenshot({ path: `test-results/telas/${test.info().project.name}-sair-pendente.png` })

  // A failed sync must not erase anything.
  server.stop()
  await dialog.getByRole('button', { name: 'Save everything and sign out' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Nothing was erased')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(editor(app)).toHaveText('Escrita antes de sair.')

  dialog = await askToLeave(app)
  await dialog.getByRole('button', { name: 'Sign out without saving' }).click()
  await expect(app.getByRole('button', { name: 'I already have the address and the token' })).toBeVisible()
  expect(await app.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(TOKEN)
  await app.reload()
  await expect(app.getByRole('button', { name: 'I already have the address and the token' })).toBeVisible()
})

test('leaving after a sync keeps the notes on the server, ready to connect again', async ({ app, server }) => {
  await openNote(app, 'Fontes')
  await editor(app).click()
  await app.keyboard.press('Control+a')
  await app.keyboard.type('Foi junto.')
  await expect(editor(app)).toHaveText('Foi junto.')
  const dialog = await askToLeave(app)
  await dialog.getByRole('button', { name: 'Save everything and sign out' }).click()
  await app.getByRole('button', { name: 'I already have the address and the token' }).click()
  expect(readFileSync(join(server.clone().cwd, 'notes/Fontes.md'), 'utf8')).toContain('Foi junto.')
  await app.getByLabel('Repository').fill(server.url)
  await app.getByLabel('Access token').fill(TOKEN)
  await app.getByRole('button', { name: 'Connect' }).click()
  await expect(app.getByRole('heading', { name: 'Change history' })).toBeVisible()
  await openNote(app, 'Fontes')
  await expect(editor(app)).toHaveText('Foi junto.')
})

test('a reminder is fished into the memory, and forgotten again', async ({ app, server }) => {
  test.slow() // The longest of all: many steps, each one with its own trip to the server.
  const shot = (name: string) => app.screenshot({ path: `test-results/telas/${test.info().project.name}-nucleo-${name}.png` })
  const onServer = (path: string) => existsSync(join(server.clone().cwd, path))
  const brain = app.getByRole('region', { name: 'Memory core' })
  await expect(brain).toContainText('I remember 3 things')
  await fits(app)
  await press(app, 'New reminder')
  const title = app.getByRole('textbox', { name: 'Title' })
  await title.fill('Cliente João')
  await title.press('Enter')
  await expect(app.locator('.where')).toContainText('Cliente João')
  await expect(app.locator('.thread')).toContainText('Loose')
  await expect(title).toBeEnabled()
  await editor(app).click()
  await app.keyboard.type('Reunião toda terça.')
  await expect(editor(app)).toHaveText('Reunião toda terça.')
  await press(app, 'Home')
  const card = brain.locator('.card', { hasText: 'Cliente João' })
  await expect(card).toBeVisible()

  // The sync of the two memories leaves a loose reminder where it is.
  await sync(app)
  expect(onServer('notes/Cliente João.md')).toBe(false)
  await expect(card).toBeVisible()

  await card.scrollIntoViewIfNeeded()
  await shot('inicio')
  const from = (await card.locator('.hook').boundingBox())!
  const to = (await brain.locator('.solid').boundingBox())!
  const [x, y] = [to.x + to.width / 2, to.y + to.height / 2]
  // Let go outside: nothing happens.
  await app.mouse.move(from.x + 13, from.y + 13)
  await app.mouse.down()
  await app.mouse.move(from.x + 40, from.y - 20, { steps: 4 })
  await expect(brain).toContainText('Pull the line to the core')
  await app.mouse.up()
  await expect(card).toBeVisible()

  await app.mouse.move(from.x + 13, from.y + 13)
  await app.mouse.down()
  await app.mouse.move(x, y, { steps: 12 })
  await expect(brain).toContainText('Release to remember')
  await shot('puxando')
  await app.mouse.up()
  await expect(brain).toContainText('I remember 4 things')
  await expect(card).toHaveCount(0)
  expect(readFileSync(join(server.clone().cwd, 'notes/Cliente João.md'), 'utf8')).toBe('Reunião toda terça.')

  await brain.getByRole('button', { name: /^Topics/ }).click()
  await fits(app)
  await shot('regiao')
  // Pulling a memory out shows where to drop it. Let go anywhere else, it stays.
  await brain.getByRole('button', { name: 'Close list' }).click()
  const ball = (await brain.locator('.solid').boundingBox())!
  const unit = ball.width / 2 / REACH
  let spot = { x: 0, y: 0 }
  // The core leans towards the mouse, so the spot moves a little as the mouse gets there.
  for (let i = 0; i < 8; i++) {
    const lean = { yaw: Math.max(-1, Math.min(1, spot.x / 2)) * 0.22, pitch: Math.max(-1, Math.min(1, -spot.y / 2)) * 0.14 }
    const [x, y] = project(spotOf('notes/Cliente João.md', 'notes'), lean)
    spot = { x, y }
  }
  spot = { x: ball.x + ball.width / 2 + spot.x * unit, y: ball.y + ball.height / 2 - spot.y * unit }
  const grab = async () => {
    await app.mouse.move(spot.x - 1, spot.y)
    await app.mouse.move(spot.x, spot.y)
    await expect(brain.locator('.count span')).toHaveText('Cliente João')
    await app.mouse.down()
  }
  await grab()
  await app.mouse.move(spot.x + 30, spot.y - 20, { steps: 4 })
  await expect(brain).toContainText('Pull the line to the forgetting zone')
  await app.mouse.up()
  await expect(app.getByRole('dialog')).toHaveCount(0)
  await grab()
  const zone = (await brain.locator('.zone').boundingBox())!
  await app.mouse.move(zone.x + zone.width / 2, zone.y + zone.height / 2, { steps: 8 })
  await expect(brain).toContainText('Release to forget')
  await shot('esquecendo')
  await app.mouse.up()
  await app.getByRole('dialog').getByRole('button', { name: 'Keep it' }).click()
  await expect(brain).toContainText('I remember 4 things')

  await brain.getByRole('button', { name: /^Topics/ }).click()
  await brain.getByRole('button', { name: 'Forget Cliente João' }).click()
  const dialog = app.getByRole('dialog', { name: /Forget/ })
  await expect(dialog).toContainText('The GitHub history still keeps')
  await dialog.getByRole('button', { name: 'Forget' }).click()
  await expect(card).toBeVisible()
  expect(onServer('notes/Cliente João.md')).toBe(false)

  // Without a connection the line breaks and the reminder is still here.
  server.stop()
  await card.getByRole('button', { name: 'Remember Cliente João' }).click()
  await expect(app.locator('.notice')).toBeVisible()
  await expect(card).toBeVisible()
})

test('a finger pulls the lines without scrolling the page', async ({ app, server }) => {
  test.skip(!isSmall(app), 'the regions and the tray are side by side on a large screen')
  await app.keyboard.press('Control+o')
  await app.getByRole('combobox').fill('Dedo')
  await app.keyboard.press('Enter')
  await expect(app.locator('.where')).toContainText('Dedo')
  await press(app, 'Home')
  const brain = app.getByRole('region', { name: 'Memory core' })
  const phone = await app.context().newCDPSession(app)
  const swipe = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await phone.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
    for (let i = 1; i <= 10; i++) {
      await phone.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 10, y: from.y + (to.y - from.y) * i / 10 }] })
      await app.waitForTimeout(16)
    }
    await phone.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const middle = (box: { x: number; y: number; width: number; height: number }) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
  await swipe(middle((await brain.locator('.hook').boundingBox())!), middle((await brain.locator('.solid').boundingBox())!))
  await expect(brain).toContainText('I remember 4 things')
  expect(existsSync(join(server.clone().cwd, 'notes/Dedo.md'))).toBe(true)

  const ball = (await brain.locator('.solid').boundingBox())!
  const [x, y] = project(spotOf('people/Ana Souza.md', 'people'), REST)
  const unit = ball.width / 2 / REACH
  await swipe({ x: middle(ball).x + x * unit, y: middle(ball).y - y * unit }, middle((await brain.locator('.zone').boundingBox())!))
  await expect(app.getByRole('dialog', { name: 'Forget “Ana Souza”?' })).toBeVisible()
})

test('a new reminder asks what it is about, and goes to that folder', async ({ app, server }) => {
  const paths = () => app.evaluate(async () => (await window.brain.load()).map(n => n.path))
  await press(app, 'New reminder')
  const about = app.getByRole('group', { name: 'This is about' })
  const title = app.getByRole('textbox', { name: 'Title' })
  await expect(about.getByRole('radio', { name: 'Topic' })).toBeChecked()
  // Answered before the name, with nothing written yet: it is still the same reminder, waiting for its name.
  await about.getByRole('radio', { name: 'Project' }).click()
  await expect(app.locator('.where')).toHaveText('projects / Untitled')
  await expect(about.getByRole('radio', { name: 'Project' })).toBeChecked()
  await expect(title).toBeFocused()
  // Answered with the title half typed: the title is kept.
  await title.fill('Cliente João')
  await about.getByRole('radio', { name: 'Person' }).click()
  await expect(app.locator('.where')).toHaveText('people / Cliente João')
  await editor(app).click()
  await app.keyboard.type('Reunião toda terça.')
  // And with a text just typed: the text is kept.
  await about.getByRole('radio', { name: 'Project' }).click()
  await expect(app.locator('.where')).toHaveText('projects / Cliente João')
  await expect(editor(app)).toHaveText('Reunião toda terça.')
  // The arrows of the keyboard keep their place.
  await about.getByRole('radio', { name: 'Project' }).focus()
  await app.keyboard.press('ArrowRight')
  await expect(app.locator('.where')).toHaveText('people / Cliente João')
  await expect(about.getByRole('radio', { name: 'Person' })).toBeFocused()
  await expect(editor(app)).toHaveText('Reunião toda terça.')
  await fits(app)
  await app.screenshot({ path: `test-results/telas/${test.info().project.name}-sobre.png` })
  expect((await paths()).filter(path => /Untitled|Cliente/.test(path))).toEqual(['people/Cliente João.md'])
  // Remembered: it is in the folder of people, and the question is over.
  await app.locator('.thread').getByRole('button', { name: 'Remember' }).click()
  await expect(app.locator('.thread')).toContainText('In memory')
  await expect(about).toHaveCount(0)
  expect(readFileSync(join(server.clone().cwd, 'people/Cliente João.md'), 'utf8')).toBe('Reunião toda terça.')
})
