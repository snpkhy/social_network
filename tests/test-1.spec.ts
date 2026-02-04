import { test, expect } from '@playwright/test';

test('registration check', async ({ page }) => {
  await page.goto('/auth/register');

  await expect(page).toHaveURL('/auth/register');

  await page.getByRole('textbox', { name: 'Phone number' })
    .fill('+380635135971');

  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(
    page.getByRole('button', { name: 'Verify' })
  ).toBeVisible();

  const otp = ['1', '1', '1', '1', '1', '1'];

  for (let i = 0; i < otp.length; i++) {
    await page.getByRole('textbox').nth(i).fill(otp[i]);
  }

  await page.getByRole('button', { name: 'Verify' }).click();

  await expect(
    page.getByRole('textbox', { name: 'Password', exact: true })
  ).toBeVisible();

});
