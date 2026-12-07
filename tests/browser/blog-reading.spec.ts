import { expect, test } from '@playwright/test'

const post = '/blog/laravel-released-its-rust-framework'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('subscribe-popup-dismissed', '1'))
})

test('the section menu jumps to a heading that clears the fixed navigation', async ({ page }) => {
  await page.goto(post)
  const menu = page.getByRole('navigation', { name: 'In this article' })
  await menu.getByText('In this article').click()
  await menu.getByRole('link', { name: 'What actually shipped' }).click()

  await expect(page).toHaveURL(/#what-actually-shipped$/)
  const heading = page.locator('#what-actually-shipped')
  await expect(heading).toBeInViewport()
  const header = await page.locator('header').first().boundingBox()
  const box = await heading.boundingBox()
  expect(box!.y).toBeGreaterThanOrEqual(header!.y + header!.height)
})

test('a section link opens the post at that heading', async ({ page }) => {
  await page.goto(`${post}#the-gaps-in-numbers`)
  await expect(page.locator('#the-gaps-in-numbers')).toBeInViewport()
})

test('each heading has a link that copies its URL', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(post)
  const heading = page.locator('#what-actually-shipped')
  await heading.scrollIntoViewIfNeeded()
  await heading.hover()
  await heading.getByRole('link', { name: 'Copy link to this section' }).click()

  await expect(page).toHaveURL(/#what-actually-shipped$/)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${baseURL}${post}#what-actually-shipped`)
  await expect(page.getByText('Section link copied')).toBeVisible()
})

test('the reading progress bar fills as the article scrolls', async ({ page }) => {
  await page.goto(post)
  const bar = page.locator('[data-reading-progress]')
  const scale = () => bar.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a)

  expect(await scale()).toBe(0)
  await page.locator('#comments').scrollIntoViewIfNeeded()
  await expect.poll(scale).toBe(1)
  await page.locator('#the-gaps-in-numbers').scrollIntoViewIfNeeded()
  await expect.poll(async () => { const value = await scale(); return value > 0 && value < 1 }).toBe(true)
})
