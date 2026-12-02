/**
 * Moving money between Spaces (brief §5, Money Movement), in a real browser:
 * paying yourself from Business into Personal. Each Space shows its half,
 * neither counts as income or spending, and removing one removes both.
 */
import { expect, test } from '@playwright/test';
import { enterAsGuest, expectAccessible, LOCAL_URL } from './helpers';

test('pay yourself from Business into Personal, then remove it', async ({ page }) => {
  await enterAsGuest(page);
  await page.goto(`${LOCAL_URL}/transactions`);
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await page.getByRole('button', { name: /^Move between Spaces/ }).click();
  const form = page.getByRole('dialog', { name: 'Move between Spaces' });
  await expect(form).toBeVisible();
  await expectAccessible(page, 'Move between Spaces');

  await form.getByLabel('Amount', { exact: true }).fill('25000');
  await form.getByLabel('From Space').selectOption({ label: 'Business' });
  await form.getByLabel('To Space').selectOption({ label: 'Personal' });
  await form.getByLabel('Description').fill('Paying myself, test');
  await expect(form.getByText('This is not counted as spending in Business or as income in Personal.')).toBeVisible();
  await page.getByRole('button', { name: 'Move money' }).click();
  await expect(page.getByText('Rs. 25,000 moved to Personal')).toBeVisible();

  // Personal shows the money arriving, from Business.
  const row = page.getByRole('button', { name: /Paying myself, test/ });
  await expect(row).toContainText('From Business');
  await expect(row).toContainText('+Rs. 25,000');
  await row.click();
  const detail = page.getByRole('dialog', { name: 'Transaction' });
  await expect(detail.getByText('Moved from Business')).toBeVisible();
  await expect(detail.getByText('Not income: it came from your own Space')).toBeVisible();

  // Only moves, when asked for.
  await page.keyboard.press('Escape');
  await page.getByRole('radio', { name: 'Between Spaces' }).click();
  await expect(page.getByRole('button', { name: /Paying myself, test/ })).toBeVisible();

  // Business shows the money leaving, to Personal. Removing it there removes both halves.
  await page
    .getByRole('button', { name: /Switch Space/ })
    .first()
    .click();
  await page.getByRole('menuitem', { name: 'Business' }).click();
  const out = page.getByRole('button', { name: /Paying myself, test/ });
  await expect(out).toContainText('To Personal');
  await expect(out).toContainText('−Rs. 25,000');
  await out.click();
  await detail.getByRole('button', { name: 'Delete transaction' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(out).toHaveCount(0);
  await page
    .getByRole('button', { name: /Switch Space/ })
    .first()
    .click();
  await page.getByRole('menuitem', { name: 'Personal' }).click();
  await expect(page.getByRole('heading', { name: 'Transactions' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Paying myself, test/ })).toHaveCount(0);
});
