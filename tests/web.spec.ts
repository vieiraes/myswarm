import { expect, test } from '@playwright/test'

test('a second tab does not touch the notes of the first', async ({ page, context }) => {
  await page.goto('/app')
  await expect(page.getByRole('button', { name: 'I already have the address and the token' })).toBeVisible()
  const second = await context.newPage()
  await second.goto('/app')
  await expect(second.getByText('already open in another tab')).toBeVisible()
  await page.close()
  await second.getByRole('button', { name: 'Try again' }).click()
  await expect(second.getByRole('button', { name: 'I already have the address and the token' })).toBeVisible()
})

test('only git paths of GitHub pass through the site', async ({ request }) => {
  for (const path of ['/git/a/b/settings', '/git/a/b.git/info/lfs', '/git/a']) expect((await request.get(path)).status(), path).toBe(404)
})

test('the first screen leads to the help page', async ({ page, context }) => {
  await page.goto('/app')
  const opened = context.waitForEvent('page')
  await page.getByRole('link', { name: 'Help' }).click()
  const help = await opened
  await expect(help.getByRole('heading', { name: 'Getting started' })).toBeVisible()
  await expect(help.getByRole('link', { name: 'Create repository on GitHub' })).toHaveAttribute('href', /visibility=private/)
  // The page scrolls inside itself: the end must be reachable, and nothing may leak sideways.
  const back = help.getByRole('link', { name: 'Connect now' })
  await back.scrollIntoViewIfNeeded()
  await expect(back).toBeInViewport()
  expect(await help.locator('.help').evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true)
  await page.close()
  await back.click()
  await expect(help.getByRole('button', { name: 'I already have the address and the token' })).toBeVisible()
})

test('the presentation page explains, fits and leads to the app and to the help', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  for (const width of [320, 412, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('One memory for all your AIs.')
    expect(await page.locator('.landing').evaluate(e => e.scrollWidth <= e.clientWidth), String(width)).toBe(true)
  }
  for (const name of ['What it is for', 'Which AIs it works with', 'How it works', 'How to use it', 'Your data', 'Open source']) await expect(page.getByRole('heading', { level: 2, name })).toBeAttached()
  for (const name of ['Where everything lives', 'How a note becomes memory']) await expect(page.getByRole('figure', { name })).toContainText('Your GitHub')
  // The recording is really there, and stays still for who asked for less motion.
  const video = page.locator('video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0)
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
  await page.getByRole('button', { name: 'Play' }).click()
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  for (const path of ['/remember.webp', '/share.png']) expect((await page.request.get(path)).status(), path).toBe(200)
  // Every link inside the page has a target.
  const broken = await page.locator('a[href^="#"]').evaluateAll(links => links.map(a => a.getAttribute('href')!).filter(href => !document.querySelector(href)))
  expect(broken).toEqual([])
  expect(errors).toEqual([])
  await page.locator('.hero').getByRole('link', { name: 'Open MySwarm' }).click()
  await expect(page.getByRole('button', { name: 'I already have the address and the token' })).toBeVisible()
})
