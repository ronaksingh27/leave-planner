import { iso, long, short, range } from "./dates.ts";
import type { Break, Plan } from "./optimise.ts";
import type { Hol } from "./calendar.ts";
export const plural = (n: number, w: string, ws = w + "s") => `${n} ${n === 1 ? w : ws}`;
export const inBreak = (b: { from: number; to: number; picks?: number[] }, hols: Hol[]) => hols.filter(h => h.d >= b.from && h.d <= b.to && (!h.k || b.picks?.includes(h.d)));
export const names = (b: Break, hols: Hol[]) => [...new Set(inBreak(b, hols).map(h => h.n))].join(", ");
const ymd = (n: number) => iso(n).replace(/-/g, "");
const esc = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
const fold = (s: string) => { // 75 octets per line, never splitting a character
  const out: string[] = []; let cur = "", len = 0; const e = new TextEncoder();
  for (const c of s) { const k = e.encode(c).length; if (len + k > 74) { out.push(cur); cur = " "; len = 1; } cur += c; len += k; }
  return [...out, cur].join("\r\n");
};
export const todo = (b: Break) => [b.leave.length ? `Leave: ${b.leave.map(short).join(", ")}` : "No leave needed", ...(b.picks.length ? [`Restricted holiday: ${b.picks.map(short).join(", ")}`] : [])].join(". ");
/** All-day events, one per break. With `remind`, an extra all-day event four weeks before each break that needs leave. */
export function toIcs(plan: Plan, hols: Hol[], stamp: string, remind = false, from = -1e9) {
  const ev = (uid: string, a: number, b: number, sum: string, desc: string) =>
    ["BEGIN:VEVENT", `UID:${uid}@leave-planner.duckdns.org`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(a)}`, `DTEND;VALUE=DATE:${ymd(b + 1)}`, `SUMMARY:${esc(sum)}`, `DESCRIPTION:${esc(desc)}`, "TRANSP:TRANSPARENT", "END:VEVENT"];
  const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Leave Planner 2027//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Leave plan 2027"];
  for (const b of plan.breaks) {
    const h = names(b, hols);
    out.push(...ev(`break-${ymd(b.from)}-${ymd(b.to)}`, b.from, b.to, `${plural(b.days, "day")} off${h ? ": " + h : ""}`, todo(b)));
    if (remind && b.leave.length && b.from - 28 >= from) out.push(...ev(`apply-${ymd(b.from)}`, b.from - 28, b.from - 28, `Apply for leave: ${b.leave.map(short).join(", ")}`, `For your break on ${range(b.from, b.to)}.`));
  }
  return [...out, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
export function toCsv(plan: Plan, hols: Hol[]) {
  // A leading = + - @ would be run as a formula by spreadsheet apps, so it is quoted off with an apostrophe.
  const q = (s: string | number) => { const t = String(s).replace(/^[=+\-@\t]/, "'$&"); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  return "\ufeff" + [["Start", "End", "Days off", "Leave days", "Take leave on", "Restricted holiday on", "Holidays"], ...plan.breaks.map(b => [iso(b.from), iso(b.to), b.days, b.leave.length, b.leave.map(iso).join(" "), b.picks.map(iso).join(" "), names(b, hols)])].map(r => r.map(q).join(",")).join("\r\n") + "\r\n";
}
export const gcal = (b: Break, hols: Hol[]) => `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: `${plural(b.days, "day")} off: ${names(b, hols) || "leave"}`, dates: `${ymd(b.from)}/${ymd(b.to + 1)}`, details: todo(b) })}`;
export { long };
