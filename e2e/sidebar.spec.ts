import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'correct horse battery 1';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@alpha.example');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  // The header is there at every width (the menu itself is a drawer on a phone).
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

const sidebar = (page: Page) => page.locator('#app-sidebar');
const toggle = (page: Page) => page.getByRole('button', { name: /Collapse menu|Expand menu/ });

test('the sidebar collapses to icons and expands again, and the choice survives a reload', async ({
  page,
}) => {
  await signIn(page);
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  const expanded = await sidebar(page).boundingBox();
  expect(expanded?.width).toBeGreaterThan(200);

  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: 'Expand menu' })).toBeVisible();
  await expect.poll(async () => (await sidebar(page).boundingBox())?.width ?? 0).toBeLessThan(100);

  await page.reload();
  // Read at first render: the collapsed state is there straight after the reload, with no expanded flash.
  await expect(page.getByRole('button', { name: 'Expand menu' })).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(async () => (await sidebar(page).boundingBox())?.width ?? 0).toBeLessThan(100);

  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
});

test('collapsed links keep their names, show a tooltip on hover, and the current page stays highlighted', async ({
  page,
}) => {
  await signIn(page);
  await toggle(page).click();
  const cockpit = page.getByRole('link', { name: 'Cockpit' });
  await expect(cockpit).toBeVisible();
  await cockpit.hover();
  await expect(page.locator('[role="tooltip"]', { hasText: 'Cockpit' })).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
});

test('the toggle works from the keyboard, and a link gets its tooltip on keyboard focus', async ({
  page,
}) => {
  await signIn(page);
  await toggle(page).focus();
  await page.keyboard.press('Enter');
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Space');
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');

  await toggle(page).click();
  await page.getByRole('link', { name: 'Ingest', exact: true }).focus();
  await expect(page.locator('[role="tooltip"]', { hasText: 'Ingest' })).toBeVisible();
});

test('on a phone the menu is a drawer from the top bar; Escape closes it and a link closes it too', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await expect(sidebar(page)).toBeHidden();
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#mobile-menu')).toHaveCount(0);

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.locator('#mobile-menu').getByRole('link', { name: 'Ingest', exact: true }).click();
  await expect(page).toHaveURL(/\/ingest$/);
  await expect(page.locator('#mobile-menu')).toHaveCount(0);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the toggle still works and the width changes at once', async ({ page }) => {
    await signIn(page);
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(async () => (await sidebar(page).boundingBox())?.width ?? 0).toBeLessThan(100);
  });
});
