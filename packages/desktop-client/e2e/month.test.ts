import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Month', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.goto('/');
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('opens on how the current month ends', async () => {
    await expect(
      page.getByRole('heading', { name: 'Money in the bank' }),
    ).toBeVisible();
    await expect(page.getByText('Heading to spend')).toBeVisible();
    await expect(page).toHaveURL(/\/month$/);
  });

  test('shows the months around it', async () => {
    await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(page.getByText('Card bills paid').first()).toBeVisible();

    await page.getByRole('button', { name: 'This month' }).click();
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(page.getByText('If you spend as you have been')).toBeVisible();
  });

  test('ranks what the money was spent on', async () => {
    await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(
      page.getByRole('heading', { name: 'Where the money went' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Groups', exact: true }).click();
    await page.getByRole('button', { name: 'Usual Expenses' }).click();
    await expect(page).toHaveURL(/\/accounts$/);
    await expect(page.getByText('category group')).toBeVisible();
  });

  test('says so when there are no cards', async () => {
    await page.getByRole('link', { name: 'Cards', exact: true }).click();
    await expect(page.getByText('No credit cards yet.')).toBeVisible();
  });
});
