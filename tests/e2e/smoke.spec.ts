import { expect, test, type Locator } from '@playwright/test';

const clickButton = async (button: Locator) => {
  await button.evaluate((element) => (element as HTMLButtonElement).click());
};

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
  await clickButton(titleToggle);
  await expect(titleToggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.overlay-properties')).not.toBeDisabled();
  await expect(page.locator('.overlay-properties').getByText('Animation', { exact: true })).toBeVisible();

  await clickButton(page.getByRole('button', { name: 'FX' }));
  await expect(page.getByRole('button', { name: 'Post' })).toBeVisible();
  await expect(page.getByText('Transition', { exact: true })).toBeVisible();
  await expect(page.getByText('RGB Split', { exact: true })).toHaveCount(0);

  const transitionToggle = page.getByRole('button', { name: 'Toggle transition', exact: true });
  await expect(transitionToggle).toHaveAttribute('aria-pressed', 'false');
  const transitionMode = page.locator('.inspector-field', { hasText: 'Mode' }).locator('select');
  await expect(transitionMode).toHaveCount(0);
  await clickButton(transitionToggle);
  await expect(transitionToggle).toHaveAttribute('aria-pressed', 'true');
  await expect(transitionMode).toHaveValue('fade');
  await expect(page.locator('option[value="pixel-sort"]')).toHaveCount(0);

  await clickButton(page.getByRole('button', { name: 'Style', exact: true }));
  const advanced = page.getByRole('button', { name: 'Advanced' });
  await expect(advanced).toHaveAttribute('aria-expanded', 'false');
  await clickButton(advanced);
  await expect(advanced).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Center Position', { exact: true })).toBeVisible();

  await clickButton(page.getByRole('button', { name: 'Export', exact: true }));
  await clickButton(page.getByRole('button', { name: /^Info/ }));
  await expect(page.getByText(/© 2026/)).toBeVisible();
  const changelogButton = page.getByText('Changelog', { exact: true });
  await expect(changelogButton).toBeVisible();
  await expect(page.locator('.playback-locator-handle')).toHaveCount(2);
  await clickButton(changelogButton);
  await expect(page.getByRole('heading', { name: 'Changelog', exact: true })).toBeVisible();
  await expect(page.getByText('[1.5.0]', { exact: false })).toBeVisible();

  expect(errors).toHaveLength(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test('toggles and persists the preview export renderer', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('vidi.e2e.initialized')) return;
    localStorage.clear();
    sessionStorage.setItem('vidi.e2e.initialized', 'true');
  });
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'VIDI STUDIO' })).toBeVisible();
  await clickButton(page.getByRole('button', { name: 'Export', exact: true }));
  await expect(page.getByText('Fisheye Acceleration', { exact: true })).toBeVisible();

  const fisheyeAccelerationToggle = page.locator('.inspector-field--row', { hasText: 'Fisheye Acceleration' }).locator('button.ui-switch');
  await expect.poll(() => fisheyeAccelerationToggle.getAttribute('aria-pressed')).toBe('false');
  await fisheyeAccelerationToggle.evaluate((element) => (element as HTMLButtonElement).click());
  await expect.poll(() => fisheyeAccelerationToggle.getAttribute('aria-pressed')).toBe('true');
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem('vidi.settings.v4');
    return raw ? JSON.parse(raw).usePreviewRendererForExport : false;
  })).toBe(true);

  await page.reload();
  await clickButton(page.getByRole('button', { name: 'Export', exact: true }));
  await expect.poll(() => page.locator('.inspector-field--row', { hasText: 'Fisheye Acceleration' }).locator('button.ui-switch').getAttribute('aria-pressed')).toBe('true');
});
