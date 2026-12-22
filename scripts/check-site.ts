// Checks the built site: unique titles, descriptions and canonicals, links, JSON-LD, sitemaps, budgets, HTML validity,
// and that every number shown is exactly what the optimiser computes from the data files.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { HtmlValidate } from "html-validate"; import { SITE } from "../src/config.ts";
import { optimise, bridges } from "../src/optimise.ts"; import { DEFAULTS, pack, toInput } from "../src/calendar.ts"; import * as D from "../src/dates.ts";
const errs: string[] = [], bad = (m: string) => errs.push(m), gz = (b: Buffer | string) => zlib.gzipSync(b, { level: 9 }).length;
const files: string[] = []; (function walk(d: string) { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? walk(path.join(d, f.name)) : files.push(path.join(d, f.name)); })("dist");
const pages = new Map(files.filter(f => f.endsWith(".html")).map(f => ["/" + path.relative("dist", f).replace(/index\.html$/, ""), fs.readFileSync(f, "utf8")]));
const un = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)), one = (h: string, re: RegExp) => un(re.exec(h)?.[1] ?? "");
const seen: Record<string, Map<string, string>> = { title: new Map(), description: new Map(), canonical: new Map() }, locs = new Set<string>();
for (const s of ["main", "states", "months"]) for (const m of fs.readFileSync(`dist/sitemap-${s}.xml`, "utf8").matchAll(/<loc>(.*?)<\/loc>/g)) locs.add(m[1].replace(SITE.url, ""));
const hv = new HtmlValidate({ extends: ["html-validate:recommended"], rules: { "no-implicit-close": "off", "no-inline-style": "off", "long-title": "off", "no-trailing-whitespace": "off", "require-sri": "off", "prefer-native-element": "off", "no-implicit-button-type": "off", "wcag/h30": "off", "tel-non-breaking": "off", "no-redundant-role": "off", "attribute-boolean-style": "off", "doctype-style": "off", "script-type": "off", "aria-label-misuse": "off", "close-order": "off", "wcag/h32": "off" /* the planner form updates live, there is nothing to submit */ } });
let words = 0;
for (const [u, h] of pages) {
  const v = { title: one(h, /<title>(.*?)<\/title>/), description: one(h, /name="description" content="(.*?)"/), canonical: one(h, /rel="canonical" href="(.*?)"/) };
  for (const [k, s] of Object.entries(v)) { if (u === "/404.html") continue; if (!s) bad(`${u} has no ${k}`); const o = seen[k].get(s); if (o) bad(`${u} and ${o} share a ${k}`); seen[k].set(s, u); }
  if (u !== "/404.html") { if (v.canonical !== SITE.url + u) bad(`${u} canonical is ${v.canonical}`); if (!locs.has(u)) bad(`${u} is not in a sitemap`); }
  if (v.title.length > 75) bad(`${u} title is ${v.title.length} characters`); if (v.description.length > 200 || v.description.length < 50) bad(`${u} description is ${v.description.length} characters`);
  if ((h.match(/<h1/g) ?? []).length !== 1) bad(`${u} needs exactly one h1`); if (/undefined|NaN|\[object/.test(h)) bad(`${u} contains a broken value`);
  if (gz(h) > 14336) bad(`${u} HTML is ${gz(h)} B gzipped`); if (u !== "/" && /<script(?![^>]*type="(application\/ld\+json|speculationrules)")/.test(h)) bad(`${u} loads JavaScript`);
  for (const m of h.matchAll(/ (?:href|src)="(\/[^"#?]*)/g)) if (!fs.existsSync(path.join("dist", m[1].endsWith("/") ? m[1] + "index.html" : m[1]))) bad(`${u} links to missing ${m[1]}`);
  const og = one(h, /og:image" content="(.*?)"/).replace(SITE.url, ""); if (!fs.existsSync("dist" + og)) bad(`${u} share image ${og} missing`);
  for (const m of h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) { const j = JSON.parse(m[1]); if (!j["@context"] || !j["@graph"].every((x: any) => x["@type"])) bad(`${u} JSON-LD`); for (const f of j["@graph"].filter((x: any) => x["@type"] === "FAQPage")) for (const q of f.mainEntity) if (!un(h).includes(q.acceptedAnswer.text) || q.acceptedAnswer.text.includes("&#")) bad(`${u} FAQ answer is not on the page: ${q.name}`); }
  if (!/Last updated \d/.test(h)) bad(`${u} has no last-updated date`);
  const r = await hv.validateString(h); for (const m of r.results.flatMap(x => x.messages).filter(x => x.severity === 2).slice(0, 3)) bad(`${u} HTML: ${m.ruleId} ${m.message}`);
  words += un(h.replace(/<(style|script)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ")).split(/\s+/).length;
}
for (const l of locs) if (!pages.has(l)) bad(`sitemap lists missing ${l}`);
const js = files.filter(f => f.endsWith(".js") && !f.endsWith("sw.js")).reduce((s, f) => s + gz(fs.readFileSync(f)), 0); if (js > 20480) bad(`planner JS is ${js} B gzipped`);
const home = pages.get("/")!, weight = gz(home) + js + gz(fs.readFileSync("dist/icon.svg")); if (weight > 102400) bad("home is over 100 KB");
// Numbers, recomputed here from the data files rather than taken from the build
const drawn = JSON.parse(fs.readFileSync("public/og/numbers.json", "utf8"));
for (const f of fs.readdirSync("data/holidays")) {
  const l = JSON.parse(fs.readFileSync("data/holidays/" + f, "utf8")), hs = pack(l.holidays), p = optimise(toInput(hs, DEFAULTS)), free = optimise(toInput(hs, { ...DEFAULTS, leaves: 0 })), b = bridges(toInput(hs, DEFAULTS))[0];
  const has = (u: string, ...t: string[]) => { for (const x of t) if (!un(pages.get(u)!).includes(x)) bad(`${u} should say “${x}”`); };
  if (JSON.stringify(drawn[l.slug]?.slice(1)) !== JSON.stringify([p.days, p.breaks.length, p.leaveUsed])) bad(`share image for ${l.slug} says ${drawn[l.slug]}, should be ${p.days}/${p.breaks.length}/${p.leaveUsed}. Run npm run og`);
  if (l.slug === "central") { has("/", `<title>Leave Planner 2027: turn 10 leaves into ${p.days} days off`, `${p.days} days off in ${p.breaks.length} breaks`, `>${p.days} days off</b> in ${p.breaks.length} breaks, using ${p.leaveUsed} leaves`); has("/long-weekends-2027/", `${free.breaks.length} free, ${p.breaks.length} with 10 leaves`); has("/best-days-to-take-leave-2027/", `${D.short(b.leave[0])} gives ${b.days} days off`); continue; }
  const u = `/long-weekends-2027/${l.slug}/`; has(u, `Long weekends 2027 in ${l.name}: ${p.breaks.length} breaks, best one ${b.days} days for ${b.leave.length} leave`, `10 leaves give ${p.days} days off in ${p.breaks.length} breaks`, `${free.breaks.length} long weekends need no leave`);
  for (const h of l.holidays.filter((h: any) => h.kind === "gazetted")) { const [, m, d] = h.date.split("-").map(Number); if (!un(pages.get(`/holidays-2027/${l.slug}/`)!).includes(`<td>${d} ${D.MONTHS[m - 1]}<td>${D.WEEKDAYS[D.weekday(D.parseIso(h.date))]}<td>${h.name}`)) bad(`${l.slug}: ${h.date} ${h.name} missing from its table`); }
}
console.log(`${pages.size} pages, ${words} words. JS ${js} B, home ${weight} B total, all gzipped.`); if (errs.length) { console.error([...new Set(errs)].slice(0, 60).join("\n")); process.exit(1); } console.log("Site checks passed.");
