import { defineConfig } from "@playwright/test";
const all = !process.env.CHROME; // CI runs all three engines; set CHROME=/path to use one local Chrome
const mk = (name: string, browserName: "chromium" | "firefox" | "webkit", w: number, h: number) => ({ name, use: { browserName, viewport: { width: w, height: h }, ...(process.env.CHROME && browserName === "chromium" ? { launchOptions: { executablePath: process.env.CHROME } } : {}) } });
export default defineConfig({
  testDir: "tests/e2e", testMatch: "*.spec.ts", fullyParallel: true, workers: 2, reporter: "line", snapshotPathTemplate: "tests/e2e/shots/{arg}{ext}",
  use: { baseURL: "http://localhost:4174", timezoneId: "Asia/Kolkata", locale: "en-IN", acceptDownloads: true },
  webServer: { command: "node scripts/serve.ts 4174", port: 4174, reuseExistingServer: false },
  projects: (["chromium", ...(all ? ["firefox", "webkit"] : [])] as ("chromium" | "firefox" | "webkit")[]).flatMap(b => [mk(b + "-phone", b, 360, 760), mk(b + "-desktop", b, 1280, 900)]),
});
