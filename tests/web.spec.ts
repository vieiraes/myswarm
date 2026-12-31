import { expect, test } from '@playwright/test'

test('a second tab does not touch the notes of the first', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Já tenho o endereço e o token' })).toBeVisible()
  const second = await context.newPage()
  await second.goto('/')
  await expect(second.getByText('já está aberto em outra aba')).toBeVisible()
  await page.close()
  await second.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(second.getByRole('button', { name: 'Já tenho o endereço e o token' })).toBeVisible()
})

test('only git paths of GitHub pass through the site', async ({ request }) => {
  for (const path of ['/git/a/b/settings', '/git/a/b.git/info/lfs', '/git/a']) expect((await request.get(path)).status(), path).toBe(404)
})

test('the first screen leads to the help page', async ({ page, context }) => {
  await page.goto('/')
  const opened = context.waitForEvent('page')
  await page.getByRole('link', { name: 'Ajuda' }).click()
  const help = await opened
  await expect(help.getByRole('heading', { name: 'Como começar' })).toBeVisible()
  await expect(help.getByRole('link', { name: 'Criar repositório no GitHub' })).toHaveAttribute('href', /visibility=private/)
  // The page scrolls inside itself: the end must be reachable, and nothing may leak sideways.
  const back = help.getByRole('link', { name: 'Conectar agora' })
  await back.scrollIntoViewIfNeeded()
  await expect(back).toBeInViewport()
  expect(await help.locator('.help').evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true)
  await page.close()
  await back.click()
  await expect(help.getByRole('button', { name: 'Já tenho o endereço e o token' })).toBeVisible()
})
