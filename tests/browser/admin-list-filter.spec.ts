import { expect, test } from '@playwright/test'
import { loginAs } from './login'

test.use({ viewport: { width: 1280, height: 800 } })

test('the short link list filters as you type and bulk selection follows the filter', async ({ page }) => {
  await loginAs(page, 'browser-admin@example.test')
  await page.goto('/admin/short')

  const rows = page.locator('main ul > li')
  const filter = page.getByRole('searchbox', { name: 'Filter short links' })
  await expect(rows.filter({ hasText: 'bulk-' })).toHaveCount(3)

  // Every word has to match; the destination URL and title are searched too.
  await filter.fill('BULK gamma')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('bulk-gamma')
  await expect(page.getByRole('status')).toHaveText(/^1 of \d+$/)

  // "Select all" only takes the rows that are showing.
  await page.getByRole('checkbox', { name: 'Select all' }).check()
  await expect(page.getByText('1 selected')).toBeVisible()

  await filter.fill('no such link')
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('No short links match “no such link”.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Turn off' })).toHaveCount(0)

  // Escape clears the filter and brings every row back.
  await filter.press('Escape')
  await expect(filter).toHaveValue('')
  await expect(rows.filter({ hasText: 'bulk-' })).toHaveCount(3)
})
