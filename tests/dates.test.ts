import { test } from "node:test"; import assert from "node:assert/strict";
import * as D from "../src/dates.ts";
test("weekday, round trip and month lengths for 1970–2100, against UTC Date", () => {
  for (let n = D.dayOf(1970, 1, 1); n < D.dayOf(2100, 12, 31); n++) {
    const u = new Date(Date.UTC(2027, 0, 1) + n * 864e5);
    assert.equal(D.iso(n), u.toISOString().slice(0, 10));
    assert.equal(D.weekday(n), (u.getUTCDay() + 6) % 7);
    if (n % 97 === 0) assert.equal(D.parseIso(D.iso(n)), n);
  }
});
test("known anchors", () => {
  assert.equal(D.long(0), "Friday 1 January 2027");
  assert.equal(D.long(D.dayOf(2028, 1, 1)), "Saturday 1 January 2028");
  assert.equal(D.dayOf(2028, 1, 1), 365);
});
test("leap years", () => {
  assert.equal(D.monthLength(2027, 2), 28); assert.equal(D.monthLength(2028, 2), 29);
  assert.equal(D.isLeap(2100), false); assert.equal(D.isLeap(2000), true);
  assert.equal(D.dayOf(2028, 3, 1) - D.dayOf(2028, 2, 28), 2);
  assert.throws(() => D.parseIso("2027-02-29")); assert.equal(D.iso(D.parseIso("2028-02-29")), "2028-02-29");
});
test("ISO weeks at year edges", () => {
  const w = (s: string) => D.isoWeek(D.parseIso(s)).join("-W");
  assert.equal(w("2027-01-01"), "2026-W53"); assert.equal(w("2027-01-03"), "2026-W53"); assert.equal(w("2027-01-04"), "2027-W1");
  assert.equal(w("2027-12-31"), "2027-W52"); assert.equal(w("2028-01-02"), "2027-W52"); assert.equal(w("2028-01-03"), "2028-W1");
  assert.equal(w("2024-12-30"), "2025-W1");
});
test("ranges", () => {
  const r = (a: string, b: string) => D.range(D.parseIso(a), D.parseIso(b));
  assert.equal(r("2027-04-15", "2027-04-19"), "15–19 Apr"); assert.equal(r("2027-10-30", "2027-11-02"), "30 Oct – 2 Nov");
  assert.equal(r("2027-12-25", "2028-01-02"), "25 Dec – 2 Jan 2028"); assert.equal(r("2027-03-10", "2027-03-10"), "10 Mar");
});
test("today uses the local calendar day, whatever the timezone", () => {
  assert.equal(D.today(new Date(2027, 3, 15, 0, 0, 1)), D.dayOf(2027, 4, 15));
  assert.equal(D.today(new Date(2027, 3, 15, 23, 59, 59)), D.dayOf(2027, 4, 15));
});
test("Saka calendar", () => {
  const s = (x: string) => D.saka(D.parseIso(x)).join(" ");
  assert.equal(s("2027-03-22"), "1949 Chaitra 1"); assert.equal(s("2027-03-21"), "1948 Phalguna 30"); assert.equal(s("2027-01-26"), "1948 Magha 6");
  assert.equal(s("2028-03-21"), "1950 Chaitra 1");
});
