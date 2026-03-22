import { test, expect, type Page } from '@playwright/test';

const API_BASE = 'http://localhost:8000';

async function setAuthCookie(page: Page) {
  await page.context().addCookies([
    {
      name: 'auth_token',
      value: 'mock-jwt-token',
      domain: 'localhost',
      path: '/',
      httpOnly: false,
      secure: false,
    },
  ]);
}

test.describe('Authentication E2E Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_BASE}/users/me`, async (route) => route.fulfill({ status: 401 }));
    await page.route(`${API_BASE}/auth/refresh`, async (route) => route.fulfill({ status: 401 }));
  });

  test('User can successfully log in and is redirected to feed', async ({ page }) => {
    let loginDone = false;

    await page.unroute(`${API_BASE}/users/me`);
    await page.route(`${API_BASE}/users/me`, async (route) => {
      if (loginDone) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: '1', username: 'testuser', phone: '+380501234567' }),
        });
      } else {
        await route.fulfill({ status: 401 });
      }
    });

    await page.route(`${API_BASE}/auth/login`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'mock-jwt-token',
          user: { id: '1', phone: '+380501234567', username: 'testuser' },
        }),
      });
    });

    await page.goto('/auth/login');
    await expect(page.getByText('Welcome back')).toBeVisible({ timeout: 30000 });
    await expect(page).toHaveURL(/\/auth\/login/);

    await page.getByLabel('Phone number').fill('+380501234567');
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByPlaceholder('Enter your password')).toBeVisible({ timeout: 30000 });
    await page.getByPlaceholder('Enter your password').fill('TestPassword123!');

    loginDone = true;
    await setAuthCookie(page);
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page).toHaveURL(/\/home/, { timeout: 30000 });
  });

  test('User can see UI validation errors on invalid registration', async ({ page }) => {
    await page.goto('/auth/register');
    await expect(page.getByText('Registration')).toBeVisible({ timeout: 30000 });

    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Phone number is required')).toBeVisible();

    await page.getByLabel('Phone number').fill('invalid');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Please enter a valid phone number')).toBeVisible();

    await page.getByLabel('Phone number').fill('+380509998877');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('text=Verify your phone')).toBeVisible();
  });
});