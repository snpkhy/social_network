import { randomInt } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';

test.beforeEach(async ({ context }) => {
  await context.clearCookies();
  await context.addInitScript(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
});

function uniqueUaPhone(): string {
  return `+38063${randomInt(1_000_000, 9_999_999)}`;
}

async function fillOtp(page: Page, digits: string[]) {
  if (digits.length !== 6) {
    throw new Error(`OTP must contain exactly 6 digits, got ${digits.length}`);
  }

  const otpInputs = page.locator('input[inputmode="numeric"]');
  await expect(otpInputs).toHaveCount(6, { timeout: 15_000 });
  for (const [i, digit] of digits.entries()) {
    await otpInputs.nth(i).fill(digit);
  }
}

async function goThroughPhoneAndOtp(page: Page, phone: string) {
  await page.goto('/auth/register');
  await expect(page).toHaveURL('/auth/register');

  await page.getByRole('textbox', { name: 'Phone number' }).fill(phone);
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(
    page.getByRole('heading', { name: 'Verify your phone' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Verify' })).toBeVisible();

  await fillOtp(page, ['1', '2', '3', '4', '5', '6']);
  await page.getByRole('button', { name: 'Verify' }).click();

  await expect(
    page.getByRole('heading', { name: 'Create password' }),
  ).toBeVisible({ timeout: 15_000 });
}

test('shows password step after phone and OTP', async ({ page }) => {
  await goThroughPhoneAndOtp(page, uniqueUaPhone());

  await expect(page.locator('#password')).toBeVisible();
});

test('completes registration and shows success', async ({ page }) => {
  const phone = uniqueUaPhone();
  await goThroughPhoneAndOtp(page, phone);

  const password = 'TestPass1';
  await page.locator('#password').fill(password);
  await page.locator('#confirmPassword').fill(password);
  await expect(page.locator('#password')).toHaveValue(password);
  await expect(page.locator('#confirmPassword')).toHaveValue(password);

  const submit = page.getByRole('button', { name: 'Create Account' });
  await expect(submit).toBeEnabled();
  await submit.click();

  const success = page.getByTestId('register-success-title');
  const registerError = page.getByTestId('register-error');
  await expect(success.or(registerError)).toBeVisible({ timeout: 25_000 });
  if (await registerError.isVisible()) {
    throw new Error(`Registration UI error: ${await registerError.innerText()}`);
  }
  await expect(success).toBeVisible();
  await expect(page.getByText(phone)).toBeVisible();
});
