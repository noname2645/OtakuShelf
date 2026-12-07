import { test, expect } from '@playwright/test';
import { installMocks } from './fixtures/mockApi.js';

test.beforeEach(async ({ page }) => {
  await installMocks(page);
});

test('the home loader exits promptly after the catalogue loads', async ({ page }) => {
  await page.goto('/');
  const loader = page.locator('.page-loader');
  await expect(loader).toBeVisible();
  await expect(page.locator('.anime-carousel-section').first()).toBeAttached();
  const exitingLoader = page.locator('.page-loader.phase-exit');
  await expect(exitingLoader).toBeVisible();
  const animations = await exitingLoader
    .locator('.curtain, .loader-center')
    .evaluateAll(elements => elements.map(child => getComputedStyle(child).animationName));
  expect(animations).toEqual(['curtain-split-left', 'curtain-split-right', 'center-exit']);
  await expect(loader).toHaveCount(0, { timeout: 4000 });
});

test('the home loader restarts on navigation back to the catalogue', async ({ page }) => {
  await page.goto('/login');
  await expect(page.locator('.page-loader')).toHaveCount(0);
  await page.getByRole('link', { name: /home$/i }).click();
  await expect(page.locator('.page-loader')).toBeVisible();
  await expect(page.locator('.page-loader')).toHaveCount(0, { timeout: 4000 });
});
