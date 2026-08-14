import { expect, test } from '@playwright/test';

test('opens the editor and exposes the final controls', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'VIDI STUDIO' })).toBeVisible();

  const titleToggle = page.getByRole('button', { name: 'Toggle Title', exact: true });
  await expect(titleToggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('fieldset.overlay-properties')).toBeDisabled();
  await titleToggle.click();
  await expect(titleToggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('fieldset.overlay-properties')).not.toBeDisabled();
  await expect(page.locator('.overlay-properties').getByText('Animation', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'FX' }).click();
  await expect(page.getByRole('button', { name: 'Post' })).toBeVisible();
  await expect(page.getByText('Transition', { exact: true })).toBeVisible();
  await expect(page.getByText('RGB Split', { exact: true })).toHaveCount(0);

  const transitionToggle = page.getByRole('button', { name: 'Toggle transition', exact: true });
  await expect(transitionToggle).toHaveAttribute('aria-pressed', 'false');
  const transitionMode = page.locator('.inspector-field', { hasText: 'Mode' }).locator('select');
  await expect(transitionMode).toHaveCount(0);
  await transitionToggle.click();
  await expect(transitionToggle).toHaveAttribute('aria-pressed', 'true');
  await expect(transitionMode).toHaveValue('fade');
  await expect(page.locator('option[value="pixel-sort"]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Style', exact: true }).click();
  const advanced = page.getByRole('button', { name: 'Advanced' });
  await expect(advanced).toHaveAttribute('aria-expanded', 'false');
  await advanced.click();
  await expect(advanced).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Center Position', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: /^Info/ }).click();
  await expect(page.getByText(/© 2026/)).toBeVisible();
  const changelogButton = page.getByText('Changelog', { exact: true });
  await expect(changelogButton).toBeVisible();
  await expect(page.locator('.playback-locator-handle')).toHaveCount(2);
  await changelogButton.click();
  await expect(page.getByRole('heading', { name: 'Changelog', exact: true })).toBeVisible();
  await expect(page.getByText('[1.5.0]', { exact: false })).toBeVisible();

  expect(errors).toHaveLength(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
