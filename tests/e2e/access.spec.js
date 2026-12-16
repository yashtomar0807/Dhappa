import { expect, test } from '@playwright/test';

test('hosted access code unlocks the app and is sent in API headers rather than URLs', async ({
  page,
}) => {
  await page.route('**/api/access', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ required: true }) }),
  );
  await page.route('**/api/access/verify', (route) => {
    const authorized = route.request().headers()['x-access-code'] === 'test-hosted-code';
    return route.fulfill({
      status: authorized ? 200 : 401,
      contentType: 'application/json',
      body: JSON.stringify(
        authorized
          ? { authorized: true }
          : { error: 'A valid assessment access code is required.' },
      ),
    });
  });
  await page.goto('/');
  await expect(page.getByLabel('Access code', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enter Admin Dashboard' })).toHaveCount(0);
  await page.getByLabel('Access code', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Open Assessment App' }).click();
  await expect(page.getByRole('alert')).toContainText('valid assessment access code');
  await page.getByLabel('Access code', { exact: true }).fill('test-hosted-code');
  await page.getByRole('button', { name: 'Open Assessment App' }).click();
  const sent = page.waitForRequest((request) => request.url().endsWith('/api/questions'));
  await page.getByRole('button', { name: 'Enter Admin Dashboard' }).click();
  const request = await sent;
  expect(request.headers()['x-access-code']).toBe('test-hosted-code');
  expect(request.url()).not.toContain('test-hosted-code');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter Admin Dashboard' })).toBeVisible();
});
