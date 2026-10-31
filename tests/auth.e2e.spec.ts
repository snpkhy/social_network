import { test, expect, type Page } from "@playwright/test";

const API_BASE = "http://localhost:8000";

async function setAuthCookie(page: Page) {
  await page.evaluate(() => {
    document.cookie = "auth_token=mock-jwt-token; Path=/; SameSite=Lax";
  });
}

test.describe("Authentication E2E Flow", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_BASE}/users/me`, async (route) =>
      route.fulfill({ status: 401 }),
    );
    await page.route(`${API_BASE}/auth/refresh`, async (route) =>
      route.fulfill({ status: 401 }),
    );

    // Pin country detection to UA so phone-length validation is deterministic across CI runners.
    await page.route("https://api.country.is/**", async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ country: "UA" }),
      }),
    );
    await page.route(`${API_BASE}/location/country**`, async (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ countryCode: "UA", detected: true }),
      }),
    );
  });

  test("User can successfully log in and is redirected to feed", async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === "webkit",
      "Mocked localhost auth cookies are unreliable in WebKit Playwright.",
    );

    let loginDone = false;

    await page.unroute(`${API_BASE}/users/me`);
    await page.route(`${API_BASE}/users/me`, async (route) => {
      if (loginDone) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: "1",
            username: "testuser",
            phone: "+380501234567",
          }),
        });
      } else {
        await route.fulfill({ status: 401 });
      }
    });

    await page.route(`${API_BASE}/auth/login`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          token: "mock-jwt-token",
          user: { id: "1", phone: "+380501234567", username: "testuser" },
        }),
      });
    });

    await page.goto("/auth/login");
    await expect(page.getByText("Welcome back")).toBeVisible({
      timeout: 30000,
    });
    await expect(page).toHaveURL(/\/auth\/login/);

    await page.getByRole("textbox").fill("501234567");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByPlaceholder("Enter your password")).toBeVisible({
      timeout: 30000,
    });
    await page.getByPlaceholder("Enter your password").fill("TestPassword123!");

    loginDone = true;
    await setAuthCookie(page);
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page).toHaveURL(/\/home/, { timeout: 30000 });
  });

  test("User can see UI validation errors on invalid registration", async ({
    page,
  }) => {
    await page.goto("/auth/register");
    await expect(page.getByText("Registration")).toBeVisible({
      timeout: 30000,
    });

    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();

    // Invalid length disables button
    await page.getByRole("textbox").fill("123");
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();

    // Valid length enables button
    await page.getByRole("textbox").fill("509998877");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("text=Verify your phone")).toBeVisible();
  });
});
