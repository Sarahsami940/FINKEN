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

  // Old addresses land on their new tab: Today is under Insights now.
  await page.goto('/today');
  await expect(page).toHaveURL(/\/insights\/today$/);
  await expect(page.getByRole('link', { name: 'Today', exact: true })).toHaveAttribute('aria-current', 'page');

  // Search, from Activity, returns to Activity.
  await page.getByRole('link', { name: 'Activity' }).first().click();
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

  // Screens under More go up one level. (Plan and People use tabs instead.)
  for (const [path, up, upUrl] of [
    ['/more/settings', 'More', /\/more$/],
    ['/more/import', 'More', /\/more$/],
  ] as const) {
    await page.goto(path);
    await page.locator('main').getByRole('link', { name: up, exact: true }).click();
    await expect(page).toHaveURL(upUrl);
  }
});
