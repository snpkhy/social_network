import { test, expect } from '@playwright/test';

const API_BASE = 'http://localhost:8000';

test.describe('Settings E2E Flow', () => {
  test.beforeEach(async ({ page }) => {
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

    await page.route(`${API_BASE}/auth/refresh`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ token: 'mock-jwt-token' }),
      });
    });

    await page.route(`${API_BASE}/users/me`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: '1', username: 'testuser', avatarUrl: null }),
      });
    });

    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings/, { timeout: 15000 });
  });

  test('Sidebar navigation dynamically changes the main layout', async ({ page }) => {
    await expect(page.getByText('Завантаження профілю…')).not.toBeVisible({ timeout: 30000 });

    if (!(await page.getByText('Нікнейм').isVisible())) {
      await page.getByText('Профіль').first().click();
    }

    await expect(page.getByText('Нікнейм')).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('Про себе')).toBeVisible();
    await expect(page.locator('label:has-text("Нікнейм") + input')).toBeVisible();
    await expect(page.getByPlaceholder('Коротко про себе…')).toBeVisible();

    await page.getByText('Конфіденційність').click();
    await expect(page.getByText('Фото профілю')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Статус «В мережі»')).toBeVisible();

    await page.getByText('Безпека').click();
    await expect(page.getByText('Нікнейм')).not.toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Фото профілю')).not.toBeVisible();

    const securityBtn = page.locator('button', { hasText: 'Безпека' });
    await expect(securityBtn).toBeVisible();
    const isActive = await securityBtn.evaluate((el) => el.className.includes('text-violet-700'));
    expect(isActive).toBe(true);
  });
});