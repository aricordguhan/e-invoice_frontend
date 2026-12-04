import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'correct horse battery 1';

// Every sidebar item and the heading its page shows.
const PAGES: [string, string][] = [
  ['Dashboard', 'Dashboard'],
  ['Ingest', 'Ingest'],
  ['Cockpit', 'Cockpit'],
  ['Incoming', 'Incoming invoices'],
  ['Audit trail', 'Audit trail'],
  ['Companies', 'Companies'],
  ['Users', 'Users'],
  ['ERP systems', 'ERP systems'],
  ['SAP DRC', 'SAP DRC'],
];

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

test('the super admin opens every sidebar page and each heading shows', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await signIn(page, 'super@e2e.example');
  for (const [link, heading] of PAGES) {
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: link, exact: true })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  expect(errors).toEqual([]);
});
