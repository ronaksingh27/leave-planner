import { dayOf, weekday, ymd, parseIso } from "./dates.ts";
import type { Input } from "./optimise.ts";
/** 1 Jan 2027 – 7 Jan 2028. January 2028 is there only so a year-end break can run on; no leave is placed in it. */
export const N = 372, YEAR_DAYS = 365;
export interface Hol { d: number; n: string; k: 0 | 1; m: 0 | 1; l?: string; w?: 0 | 1 } // k 1 = restricted, m 1 = may shift
/** Work week: bits 0–6 = weekly off on Mon–Sun, bit 7 = 2nd and 4th Saturday off. */
export const WEEKS = { sat: 0b1100000, sun: 0b1000000, alt: 0b11000000 };
export function weeklyOff(mask: number): Uint8Array {
  const a = new Uint8Array(N);
  for (let d = 0; d < N; d++) {
    const w = weekday(d), nth = Math.ceil(ymd(d)[2] / 7);
    if (mask >> w & 1 || (mask & 128 && w === 5 && (nth === 2 || nth === 4))) a[d] = 1;
  }
  return a;
}
export const quarter = (d: number) => (d >= YEAR_DAYS ? -1 : Math.floor((ymd(d)[1] - 1) / 3));
export const flags = (days: Iterable<number>) => { const a = new Uint8Array(N); for (const d of days) if (d >= 0 && d < N) a[d] = 1; return a; };
export interface RawHoliday { date: string; name: string; kind: string; may_shift?: boolean; local?: string }
/** The holidays the planner uses: full holidays plus restricted ones anyone may pick. */
export const pack = (hs: RawHoliday[]): Hol[] => hs.filter(h => h.kind === "gazetted" || h.kind === "restricted")
  .map(h => ({ d: parseIso(h.date), n: h.name, k: h.kind === "restricted" ? 1 : 0, m: h.may_shift ? 1 : 0, ...(h.local ? { l: h.local } : {}) }));

export interface Setup { week: number; leaves: number; picks: number; min: number; safe?: boolean; plain?: boolean; months?: number;
  booked?: number[]; must?: number[]; pick?: number[]; block?: number[]; add?: number[]; drop?: number[] }
/** Turns a holiday list and the user's settings into optimiser input. */
export function toInput(hols: Hol[], s: Setup, goal: Input["goal"] = "most"): Input {
  const holiday = new Uint8Array(N), rh = new Uint8Array(N), noLeave = new Uint8Array(N), drop = new Set(s.drop);
  for (const h of hols) {
    if (h.k) { if (!s.safe || !h.m) rh[h.d] = 1; }
    else if (drop.has(h.d)) continue;
    else if (s.safe && h.m) noLeave[h.d] = 2;     // plan as if it were a workday, and never spend leave on it
    else holiday[h.d] = 1;
  }
  for (const d of s.add ?? []) holiday[d] = 1;
  for (let d = 0; d < N; d++) if (d >= YEAR_DAYS || (s.months && !(s.months >> (ymd(d)[1] - 1) & 1))) noLeave[d] = 1;
  for (const d of s.block ?? []) noLeave[d] = 1;
  return { n: N, weekly: weeklyOff(s.week), holiday, rh, noLeave, booked: flags(s.booked ?? []), must: flags(s.must ?? []), pick: flags(s.pick ?? []), leaves: s.leaves, picks: s.picks, min: s.min, goal, quarter, plain: s.plain };
}
export const DEFAULTS: Setup = { week: WEEKS.sat, leaves: 10, picks: 0, min: 3 };
export { dayOf };
