import { test, expect } from "@playwright/test";
// Baselines are drawn by one Chrome on Linux, so other engines and machines skip this. Refresh with: npm run shots
const T: [string, string][] = [["home", "/"], ["weekends", "/long-weekends-2027/"], ["state-weekends", "/long-weekends-2027/karnataka/"], ["state-holidays", "/holidays-2027/maharashtra/"], ["central", "/central-government-holidays-2027/"], ["best-days", "/best-days-to-take-leave-2027/"], ["month", "/october-2027-holidays/"], ["method", "/methodology/"], ["not-found", "/nope/"]];
for (const [n, u] of T) for (const s of ["light", "dark"] as const) test(`${n} ${s}`, async ({ page: p }, i) => {
  test.skip(!process.env.SHOTS, "set SHOTS=1"); await p.emulateMedia({ colorScheme: s, reducedMotion: "reduce" }); await p.clock.setFixedTime(new Date("2026-12-23T10:00:00+05:30")); await p.goto(u); await p.waitForTimeout(200);
  await expect(p).toHaveScreenshot(`${n}-${s}-${i.project.use.viewport!.width}.png`, { fullPage: true, maxDiffPixelRatio: .01 });
});
