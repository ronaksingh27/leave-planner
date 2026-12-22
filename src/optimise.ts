// Exact leave optimiser: dynamic programming over days. No heuristics.
// Definitions (METHOD.md): a break is a run of consecutive off days, at least `min` long, built around a
// holiday that falls on a workday (full or restricted), or around leave the user fixed themselves. With `plain` on,
// any holiday or leave day is enough, so a lone Friday off also counts. Only leave days cost leave.
export type Goal = "most" | "big" | "spread";
export interface Input {
  n: number;                 // number of days
  weekly: ArrayLike<number>; // 1 = weekly off
  holiday: ArrayLike<number>;// 1 = holiday (always off)
  rh?: ArrayLike<number>;    // 1 = restricted holiday that may be picked
  noLeave?: ArrayLike<number>;  // 1 = no leave or restricted holiday may be placed here
  booked?: ArrayLike<number>;   // 1 = leave already booked here (costs leave if a workday)
  must?: ArrayLike<number>;     // 1 = must be off (leave or a restricted holiday)
  pick?: ArrayLike<number>;     // 1 = a restricted holiday the user has settled on (kept while `picks` allows)
  leaves: number; picks: number; min: number; goal: Goal;
  plain?: boolean;           // count breaks made only of weekends and suggested leave
  quarter?: (d: number) => number; // quarter 0–3 of a day, or -1 for none (goal "spread")
}
export interface Break { from: number; to: number; days: number; leave: number[]; picks: number[] }
export interface Plan { days: number; leaveUsed: number; picksUsed: number; breaks: Break[]; leave: number[]; picks: number[]; budget: number; over: boolean; goalMet: boolean }

export const BIG = 7;
const BONUS = 1e6, DAY = 1e3; // value = goal bonus, then days, then number of breaks

/** Breaks in a finished calendar. Shared by the optimiser output, the tests and the no-leave baseline. */
export function findBreaks(n: number, min: number, off: (d: number) => boolean, special: (d: number) => boolean, leave: (d: number) => boolean, pick: (d: number) => boolean): Break[] {
  const out: Break[] = [];
  for (let d = 0; d < n; d++) {
    if (!off(d)) continue;
    let e = d, sp = false; const l: number[] = [], p: number[] = [];
    for (; e < n && off(e); e++) { sp ||= special(e); if (leave(e)) l.push(e); else if (pick(e)) p.push(e); }
    if (sp && e - d >= min) out.push({ from: d, to: e - 1, days: e - d, leave: l, picks: p });
    d = e;
  }
  return out;
}

export function optimise(x: Input): Plan {
  const { n, goal } = x, min = Math.max(1, x.min), z = new Uint8Array(n);
  const rh = x.rh ?? z, no = x.noLeave ?? z, booked = x.booked ?? z, must = x.must ?? z;
  // What each day allows: 1 = work, 2 = leave, 4 = restricted holiday, 8 = already off
  const opt = new Uint8Array(n); let forced = 0, settled = 0;
  for (let d = 0; d < n; d++) {
    if (x.weekly[d] || x.holiday[d]) opt[d] = 8;
    else if (booked[d]) { opt[d] = 2; forced++; }
    else if (x.pick?.[d] && rh[d] && settled < x.picks) { opt[d] = 4; settled++; }
    else if (must[d]) { opt[d] = 2 | (rh[d] && x.picks > 0 ? 4 : 0); forced++; }
    else opt[d] = no[d] ? 1 : 1 | 2 | (rh[d] ? 4 : 0);
  }
  // Days the user has fixed are kept even if they exceed the budget; the plan is then flagged.
  const L = Math.max(Math.floor(x.leaves), forced), R = Math.max(0, x.picks), over = forced > Math.floor(x.leaves);
  const cap = goal === "big" ? Math.max(BIG, min) : min;
  // Run state. 0: previous day worked. 1: in a run we chose not to count. Then counted runs: 2 + 2 * (length - 1) + (holiday seen),
  // with length capped. Whether to count a run is decided when it starts; a counted run may only end once it is a real break,
  // so every counted total is achievable and the best one is found exactly.
  const S = 2 + 2 * cap, B = goal === "most" ? 1 : 2, W = R + 1, size = S * B * W * (L + 1);
  // Index = ((leave * W + picks) * B + goal bit) * S + run
  let cur = new Float64Array(size).fill(-1), nxt = new Float64Array(size); cur[0] = 0;
  const from = new Int32Array(n * size), q = x.quarter ?? (() => -1);
  const done = (s: number) => s < 2 || (s & 1 && (s >> 1) >= min); // length = s >> 1, holiday seen = s & 1
  let seen = 0;
  for (let d = 0; d < n; d++) {
    nxt.fill(-1); const o = opt[d], base = d * size, lTop = Math.min(L, seen), Q = q(d);
    if (o & 2) seen++;
    const reset = goal === "spread" && d > 0 && Q !== q(d - 1), own = x.plain || booked[d] || must[d] ? 1 : 0;
    for (let l = 0; l <= lTop; l++) for (let r = 0; r < W; r++) for (let b0 = 0; b0 < B; b0++) {
      const row = ((l * W + r) * B + b0) * S, b = reset ? 0 : b0; // the bit: a 7-day break exists / this quarter has a break
      for (let s = 0; s < S; s++) {
        const v = cur[row + s]; if (v < 0) continue;
        const go = (t: number, l2: number, r2: number, b2: number, v2: number) => {
          const k = ((l2 * W + r2) * B + b2) * S + t;
          if (v2 > nxt[k]) { nxt[k] = v2; from[base + k] = row + s; }
        };
        if (o & 1 && done(s)) go(0, l, r, b, v);
        const rest = (sp: number, l2: number, r2: number) => {
          if (s < 2) go(1, l2, r2, b, v);
          if (s === 1) return;
          const len = s ? Math.min((s >> 1) + 1, cap) : 1; let v2 = v + DAY + (s ? 0 : 1), b2 = b;
          if (goal === "spread" ? !s && Q >= 0 && !b : goal === "big" && !b && len === cap) { b2 = 1; v2 += BONUS; }
          go(2 * len + (s ? s & 1 | sp : sp), l2, r2, b2, v2);
        };
        if (o === 8) rest(x.holiday[d] && (x.plain || !x.weekly[d]) ? 1 : 0, l, r);
        if (o & 2 && l < L) rest(own, l + 1, r);
        if (o & 4 && r < R) rest(1, l, r + 1);
      }
    }
    [cur, nxt] = [nxt, cur];
  }
  for (let k = 0; k < size; k++) if (!done(k % S)) cur[k] = -1;
  // Goal, then days off, then fewer leave days, then more breaks, then fewer restricted holidays.
  let best = -1, bv = -1, bl = 0, br = 0;
  for (let l = 0; l <= L; l++) for (let r = 0; r < W; r++) for (let k = (l * W + r) * B * S, e = k + B * S; k < e; k++) {
    const v = cur[k]; if (v < 0) continue;
    const a = Math.floor(v / DAY), c = Math.floor(bv / DAY);
    if (best < 0 || a > c || (a === c && (l < bl || (l === bl && (v > bv || (v === bv && r < br)))))) { best = k; bv = v; bl = l; br = r; }
  }
  const kind = new Uint8Array(n), stride = S * B;
  if (best >= 0) for (let d = n - 1, k = best; d >= 0; d--) {
    const p = from[d * size + k], a = Math.floor(k / stride), c = Math.floor(p / stride); // row = leave * W + picks
    if (Math.floor(a / W) !== Math.floor(c / W)) kind[d] = 1; else if (a !== c) kind[d] = 2;
    k = p;
  }
  return finish(x, kind, L, over, goal === "most" || bv >= BONUS * (goal === "spread" ? 4 : 1));
}

function finish(x: Input, kind: Uint8Array, budget: number, over: boolean, goalMet: boolean): Plan {
  const off = (d: number) => !!(x.weekly[d] || x.holiday[d] || kind[d]);
  const breaks = findBreaks(x.n, Math.max(1, x.min), off, d => !!((x.holiday[d] && (x.plain || !x.weekly[d])) || kind[d] === 2 || (kind[d] && (x.plain || x.booked?.[d] || x.must?.[d]))), d => kind[d] === 1, d => kind[d] === 2);
  const leave: number[] = [], picks: number[] = [];
  kind.forEach((k, d) => { if (k === 1) leave.push(d); else if (k === 2) picks.push(d); });
  return { days: breaks.reduce((s, b) => s + b.days, 0), leaveUsed: leave.length, picksUsed: picks.length, breaks, leave, picks, budget, over, goalMet };
}

export interface Bridge { from: number; to: number; days: number; leave: number[]; ratio: number }
/** Every way to join off days by taking the whole workday gap(s) between them, up to `maxLeave`, that includes a workday holiday. */
export function bridges(x: Pick<Input, "n" | "weekly" | "holiday" | "noLeave" | "min" | "plain">, maxLeave = 5): Bridge[] {
  const off = (d: number) => d >= 0 && d < x.n && !!(x.weekly[d] || x.holiday[d]), out: Bridge[] = [];
  // Starts: the first day of an off block, or the first workday of a gap that follows one (never needed: the block is free).
  for (let a = 0; a < x.n; a++) {
    if (!(off(a) ? !off(a - 1) : a === 0)) continue;
    const leave: number[] = []; let hol = false, blocked = false;
    for (let d = a; d < x.n; d++) {
      if (off(d)) {
        hol ||= !!x.holiday[d] && (!!x.plain || !x.weekly[d]);
        if (!off(d + 1) && leave.length && hol && !blocked && d - a + 1 >= x.min) out.push({ from: a, to: d, days: d - a + 1, leave: [...leave], ratio: (d - a + 1) / leave.length });
      } else { if (x.noLeave?.[d]) { blocked = true; break; } leave.push(d); if (leave.length > maxLeave) break; }
    }
  }
  return out.sort((p, r) => r.ratio - p.ratio || r.days - p.days || p.from - r.from);
}
