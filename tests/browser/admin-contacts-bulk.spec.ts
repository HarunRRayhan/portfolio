import { expect, test } from '@playwright/test'
import { loginAs } from './login'

test.use({ viewport: { width: 1280, height: 800 } })

test('several contact messages can be marked and deleted at once', async ({ page }) => {
  await loginAs(page, 'browser-admin@example.test')
  await page.goto('/admin/contacts')

  const rows = page.locator('main ul > li')
  await expect(rows).toHaveCount(3)
  const selectAll = page.getByRole('checkbox', { name: 'Select all on this page' })
  await expect(page.getByRole('combobox', { name: 'Set status for selected messages' })).toHaveCount(0)

  // Tick two rows, then mark both as spam in one request.
  await page.getByRole('checkbox', { name: 'Select the message from Ada' }).check()
  await page.getByRole('checkbox', { name: 'Select the message from Grace' }).check()
  await expect(page.getByText('2 selected')).toBeVisible()
  await page.getByRole('combobox', { name: 'Set status for selected messages' }).selectOption('spam')
  await expect(page.getByRole('status')).toHaveText('Marked 2 messages as spam.')
  await expect(rows.filter({ hasText: 'Ada' }).getByRole('combobox', { name: 'Status' })).toHaveValue('spam')
  await expect(rows.filter({ hasText: 'Linus' }).getByRole('combobox', { name: 'Status' })).toHaveValue('sent')
  await expect(selectAll).not.toBeChecked()

  // Select the whole page, untick one, and delete the rest after confirming.
  await selectAll.check()
  await expect(page.getByText('3 selected')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Select the message from Linus' }).uncheck()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete', exact: true }).first().click()
  await expect(page.getByRole('status')).toHaveText('Deleted 2 messages.')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Linus')
})
