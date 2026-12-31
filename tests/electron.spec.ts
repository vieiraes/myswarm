// The desktop app itself, against a real git server.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, expect, test } from '@playwright/test'
import { startGitServer, TOKEN } from '../packages/services/src/git-server.ts'
import { samples } from '../packages/services/src/samples.ts'

test('desktop: connect, write, convert, sync, close and reopen', async () => {
  test.slow()
  const server = await startGitServer()
  const data = mkdtempSync(join(tmpdir(), 'shared-mind-desktop-'))
  const launch = () => _electron.launch({ args: ['apps/desktop', `--user-data-dir=${data}`, ...(process.env.CI || process.env.CODESPACES ? ['--no-sandbox'] : [])] })
  let app = await launch()
  try {
    let page = await app.firstWindow()
    expect(await page.evaluate(() => typeof (globalThis as { require?: unknown }).require)).toBe('undefined')
    await app.evaluate(({ shell }) => { shell.openExternal = async url => { (globalThis as { opened?: string }).opened = url } })
    await page.getByRole('button', { name: 'Done, next' }).click()
    await page.getByRole('link', { name: 'Create token on GitHub' }).click()
    await expect.poll(() => app.evaluate(() => (globalThis as { opened?: string }).opened)).toContain('https://github.com/settings/personal-access-tokens/new')
    await page.getByRole('button', { name: 'I already have the address and the token' }).click()
    await page.getByLabel('Repository').fill(server.url)
    await page.getByLabel('Access token').fill(TOKEN)
    await page.getByRole('button', { name: 'Connect' }).click()
    await expect(page.getByRole('heading', { name: 'Change history' })).toBeVisible()

    await page.getByLabel('Choose files').setInputFiles({ name: 'Contrato.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await samples['.pdf']()) })
    await page.getByRole('button', { name: 'Read as Markdown' }).click()
    await expect(page.getByLabel('Reminder text')).toContainText('Reuniao com Ana')

    await page.keyboard.press('Control+n')
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Untitled')
    await page.keyboard.type('Ideia')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Ideia')
    await page.getByLabel('Reminder text').click()
    await page.keyboard.type('primeira')
    await page.locator('.thread').getByRole('button', { name: 'Remember' }).click()
    await expect(page.locator('.thread')).toContainText('In memory')
    const ai = server.clone()
    expect(readFileSync(join(ai.cwd, 'notes/Ideia.md'), 'utf8')).toBe('primeira')
    expect(readFileSync(join(ai.cwd, 'files/Contrato.desc.md'), 'utf8')).toContain('Reuniao com Ana')

    // Typed right before closing: must not be lost.
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeEnabled()
    await page.getByLabel('Reminder text').click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' e última')
    await expect(page.getByLabel('Reminder text')).toHaveText('primeira e última')
    const closed = app.waitForEvent('close')
    await app.evaluate(({ BrowserWindow }) => { setTimeout(() => BrowserWindow.getAllWindows()[0].close()) })
    await closed
    app = await launch()
    page = await app.firstWindow()
    // Without a system keyring the token is not stored, and the app asks for it again.
    const asks = page.getByLabel('Access token')
    await expect(asks.or(page.getByRole('status').getByText(/Synced at \d\d:\d\d:\d\d\.\d{3}/))).toBeVisible()
    if (await asks.isVisible()) {
      await expect(page.getByLabel('Repository')).toHaveValue(server.url)
      await asks.fill(TOKEN)
      await page.getByRole('button', { name: 'Connect' }).click()
    }
    await expect(page.getByRole('heading', { name: 'Change history' })).toBeVisible()
    await page.keyboard.press('Control+o')
    await page.getByRole('combobox').fill('Ideia')
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Reminder text')).toHaveText('primeira e última')
    await page.screenshot({ path: 'test-results/telas/electron.png' })
  } finally {
    await app.close().catch(() => {})
    server.stop()
    rmSync(data, { recursive: true, force: true })
  }
})
