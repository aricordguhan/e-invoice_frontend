import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'correct horse battery 1';

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

// A CSV file from the API's own template, with one unique invoice number.
async function templateCsv(page: Page, docNumber: string, quantityOverride?: string): Promise<string> {
  const res = await page.request.get('/api/v1/ingest/templates/csv');
  if (!res.ok()) throw new Error(`template HTTP ${res.status()}: ${(await res.text()).slice(0, 200)}`);
  const [header, example] = (await res.text()).trim().split('\n') as [string, string];
  const cells = example.split(',');
  const columns = header.split(',');
  cells[columns.indexOf('docNumber')] = docNumber;
  if (quantityOverride !== undefined) cells[columns.indexOf('quantity')] = quantityOverride;
  return `${header}\n${cells.join(',')}\n`;
}

test('a wrong password gets one generic message', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@alpha.example');
  await page.getByLabel('Password').fill('not the password at all');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('The email or password is incorrect.');
});

test('an admin signs in, the menu follows the role, and the theme toggle switches to dark', async ({
  page,
}) => {
  await signIn(page, 'admin@alpha.example');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Users' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Companies' })).toHaveCount(0);
  await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('a user uploads a CSV, checks it, imports it, and finds it in the cockpit', async ({ page }) => {
  await signIn(page, 'user1@alpha.example');
  const number = `E2E-${Date.now()}`;
  await page.goto('/ingest');
  await page.locator('#file').setInputFiles({
    name: 'invoices.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(await templateCsv(page, number)),
  });
  await page.getByRole('button', { name: 'Check file' }).click();
  await expect(page.getByText('Will fail checks')).toBeVisible();
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByRole('heading', { name: 'Imported' })).toBeVisible();
  await page.goto('/documents');
  await expect(page.getByRole('cell', { name: number })).toBeVisible();
});

test('a wrong value names the row and column, and nothing can be imported', async ({ page }) => {
  await signIn(page, 'user1@alpha.example');
  await page.goto('/ingest');
  await page.locator('#file').setInputFiles({
    name: 'bad.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(await templateCsv(page, `BAD-${Date.now()}`, 'ten')),
  });
  await page.getByRole('button', { name: 'Check file' }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'The file has errors' });
  await expect(alert).toBeVisible();
  // Grouped by row: a summary, then "Row 2" with the column and the message.
  await expect(alert.getByText('1 row has errors.')).toBeVisible();
  await expect(alert.getByText('Row 2', { exact: true })).toBeVisible();
  await expect(alert.getByText('quantity must be a number.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import' })).toBeDisabled();
});

test('a user sees only its own uploads; the controller of the same company sees them too', async ({
  page,
  browser,
}) => {
  const number = `OWN-${Date.now()}`;
  await signIn(page, 'user1@alpha.example');
  await page.goto('/ingest');
  await page.locator('#file').setInputFiles({
    name: 'own.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(await templateCsv(page, number)),
  });
  await page.getByRole('button', { name: 'Check file' }).click();
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByRole('heading', { name: 'Imported' })).toBeVisible();

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, 'user2@alpha.example');
  await otherPage.goto('/documents');
  await expect(otherPage.getByText('No documents match these filters.')).toBeVisible();
  await expect(otherPage.getByRole('cell', { name: number })).toHaveCount(0);

  const controller = await browser.newContext();
  const controllerPage = await controller.newPage();
  await signIn(controllerPage, 'controller@alpha.example');
  await controllerPage.goto('/documents');
  await expect(controllerPage.getByRole('cell', { name: number })).toBeVisible();
  await other.close();
  await controller.close();
});
