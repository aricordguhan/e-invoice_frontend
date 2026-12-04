import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'correct horse battery 1';

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

test('a list shows a loading spinner while the API answers, then the page', async ({ page }) => {
  await signIn(page, 'loader@alpha.example');
  // Hold the cockpit list for 1.5 s so the loading state can be seen.
  await page.route(/\/api\/v1\/documents(\?|$)/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto('/documents');
  await expect(page.getByRole('status', { name: 'Loading' })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Loading' })).toBeHidden({ timeout: 10_000 });
  await expect(page.getByRole('heading', { name: 'Cockpit' })).toBeVisible();
});

test('a failed load says so and Retry loads the page again', async ({ page }) => {
  await signIn(page, 'loader@alpha.example');
  let failing = true;
  await page.route(/\/api\/v1\/audit(\?|$)/, (route) =>
    failing
      ? route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { code: 'internal_error', message: 'Something went wrong. Please try again.' },
          }),
        })
      : route.continue(),
  );
  await page.goto('/audit');
  await expect(page.getByRole('alert')).toContainText('could not be loaded');
  failing = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Audit trail' })).toBeVisible();
});

test('a button shows a spinner and is disabled while its upload runs', async ({ page }) => {
  await signIn(page, 'loader@alpha.example');
  await page.route(/\/api\/v1\/ingest\/preview/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto('/ingest');
  const csv = await (await page.request.get('/api/v1/ingest/templates/csv')).text();
  await page
    .locator('#file')
    .setInputFiles({ name: 'loader.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  const check = page.getByRole('button', { name: 'Check file' });
  await check.click();
  await expect(page.getByRole('status', { name: 'Working' })).toBeVisible();
  await expect(check).toBeDisabled();
  await expect(page.getByText('Will fail checks')).toBeVisible({ timeout: 10_000 });
});
