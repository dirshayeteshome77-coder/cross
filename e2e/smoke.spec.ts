import { expect, test } from "@playwright/test";
import {
  canRunAuthenticatedBrowserTests,
  expectHomeDashboardLoaded,
  selectFirstNonEmptyOption,
  signInToCross,
} from "./support";

test.describe("CROSS smoke flow", () => {
  test.skip(
    !canRunAuthenticatedBrowserTests,
    "Set CROSS_E2E_EMAIL and CROSS_E2E_PASSWORD to run browser smoke tests.",
  );

  test("sign in, upload note evidence, verify it, and save a report draft", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now().toString();
    const evidenceTitle = `E2E Note ${uniqueSuffix}`;
    const evidenceNote = `E2E smoke run ${uniqueSuffix}`;
    const eventDate = new Date().toISOString().slice(0, 10);

    await signInToCross(page);
    await expectHomeDashboardLoaded(page);

    await page.getByRole("link", { name: "Upload Evidence", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/upload$/);
    await expect(page.getByRole("heading", { name: "Upload Evidence" })).toBeVisible();

    await page.fill("#title", evidenceTitle);
    await page.fill("#eventDate", eventDate);
    await selectFirstNonEmptyOption(page, "#partnerId");
    await selectFirstNonEmptyOption(page, "#themeId");
    await page.selectOption("#evidenceType", "note");
    await page.fill("#notes", evidenceNote);

    await page.getByRole("button", { name: "Save evidence" }).click();
    await expect(
      page.getByRole("heading", {
        name: "Evidence saved",
      }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Verification" }).click();
    await expect(page).toHaveURL(/\/app\/verification$/);

    await page.fill("#verification-search", evidenceTitle);

    const matchingRow = page.locator("tr", { hasText: evidenceTitle }).first();
    await expect(matchingRow).toBeVisible({ timeout: 45_000 });
    await matchingRow.getByRole("button", { name: "Mark verified" }).click();

    await expect(page.getByText("Evidence marked as verified.")).toBeVisible();
    await expect(page.locator("tr", { hasText: evidenceTitle })).toHaveCount(0);

    await page.getByRole("link", { name: "Quarterly Report Builder" }).click();
    await expect(page).toHaveURL(/\/app\/reports$/);

    await page
      .getByRole("button", { name: /^(Create|Open) .* draft$/ })
      .click();
    await expect(page).toHaveURL(/\/app\/reports\/.+$/);

    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved.")).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/signin/);
  });

  test("upload PDF file evidence and confirm Storage metadata is saved", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now().toString();
    const evidenceTitle = `E2E PDF ${uniqueSuffix}`;
    const evidenceNote = `E2E file upload run ${uniqueSuffix}`;
    const eventDate = new Date().toISOString().slice(0, 10);
    const fileName = `e2e-${uniqueSuffix}.pdf`;

    await signInToCross(page);
    await expectHomeDashboardLoaded(page);

    await page.getByRole("link", { name: "Upload Evidence", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/upload$/);
    await expect(page.getByRole("heading", { name: "Upload Evidence" })).toBeVisible();

    await page.fill("#title", evidenceTitle);
    await page.fill("#keywords", "e2e, pdf, upload");
    await page.fill("#eventDate", eventDate);
    await selectFirstNonEmptyOption(page, "#partnerId");
    await selectFirstNonEmptyOption(page, "#themeId");
    await page.selectOption("#evidenceType", "pdf");
    await page.setInputFiles("#fileUpload", {
      name: fileName,
      mimeType: "application/pdf",
      buffer: Buffer.from(
        "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n",
        "utf8",
      ),
    });
    await page.fill("#notes", evidenceNote);

    await page.getByRole("button", { name: "Save evidence" }).click();
    await expect(page.getByRole("heading", { name: "Evidence saved" })).toBeVisible({
      timeout: 45_000,
    });

    const evidenceIdLocator = page.locator(".upload-success-row code");
    await expect(evidenceIdLocator).toHaveText(/.+/);
    const evidenceId = (await evidenceIdLocator.textContent())?.trim();

    if (!evidenceId) {
      throw new Error("Evidence ID was not rendered after upload.");
    }

    await page.goto(`/app/library/${evidenceId}`);
    await expect(page.getByRole("heading", { name: "Evidence Detail" })).toBeVisible({
      timeout: 45_000,
    });

    await expect(page.locator("p", { hasText: "Evidence type:" })).toContainText("PDF");

    const bucketLine = page.locator("p", { hasText: "Bucket:" });
    await expect(bucketLine.locator("code")).toHaveText("evidence");

    const pathLine = page.locator("p", { hasText: "Path:" });
    await expect(pathLine.locator("code")).toContainText(evidenceId);
    await expect(pathLine.locator("code")).toContainText(fileName);

    await expect(page.getByRole("button", { name: "Preview file" })).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/signin/);
  });

  test("load the in-app analytics dashboard", async ({ page }) => {
    await signInToCross(page);

    await page.getByRole("link", { name: "Analytics" }).click();
    await expect(page).toHaveURL(/\/app\/analytics$/);
    await expect(
      page.getByRole("heading", { name: "In-app analytics dashboard" }),
    ).toBeVisible();

    await expect(page.getByText("No Power BI setup is required.")).toBeVisible();

    await expect(
      page.getByRole("heading", { name: /^Evidence health for / }),
    ).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText("Total evidence")).toBeVisible({ timeout: 45_000 });

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/signin/);
  });
});
