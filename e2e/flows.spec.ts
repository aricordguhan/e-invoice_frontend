import { expect, test, type Page } from '@playwright/test';
import ExcelJS from 'exceljs';

const PASSWORD = 'correct horse battery 1';
// The same test-only push token the e2e server is started with (see backend/src/scripts/e2eServer.ts).
const PUSH_TOKEN = 'e2e-only-push-token-that-is-long-enough-0123456789';
const stamp = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
}

// The header row and one example line of the CSV template, from the API.
async function template(page: Page): Promise<{ header: string[]; example: string[] }> {
  const res = await page.request.get('/api/v1/ingest/templates/csv');
  const [header, example] = (await res.text()).trim().split('\n') as [string, string];
  return { header: header.split(','), example: example.split(',') };
}

function csvWith(header: string[], example: string[], changes: Record<string, string>): string {
  const cells = [...example];
  for (const [column, value] of Object.entries(changes)) cells[header.indexOf(column)] = value;
  return `${header.join(',')}\n${cells.join(',')}\n`;
}

test('a super admin creates a company and its first admin, and the new admin signs in', async ({ page }) => {
  const id = stamp();
  const adminEmail = `admin.${id}@gamma.example`;
  await signIn(page, 'super@e2e.example');
  await page.goto('/admin/companies');
  await page.getByRole('button', { name: 'New company' }).click();
  await page.getByLabel('Company name').fill(`Gamma ${id} LLC`);
  await page.getByLabel('TRN', { exact: true }).fill('100000000000003');
  await page.getByLabel('Peppol participant ID').fill('0235:1000000003');
  await page.getByLabel('Admin full name').fill('Gamma Admin');
  await page.getByLabel('Admin email').fill(adminEmail);
  await page.getByLabel('Temporary password').fill(PASSWORD);
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('cell', { name: `Gamma ${id} LLC` })).toBeVisible();
  await signOut(page);
  await signIn(page, adminEmail);
});

test('an admin creates a controller and a user of its company', async ({ page }) => {
  const id = stamp();
  await signIn(page, 'admin@alpha.example');
  await page.goto('/admin/users');
  for (const role of ['controller', 'user']) {
    await page.getByRole('button', { name: 'New user' }).click();
    await page.getByLabel('Role').selectOption(role);
    await page.getByLabel('Full name').fill(`New ${role} ${id}`);
    await page.getByLabel('Email').fill(`${role}.${id}@alpha.example`);
    await page.getByLabel('Temporary password').fill(PASSWORD);
    await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('cell', { name: `New ${role} ${id}` })).toBeVisible();
  }
});

test('a super admin on "All companies" picks the company inside the New user form', async ({ page }) => {
  const id = stamp();
  await signIn(page, 'super@e2e.example');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'New user' }).click();
  const dialog = page.getByRole('dialog');
  // No company is picked in the top bar, so the form asks for one (required).
  await expect(dialog.getByLabel('Company')).toBeVisible();
  await dialog.getByLabel('Company').selectOption({ label: 'Alpha Trading LLC' });
  await dialog.getByLabel('Full name').fill(`Picked ${id}`);
  await dialog.getByLabel('Email').fill(`picked.${id}@alpha.example`);
  await dialog.getByLabel('Temporary password').fill(PASSWORD);
  await dialog.getByLabel('Role').selectOption('controller');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('cell', { name: `Picked ${id}` })).toBeVisible();
});

test('an Excel file with a wrong value is refused; the corrected file imports', async ({ page }) => {
  await signIn(page, 'excel@alpha.example');
  const { header, example } = await template(page);
  const toBuffer = async (changes: Record<string, string>) => {
    const cells = [...example];
    for (const [column, value] of Object.entries(changes)) cells[header.indexOf(column)] = value;
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('Invoices');
    sheet.addRow(header);
    sheet.addRow(cells);
    return Buffer.from(await book.xlsx.writeBuffer());
  };
  await page.goto('/ingest');
  const bad = await toBuffer({ docNumber: `XL-${stamp()}`, quantity: 'ten' });
  await page.locator('#file').setInputFiles({
    name: 'invoices.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: bad,
  });
  await page.getByRole('button', { name: 'Check file' }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'The file has errors' });
  await expect(alert).toBeVisible();
  // Grouped by row: the summary, then "Row 2" with the column and the message.
  await expect(alert.getByText('1 row has errors.')).toBeVisible();
  await expect(alert.getByText('Row 2', { exact: true })).toBeVisible();
  await expect(alert.getByText('quantity must be a number.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import' })).toBeDisabled();

  await page.getByRole('button', { name: 'Back' }).click();
  await page.locator('#file').setInputFiles({
    name: 'invoices.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await toBuffer({ docNumber: `XL-${stamp()}` }),
  });
  await page.getByRole('button', { name: 'Check file' }).click();
  await expect(page.getByRole('button', { name: 'Import' })).toBeEnabled();
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByRole('heading', { name: 'Imported' })).toBeVisible();
});

test('a document is fixed with one click, submitted, sent to the DRC mock, and accepted by an FTA push', async ({
  page,
}) => {
  await signIn(page, 'fixer@alpha.example');
  const { header, example } = await template(page);
  const number = `FIX-${stamp()}`;
  // The seller TRN has spaces: the rules flag it and offer the one-click fix.
  const csv = csvWith(header, example, {
    docNumber: number,
    sellerTrn: '100 000 000 000 001',
    buyerEndpointId: '0235:1000000011',
  });
  await page.goto('/ingest');
  await page
    .locator('#file')
    .setInputFiles({ name: 'fix.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: 'Check file' }).click();
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByRole('heading', { name: 'Imported' })).toBeVisible();

  await page.goto('/documents');
  await page.getByRole('cell', { name: number }).click();
  await expect(page.getByRole('heading', { name: `Invoice ${number}` })).toBeVisible();
  await page.getByRole('tab', { name: /Validation/ }).click();
  await page.getByRole('button', { name: /Remove spaces and dashes/ }).click();
  await expect(page.getByTestId('status-badge').filter({ hasText: /^ready$/i })).toBeVisible();

  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('status-badge').filter({ hasText: /^submitted$/i })).toBeVisible({
    timeout: 20000,
  });

  // SAP DRC answers with a Message Level Response from the FTA: accepted (AP) for this invoice number.
  const mls = `<?xml version="1.0" encoding="UTF-8"?>
<ApplicationResponse xmlns="urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2">
<cbc:ID>MLS-E2E-${number}</cbc:ID>
<cac:SenderParty><cbc:EndpointID schemeID="0242">000773</cbc:EndpointID></cac:SenderParty>
<cac:DocumentResponse><cac:Response><cbc:ResponseCode>AP</cbc:ResponseCode><cbc:Description>Accepted by the FTA</cbc:Description></cac:Response>
<cac:DocumentReference><cbc:ID>TDD-E2E-1</cbc:ID></cac:DocumentReference></cac:DocumentResponse>
</ApplicationResponse>`;
  const body = `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><ns0:DcpPushService xmlns:ns0="urn:sap-com:document:sap:soap:functions:mc-style"><Action>CREATE</Action><AltPartnerId>0235:1000000001</AltPartnerId><Country>AE</Country><Document><DocumentId>${number}</DocumentId><DocumentType>MessageLevelResponse</DocumentType><DocumentName>${number}</DocumentName><ContentType>application/xml</ContentType><Content>${Buffer.from(mls).toString('base64')}</Content></Document><OrganizationId>0242:000773</OrganizationId><ReceiverId>0235:1000000001</ReceiverId></ns0:DcpPushService></soap:Body></soap:Envelope>`;
  const push = await page.request.post(`/api/v1/drc/push/${PUSH_TOKEN}`, {
    headers: { 'Content-Type': 'text/xml', systemid: 'EDOCAPP' },
    data: body,
  });
  expect(push.status()).toBe(200);
  expect(await push.text()).toContain('<Status>SUCCESS</Status>');

  await expect(page.getByTestId('status-badge').filter({ hasText: /^accepted$/i })).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByText('This document cannot be changed')).toBeVisible();
});

test('a user with a temporary password is sent to change it first, then reaches the dashboard', async ({
  page,
}) => {
  const id = stamp();
  const email = `temp.${id}@alpha.example`;
  const temporary = 'temporary first 1';
  const chosen = `chosen ${id} password`;
  await signIn(page, 'admin@alpha.example');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'New user' }).click();
  await page.getByLabel('Full name').fill(`Temp User ${id}`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Temporary password').fill(temporary);
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('cell', { name: `Temp User ${id}` })).toBeVisible();
  await signOut(page);

  await signIn(page, email, temporary);
  await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible();
  await page.getByLabel('Current password').fill(temporary);
  await page.getByLabel('New password', { exact: true }).fill(chosen);
  await page.getByLabel('Repeat new password').fill(chosen);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});
