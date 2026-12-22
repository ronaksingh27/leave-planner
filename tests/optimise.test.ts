import { test } from "node:test"; import assert from "node:assert/strict"; import * as fc from "fast-check"; import fs from "node:fs";
import { optimise, findBreaks, bridges, BIG, type Input, type Goal, type Plan } from "../src/optimise.ts";
import { toInput, pack, DEFAULTS, WEEKS, N } from "../src/calendar.ts"; import { parseIso, range } from "../src/dates.ts";

// ---- exhaustive reference, written without looking at the DP ----
type Score = [number, number, number, number, number]; // goal, days, -leave, breaks, -picks
const better = (a: Score, b: Score) => { for (let i = 0; i < 5; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };
function score(x: Input, kind: number[]): Score {
  const bs: { from: number; days: number }[] = []; let start = -1, sp = false;
  for (let d = 0; d <= x.n; d++) {
    const off = d < x.n && (x.weekly[d] || x.holiday[d] || kind[d]);
    if (off) { if (start < 0) { start = d; sp = false; } if ((x.holiday[d] && (x.plain || !x.weekly[d])) || kind[d] === 2 || (kind[d] && (x.plain || x.booked?.[d] || x.must?.[d]))) sp = true; }
    else if (start >= 0) { if (sp && d - start >= x.min) bs.push({ from: start, days: d - start }); start = -1; }
  }
  const g = x.goal === "most" ? 0 : x.goal === "big" ? +bs.some(b => b.days >= BIG) : new Set(bs.map(b => x.quarter!(b.from)).filter(q => q >= 0)).size;
  return [g, bs.reduce((s, b) => s + b.days, 0), -kind.filter(k => k === 1).length, bs.length, -kind.filter(k => k === 2).length];
}
function brute(x: Input): Score {
  const kind = Array(x.n).fill(0); let best: Score | null = null;
  const free: number[] = []; let left = x.leaves, forced = 0;
  for (let d = 0; d < x.n; d++) if (!x.weekly[d] && !x.holiday[d]) { if (x.booked![d]) { kind[d] = 1; forced++; } else if (x.must![d]) { free.unshift(d); forced++; } else if (!x.noLeave![d]) free.push(d); }
  left = Math.max(left, forced) - kind.filter(k => k === 1).length;
  const rec = (i: number, l: number, r: number) => {
    if (i === free.length || (l === 0 && r === 0 && !x.must![free[i]])) { const s = score(x, kind); if (!best || better(s, best)) best = s; return; }
    const d = free[i];
    if (!x.must![d]) rec(i + 1, l, r);
    if (l) { kind[d] = 1; rec(i + 1, l - 1, r); }
    if (r && x.rh![d]) { kind[d] = 2; rec(i + 1, l, r - 1); }
    kind[d] = 0;
  };
  rec(0, left, x.picks); return best!;
}
const planScore = (x: Input, p: Plan): Score => { const k = Array(x.n).fill(0); p.leave.forEach(d => k[d] = 1); p.picks.forEach(d => k[d] = 2); return score(x, k); };

let seed = 20270415; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
function randomInput(maxCombos: number): Input {
  for (;;) {
    const n = int(8, 60), first = int(0, 6), wk = [[5, 6], [6], [5, 6], [4, 5, 6], [2], [0, 3, 6]][int(0, 5)], leaves = int(0, 6), picks = int(0, 2), a = (p: number) => Uint8Array.from({ length: n }, () => +(rnd() < p));
    const goal = (["most", "big", "spread"] as Goal[])[int(0, 2)], Q = int(5, 20);
    const x: Input = { n, weekly: Uint8Array.from({ length: n }, (_, d) => +wk.includes((d + first) % 7)), holiday: a(rnd() * .2), rh: a(.08), noLeave: a(rnd() < .3 ? .2 : rnd() < .5 ? .7 : 0), booked: a(rnd() < .2 ? .04 : 0), must: a(rnd() < .2 ? .04 : 0), leaves, picks, min: int(2, 5), goal, plain: rnd() < .4, quarter: d => (Math.floor(d / Q) > 3 ? -1 : Math.floor(d / Q)) };
    let free = 0; for (let d = 0; d < n; d++) if (!x.weekly[d] && !x.holiday[d] && !x.booked![d] && (x.must![d] || !x.noLeave![d])) free++;
    let c = 0, t = 1; const k = leaves + picks; for (let i = 0; i <= k; i++) { c += t; t = t * (free - i) / (i + 1); } if (c <= maxCombos) return x;
  }
}
test("DP equals exhaustive search on 10,000 random calendars (all goals, all tie-breaks)", { timeout: 9e5 }, () => {
  const seen: Record<string, number> = {}; let full = 0;
  for (let i = 0; i < 10000; i++) {
    const x = randomInput(i % 50 ? 6000 : 400000), p = optimise(x), b = brute(x); seen[x.goal] = (seen[x.goal] ?? 0) + 1; if (x.leaves === 6 && x.n > 40) full++;
    assert.deepEqual(planScore(x, p), b, `case ${i} ${JSON.stringify({ ...x, weekly: [...x.weekly as any], holiday: [...x.holiday as any], rh: [...x.rh as any], noLeave: [...x.noLeave as any], booked: [...x.booked as any], must: [...x.must as any] })}`);
  }
  console.log("# cases by goal", seen, "of which 40+ days with 6 leaves", full);
});
const arr = (n: number, w = 1) => fc.array(fc.oneof({ weight: 8, arbitrary: fc.constant(0) }, { weight: w, arbitrary: fc.constant(1) }), { minLength: n, maxLength: n });
const gen: fc.Arbitrary<Input> = fc.record({ holiday: arr(120), rh: arr(120), noLeave: arr(120, 2), booked: fc.oneof(fc.constant(Array(120).fill(0)), arr(120)), leaves: fc.integer({ min: 0, max: 25 }), picks: fc.integer({ min: 0, max: 3 }), min: fc.integer({ min: 2, max: 6 }) as fc.Arbitrary<number>, goal: fc.constantFrom<Goal>("most", "big", "spread"), plain: fc.boolean(), wk: fc.constantFrom([5, 6], [6]) })
  .map((r: any) => ({ ...r, n: 120, weekly: Array.from({ length: 120 }, (_, d) => +r.wk.includes(d % 7)), quarter: (d: number) => Math.floor(d / 30) }) as Input);
test("properties", async () => {
  await fc.assert(fc.property(gen, (x: Input) => {
    const p = optimise(x), base = optimise({ ...x, leaves: 0, picks: 0, booked: undefined });
    assert(p.leaveUsed <= p.budget); assert(p.over || p.leaveUsed <= x.leaves); assert(p.picksUsed <= x.picks);
    for (const d of p.leave) { assert(!x.weekly[d] && !x.holiday[d]); assert(x.booked![d] || !x.noLeave![d]); }
    for (const d of p.picks) assert(x.rh![d] && !x.weekly[d] && !x.holiday[d] && !x.noLeave![d]);
    for (let d = 0; d < x.n; d++) if (x.booked![d] && !x.weekly[d] && !x.holiday[d]) assert(p.leave.includes(d));
    assert(p.days >= base.days);
    if (x.goal === "most") assert(optimise({ ...x, leaves: x.leaves + 1 }).days >= p.days);
  }), { numRuns: 1500, seed: 7 });
});
test("blocking a day the plan does not use changes nothing; blocking a used one never helps", async () => {
  await fc.assert(fc.property(gen, fc.nat(119), (x: Input, d: number) => {
    const p = optimise(x), y = { ...x, noLeave: [...x.noLeave as number[]] }; y.noLeave[d] = 1; const q = optimise(y);
    const used = p.leave.includes(d) || p.picks.includes(d);
    if (!used) assert.deepEqual(planScore(y, q), planScore(x, p)); else assert(!better(planScore(y, q), planScore(x, p)));
  }), { numRuns: 800, seed: 8 });
});
const load = (s: string) => pack(JSON.parse(fs.readFileSync(`data/holidays/${s}.json`, "utf8")).holidays);
test("golden: central 2027 bridges worked out by hand in VERIFY.md", () => {
  const x = toInput(load("central"), DEFAULTS), D = parseIso, find = (a: string, b: string) => bridges(x).find(q => q.from === D(a) && q.to === D(b));
  const top = bridges(x)[0]; assert.deepEqual([range(top.from, top.to), top.days, top.leave.length], ["15–19 Apr", 5, 1]);
  assert.deepEqual(find("2027-04-15", "2027-04-19")!.leave, [D("2027-04-16")]);
  for (const [a, b, days, lv] of [["2027-01-23", "2027-01-26", 4, 1], ["2027-03-20", "2027-03-23", 4, 1], ["2027-03-23", "2027-03-28", 6, 2], ["2027-03-20", "2027-03-28", 9, 3], ["2027-05-15", "2027-05-20", 6, 2], ["2027-05-20", "2027-05-23", 4, 1], ["2027-05-15", "2027-05-23", 9, 3], ["2027-03-06", "2027-03-10", 5, 2]] as const)
    assert.deepEqual([find(a, b)?.days, find(a, b)?.leave.length], [days, lv], `${a}–${b}`);
  const free = optimise({ ...x, leaves: 0 }); assert.deepEqual(free.breaks.map(b => range(b.from, b.to)), ["26–28 Mar", "17–19 Apr", "15–17 May", "29–31 Oct"]); assert.equal(free.days, 12);
});
test("edge cases", () => {
  const h = load("central");
  assert.equal(optimise(toInput(h, { ...DEFAULTS, leaves: 0 })).leaveUsed, 0);
  const all = optimise(toInput(h, { ...DEFAULTS, leaves: 400 })); assert.equal(all.breaks.length, 1); assert.equal(all.days, 367); // 1 Jan 2027 – 2 Jan 2028
  const none = optimise(toInput(h, { ...DEFAULTS, block: Array.from({ length: N }, (_, i) => i) })); assert.equal(none.leaveUsed, 0); assert.equal(none.days, 12);
  const six = optimise(toInput(h, { ...DEFAULTS, week: WEEKS.sun })); assert(six.leaveUsed <= 10);
  const ye = optimise(toInput([], { ...DEFAULTS, leaves: 5, must: [parseIso("2027-12-27"), parseIso("2027-12-28"), parseIso("2027-12-29"), parseIso("2027-12-30"), parseIso("2027-12-31")] }));
  assert.equal(range(ye.breaks[0].from, ye.breaks[0].to), "25 Dec – 2 Jan 2028"); assert.equal(ye.breaks[0].days, 9);
  const kept = optimise(toInput(h, { ...DEFAULTS, picks: 2, pick: [0] })); assert(kept.picks.includes(0) && !kept.leave.includes(0)); assert.equal(kept.days, 47); assert(!optimise(toInput(h, { ...DEFAULTS, picks: 0, pick: [0] })).picks.length);
  assert.equal(optimise(toInput([], DEFAULTS)).days, 0); assert(optimise(toInput([], { ...DEFAULTS, plain: true })).days === 30);
  const o = optimise(toInput(h, { ...DEFAULTS, leaves: 1, booked: [3, 4, 5] })); assert(o.over); assert.equal(o.leaveUsed, 3);
  const safe = optimise(toInput(h, { ...DEFAULTS, safe: true })); for (const m of h.filter(q => q.m && !q.k)) assert(!safe.leave.includes(m.d));
});
test("speed: a re-plan on the real calendar", () => {
  const x = toInput(load("central"), { ...DEFAULTS, leaves: 24, picks: 2 }); optimise(x);
  for (const goal of ["most", "big", "spread"] as Goal[]) { const t = performance.now(); for (let i = 0; i < 10; i++) optimise({ ...x, goal }); const ms = (performance.now() - t) / 10; console.log("#", goal, ms.toFixed(1), "ms"); assert(ms < 50); }
});
