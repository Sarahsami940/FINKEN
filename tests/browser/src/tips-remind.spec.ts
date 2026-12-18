/**
 * Reminding someone who owes you (brief §21), and "Did you know?" tips
 * (brief §22 and §32), in a real browser on the demo.
 */
import { expect, test } from '@playwright/test';
import { enterAsGuest, expectAccessible, LOCAL_URL } from './helpers';

test('remind someone who owes you on WhatsApp, with the message written for you', async ({ page, context }) => {
  // WhatsApp is never really opened: the test only checks the address Finken opens.
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
  await enterAsGuest(page);
  await page.goto(`${LOCAL_URL}/money/people`);
  await page.getByRole('link', { name: /Ahmed/ }).first().click();
  await page.getByRole('button', { name: 'Remind Ahmed' }).click();

  const dialog = page.getByRole('dialog', { name: /^Remind Ahmed/ });
  await expect(dialog.getByText(/^Ahmed Raza owes you Rs\. [\d,]+\.$/)).toBeVisible();
  const message = dialog.getByLabel('Message');
  await expect(message).toHaveValue(/^Hi Ahmed,\n\nJust a friendly reminder about the Rs\. [\d,]+ for Loan to Ahmed/);
  await expectAccessible(page, 'Remind someone');

  // A text needs their number; WhatsApp does not.
  await expect(dialog.getByRole('button', { name: 'Send a text' })).toBeDisabled();
  await dialog.getByLabel('Their phone number').fill('12');
  await expect(dialog.getByText('That does not look like a phone number.', { exact: false })).toBeVisible();
  await dialog.getByLabel('Their phone number').fill('0300 1234567');
  await expect(dialog.getByRole('button', { name: 'Send a text' })).toBeEnabled();

  const popup = page.waitForEvent('popup');
  await dialog.getByRole('button', { name: 'Open WhatsApp' }).click();
  const whatsapp = await popup;
  await whatsapp.waitForURL(/^https:\/\/wa\.me\//);
  expect(whatsapp.url()).toMatch(/^https:\/\/wa\.me\/923001234567\?text=Hi%20Ahmed%2C%0A%0AJust%20a%20friendly/);
  await whatsapp.close();
  await expect(page.getByText('WhatsApp opened with your message. Press send there.')).toBeVisible();
  // The number is kept for next time.
  await expect(page.getByRole('link', { name: '0300 1234567' })).toBeVisible();
});

test('"Remind" from Insights opens the reminder', async ({ page }) => {
  await enterAsGuest(page);
  await page.goto(`${LOCAL_URL}/insights`);
  await page
    .getByRole('button', { name: /^Finken noticed/ })
    .first()
    .click();
  const remind = page
    .getByRole('dialog', { name: 'Finken noticed' })
    .getByRole('link', { name: /^Remind / })
    .first();
  const name = (await remind.innerText()).replace(/^Remind /, '').trim();
  await remind.click();
  await expect(page.getByRole('dialog', { name: `Remind ${name}` })).toBeVisible();
});

test('"Did you know?" tips show where they help, once', async ({ page }) => {
  await enterAsGuest(page);

  // On Activity, by the search box: questions can be asked of Finken.
  await page.goto('/transactions');
  await expect(page.getByRole('complementary', { name: 'Did you know?' })).toContainText('You can ask Finken questions about your money');
  await page.getByRole('button', { name: 'Got it, hide this tip' }).click();
  await expect(page.getByRole('complementary', { name: 'Did you know?' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: /^(Transactions|Activity)$/ })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Did you know?' })).toHaveCount(0);

  // After a first expense in a category without a budget: a budget can be set for it.
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Amount', { exact: true }).fill('1200');
  await form.getByRole('button', { name: 'Bills' }).click();
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Expense saved. Did you know? You can set a budget for Bills.')).toBeVisible();
  await page.getByRole('button', { name: 'Set a budget' }).click();

  // The new budget opens for that category, with its own tip.
  const budget = page.getByRole('dialog', { name: 'New budget' });
  await expect(budget).toBeVisible();
  await expect(budget.getByLabel('What it covers').locator('option:checked')).toHaveText('Bills');
  await expect(budget.getByText('A budget works best when you look at your spending during the month', { exact: false })).toBeVisible();
});
