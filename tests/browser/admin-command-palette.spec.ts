import { expect, test } from '@playwright/test'
import { loginAs } from './login'

test.use({ viewport: { width: 1280, height: 800 } })

test('the command palette opens from the keyboard and jumps to an admin page', async ({ page }) => {
  await loginAs(page, 'browser-admin@example.test')
  await expect(page).toHaveURL(/\/admin\/dashboard$/)

  await page.keyboard.press('ControlOrMeta+k')
  const search = page.getByRole('combobox', { name: 'Search admin pages' })
  await expect(search).toBeFocused()

  // Every word must match, across the section name and the page name.
  await search.fill('news camp')
  const options = page.getByRole('option')
  await expect(options).toHaveCount(1)
  await expect(options.first()).toHaveAccessibleName('Newsletter: Campaigns')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/admin\/newsletter\/campaigns$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // The header button opens it too; arrows move the selection and Escape closes it.
  await page.getByRole('button', { name: 'Search admin pages' }).click()
  await expect(search).toBeFocused()
  await expect(options.first()).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowDown')
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(options.last()).toHaveAttribute('aria-selected', 'true')

  await search.fill('zzzz')
  await expect(page.getByText('Nothing matches')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.keyboard.press('ControlOrMeta+k')
  await search.fill('new short')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/admin\/short\/create$/)
})

test('customers get no command palette', async ({ page }) => {
  await loginAs(page, `customer-${Date.now()}@example.test`)

  await page.goto('/profile')
  await expect(page.getByRole('button', { name: 'Search admin pages' })).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+k')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the command palette finds a post by title and opens it', async ({ page }) => {
  await loginAs(page, 'browser-admin@example.test')
  await page.keyboard.press('ControlOrMeta+k')
  await page.getByRole('combobox', { name: 'Search admin pages' }).fill('rust framework')

  const post = page.getByRole('option', { name: /^Posts: Laravel Released Its Rust Framework/ })
  await expect(post).toBeVisible()
  await expect(post).toContainText('Published')

  const popup = page.waitForEvent('popup')
  await post.click()
  await expect(await popup).toHaveURL(/\/blog\/laravel-released-its-rust-framework$/)
})
