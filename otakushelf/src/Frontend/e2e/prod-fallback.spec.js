const { test, expect } = require('@playwright/test');
const { installMocks, EMPTY_LIST } = require('./fixtures/mockApi');

// Regression guard: all anime data flows through the backend (MAL-backed), so
// when the API worker returns empty data the page must degrade gracefully —
// no carousels (there is no browser-side fallback anymore) and the hero must
// never keep its skeleton shimmering.
const EMPTY_SECTIONS = {
  topAiring: [], mostWatched: [], topMovies: [], trending: [], topRated: [], upcoming: [],
};

test('page renders gracefully when the API worker returns empty data (production failure mode)', async ({ page }) => {
  await installMocks(page, {
    list: EMPTY_LIST,
    user: null,
    sections: EMPTY_SECTIONS,
  });
  await page.goto('/');

  // No carousel sections (data comes only from the backend now).
  await expect(page.locator('.anime-carousel-section')).toHaveCount(0, { timeout: 15_000 });
  // The page shell still renders.
  await expect(page.locator('.homepage')).toBeVisible();
});

test('hero resolves to content or graceful fallback — never an eternal skeleton', async ({ page }) => {
  await installMocks(page, {
    list: EMPTY_LIST,
    user: null,
    sections: EMPTY_SECTIONS,
  });
  await page.goto('/');

  // The backend mock returns an empty hero playlist -> the graceful static
  // fallback must appear (the eternal shimmering skeleton must not persist).
  await expect(page.locator('.trailer-hero-skeleton')).toHaveCount(0, { timeout: 20_000 });
  const fallbackVisible = await page.locator('.trailer-hero-fallback').count();
  const heroContent = await page.locator('.trailer-hero-section .anime-title').count();
  expect(fallbackVisible + heroContent).toBeGreaterThan(0);
});