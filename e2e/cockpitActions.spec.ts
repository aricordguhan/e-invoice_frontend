import { expect, test, type Page } from '@playwright/test';

// Cockpit actions: bulk revalidate and discard, CSV export, check status (SUBMITTED only) and cancel (refused for the UAE).
const PASSWORD = 'correct horse battery 1';
const stamp = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@alpha.example');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

// Imports one invoice per number from the API's own CSV template (with a buyer endpoint, so it can be sent).
async function importInvoices(page: Page, numbers: string[]) {
  const res = await page.request.get('/api/v1/ingest/templates/csv');
  const [header, example] = (await res.text()).trim().split('\n') as [string, string];
  const columns = header.split(',');
  const rows = numbers.map((number) => {
    const cells = example.split(',');
    cells[columns.indexOf('docNumber')] = number;
    cells[columns.indexOf('buyerEndpointId')] = '0235:1000000011';
    return cells.join(',');
  });
  await page.goto('/ingest');
  await page
    .locator('#file')
    .setInputFiles({
      name: 'actions.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(`${header}\n${rows.join('\n')}\n`),
    });
  await page.getByRole('button', { name: 'Check file' }).click();
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByRole('heading', { name: 'Imported' })).toBeVisible();
}

async function openDocument(page: Page, number: string) {
  await page.goto('/documents');
  await page.getByRole('cell', { name: number }).click();
  await expect(page.getByRole('heading', { name: `Invoice ${number}` })).toBeVisible();
}

test('bulk revalidate and bulk discard run on every selected document', async ({ page }) => {
  await signIn(page);
  const prefix = `BULK-${stamp()}`;
  const numbers = [`${prefix}-A`, `${prefix}-B`];
  await importInvoices(page, numbers);

  await page.goto('/documents');
  await page.getByRole('textbox', { name: 'Search' }).fill(prefix);
  for (const number of numbers) await expect(page.getByRole('cell', { name: number })).toBeVisible();
  for (const number of numbers) await page.getByRole('checkbox', { name: `Select ${number}` }).check();

  const toolbar = page.getByRole('toolbar', { name: 'Bulk actions' });
  await expect(toolbar).toContainText('2 selected');
  await toolbar.getByRole('button', { name: 'Revalidate' }).click();
  await expect(page.getByText('Revalidate: 2 done.')).toBeVisible();

  for (const number of numbers) await page.getByRole('checkbox', { name: `Select ${number}` }).check();
  await toolbar.getByRole('button', { name: 'Discard' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('duplicate upload');
  await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByText('Discard: 2 done.')).toBeVisible();
  await expect(page.getByTestId('status-badge').filter({ hasText: /^discarded$/i })).toHaveCount(2);
});

test('export CSV follows the filters and returns the documents as a CSV file', async ({ page }) => {
  await signIn(page);
  const number = `EXP-${stamp()}`;
  await importInvoices(page, [number]);

  await page.goto('/documents');
  await page.getByRole('textbox', { name: 'Search' }).fill(number);
  await expect(page.getByRole('cell', { name: number })).toBeVisible();
  const href = await page.getByRole('link', { name: 'Export CSV' }).getAttribute('href');
  expect(href).toMatch(/\/api\/v1\/documents\/export\.csv\?.*q=/);

  const res = await page.request.get(href!);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/csv');
  const text = await res.text();
  expect(text.split('\r\n')[0]).toBe(
    'Number,Type,Status,Issue date,Currency,Buyer,Payable,Source,FTA verdict,Issues',
  );
  expect(text).toContain(number);
});

test('check status is offered only for a submitted document, and says SAP DRC is not polled', async ({
  page,
}) => {
  await signIn(page);
  const number = `CHK-${stamp()}`;
  await importInvoices(page, [number]);
  await openDocument(page, number);

  await expect(page.getByTestId('status-badge').filter({ hasText: /^ready$/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check status' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByTestId('status-badge').filter({ hasText: /^submitted$/i })).toBeVisible({
    timeout: 20000,
  });
  await page.getByRole('button', { name: 'Check status' }).click();
  await expect(page.getByText(/does not poll/)).toBeVisible();
});

test('cancel at authority shows the credit-note message and changes nothing', async ({ page }) => {
  await signIn(page);
  const number = `CAN-${stamp()}`;
  await importInvoices(page, [number]);
  await openDocument(page, number);

  await page.getByRole('button', { name: 'Cancel at authority' }).click();
  await expect(page.getByText(/issue a credit note instead/)).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('status-badge').filter({ hasText: /^ready$/i })).toBeVisible();
});
