import { expect, test } from '@playwright/test';

test('opens the editor and exposes the final entrance controls', async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'VIDI STUDIO' })).toBeVisible();

  await page.getByRole('button', { name: 'FX' }).click();
  await expect(page.getByRole('button', { name: 'Post' })).toBeVisible();
  await expect(page.getByText('Entrance', { exact: true })).toBeVisible();

  const entrance = page.locator('select').filter({ has: page.locator('option[value="iris"]') });
  await expect(entrance).toHaveValue('none');
  await expect(page.locator('option[value="zoom"]')).toHaveCount(0);
  await entrance.selectOption('wipe');
  await expect(entrance).toHaveValue('wipe');
  await entrance.selectOption('iris');
  await expect(entrance).toHaveValue('iris');

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: /^Info/ }).click();
  await expect(page.getByText(/© 2026/)).toBeVisible();
});
