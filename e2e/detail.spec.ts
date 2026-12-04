import { expect, test, type Page } from '@playwright/test';

// The Cockpit detail page: eDocument ID, Revalidate, the attachments of a sent invoice, and the printable invoice.
const PASSWORD = 'correct horse battery 1';
const PUSH_TOKEN = 'e2e-only-push-token-that-is-long-enough-0123456789';
const stamp = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

// Imports one invoice from the API's own CSV template, and opens it in the Cockpit.
async function importOneInvoice(page: Page, number: string) {
  const res = await page.request.get('/api/v1/ingest/templates/csv');
  const [header, example] = (await res.text()).trim().split('\n') as [string, string];
  const columns = header.split(',');
  const cells = example.split(',');
  cells[columns.indexOf('docNumber')] = number;
  // Sending needs the buyer's endpoint ID (0235:<TIN>); the template example leaves it out.
  cells[columns.indexOf('buyerEndpointId')] = '0235:1000000011';
  await page.goto('/ingest');
  await page
    .locator('#file')
    .setInputFiles({
      name: 'detail.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(`${header}\n${cells.join(',')}\n`),
    });
  await page.getByRole('button', { name: 'Check file' }).click();
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByRole('heading', { name: 'Imported' })).toBeVisible();
  await page.goto('/documents');
  await page.getByRole('cell', { name: number }).click();
  await expect(page.getByRole('heading', { name: `Invoice ${number}` })).toBeVisible();
}

test('a ready invoice shows its eDocument ID, can be revalidated, and links to the printable invoice', async ({
  page,
}) => {
  await signIn(page, 'admin@alpha.example');
  const number = `DET-${stamp()}`;
  await importOneInvoice(page, number);

  await expect(page.getByText(/EDOC-AE-[A-HJ-NP-Z2-9]{8}/)).toBeVisible();
  await page.getByRole('button', { name: 'Revalidate' }).click();
  await expect(page.getByText('Revalidated.')).toBeVisible();

  await page.getByRole('tab', { name: 'Attachments' }).click();
  const printable = page.getByRole('link', { name: 'Invoice (HTML, printable)' });
  await expect(printable).toHaveAttribute('href', /\/api\/v1\/documents\/[0-9a-f]+\/printable/);
});

test('an accepted invoice cannot be revalidated, and its FTA message is listed with View and Download', async ({
  page,
}) => {
  await signIn(page, 'admin@alpha.example');
  const number = `DETM-${stamp()}`;
  await importOneInvoice(page, number);
  await expect(page.getByTestId('status-badge').filter({ hasText: /^ready$/i })).toBeVisible();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByTestId('status-badge').filter({ hasText: /^submitted$/i })).toBeVisible({
    timeout: 20000,
  });

  // SAP DRC sends the FTA's acceptance for this invoice number.
  const mls = `<?xml version="1.0" encoding="UTF-8"?>
<ApplicationResponse xmlns="urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2">
<cbc:ID>MLS-DET-${number}</cbc:ID>
<cac:SenderParty><cbc:EndpointID schemeID="0242">000773</cbc:EndpointID></cac:SenderParty>
<cac:DocumentResponse><cac:Response><cbc:ResponseCode>AP</cbc:ResponseCode><cbc:Description>Accepted by the FTA</cbc:Description></cac:Response>
<cac:DocumentReference><cbc:ID>TDD-DET-1</cbc:ID></cac:DocumentReference></cac:DocumentResponse>
</ApplicationResponse>`;
  const body = `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><ns0:DcpPushService xmlns:ns0="urn:sap-com:document:sap:soap:functions:mc-style"><Action>CREATE</Action><AltPartnerId>0235:1000000001</AltPartnerId><Country>AE</Country><Document><DocumentId>${number}</DocumentId><DocumentType>MessageLevelResponse</DocumentType><DocumentName>${number}</DocumentName><ContentType>application/xml</ContentType><Content>${Buffer.from(mls).toString('base64')}</Content></Document><OrganizationId>0242:000773</OrganizationId><ReceiverId>0235:1000000001</ReceiverId></ns0:DcpPushService></soap:Body></soap:Envelope>`;
  const push = await page.request.post(`/api/v1/drc/push/${PUSH_TOKEN}`, {
    headers: { 'Content-Type': 'text/xml', systemid: 'EDOCAPP' },
    data: body,
  });
  expect(push.status()).toBe(200);

  await page.reload();
  await expect(page.getByTestId('status-badge').filter({ hasText: /^accepted$/i })).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByRole('button', { name: 'Revalidate' })).toBeDisabled();

  await page.getByRole('tab', { name: 'Attachments' }).click();
  const row = page.getByRole('row').filter({ hasText: 'FTA MLS' });
  await expect(row).toBeVisible();
  await expect(row.getByRole('link', { name: 'View' })).toHaveAttribute(
    'href',
    /\/pushes\/[0-9a-f]+\/content$/,
  );
  await expect(row.getByRole('link', { name: 'Download' })).toHaveAttribute('href', /download=1/);
});
