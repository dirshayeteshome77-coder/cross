import { expect, test } from "@playwright/test";
import {
  canRunAuthenticatedBrowserTests,
  selectOptionByLabel,
  signInToCross,
} from "./support";

const benchmarkExpectedTitle = process.env.CROSS_BENCHMARK_EXPECTED_TITLE?.trim();
const benchmarkQuery =
  process.env.CROSS_BENCHMARK_QUERY?.trim() || benchmarkExpectedTitle || "";
const benchmarkQuarter = process.env.CROSS_BENCHMARK_QUARTER?.trim();
const benchmarkYear = process.env.CROSS_BENCHMARK_YEAR?.trim();
const benchmarkPartnerLabel = process.env.CROSS_BENCHMARK_PARTNER_LABEL?.trim();
const benchmarkThemeLabel = process.env.CROSS_BENCHMARK_THEME_LABEL?.trim();
const benchmarkMaxMs = Number.parseInt(
  process.env.CROSS_BENCHMARK_MAX_MS?.trim() || "120000",
  10,
);
const canRunNorthStarBenchmark = Boolean(
  canRunAuthenticatedBrowserTests && benchmarkExpectedTitle,
);

test.describe("CROSS North Star benchmark", () => {
  test.skip(
    !canRunNorthStarBenchmark,
    "Set CROSS_E2E_EMAIL, CROSS_E2E_PASSWORD, and CROSS_BENCHMARK_EXPECTED_TITLE to run the North Star benchmark.",
  );

  test("finds verified evidence within the North Star time budget", async ({
    page,
  }, testInfo) => {
    await signInToCross(page);

    await page.getByRole("link", { name: "Evidence Library" }).click();
    await expect(page).toHaveURL(/\/app\/library$/);
    await expect(page.getByRole("heading", { name: "Evidence Library" })).toBeVisible();
    await expect(page.getByLabel("Search")).toBeVisible();

    const startedAt = Date.now();

    if (benchmarkYear) {
      await page.getByLabel("Year").fill(benchmarkYear);
    }

    if (benchmarkQuarter) {
      await page.getByLabel("Quarter").selectOption(benchmarkQuarter);
    }

    await selectOptionByLabel(page, "#library-partner", benchmarkPartnerLabel);
    await selectOptionByLabel(page, "#library-theme", benchmarkThemeLabel);

    if (benchmarkQuery) {
      await page.getByLabel("Search").fill(benchmarkQuery);
    }

    const matchingRow = page.locator("tr", {
      hasText: benchmarkExpectedTitle!,
    }).first();

    await expect(matchingRow).toBeVisible({ timeout: benchmarkMaxMs });
    await expect(matchingRow.getByText("Verified", { exact: true })).toBeVisible();

    const elapsedMs = Date.now() - startedAt;

    await testInfo.attach("north-star-benchmark.json", {
      body: JSON.stringify(
        {
          quarter: benchmarkQuarter ?? null,
          year: benchmarkYear ?? null,
          partnerLabel: benchmarkPartnerLabel ?? null,
          themeLabel: benchmarkThemeLabel ?? null,
          query: benchmarkQuery,
          expectedTitle: benchmarkExpectedTitle,
          elapsedMs,
          maxMs: benchmarkMaxMs,
          passed: elapsedMs <= benchmarkMaxMs,
        },
        null,
        2,
      ),
      contentType: "application/json",
    });

    expect(
      elapsedMs,
      `North Star retrieval took ${elapsedMs}ms, exceeding ${benchmarkMaxMs}ms.`,
    ).toBeLessThanOrEqual(benchmarkMaxMs);
  });
});
