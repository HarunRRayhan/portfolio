import { expect, test } from '@playwright/test'
import { loginAs } from './login'

test.use({ viewport: { width: 1280, height: 800 } })

test('several short links can be turned off and deleted at once', async ({ page }) => {
  await loginAs(page, 'browser-admin@example.test')
  await page.goto('/admin/short')

  // Other specs can create short links of their own, so only the three fixtures are counted.
  const rows = page.locator('main ul > li').filter({ hasText: 'bulk-' })
  await expect(rows).toHaveCount(3)
  const row = (code: string) => rows.filter({ hasText: `bulk-${code}` })
  await expect(page.getByRole('button', { name: 'Turn off' })).toHaveCount(0)

  // Tick two rows and turn both off in one request.
  await row('alpha').getByRole('checkbox').check()
  await row('beta').getByRole('checkbox').check()
  await expect(page.getByText('2 selected')).toBeVisible()
  await page.getByRole('button', { name: 'Turn off' }).click()
  await expect(page.getByRole('status')).toHaveText('Turned off 2 short links.')
  await expect(row('alpha').getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  await expect(row('gamma').getByRole('switch')).toHaveAttribute('aria-checked', 'true')

  // The selection is cleared after an action, and "Select all" ticks every row.
  const selectAll = page.getByRole('checkbox', { name: 'Select all' })
  await expect(selectAll).not.toBeChecked()
  await selectAll.check()
  await expect(row('gamma').getByRole('checkbox')).toBeChecked()
  await page.getByRole('checkbox', { name: /selected$/ }).uncheck()
  await expect(row('gamma').getByRole('checkbox')).not.toBeChecked()

  // Delete two after confirming.
  await row('alpha').getByRole('checkbox').check()
  await row('beta').getByRole('checkbox').check()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete', exact: true }).first().click()
  await expect(page.getByRole('status')).toHaveText('Deleted 2 short links.')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('bulk-gamma')
})
