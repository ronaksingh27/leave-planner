import { test } from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import ICAL from "ical.js";
import { toIcs, toCsv, gcal } from "../src/exports.ts"; import { optimise } from "../src/optimise.ts"; import { toInput, pack, DEFAULTS } from "../src/calendar.ts"; import { iso } from "../src/dates.ts";
for (const slug of ["central", "maharashtra", "west-bengal"]) test("ICS and CSV for " + slug, () => {
  const h = pack(JSON.parse(fs.readFileSync(`data/holidays/${slug}.json`, "utf8")).holidays), p = optimise(toInput(h, { ...DEFAULTS, leaves: 15, picks: 2 }));
  const text = toIcs(p, h, "20261223T000000Z", true, -10); for (const l of text.split("\r\n")) assert(Buffer.byteLength(l) <= 75);
  const evs = new ICAL.Component(ICAL.parse(text)).getAllSubcomponents("vevent").map((v: any) => new ICAL.Event(v));
  const br = evs.filter((e: any) => e.uid.startsWith("break-")); assert.equal(br.length, p.breaks.length); assert.equal(new Set(evs.map((e: any) => e.uid)).size, evs.length);
  br.forEach((e: any, i: number) => { const b = p.breaks[i]; assert(e.startDate.isDate && e.endDate.isDate); assert.equal(e.startDate.toString(), iso(b.from)); assert.equal(e.endDate.toString(), iso(b.to + 1)); assert.equal(e.endDate.subtractDate(e.startDate).days + 7 * e.endDate.subtractDate(e.startDate).weeks, b.days); });
  assert.equal(evs.length - br.length, p.breaks.filter(b => b.leave.length && b.from - 28 >= -10).length);
  const rows = toCsv(p, h).trim().split("\r\n"); assert.equal(rows.length, p.breaks.length + 1); assert.match(gcal(p.breaks[0], h), /dates=\d{8}%2F\d{8}/);
});
test("CSV neutralises spreadsheet formulas", () => { const h = [{ d: 25, n: '=HYPERLINK("x")', k: 0, m: 0 }] as any; assert.match(toCsv(optimise(toInput(h, DEFAULTS)), h), /"'=HYPERLINK/); });
