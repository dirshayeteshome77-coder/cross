import { expect, type Page } from "@playwright/test";

export const e2eEmail = process.env.CROSS_E2E_EMAIL?.trim();
export const e2ePassword = process.env.CROSS_E2E_PASSWORD?.trim();
export const canRunAuthenticatedBrowserTests = Boolean(e2eEmail && e2ePassword);

export async function signInToCross(page: Page) {
  await page.goto("/signin");

  await expect(page.getByLabel("Email")).toBeVisible();
  await page.getByLabel("Email").fill(e2eEmail!);
  await page.getByLabel("Password").fill(e2ePassword!);
  await page.locator("form.signin-form button[type='submit']").click();

  await expect(page).toHaveURL(/\/app\/home$/);
}

export async function expectHomeDashboardLoaded(page: Page) {
  await expect(
    page.getByRole("heading", { name: "Reporting readiness dashboard" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /Evidence blockers for/ })).toBeVisible();
  await expect(page.getByText("Loading reporting readiness...")).toHaveCount(0, {
    timeout: 45_000,
  });
  await expect(page.getByText("Dashboard load warning.")).toHaveCount(0);
}

export async function selectFirstNonEmptyOption(page: Page, selector: string) {
  const select = page.locator(selector);
  await expect(select).toBeVisible();
  const optionLocator = page.locator(`${selector} option[value]:not([value=""])`);

  await expect
    .poll(async () => optionLocator.count())
    .toBeGreaterThan(0);

  const firstOption = optionLocator.first();

  const optionValue = await firstOption.getAttribute("value");

  if (!optionValue) {
    throw new Error(`No selectable option found for ${selector}.`);
  }

  await page.selectOption(selector, optionValue);
}

export async function selectOptionByLabel(
  page: Page,
  selector: string,
  optionLabel: string | undefined,
) {
  if (!optionLabel) {
    return;
  }

  await expect(page.locator(selector)).toBeVisible();
  await page.selectOption(selector, { label: optionLabel });
}
