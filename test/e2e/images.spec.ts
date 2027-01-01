import { expect, test } from '@playwright/test';
import { mockApi, PIXEL } from './fixtures';

test.use({ serviceWorkers: 'allow' });

test('an image that failed once is asked for again', async ({ page, context }) => {
  await mockApi(page);
  let broken = true;
  const answered: number[] = [];
  // On the context, so that it also answers the service worker.
  await context.route(/wsrv\.nl|cdn\.jsdelivr\.net/, route => {
    answered.push(broken ? 500 : 200);
    return route.fulfill({
      status: broken ? 500 : 200,
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'image/png',
      body: broken ? '' : PIXEL,
    });
  });
  await page.unroute('https://wsrv.nl/**');
  await page.unroute('https://cdn.jsdelivr.net/**');

  await page.goto('about');
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.goto('pokemon/25');
  const placeholder = page.getByRole('img', { name: 'Pikachu (artwork not available)' });
  await expect(placeholder).toBeVisible();

  broken = false;
  await page.reload();
  await expect(page.getByRole('img', { name: 'Pikachu', exact: true })).toBeVisible();
  await expect(placeholder).toBeHidden();

  // A good image is kept: another visit does not ask for it again.
  const count = answered.length;
  await page.reload();
  await expect(page.getByRole('img', { name: 'Pikachu', exact: true })).toBeVisible();
  expect(answered).toHaveLength(count);
});
