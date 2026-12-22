import { test, expect, type Page } from "@playwright/test"; import AxeBuilder from "@axe-core/playwright"; import ICAL from "ical.js"; import fs from "node:fs";
const D = (m: number, d: number) => Math.round((Date.UTC(2027, m - 1, d) - Date.UTC(2027, 0, 1)) / 864e5), day = (p: Page, m: number, d: number) => p.locator("#d" + D(m, d));
const ans = (p: Page) => p.locator("#ans"), open = async (p: Page, u = "/", at = "2026-12-23T10:00:00+05:30") => { await p.clock.setFixedTime(new Date(at)); await p.goto(u); await expect(p.locator("body")).toHaveClass("live"); };
const leaves = async (p: Page, n: number) => { await p.locator("[name=n]").fill(String(n)); await p.locator("[name=n]").press("Tab"); };
const phone = (p: Page) => p.viewportSize()!.width < 700;
const reach = async (p: Page, m: number) => { if (phone(p)) for (let i = 1; i < m; i++) { const was = await p.locator("#mn").textContent(); await p.locator("#mx").click(); await expect(p.locator("#mn")).not.toHaveText(was!); } };

test("default result is on the page before any script runs", async ({ browser }) => {
  const p = await (await browser.newContext({ javaScriptEnabled: false })).newPage(); await p.goto("/");
  await expect(ans(p)).toHaveText("41 days off in 10 breaks, using 10 leaves"); await expect(p.locator("#bl li")).toHaveCount(10); await expect(p.locator("#bl")).toContainText("15–19 Apr");
});
test("landing, state, work week and budget", async ({ page: p }) => {
  const errs: string[] = []; p.on("pageerror", e => errs.push(e.message)); await open(p);
  await expect(ans(p)).toHaveText("41 days off in 10 breaks, using 10 leaves"); await expect(p.locator("#nx")).toContainText("in 31 days: 23–26 Jan"); await expect(day(p, 4, 16)).toHaveClass(/\bl\b/);
  await p.getByLabel("Holiday list").first().selectOption("maharashtra"); await expect(ans(p)).toHaveText("47 days off in 12 breaks, using 10 leaves");
  await leaves(p, 12); await expect(ans(p)).toContainText("using 12 leaves"); await p.getByRole("button", { name: "One leave more" }).click(); await expect(p.locator("[name=n]")).toHaveValue("13");
  await p.locator("[name=week]").selectOption({ label: "Sunday only" }); await expect(day(p, 1, 2)).not.toHaveClass(/w/); await p.locator("[name=week]").selectOption({ label: "Sunday, 2nd and 4th Saturday" }); await expect(day(p, 1, 9)).toHaveClass(/w/); await expect(day(p, 1, 2)).not.toHaveClass(/w/);
  await leaves(p, 0); await expect(ans(p)).toContainText("using 0 leaves"); await leaves(p, 999); await expect(p.locator("[name=n]")).toHaveValue("60"); expect(errs).toEqual([]);
});
test("custom work week", async ({ page: p }) => {
  await open(p); await p.locator("[name=week]").selectOption({ label: "other days…" }); await p.locator("summary").first().click();
  await p.getByLabel("Friday", { exact: true }).check(); await expect(day(p, 1, 1)).toHaveClass(/w/); await p.getByLabel("Sunday", { exact: true }).uncheck(); await expect(day(p, 1, 3)).not.toHaveClass(/w/);
});
test("each kind of plan", async ({ page: p }) => {
  await open(p); await expect(p.locator("#t-big")).toHaveText("40 days, 9 breaks");
  await p.locator("#g-big").check(); await expect(p.locator("#cmp")).toContainText("1 day fewer than Most days off, with one long break: 9 days, 6–14 Mar");
  await p.locator("#g-spread").check(); await expect(p.locator("#cmp")).toContainText("a break in every quarter");
  await p.locator("#g-value").check(); await expect(p.locator("#bl li").first()).toContainText("15–19 Apr"); await expect(ans(p)).toHaveText("12 days off in 4 breaks, using 0 leaves");
  await p.getByRole("button", { name: "Add 15–19 Apr" }).click(); await expect(ans(p)).toHaveText("14 days off in 4 breaks, using 1 leave"); await expect(p.getByRole("button", { name: "Added 15–19 Apr" })).toBeVisible();
  await p.locator("#g-most").check(); await p.getByRole("button", { name: "Keep 15–19 Apr" }).click(); await expect(p.locator("#g-mine")).toBeChecked(); await expect(p.getByRole("button", { name: "Keep 15–19 Apr" })).toHaveAttribute("aria-pressed", "true"); await expect(p.getByRole("button", { name: "Keep 15–19 Apr" })).toBeFocused();
  await p.getByRole("button", { name: "Remove 23–26 Jan" }).click(); await expect(day(p, 1, 25)).not.toHaveClass(/\bl\b/); await expect(day(p, 4, 16)).toHaveClass(/\bl\b/); await leaves(p, 1); await expect(ans(p)).toHaveText("14 days off in 4 breaks, using 1 leave"); await expect(day(p, 4, 16)).toHaveClass(/\bl\b/);
});
test("tapping days", async ({ page: p }) => {
  await open(p); await day(p, 1, 13).click(); await expect(day(p, 1, 13)).toHaveClass(/k/); await expect(ans(p)).toContainText("using 10 leaves");
  await day(p, 1, 13).click(); await expect(day(p, 1, 13)).not.toHaveClass(/k/);
  await p.getByLabel("Can’t take leave").check(); await day(p, 1, 25).click(); await expect(day(p, 1, 25)).toHaveClass(/x/); await expect(day(p, 1, 25)).not.toHaveClass(/\bl\b/);
  await p.getByLabel("Holiday", { exact: true }).check(); await day(p, 1, 26).click(); await expect(day(p, 1, 26)).not.toHaveClass(/h/); await day(p, 1, 26).click(); await expect(day(p, 1, 26)).toHaveClass(/h/);
  await day(p, 1, 15).click(); await expect(day(p, 1, 15)).toHaveClass(/h/); await p.locator("#undo").click(); await expect(ans(p)).toHaveText("41 days off in 10 breaks, using 10 leaves");
});
test("more options: restricted holidays, safe mode, plain weekends, months", async ({ page: p }) => {
  await open(p); await p.locator("summary").first().click(); await p.locator("[name=p]").selectOption("2"); await expect(ans(p)).toHaveText("47 days off in 12 breaks, using 10 leaves and 2 restricted holidays"); await p.locator("[name=p]").selectOption("0");
  await p.locator("[name=safe]").check(); await expect(p.locator("#over")).toContainText("Playing it safe"); await expect(day(p, 3, 10)).not.toHaveClass(/b/); await p.locator("[name=safe]").uncheck();
  await p.locator("[name=plain]").check(); await expect(ans(p)).toContainText("45 days off in 14 breaks"); await p.locator("[name=plain]").uncheck();
  await p.getByLabel("March", { exact: true }).uncheck(); await expect(day(p, 3, 22)).not.toHaveClass(/\bl\b/);
});
const PASTE = "Zebracorp list\n26 Jan Republic Day\n2/4 Quokka Day\n16 Apr Founders Wombat\n29 Oct Diwali\nMonday 26 Mar Oops";
test("company list, and nothing about it leaves the browser", async ({ page: p }) => {
  const sent: string[] = []; p.on("request", r => sent.push(r.url() + " " + (r.postData() ?? "") + JSON.stringify(r.headers()))); await open(p);
  await p.getByLabel("Holiday list").first().selectOption("company"); await p.locator("#ta").fill(PASTE);
  await expect(p.locator("#pv li")).toHaveCount(4); await expect(p.locator("#pn")).toContainText("“26 Mar” is a Friday, but the list says Monday"); await expect(p.locator("#pn")).toContainText("read as day/month"); await expect(p.locator("#pv")).toContainText("Fri 2 Apr Quokka Day");
  await p.locator("#pv input").nth(3).uncheck(); await p.getByRole("button", { name: "Use these 3 holidays" }).click(); await expect(day(p, 4, 16)).toHaveClass(/h/); await expect(p.locator("#bl")).toContainText("Founders Wombat");
  await day(p, 1, 13).click(); await p.locator("#save").click(); await p.locator("#share").click(); await p.locator("#sd").check(); await p.locator("#sh-link").click(); await p.locator("#shd [data-close]").click(); await p.reload(); await expect(p.locator("[name=list]")).toHaveValue("company"); await p.waitForTimeout(300);
  const all = sent.map(decodeURIComponent).join("\n"); for (const w of ["Zebracorp", "Quokka", "Wombat", "#p=", "eyJ"]) expect(all).not.toContain(w); for (const s of sent) expect(s).toMatch(/^http:\/\/localhost:4174\/(\S*)/);
});
test("company CSV and ICS upload; cancelled and empty lists change nothing", async ({ page: p }) => {
  await open(p); await p.locator("[name=list]").selectOption("company"); await expect(p.locator("#co-use")).toBeDisabled(); await p.locator("#ta").fill("nonsense here"); await expect(p.locator("#pn")).toContainText("No 2027 holidays found"); await expect(p.locator("#co-use")).toBeDisabled();
  await p.locator("#co [data-close]").click(); await expect(p.locator("[name=list]")).toHaveValue("central");
  await p.locator("[name=list]").selectOption("company"); await p.locator("#fi").setInputFiles({ name: "h.csv", mimeType: "text/csv", buffer: Buffer.from("Date,Day,Holiday\n26-01-2027,Tuesday,Republic Day\n15-04-2027,Thursday,Ram Navami") }); await expect(p.locator("#pv li")).toHaveCount(2);
  await p.locator("#fi").setInputFiles({ name: "h.ics", mimeType: "text/calendar", buffer: Buffer.from("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270126\r\nSUMMARY:Republic Day\r\nEND:VEVENT\r\nEND:VCALENDAR") }); await expect(p.locator("#pv li")).toHaveCount(1);
  await p.locator("#fl").selectOption("kerala"); await expect(p.locator("#pv li")).toHaveCount(28);
});
test("a hostile holiday name or share link is shown as text, not run", async ({ page: p }) => {
  let hit = false; p.on("dialog", d => { hit = true; d.dismiss(); }); await open(p); await p.locator("[name=list]").selectOption("company"); await p.locator("#ta").fill(`26 Jan <img src=x onerror=alert(1)>`); await p.locator("#co-use").click(); await expect(p.locator("#bl")).toContainText("<img src=x");
  const bad = { l: "company", w: 9e9, n: -4, g: "<script>", c: [[25, "<svg onload=alert(2)>"], ["x", 1], [1e9, "far"]], b: [3, "4", -1, 1e6], k: "no" };
  await open(p, "/?a#p=" + Buffer.from(JSON.stringify(bad)).toString("base64url")); await expect(p.locator("[name=n]")).toHaveValue("10"); await expect(p.locator("#bl")).toContainText("<svg onload"); await open(p, "/?b#p=%%%junk"); await expect(ans(p)).toContainText("days off"); expect(hit).toBe(false);
});
test("exports", async ({ page: p }) => {
  await open(p); const get = async (id: string) => { const [d] = await Promise.all([p.waitForEvent("download"), p.locator(id).click()]); return [d.suggestedFilename(), fs.readFileSync(await d.path(), "utf8")]; };
  const [n, ics] = await get("#ics"); expect(n).toBe("leave-plan-2027.ics"); const ev = new ICAL.Component(ICAL.parse(ics)).getAllSubcomponents("vevent").map((v: any) => new ICAL.Event(v)); expect(ev.filter((e: any) => /off/.test(e.summary)).length).toBe(10); const a = ev.find((e: any) => e.startDate.toString() === "2027-04-15")!; expect(a.endDate.toString()).toBe("2027-04-20"); expect(ev.some((e: any) => /^Apply for leave: Fri 16 Apr/.test(e.summary) && e.startDate.toString() === "2027-03-18")).toBe(true);
  await p.locator("#rem").uncheck(); expect((await get("#ics"))[1].match(/BEGIN:VEVENT/g)!.length).toBe(10); const [, csv] = await get("#csv"); expect(csv.trim().split("\r\n").length).toBe(11);
  await expect(p.getByRole("link", { name: /Google Calendar\s*: add 15–19 Apr/ })).toHaveAttribute("href", /dates=20270415%2F20270420/);
});
test("share link round trip, share card", async ({ page: p, context, browserName }) => {
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(p); await p.locator("[name=list]").selectOption("telangana"); await leaves(p, 7); await day(p, 1, 13).click(); const want = await ans(p).textContent(); await p.locator("#share").click(); await p.locator("#sh-link").click(); await expect(p.locator("#lk")).not.toBeEmpty();
  const url = browserName === "chromium" ? await p.evaluate(() => navigator.clipboard.readText()) : (await p.locator("#lk").textContent())!; test.skip(!url.startsWith("http"), "clipboard cannot be read here"); const q = await (await context.browser()!.newContext()).newPage(); await q.clock.setFixedTime(new Date("2026-12-23T10:00:00+05:30")); await q.goto(url); await expect(ans(q)).toHaveText(want!); await expect(q.locator("#sh")).toBeVisible(); await expect(day(q, 1, 13)).toHaveClass(/k/);
  expect(await q.evaluate(() => localStorage.getItem("lp.now"))).toBeNull(); await q.locator("#sh-keep").click(); await expect(q.locator("#sh")).toBeHidden(); expect(await q.evaluate(() => localStorage.getItem("lp.now"))).toContain("telangana");
  const px = () => p.evaluate(() => { const c = document.getElementById("cv") as HTMLCanvasElement, d = c.getContext("2d")!.getImageData(0, 150, 1080, 1).data; let runs = 0, was = -1; for (let i = 0; i < d.length; i += 4) if (d[i] !== was) { was = d[i]; runs++; } return runs; });
  expect(await px()).toBeLessThan(9); await p.locator("#sd").check(); expect(await px()).toBeGreaterThan(12); // without dates the ribbon gives no positions away
});
test("found in review: kept restricted holidays, last month, shared link in an open tab, safe-mode taps", async ({ page: p }) => {
  await open(p); await p.locator("summary").first().click(); await p.locator("[name=p]").selectOption("2"); await p.getByRole("button", { name: "Keep 1–3 Jan" }).click(); await expect(p.locator("#bl li").first()).toContainText("Use a restricted holiday on Fri 1 Jan"); await expect(ans(p)).toHaveText("47 days off in 12 breaks, using 10 leaves and 2 restricted holidays"); await expect(p.getByRole("button", { name: "Keep 1–3 Jan" })).toHaveAttribute("aria-pressed", "true");
  await p.locator("#g-value").check(); await expect(ans(p)).toHaveText("12 days off in 4 breaks, using 0 leaves"); await p.locator("[name=list]").selectOption("delhi"); await expect(p.locator("#chg")).toContainText("were cleared"); await p.locator("[name=list]").selectOption("central"); await p.locator("[name=p]").selectOption("0");
  for (const m of ["January", "February", "March", "April", "June", "July", "August", "September", "October", "November", "December"]) await p.getByLabel(m, { exact: true }).uncheck(); await p.getByLabel("May", { exact: true }).click(); await expect(p.locator("#mo1")).toHaveText("Keep at least one month."); await expect(p.getByLabel("May", { exact: true })).toBeChecked(); await expect(p.getByLabel("June", { exact: true })).not.toBeChecked();
  await p.evaluate(() => { location.hash = "#p=" + btoa(JSON.stringify({ l: "kerala", n: 4 })); }); await expect(p.locator("#sh")).toBeVisible(); await expect(p.locator("[name=list]")).toHaveValue("kerala");
});
test("saved plans", async ({ page: p }) => {
  await open(p); await p.locator("#save").click(); await expect(p.locator("#sv")).toHaveText("Saved plans (1)"); await leaves(p, 3); await p.locator("#save").click(); await p.locator("[data-name='1']").fill("Short year"); await p.locator("[data-name='1']").press("Tab");
  await p.locator("[data-dup='1']").click(); await expect(p.locator("[data-name='2']")).toHaveValue("Short year (copy)"); await p.locator("[data-del='2']").click(); await p.reload(); await p.locator("#sv").click(); await expect(p.locator("[data-name='1']")).toHaveValue("Short year"); await p.locator("[data-open='0']").click(); await expect(p.locator("[name=n]")).toHaveValue("10");
  await p.locator("#wipe").click(); await expect(p.locator("#sv")).toHaveText("Saved plans"); await expect(p.locator("#wiped")).toContainText("Deleted"); await p.reload(); await expect(ans(p)).toHaveText("41 days off in 10 breaks, using 10 leaves");
});
test("returning later: past days get no leave, and a moved holiday is announced", async ({ page: p }) => {
  await open(p); await open(p, "/?x", "2027-06-20T09:00:00+05:30"); await expect(p.locator("#nx")).toContainText("Your next break is in"); expect(await p.locator("#cal td.l").evaluateAll(a => Math.min(...a.map(e => +e.id.slice(1))))).toBeGreaterThanOrEqual(D(6, 20));
  await p.evaluate(() => { const s = JSON.parse(localStorage["lp.seen"]); s.central["Id-ul-Fitr"] = 69; localStorage["lp.seen"] = JSON.stringify(s); }); await p.reload(); await expect(p.locator("#chg")).toHaveText("1 holiday in your plan changed: Id-ul-Fitr is now Wed 10 Mar (was Thu 11 Mar).");
});
test("keyboard only", async ({ page: p, browserName }) => {
  test.skip(browserName === "webkit", "Safari tabs to form fields only by default"); await open(p); await p.locator("#d0").focus(); await p.keyboard.press("ArrowDown"); await expect(p.locator("#d7")).toBeFocused(); await p.keyboard.press("ArrowRight"); await p.keyboard.press("PageDown"); await expect(day(p, 2, 9)).toBeFocused(); await p.keyboard.press("Home"); await expect(day(p, 2, 8)).toBeFocused(); await p.keyboard.press("Enter"); await expect(day(p, 2, 8)).toHaveClass(/k/); await expect(p.locator("#live")).toContainText("Mon 8 Feb marked as leave");
  await expect(day(p, 2, 8)).toHaveAttribute("aria-label", /Monday 8 February 2027, leave you are taking/); expect(await p.locator("#cal td[tabindex='0']").count()).toBe(1);
  await p.locator("[name=list]").focus(); const got = new Set<string>(); for (let i = 0; i < 170; i++) { await p.keyboard.press("Tab"); got.add(await p.evaluate(() => { const e = document.activeElement as HTMLElement; return e.id || (e as any).name || e.dataset.keep && "keep" || e.dataset.cut && "cut" || e.tagName; })); } for (const k of ["week", "n", "keep", "cut", "ics", "share", "save", "sv"]) expect([...got]).toContain(k);
});
test("offline after the first visit", async ({ page: p, context, browserName }) => {
  test.skip(browserName !== "chromium", "service worker control needs Chromium"); await open(p); await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await expect.poll(() => p.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).length)).toBeGreaterThan(40);
  await context.setOffline(true); await p.reload(); await expect(ans(p)).toContainText("41 days off"); await p.goto("/holidays-2027/karnataka/"); await expect(p.locator("h1")).toHaveText("Karnataka holidays 2027");
});
for (const scheme of ["light", "dark"] as const) test("accessibility, " + scheme, async ({ page: p }) => {
  await p.emulateMedia({ colorScheme: scheme }); for (const u of ["/", "/long-weekends-2027/", "/long-weekends-2027/karnataka/", "/holidays-2027/maharashtra/", "/central-government-holidays-2027/", "/march-2027-holidays/", "/methodology/"]) {
    await p.goto(u); if (u === "/") { await p.locator("summary").first().click(); await p.locator("#sv").click(); } const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]).analyze(); expect(r.violations.map(v => [u, v.id, v.nodes.slice(0, 2).map(n => n.html.slice(0, 120))])).toEqual([]);
    expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), u + " scrolls sideways").toBeLessThanOrEqual(0);
  }
  await p.goto("/"); await expect(p.locator("body")).toHaveClass("live"); await p.locator("[name=list]").selectOption("company"); expect((await new AxeBuilder({ page: p }).include("#co").analyze()).violations.map(v => v.id)).toEqual([]);
});
test("a tap re-plans without visible lag, and the page does not jump", async ({ page: p, browserName }) => {
  test.skip(browserName !== "chromium"); await open(p); const cdp = await p.context().newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); const t = await p.evaluate(async () => { const out: number[] = []; for (const id of ["d12", "d40", "d41", "d12"]) { const a = performance.now(); document.getElementById(id)!.click(); out.push(performance.now() - a); await new Promise(r => setTimeout(r, 250)); } return out.sort((a, b) => a - b)[1]; }); console.log("re-plan and redraw, 4x slower CPU:", Math.round(t), "ms"); expect(t).toBeLessThan(100);
});
