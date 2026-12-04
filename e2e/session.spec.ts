import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'correct horse battery 1';
const EXPIRED = 'Your session has expired, please sign in again.';

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

async function signInFromPrompt(page: Page, email: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('an expired session on a page shows the sign-in message, and sign-in returns to the same page', async ({
  page,
}) => {
  await signIn(page, 'admin@alpha.example');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Cockpit' }).click();
  await expect(page).toHaveURL(/\/documents$/);

  // The session ends: the cookies are gone. A reload is a fresh start, and it must find no session.
  await page.context().clearCookies();
  await page.reload();

  await expect(page).toHaveURL(/\/login\?returnTo=%2Fdocuments&expired=1$/);
  await expect(page.getByText(EXPIRED)).toBeVisible();

  await signInFromPrompt(page, 'admin@alpha.example');
  await expect(page).toHaveURL(/\/documents$/);
  await expect(nav).toBeVisible();
});

test('a visitor with no session who opens a deep link is sent to sign-in, then back to that page', async ({
  page,
}) => {
  await page.goto('/audit');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Faudit&expired=1$/);
  await expect(page.getByText(EXPIRED)).toBeVisible();

  await signInFromPrompt(page, 'user1@alpha.example');
  await expect(page).toHaveURL(/\/audit$/);
});

test('an unknown address with no session asks for sign-in; it is not a 404 page', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fno-such-page&expired=1$/);
});

test('signing out in one tab signs out every other tab of the browser', async ({ page }) => {
  await signIn(page, 'controller@alpha.example');
  const other = await page.context().newPage();
  await other.goto('/documents');
  await expect(other.getByRole('navigation', { name: 'Main' })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();

  await expect(other).toHaveURL(/\/login$/);
  await expect(other.getByText(EXPIRED)).toHaveCount(0);
});

test('a return address to another site is ignored: sign-in lands on the home page', async ({ page }) => {
  await page.goto('/login?returnTo=https%3A%2F%2Fevil.example%2F');
  await signInFromPrompt(page, 'admin@beta.example');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  const base = new URL(test.info().project.use.baseURL ?? 'http://localhost:5173');
  const landed = new URL(page.url());
  expect(landed.origin).toBe(base.origin);
  expect(landed.pathname).toBe('/');
});

test('the access token is renewed before it expires, without the user doing anything', async ({ page }) => {
  await page.clock.install();
  await signIn(page, 'user2@alpha.example');

  const renewed = page.waitForResponse(
    (response) => response.url().includes('/api/auth/refresh') && response.request().method() === 'POST',
  );
  // 14 minutes pass on the page's clock; the access token is 15 minutes, the renewal is due at 13.
  await page.clock.runFor('14:00');
  const response = await renewed;
  expect(response.status()).toBe(200);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
});
