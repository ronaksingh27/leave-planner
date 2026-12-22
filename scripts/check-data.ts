// Validates every holiday list: schema, weekday, Saka date, duplicates, sources, moon flags.
import Ajv from "ajv"; import fs from "node:fs"; import * as D from "../src/dates.ts";
const str = { type: "string", minLength: 1 };
const schema = { type: "object", required: ["slug", "name", "year", "as_of", "authority", "notification", "notified_on", "source", "source_host", "notes", "holidays"],
  properties: { slug: str, name: str, year: { const: 2027 }, as_of: { pattern: "^\\d{4}-\\d\\d-\\d\\d$" }, authority: str, notification: str, notified_on: { pattern: "^2026-\\d\\d-\\d\\d$" }, source: { type: "string", pattern: "^https://" }, source_host: { enum: ["official", "copy"] }, restricted_pick: { type: "integer", minimum: 1, maximum: 5 },
    holidays: { type: "array", minItems: 15, items: { type: "object", required: ["date", "name", "kind", "weekday_printed"], additionalProperties: false,
      properties: { date: { pattern: "^2027-\\d\\d-\\d\\d$" }, name: str, kind: { enum: ["gazetted", "restricted", "regional", "community"] }, weekday_printed: { enum: D.WEEKDAYS }, saka: str, serial: {}, local: str, area: str, may_shift: { const: true }, on_weekly_off: { const: true }, state_order: { const: true }, not_bank_holiday: { const: true }, saka_misprint: { const: true } } } } } };
const ok = new (Ajv as any)({ allErrors: true, strict: false }).compile(schema);
// Weekdays the Telangana order itself misprints; its Saka dates confirm the Gregorian ones.
const MISPRINT: Record<string, string[]> = { telangana: ["2027-03-23", "2027-06-16", "2027-08-26", "2027-10-09", "2027-10-10"] };
const errs: string[] = []; let n = 0, sk = 0, moon = 0;
for (const f of fs.readdirSync("data/holidays").sort()) {
  const j = JSON.parse(fs.readFileSync("data/holidays/" + f, "utf8")), e = (m: string) => errs.push(`${f}: ${m}`);
  if (!ok(j)) e(JSON.stringify(ok.errors));
  const seen = new Set();
  for (const h of j.holidays) {
    n++; const d = D.parseIso(h.date), wd = D.WEEKDAYS[D.weekday(d)];
    const mis = MISPRINT[j.slug]?.includes(h.date);
    if ((h.weekday_printed !== wd) !== !!(mis && h.kind === "gazetted")) e(`${h.date} ${h.name}: printed ${h.weekday_printed}, really ${wd}`);
    if (h.saka) { sk++; const [, m, k] = D.saka(d); if ((h.saka !== `${m} ${k}`) !== !!h.saka_misprint) e(`${h.date} ${h.name}: Saka ${h.saka}, computed ${m} ${k}`); }
    const key = h.date + h.name + h.kind; if (seen.has(key)) e(`duplicate ${key}`); seen.add(key);
    if (h.may_shift) moon++;
    if (/fitr|ramzan|ramjan|bakri|zuha|zoha|muharram|moharr?am|milad|meelad/i.test(h.name) && !h.may_shift) e(`${h.name} must be marked may_shift`);
    if (h.on_weekly_off && D.weekday(d) < 5) e(`${h.name} marked as weekly off but is a weekday`);
  }
}
console.log(`${n} entries, ${sk} Saka dates recomputed, ${moon} moon-dependent`); if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
