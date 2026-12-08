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
  await page.getByRole('link', { name: 'Ask Finken' }).first().click();
  await expect(page.getByRole('heading', { name: 'Ask Finken' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/\/transactions$/);

  // Opened straight from an address, Back goes Home.
  await page.goto('/search');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(home).toBeVisible();

  // Screens under Manage go up one level. (Ken and People use tabs instead.)
  for (const [path, up, upUrl] of [
    ['/more/categories', 'Manage', /\/more$/],
    ['/more/import', 'Manage', /\/more$/],
  ] as const) {
    await page.goto(path);
    await page.locator('main').getByRole('link', { name: up, exact: true }).click();
    await expect(page).toHaveURL(upUrl);
  }
});

test('Ask Finken, what Finken noticed, and settings are at the top right', async ({ page }) => {
  await enterAsGuest(page);
  await page
    .getByRole('button', { name: /^Finken noticed/ })
    .first()
    .click();
  const noticed = page.getByRole('dialog', { name: 'Finken noticed' });
  await expect(noticed).toBeVisible();
  await expect(noticed.getByRole('radiogroup', { name: 'Insight topic' })).toBeVisible();
  await noticed.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('link', { name: 'Settings and profile' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  // Grouped like a phone's settings: a row opens its own page, with a way back.
  await page.getByRole('link', { name: /^Appearance/ }).click();
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeVisible();
  await page.locator('main').getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('link', { name: /^Your data/ })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  // Manage and Ken are the new names; Settings is no longer listed under Manage.
  await page.getByRole('link', { name: 'Manage', exact: true }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Manage' })).toBeVisible();
  // (The top bar's own Settings and profile button is the only way there now.)
  await expect(page.locator('main').getByRole('link', { name: /^Settings and profile .+/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Ken', exact: true }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ken' })).toBeVisible();

  // Insights is one page: the charts sit under Safe to spend, with This month as a range.
  await page.goto('/insights/analytics');
  await expect(page).toHaveURL(/\/insights\/overview$/);
  await page.getByRole('radio', { name: 'This month' }).click();
  await expect(page.getByRole('heading', { name: 'Needs, wants and saving' })).toBeVisible();
  await expect(page.getByText('Estimated safe to spend')).toBeHidden();
  await page.getByText('How this is worked out').click();
  await expect(page.getByText('Estimated safe to spend')).toBeVisible();
});
