/**
 * The last items from the brief, in a real browser: one-tap repeats (§7),
 * category notes and goals linked to a category (§16), plans (§35 to §37)
 * and an accountant who reviews a business Space (§29).
 */
import { type Browser, expect, type Page, test } from '@playwright/test';
import { ACCOUNT_URL, enterAsGuest, expectAccessible, INVITE_CODE, LOCAL_URL, openDetails, signUp, TEST_PASSWORD } from './helpers';

test('"Office lunch — Rs. 650?" saves it again for today in one tap, with undo', async ({ page }) => {
  await enterAsGuest(page);
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  const chip = page.getByRole('button', { name: 'Save Office lunch, Rs. 650, for today' });
  await expect(chip).toHaveText('Office lunch — Rs. 650?');
  await chip.click();
  await expect(page.getByText('Office lunch, Rs. 650, saved for today')).toBeVisible();
  const day = await page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  await page.goto(`${LOCAL_URL}/transactions?period=custom&from=${day}&to=${day}`);
  await expect(page.getByRole('button', { name: /Office lunch/ })).toHaveCount(1);
  // Recorded today, so it is not suggested again today.
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await expect(page.getByRole('button', { name: /^Save Office lunch/ })).toHaveCount(0);
});

test('a category note shows when it is chosen, and a goal shows its linked category', async ({ page }) => {
  await enterAsGuest(page);
  await page.goto(`${LOCAL_URL}/more/categories`);
  await page.getByRole('button', { name: 'Edit Travel' }).click();
  await page.getByLabel('Note').fill('Trips away from home, not daily transport');
  await page.getByRole('button', { name: 'Save changes' }).click();

  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  const form = page.getByRole('dialog');
  // Travel is not among the most used in the demo: it is under All categories.
  await form.getByRole('button', { name: /^All categories/ }).click();
  await form.getByRole('button', { name: 'Travel' }).click();
  await expect(form.getByText('Trips away from home, not daily transport')).toBeVisible();
  await form.getByLabel('Amount', { exact: true }).fill('3000');
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form).toBeHidden();

  await page.goto(`${LOCAL_URL}/money/goals`);
  await page.getByRole('button', { name: 'New goal' }).first().click();
  await page.getByLabel('What are you saving for?').fill('Hunza trip');
  await page
    .getByLabel(/^Target/)
    .first()
    .fill('80000');
  await page.getByLabel('Linked category').selectOption({ label: 'Travel' });
  await page.getByRole('button', { name: 'Create goal' }).click();
  await page
    .getByRole('button', { name: /Hunza trip/ })
    .first()
    .click();
  const sheet = page.getByRole('dialog', { name: 'Hunza trip' });
  await expect(sheet.getByRole('link', { name: /Spent on Travel since this goal began/ })).toContainText('Rs. 3,000');
});

test('the Plans page says what each plan adds, and that everything is included here', async ({ page }) => {
  await enterAsGuest(page);
  await page.goto(`${LOCAL_URL}/more/plans`);
  await expect(page.getByRole('heading', { name: 'Plans', level: 1 })).toBeVisible();
  await expect(page.getByText('Everything is included here.')).toBeVisible();
  for (const name of ['Finken Free', 'Finken Plus', 'Finken Business']) await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByText('Download all of your data, at any time')).toBeVisible();
  await expectAccessible(page, 'Plans');
});

async function newPerson(browser: Browser, email: string, name: string, spaceType: RegExp) {
  const context = await browser.newContext({ timezoneId: 'Asia/Karachi', locale: 'en-GB', reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(ACCOUNT_URL);
  await signUp(page, email, name);
  await page.getByLabel('Invite code').fill(INVITE_CODE);
  await page.getByRole('button', { name: 'Join the beta' }).click();
  await page.getByRole('radio', { name: spaceType }).click();
  await page.getByRole('button', { name: 'Start using Finken' }).click();
  await page.getByRole('button', { name: 'No thanks' }).click();
  return { context, page };
}

test('an accountant reviews a business Space and fixes a category, and adds nothing', async ({ browser }) => {
  test.setTimeout(120_000);
  const owner = await newPerson(browser, 'nadia@example.com', 'Nadia', /Business/);
  await owner.page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await owner.page.getByRole('radio', { name: 'Sale or income' }).click();
  await owner.page.getByLabel('Amount', { exact: true }).fill('12000');
  await openDetails(owner.page);
  await owner.page.getByLabel('Description').fill('Logo design');
  // Saved on the server before the owner moves on, as it would be by the time an accountant looks.
  await Promise.all([owner.page.waitForResponse((r) => r.url().endsWith('/api/v1/batch') && r.ok()), owner.page.getByRole('button', { name: 'Save', exact: true }).click()]);

  await owner.page.goto(`${ACCOUNT_URL}/more/spaces`);
  await owner.page.getByRole('button', { name: /^Share / }).click();
  const people = owner.page.getByRole('dialog', { name: /^People in / });
  await people.getByLabel('They will be able to').selectOption('accountant');
  await expect(people.getByText('Cannot add, delete or change amounts.', { exact: false })).toBeVisible();
  await people.getByRole('button', { name: 'Make an invite' }).click();
  const code = (await people.locator('p.font-mono').textContent())?.trim() ?? '';

  const accountant = await newPerson(browser, 'kamran@example.com', 'Kamran', /Personal/);
  await accountant.page.goto(`${ACCOUNT_URL}/more/spaces?join=${code}`);
  await accountant.page.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(accountant.page.getByText(/^You joined .*: you can review it as its accountant$/)).toBeVisible();

  await accountant.page.goto(`${ACCOUNT_URL}/transactions`);
  await expect(accountant.page.getByText(/^You are the accountant for /)).toBeVisible();
  await expect(accountant.page.getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);
  await accountant.page.getByRole('button', { name: /Logo design/ }).click();
  const detail = accountant.page.getByRole('dialog', { name: 'Transaction' });
  await expect(detail.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'Delete transaction' })).toHaveCount(0);
  await detail.getByLabel('Category').selectOption({ label: 'Services' });
  await expect(accountant.page.getByText('Category changed')).toBeVisible();
  await expectAccessible(accountant.page, 'Accountant review');

  // The owner sees the change once it has synced.
  await expect
    .poll(
      async () => {
        await owner.page.goto(`${ACCOUNT_URL}/transactions`);
        return owner.page.getByRole('button', { name: /Logo design/ }).innerText();
      },
      { timeout: 30_000 },
    )
    .toContain('Services');

  await owner.context.close();
  await accountant.context.close();
});

test('the link in an invitation email fills in the code after signing up', async ({ page }) => {
  await page.goto(`${ACCOUNT_URL}/#invite=${INVITE_CODE}`);
  // The code is kept on the device and taken out of the address.
  await expect(page).toHaveURL(`${ACCOUNT_URL}/`);
  await signUp(page, 'invited-by-email@example.com', 'Mehwish');
  await expect(page.getByLabel('Invite code')).toHaveValue(INVITE_CODE);
  await page.getByRole('button', { name: 'Join the beta' }).click();
  await expect(page.getByRole('button', { name: 'Start using Finken' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('finken:invite'))).toBeNull();
});

test('"Email me a code" on the invite screen, and a Space invite sent by email', async ({ page }) => {
  await page.goto(ACCOUNT_URL);
  await signUp(page, 'asks-for-a-code@example.com', 'Rabia');
  await expect(page.getByRole('heading', { name: 'Enter your invite code' })).toBeVisible();
  await expect(page.getByText('We emailed your invite code to asks-for-a-code@example.com')).toBeVisible();
  await page.getByRole('button', { name: 'No email? Email me a code' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Sent. Look for' })).toContainText('asks-for-a-code@example.com');
  await expectAccessible(page, 'Invite code');

  await page.getByLabel('Invite code').fill(INVITE_CODE);
  await page.getByRole('button', { name: 'Join the beta' }).click();
  await page.getByRole('radio', { name: /Family/ }).click();
  await page.getByRole('button', { name: 'Start using Finken' }).click();
  await page.getByRole('button', { name: 'No thanks' }).click();

  await page.goto(`${ACCOUNT_URL}/more/spaces`);
  await page
    .getByRole('button', { name: /^Share / })
    .first()
    .click();
  const people = page.getByRole('dialog', { name: /^People in / });
  await people.getByLabel('Their email (optional)').fill('sister@example.com');
  await people.getByRole('button', { name: 'Email the invite' }).click();
  await expect(people.getByText('Emailed to sister@example.com.')).toBeVisible();
  await expect(people.locator('p.font-mono')).toHaveText(/^SPC-/);
});

test('/login and /signup are real addresses: refreshing stays, Back goes back, signing in moves on', async ({ page }) => {
  await page.goto(`${ACCOUNT_URL}/login`);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.getByRole('button', { name: 'Create an account' }).click();
  await expect(page).toHaveURL(`${ACCOUNT_URL}/signup`);
  await page.goBack();
  await expect(page).toHaveURL(`${ACCOUNT_URL}/login`);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

  // A Space join link opened while signed out is opened again once signed in.
  await page.goto(`${ACCOUNT_URL}/more/spaces?join=SPC-AAAA-BBBB`);
  await page.getByRole('button', { name: 'Get Started' }).click();
  await expect(page).toHaveURL(`${ACCOUNT_URL}/signup`);
  await signUpForm(page, 'real-addresses@example.com', 'Sadia');
  await expect(page.getByRole('heading', { name: 'Enter your invite code' })).toBeVisible();
  await expect(page).toHaveURL(`${ACCOUNT_URL}/more/spaces?join=SPC-AAAA-BBBB`);
  await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(2);
});

async function signUpForm(page: Page, email: string, name: string) {
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(TEST_PASSWORD);
  await page.getByLabel('Type the password again').fill(TEST_PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
}

test('a new account gets three first steps that tick themselves off, and nothing it does not need yet', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await newPerson(browser, 'first-steps@example.com', 'Hina', /Personal/);
  const steps = page.getByRole('region', { name: 'Getting started' });
  await expect(steps).toContainText('0 of 3 done');
  // One Space: nothing to switch between yet.
  await expect(page.getByRole('button', { name: /Switch Space/ })).toHaveCount(0);
  await expectAccessible(page, 'Getting started');

  await steps.getByRole('button', { name: 'Add' }).click();
  await page.getByRole('dialog').getByLabel('Amount', { exact: true }).fill('450');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(steps).toContainText('1 of 3 done');

  await steps.getByRole('link', { name: 'Accounts' }).click();
  await expect(page.getByRole('heading', { name: 'Accounts', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Home' }).first().click();
  await expect(steps).toContainText('2 of 3 done');

  // Sharing a Personal Space offers no accountant: that is for a business's books.
  await page.goto(`${ACCOUNT_URL}/more/spaces`);
  await page.getByRole('button', { name: /^Share / }).click();
  const people = page.getByRole('dialog', { name: /^People in / });
  await expect(people.getByLabel('They will be able to').locator('option')).toHaveText(['Add and change records', 'View only']);
  await people.getByRole('button', { name: 'Close' }).click();

  await page.goto(`${ACCOUNT_URL}/plan/budgets`);
  await page.getByRole('button', { name: 'New budget' }).first().click();
  await page.getByRole('dialog').getByLabel('Amount', { exact: true }).fill('20000');
  await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/v1/batch') && r.ok()), page.getByRole('dialog').getByRole('button', { name: 'Create budget' }).click()]);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto(ACCOUNT_URL);
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Getting started' })).toHaveCount(0);
  await context.close();
});

test('a category made from the Add form is chosen, and accounts and goal entries are changed, not added to', async ({ page }) => {
  await enterAsGuest(page);

  // + New category, on top of the Add form, with what it is for.
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  const form = page.getByRole('dialog', { name: 'Add transaction' });
  await form.getByLabel('Amount', { exact: true }).fill('1200');
  await form.getByRole('button', { name: 'New category' }).click();
  const made = page.getByRole('dialog', { name: 'New category' });
  await made.getByLabel('Name').fill('Pets');
  await made.getByRole('radio', { name: 'Want' }).click();
  await made.getByRole('button', { name: 'Add category' }).click();
  await expect(made).toHaveCount(0);
  await expect(form.getByRole('button', { name: 'Pets' })).toHaveAttribute('aria-pressed', 'true');
  await expect(form.getByLabel('Amount', { exact: true })).toHaveValue('1,200');
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form).toHaveCount(0);

  // What spending was for.
  await page.goto(`${LOCAL_URL}/insights/analytics`);
  await expect(page.getByRole('heading', { name: 'Needs, wants and saving' })).toBeVisible();
  await page.goto(`${LOCAL_URL}/more/categories`);
  await expect(page.getByRole('link', { name: /^Pets/ }).first()).toContainText('Want');

  // An account is corrected by typing what it holds now.
  await page.goto(`${LOCAL_URL}/money`);
  await page.getByRole('button', { name: 'Edit Cash' }).click();
  const account = page.getByRole('dialog', { name: 'Edit account' });
  await account.getByLabel(/^Balance today/).fill('5000');
  await account.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('link', { name: /Cash/ }).first()).toContainText('Rs. 5,000');

  // A goal entry is changed in place.
  await page.goto(`${LOCAL_URL}/plan/goals`);
  await page
    .getByRole('button', { name: /Emergency Fund/ })
    .first()
    .click();
  const goal = page.getByRole('dialog', { name: 'Emergency Fund' });
  const entries = goal.getByRole('listitem');
  const count = await entries.count();
  await goal.getByRole('button', { name: 'Change this entry' }).first().click();
  await goal.getByLabel(/^Amount/).fill('1');
  await goal.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Entry changed')).toBeVisible();
  // The entry itself changed; no new one was added.
  await expect(entries.first()).toContainText('+Rs. 1');
  await expect(entries.first()).not.toContainText('+Rs. 1,');
  await expect(entries).toHaveCount(count);
});
