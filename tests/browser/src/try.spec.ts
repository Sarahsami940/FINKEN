/**
 * Trying Finken before signing up, with accounts (brief §31): the demo runs
 * in this browser only, then "Create your Finken account" leads to the real
 * sign-up, and what was added in the demo can come into the new account.
 */
import { expect, test } from '@playwright/test';
import { ACCOUNT_URL, INVITE_CODE, TEST_PASSWORD } from './helpers';

test('try the demo first, then create an account and bring what was added', async ({ page }) => {
  test.setTimeout(120_000);
  const serverCalls: string[] = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname.startsWith('/api/')) serverCalls.push(req.url());
  });

  await page.goto(ACCOUNT_URL);
  await page.getByRole('button', { name: 'Try Finken' }).click();
  await expect(page.getByRole('heading', { name: 'What would you like to manage?' })).toBeVisible();
  await page.getByRole('button', { name: 'Open the demo' }).click();
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ })).toBeVisible();
  await expect(page.getByText('You are trying Finken with sample data.')).toBeVisible();

  // Something of their own, in the demo.
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await page.getByRole('button', { name: /^Expense/ }).click();
  await page.getByLabel('Amount', { exact: true }).fill('999');
  await page.getByLabel('Description').fill('Trial coffee');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await expect(page.getByText('You are trying Finken with sample data.')).toBeVisible();

  // Nothing about the demo went to the server.
  expect(serverCalls).toEqual([]);

  // "Create your Finken account" opens the real sign-up.
  await page.getByRole('button', { name: 'Create your Finken account' }).click();
  await expect(page.getByRole('heading', { name: 'Create your Finken account' })).toBeVisible();
  await page.getByLabel('Your name').fill('Rida');
  await page.getByLabel('Email').fill('rida@example.com');
  await page.getByLabel('Password', { exact: true }).fill(TEST_PASSWORD);
  await page.getByLabel('Type the password again').fill(TEST_PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Invite code').fill(INVITE_CODE);
  await page.getByRole('button', { name: 'Join the beta' }).click();

  // Finken offers to bring the demo in; sample data is only brought if chosen.
  await expect(page.getByRole('heading', { name: 'Bring your data into your account' })).toBeVisible();
  const personal = page.getByRole('checkbox', { name: /Personal/ });
  await expect(personal).not.toBeChecked();
  await personal.check();
  await page.getByRole('button', { name: /^Move 1 Space into rida@example\.com/ }).click();
  await expect(page.getByText(/^Moved \d+ transactions? and checked/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Continue to Finken' }).click();

  // In the account now, with the entry made while trying.
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening), Rida/ })).toBeVisible();
  await page.goto(`${ACCOUNT_URL}/transactions`);
  await expect(page.getByText('Trial coffee')).toBeVisible();
  await expect(page.getByText('You are trying Finken with sample data.')).toHaveCount(0);
});

test('leaving the demo goes back to Finken with accounts', async ({ page }) => {
  await page.goto(ACCOUNT_URL);
  await page.getByRole('button', { name: 'Try Finken' }).click();
  await page.getByRole('button', { name: 'Open the demo' }).click();
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ })).toBeVisible();
  await page.goto(`${ACCOUNT_URL}/more/settings`);
  await page.getByRole('button', { name: 'Leave the demo' }).click();
  await expect(page.getByRole('button', { name: 'Get Started' })).toBeVisible();
  // Log in from here is the account's log-in, with a password.
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
});
