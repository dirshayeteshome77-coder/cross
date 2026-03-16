import { defineConfig } from "@playwright/test";
import dotenv from "dotenv";
import fs from "node:fs";

dotenv.config({ path: ".env.local" });

const baseURL = process.env.CROSS_E2E_BASE_URL?.trim() || "http://127.0.0.1:3000";
const useExternalServer = Boolean(process.env.CROSS_E2E_BASE_URL?.trim());
const windowsEdgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const browserChannel = fs.existsSync(windowsEdgePath) ? "msedge" : undefined;
const recordVideo =
  process.env.CROSS_E2E_RECORD_VIDEO?.trim() === "1" ? "retain-on-failure" : "off";

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: {
    timeout: 20_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    channel: browserChannel,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: recordVideo,
  },
  webServer: useExternalServer
    ? undefined
    : {
        command: "npm run dev",
        url: `${baseURL}/signin`,
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
