import { test, expect } from '@playwright/test';
import { ANIME, installMocks } from './fixtures/mockApi.js';

test('discover mixes ranked formats and returns to the feed after clearing a search', async ({ page }) => {
  const movie = { ...ANIME.demonSlayer, format: 'MOVIE' };
  const special = { ...ANIME.bleach, format: 'SPECIAL' };
  await installMocks(page, {
    sections: {
      trending: [ANIME.naruto, special],
      topMovies: [movie],
      topAiring: [ANIME.naruto, ANIME.onePiece],
    },
  });
  await page.route('**/api/anime/advanced-search', route => {
    expect(route.request().postDataJSON().search).toBe('One Piece');
    return route.fulfill({ json: { data: { items: [ANIME.onePiece], pageInfo: { hasNextPage: false } } } });
  });

  await page.goto('/advance');
  const titles = page.locator('.premium-main-title');
  await expect(titles).toHaveText(['Naruto', 'Demon Slayer', 'Bleach', 'One Piece']);

  const search = page.getByRole('textbox', { name: 'Search anime' });
  await search.fill('One Piece');
  await expect(titles).toHaveText(['One Piece']);
  await search.clear();
  await expect(titles).toHaveText(['Naruto', 'Demon Slayer', 'Bleach', 'One Piece']);
});

test('format links open filtered results instead of the discovery feed', async ({ page }) => {
  await installMocks(page);
  await page.route('**/api/anime/advanced-search', route => {
    expect(route.request().postDataJSON().format_in).toEqual(['MOVIE']);
    return route.fulfill({ json: { data: {
      items: [{ ...ANIME.demonSlayer, format: 'MOVIE' }], pageInfo: { hasNextPage: false },
    } } });
  });

  await page.goto('/advance?type=MOVIE');
  await expect(page.locator('.premium-main-title')).toHaveText(['Demon Slayer']);
});
