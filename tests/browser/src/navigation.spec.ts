/**
 * Getting back: every screen below the main menu has a way back. Screens
 * that open from several places (Today, Search, Business) go back to
 * wherever the person came from; opened directly, they go to Home.
 */
import { expect, test } from '@playwright/test';
import { enterAsGuest } from './helpers';

test('back arrows return to the screen before, or to the screen above', async ({ page }) => {
  await enterAsGuest(page);
  const home = page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ });

  // Today, from Home, returns to Home.
  await page.getByRole('link', { name: /Today/ }).first().click();
  await expect(page).toHaveURL(/\/today$/);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(home).toBeVisible();

  // Search, from Transactions, returns to Transactions.
  await page.getByRole('link', { name: 'Transactions' }).first().click();
  await page
    .getByRole('link', { name: /Search your money/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Search your money' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/\/transactions$/);

  // Opened straight from an address, Back goes Home.
  await page.goto('/search');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(home).toBeVisible();

  // Screens under Money and More go up one level.
  for (const [path, up, upUrl] of [
    ['/money/budgets', 'Money', /\/money$/],
    ['/money/people', 'Money', /\/money$/],
    ['/more/settings', 'More', /\/more$/],
    ['/more/import', 'More', /\/more$/],
  ] as const) {
    await page.goto(path);
    await page.locator('main').getByRole('link', { name: up, exact: true }).click();
    await expect(page).toHaveURL(upUrl);
  }
});
