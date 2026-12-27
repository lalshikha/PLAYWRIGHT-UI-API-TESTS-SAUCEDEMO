import fs from 'fs';
import path from 'path';
import { test, expect } from '@playwright/test';

const storageStatePath = path.resolve(
  process.cwd(),
  process.env.STORAGE_STATE_PATH || './src/test-data/storageState.json'
);

test('Login with storage state', async ({ page }) => {
  const appUrl = process.env.APP_URL || 'https://www.saucedemo.com/';
  const username = process.env.SAUCE_USERNAME || 'standard_user';
  const password = process.env.SAUCE_PASSWORD || 'secret_sauce';

  await page.goto(appUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await expect(page.locator('[data-test="username"]')).toBeVisible();

  await page.locator('[data-test="username"]').fill(username);
  await page.locator('[data-test="password"]').fill(password);
  await page.locator('[data-test="login-button"]').click();
  await page.waitForURL('**/inventory.html');

  fs.mkdirSync(path.dirname(storageStatePath), { recursive: true });
  await page.context().storageState({
    path: storageStatePath,
  });
});
