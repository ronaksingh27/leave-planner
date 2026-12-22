// Lighthouse (mobile) on four page types. Fails under: performance 100, others 95, LCP 1.2 s, CLS 0.02. Each page gets up to three tries, as shared machines are noisy.
import { launch } from "chrome-launcher"; import lighthouse from "lighthouse"; import { spawn } from "node:child_process";
const srv = spawn("node", ["scripts/serve.ts", "4180"]); await new Promise(r => setTimeout(r, 800));
const chrome = await launch({ chromePath: process.env.CHROME, chromeFlags: ["--headless=new", "--no-sandbox"] }); let fail = false;
for (const u of ["/", "/long-weekends-2027/karnataka/", "/central-government-holidays-2027/", "/march-2027-holidays/"]) {
  let ok = false, line = "";
  for (let i = 0; i < 3 && !ok; i++) {
    const r = (await lighthouse("http://localhost:4180" + u, { port: chrome.port, output: "json", logLevel: "error" }))!.lhr, s = Object.fromEntries(Object.entries(r.categories).map(([k, c]) => [k, Math.round(c.score! * 100)])), lcp = r.audits["largest-contentful-paint"].numericValue!, cls = r.audits["cumulative-layout-shift"].numericValue!, tbt = r.audits["total-blocking-time"].numericValue!;
    ok = s.performance === 100 && s.accessibility >= 95 && s["best-practices"] >= 95 && s.seo >= 95 && lcp < 1200 && cls < .02;
    line = `${ok ? "ok  " : "FAIL"} ${u}  performance ${s.performance}, accessibility ${s.accessibility}, best practices ${s["best-practices"]}, SEO ${s.seo}, LCP ${(lcp / 1000).toFixed(2)} s, CLS ${cls.toFixed(3)}, TBT ${Math.round(tbt)} ms`;
    if (!ok) line += "\n     " + Object.values(r.audits).filter(a => a.score !== null && a.score < .9).map(a => a.id).join(", ");
  }
  console.log(line); fail ||= !ok;
}
chrome.kill(); srv.kill(); process.exit(fail ? 1 : 0);
