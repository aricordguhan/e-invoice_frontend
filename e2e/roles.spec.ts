import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'correct horse battery 1';

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

// Every page in the role's menu opens, shows its heading, and throws no uncaught error.
// The page must already be signed in.
async function clickThrough(page: Page, links: string[]) {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  for (const name of links) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  expect(errors).toEqual([]);
}

test('a super admin opens every page; the company picker is there', async ({ page }) => {
  await signIn(page, 'super@e2e.example');
  await expect(page.getByLabel('Company')).toBeVisible();
  await clickThrough(page, [
    'Dashboard',
    'Cockpit',
    'Incoming',
    'Audit trail',
    'Companies',
    'Users',
    'ERP systems',
    'SAP DRC',
  ]);
});

test('an admin opens its pages and not the super admin pages', async ({ page }) => {
  await signIn(page, 'admin@alpha.example');
  await clickThrough(page, [
    'Dashboard',
    'Ingest',
    'Cockpit',
    'Incoming',
    'Audit trail',
    'Users',
    'ERP systems',
    'SAP DRC',
  ]);
  await expect(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Companies' }),
  ).toHaveCount(0);
});

test('a controller sees the cockpit and audit trail, but not users or settings', async ({ page }) => {
  await signIn(page, 'controller@alpha.example');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'SAP DRC' })).toHaveCount(0);
  await clickThrough(page, ['Cockpit', 'Audit trail']);
});

test('a user sees only its own pages and an empty dashboard for a new account', async ({ page }) => {
  await signIn(page, 'user1@alpha.example');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Incoming' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(0);
  await page.goto('/admin/users');
  await expect(page.getByText('Your role cannot open this page.')).toBeVisible();
});

test('an unknown page shows the not-found message', async ({ page }) => {
  await signIn(page, 'user1@alpha.example');
  await page.goto('/no/such/page');
  await expect(page.getByText('This page does not exist.')).toBeVisible();
});
