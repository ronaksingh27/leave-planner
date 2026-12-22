// HTML shared by the static build and the planner, so the first paint and the live app are identical.
import { MONTHS, WEEKDAYS, YEAR, dayOf, long, monthLength, range, short, weekday, ymd } from "./dates.ts";
import { YEAR_DAYS, type Hol } from "./calendar.ts";
import type { Break, Bridge, Input, Plan } from "./optimise.ts";
import { gcal, inBreak, plural } from "./exports.ts";
export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const L = "MTWTFSS";

export function ribbon(p: Pick<Plan, "breaks">, x: Pick<Input, "weekly" | "holiday">) {
  const bar = (d: number, w: number, y: number, h: number) => `M${d} ${y}h${w}v${h}h-${w}z`; let off = "", br = "", lv = "";
  for (let d = 0; d < YEAR_DAYS; d++) if (x.weekly[d] || x.holiday[d]) { let e = d; while (e < YEAR_DAYS && (x.weekly[e] || x.holiday[e])) e++; off += bar(d, e - d, 9, 6); d = e; }
  for (const b of p.breaks) { br += bar(b.from, Math.min(b.to, 364) - b.from + 1, 0, 24); for (const d of [...b.leave, ...b.picks]) lv += bar(d, 1, 0, 24); }
  return `<svg class="rb" viewBox="0 0 365 24" preserveAspectRatio="none" aria-hidden="true"><path class="r0" d="M0 9h365v6h-365z"/><path class="r1" d="${off}"/><path class="r2" d="${br}"/><path class="r3" d="${lv}"/></svg>`;
}
export const ribbonBar = (svg: string) => `<div class="rib">${svg}<div class="rm" aria-hidden="true">${MONTHS.map(m => `<i>${m[0]}<s>${m.slice(1, 3)}</s></i>`).join("")}</div></div>`;

/** A break drawn day by day: weekday letters, coloured by what each day is. */
export function strip(b: { from: number; to: number; leave: number[]; picks?: number[] }, hols: Hol[]) {
  let s = ""; const hs = new Set(inBreak(b, hols).map(h => h.d));
  for (let d = b.from; d <= b.to; d++) s += `<i${b.leave.includes(d) ? ' class="l"' : hs.has(d) ? ' class="h"' : ""}>${L[weekday(d)]}</i>`;
  return `<span class="st" aria-hidden="true">${s}</span>`;
}
const list = (a: string[]) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
/** "Fri 16 Apr", "Mon 8 and Tue 9 Mar", "Mon 27 – Fri 31 Dec" */
export function days(a: number[]) {
  if (a.length > 2 && a[a.length - 1] - a[0] === a.length - 1) return `${short(a[0])} – ${short(a[a.length - 1])}`;
  return list(a.map((d, i) => (i < a.length - 1 && ymd(d)[1] === ymd(a[i + 1])[1] ? short(d).replace(/ \S+$/, "") : short(d))));
}
const holName = (h: Hol) => esc(h.n) + (h.l ? ` <span class="lo">${esc(h.l)}</span>` : "");
export function breakItem(b: Break, hols: Hol[], o: { ui?: boolean; pinned?: boolean; trip?: string } = {}) {
  const hs = inBreak(b, hols), shift = hs.filter(h => h.m), r = range(b.from, b.to);
  const need = [b.leave.length ? `Take <b>${days(b.leave)}</b>` : "", b.picks.length ? `Use a restricted holiday on <b>${days(b.picks)}</b>` : ""].filter(Boolean).join(". ") || "No leave needed";
  return `<li class="bk"><div class="bh"><strong>${r}</strong><span>${plural(b.days, "day")} off${b.leave.length ? ` for ${plural(b.leave.length, "leave")}` : ""}</span></div>${strip(b, hols)}<p>${need}.${hs.length ? ` <span class="hn">${[...new Set(hs.map(holName))].join(", ")}</span>` : ""}</p>${shift.length ? `<p class="ms">May shift by a day: ${esc(shift[0].n)} depends on the moon.</p>` : ""}${o.ui ? `<div class="ba">${b.leave.length + b.picks.length ? `<button data-keep="${b.from}" aria-pressed="${!!o.pinned}">Keep<span class="vh"> ${r}</span></button><button data-cut="${b.from}">Remove<span class="vh"> ${r}</span></button>` : ""}<a href="${esc(gcal(b, hols))}" target="_blank" rel="noopener noreferrer">Google Calendar<span class="vh">: add ${r}</span></a></div>` : ""}${o.trip ?? ""}</li>`;
}
export function bridgeItem(b: Bridge, hols: Hol[], ui = false, on = false) {
  const hs = inBreak(b, hols), r = range(b.from, b.to), rat = Math.round(b.ratio * 10) / 10;
  return `<li class="bk"><div class="bh"><strong>${r}</strong><span>${plural(b.days, "day")} off for ${plural(b.leave.length, "leave")}</span></div>${strip(b, hols)}<p>Take <b>${days(b.leave)}</b>. ${rat} days off per leave. <span class="hn">${hs.map(holName).join(", ")}</span></p>${hs.some(h => h.m) ? `<p class="ms">May shift by a day: ${esc(hs.find(h => h.m)!.n)} depends on the moon.</p>` : ""}${ui ? `<div class="ba"><button data-add="${b.leave}" aria-pressed="${on}">${on ? "Added" : "Add"}<span class="vh"> ${r}</span></button></div>` : ""}</li>`;
}
export interface Marks { booked: Set<number>; block: Set<number> }
/** Classes for one day: what it is, and whether it sits in a break. */
export function dayClasses(x: Input, p: Plan, hols: Hol[], k: Marks): string[] {
  const c = Array.from({ length: YEAR_DAYS }, (_, d) => (x.weekly[d] ? "w" : ""));
  for (const h of hols) if (h.d < YEAR_DAYS && !h.k) { if (x.holiday[h.d] && !/h/.test(c[h.d])) c[h.d] += " h"; if (h.m && !/m/.test(c[h.d])) c[h.d] += " m"; }
  for (let d = 0; d < YEAR_DAYS; d++) if (x.holiday[d] && !/h/.test(c[d])) c[d] += " h";
  for (const b of p.breaks) for (let d = b.from; d <= b.to && d < YEAR_DAYS; d++) c[d] += " b" + (d === b.from ? " s" : "") + (d === b.to ? " e" : "");
  for (const d of p.leave) c[d] += k.booked.has(d) ? " l k" : " l"; for (const d of p.picks) c[d] += " l r";
  for (const d of k.block) if (c[d] !== undefined) c[d] += " x";
  return c.map(s => s.trim());
}
export function dayLabel(d: number, cls: string, hols: Hol[]) {
  const has = (c: string) => ` ${cls} `.includes(` ${c} `), n = hols.filter(h => h.d === d && !h.k).map(h => h.n).join(", ");
  return [long(d), has("r") ? "suggested restricted holiday" : has("k") ? "leave you are taking" : has("l") ? "suggested leave" : has("h") ? `holiday${n ? ": " + n : ""}` : has("w") ? "weekly off" : has("m") ? `holiday not counted in safe mode${n ? ": " + n : ""}` : "workday", has("m") ? "may shift by a day" : "", has("x") ? "can’t take leave" : "", has("b") ? "part of a break" : ""].filter(Boolean).join(", ");
}
export function monthTable(m: number, cls: string[], grid = false) {
  const a = dayOf(YEAR, m, 1), len = monthLength(YEAR, m), pad = weekday(a); let s = "<tr>" + "<td></td>".repeat(pad);
  for (let i = 0; i < len; i++) { if (i && (pad + i) % 7 === 0) s += "<tr>"; const c = cls[a + i]; s += `<td${grid ? ` id="d${a + i}"` : ""}${c ? ` class="${c}"` : ""}>${i + 1}`; }
  return `<table${grid ? ` role="grid"` : ""} class="mt"${grid ? ` id="m${m}"` : ""}><caption>${MONTHS[m - 1]}</caption><thead><tr>${WEEKDAYS.map(w => `<th scope="col" abbr="${w}">${w[0]}`).join("")}<tbody>${s}</table>`;
}
export const answer = (p: Plan) => `<b>${plural(p.days, "day")} off</b> in ${plural(p.breaks.length, "break")}, using ${plural(p.leaveUsed, "leave")}${p.picksUsed ? ` and ${plural(p.picksUsed, "restricted holiday")}` : ""}`;
