// Quick notes: what is typed saves and syncs without any button.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, test as base, type Browser, type Page } from '@playwright/test'
import { startGitServer, TOKEN } from '../packages/services/src/git-server.ts'

type Server = Awaited<ReturnType<typeof startGitServer>>
const test = base.extend<{ server: Server; app: Page }>({
  server: async ({}, use) => {
    const server = await startGitServer()
    await use(server)
    server.stop()
  },
  app: async ({ page, server }, use) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await connect(page, server)
    await use(page)
    expect(errors).toEqual([])
  },
})
const start = () => (test.info().project.name.startsWith('web') ? '/app' : '/')
async function connect(page: Page, server: Server) {
  await page.goto(start())
  await page.getByRole('button', { name: 'I already have the address and the token' }).click()
  await page.getByLabel('Repository').fill(server.url)
  await page.getByLabel('Access token').fill(TOKEN)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Change history' })).toBeVisible()
  await page.locator('.ribbon, .bottom').getByRole('button', { name: 'Quick notes', exact: true }).filter({ visible: true }).click()
}
const sheet = (page: Page) => page.getByLabel('Quick note text')
const list = (page: Page) => page.getByRole('list', { name: 'Notes' })
const status = (page: Page) => page.locator('.quick-state')
const back = async (page: Page) => { if (page.viewportSize()!.width <= 768) await page.getByRole('button', { name: 'Notes', exact: true }).click() }
const write = async (page: Page, text: string) => {
  await page.getByRole('button', { name: 'New note' }).click()
  await expect(sheet(page)).toBeFocused()
  await page.keyboard.insertText(text)
}
/** What the server has in the branch of the quick notes. */
const remote = (server: Server) => {
  try {
    return execFileSync('git', ['grep', '-h', '', 'quick-notes'], { cwd: join(server.root, 'brain.git'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch { return '' }
}
async function other(browser: Browser, server: Server) {
  const page = await (await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1200, height: 800 } })).newPage()
  await connect(page, server)
  return page
}
const fits = async (page: Page) => expect(await page.evaluate(() => [...document.querySelectorAll('.quick *, .bottom *')]
  .filter(e => { const box = e.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1) }).map(e => e.className))).toEqual([])

test('an idea typed is saved and synced with no button, and another device gets it', async ({ app, server, browser }) => {
  test.slow()
  await write(app, 'Ideia na rua\ntestar amanhã')
  await expect(status(app)).toContainText('Synced at', { timeout: 10_000 })
  await expect.poll(() => remote(server)).toContain('testar amanhã')
  await fits(app)
  await app.screenshot({ path: `test-results/telas/${test.info().project.name}-quick-note.png` })
  await back(app)
  await expect(list(app).getByRole('button')).toHaveCount(1)
  await expect(list(app)).toContainText('Ideia na rua')
  await fits(app)
  const computer = await other(browser, server)
  await expect(list(computer)).toContainText('Ideia na rua')
  // The same note, changed there, comes back here without a click.
  await list(computer).getByRole('button').click()
  await sheet(computer).focus()
  await computer.keyboard.press('Control+End')
  await computer.keyboard.insertText('\ndo computador')
  await expect.poll(() => remote(server), { timeout: 10_000 }).toContain('do computador')
  await app.evaluate(() => dispatchEvent(new Event('focus')))
  await list(app).getByRole('button').click()
  await expect(sheet(app)).toHaveValue('Ideia na rua\ntestar amanhã\ndo computador')
})

test('closing right after typing loses nothing', async ({ app }) => {
  await write(app, 'escrita às pressas')
  await app.goto(`${start()}#quick`)
  await app.reload()
  await expect(list(app)).toContainText('escrita às pressas')
})

test('without a connection it saves here, and syncs when it comes back', async ({ app, server, context }) => {
  await expect(status(app)).toContainText('Synced at')
  await context.setOffline(true)
  await write(app, 'no metrô')
  await expect(status(app)).toContainText('Offline', { timeout: 10_000 })
  expect(remote(server)).not.toContain('no metrô')
  await context.setOffline(false)
  await expect.poll(() => remote(server), { timeout: 10_000 }).toContain('no metrô')
})

test('a quick note connects to a memory and stays in the list', async ({ app, server }) => {
  await write(app, 'Cor azul\nno topo do site')
  await app.getByRole('button', { name: 'Connect to memory' }).click()
  await app.getByRole('combobox').fill('index')
  await app.keyboard.press('Enter')
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Cor azul')
  await expect(app.getByLabel('Reminder text')).toContainText('no topo do site')
  await expect.poll(() => { try { return server.clone().git('show', 'HEAD:notes/Cor azul.md') } catch { return '' } }, { timeout: 15_000 }).toContain('[[index]]')
  await app.locator('.ribbon, .bottom').getByRole('button', { name: 'Quick notes', exact: true }).filter({ visible: true }).click()
  await expect(list(app)).toContainText('In memory')
  await list(app).getByRole('button', { name: /Cor azul/ }).click()
  await expect(app.getByRole('textbox', { name: 'Title' })).toHaveValue('Cor azul')
})

test('search, pin, trash and an empty sheet', async ({ app }) => {
  await write(app, 'Mercado\ncafé')
  await app.getByRole('button', { name: 'Pin', exact: true }).click()
  await back(app)
  await write(app, 'Livro\nler')
  await back(app)
  await expect(list(app).getByRole('button')).toHaveText([/Mercado/, /Livro/])
  await app.getByLabel('Search quick notes').fill('cafe')
  await expect(list(app).getByRole('button')).toHaveText([/Mercado/])
  await app.getByLabel('Search quick notes').fill('')
  await list(app).getByRole('button', { name: /Livro/ }).click()
  await app.getByRole('button', { name: 'Delete', exact: true }).filter({ visible: true }).click()
  await expect(list(app).getByRole('button')).toHaveText([/Mercado/])
  await app.getByRole('button', { name: 'Trash (1)' }).click()
  await app.getByRole('list', { name: 'Trash' }).getByRole('button').click()
  await app.getByRole('button', { name: 'Restore' }).click()
  await app.getByRole('button', { name: 'Back to the notes' }).click()
  await expect(list(app).getByRole('button')).toHaveCount(2)
  // Emptied and left behind, it goes away.
  await list(app).getByRole('button', { name: /Livro/ }).click()
  await sheet(app).fill('')
  await back(app)
  if (app.viewportSize()!.width > 768) await list(app).getByRole('button', { name: /Mercado/ }).click()
  await expect(list(app).getByRole('button')).toHaveText([/Mercado/])
  await app.screenshot({ path: `test-results/telas/${test.info().project.name}-quick.png` })
})
