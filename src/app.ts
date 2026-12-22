import { LISTS } from "./lists.gen.ts";
import { DEFAULTS, N, WEEKS, YEAR_DAYS, toInput, type Hol } from "./calendar.ts";
import { optimise, bridges, type Bridge, type Goal, type Plan, type Input } from "./optimise.ts";
import { dayOf, monthLength, range, short, today, weekday, ymd, MONTHS } from "./dates.ts";
import { answer, breakItem, bridgeItem, dayClasses, dayLabel, esc, ribbon } from "./view.ts";
import { plural, toCsv, toIcs } from "./exports.ts";
import { parseList } from "./parse.ts";

type G = Goal | "value" | "mine";
/** Everything the planner remembers. Days are day numbers. Lives in this browser, or in a link the user chooses to share. */
interface State { l: string; w: number; n: number; p: number; m: number; s: number; f: number; o: number; g: G; b: number[]; x: number[]; a: [number, string][]; r: number[]; k: number[]; q: number[]; z: number[]; c: [number, string][] }
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const fresh = (): State => ({ l: "central", w: WEEKS.sat, n: DEFAULTS.leaves, p: 0, m: 3, s: 0, f: 0, o: 0, g: "most", b: [], x: [], a: [], r: [], k: [], q: [], z: [], c: [] });
const lists = new Map(LISTS.map(([s, n, p, h]) => [s as string, { n: n as string, p: p as number, h: (h as any[]).map(([d, n, k, m, l]) => ({ d, n, k, m, l } as Hol)) }]));
const GOALS: G[] = ["most", "big", "spread", "value", "mine"];

/** Accepts anything (storage, a link) and returns a safe state. */
function tidy(v: any): State {
  const s = fresh(); if (!v || typeof v !== "object") return s;
  const int = (x: any, a: number, b: number, d: number) => (Number.isInteger(x) && x >= a && x <= b ? x : d);
  const ds = (x: any) => (Array.isArray(x) ? [...new Set(x.filter(d => Number.isInteger(d) && d >= 0 && d < N))].slice(0, N) as number[] : []);
  const hs = (x: any) => (Array.isArray(x) ? x.filter(h => Array.isArray(h) && Number.isInteger(h[0]) && h[0] >= 0 && h[0] < N).slice(0, N).map(h => [h[0], String(h[1] ?? "Holiday").slice(0, 80)] as [number, string]) : []);
  s.c = hs(v.c); s.a = hs(v.a); s.b = ds(v.b); s.x = ds(v.x); s.r = ds(v.r); s.k = ds(v.k); s.q = ds(v.q); s.z = ds(v.z);
  s.l = lists.has(v.l) || (v.l === "company" && s.c.length) ? v.l : "central"; s.w = int(v.w, 0, 255, s.w); if ((s.w & 127) === 127) s.w = WEEKS.sat;
  s.n = int(v.n, 0, 60, s.n); s.p = int(v.p, 0, 5, 0); s.m = int(v.m, 2, 9, 3); s.s = int(v.s, 0, 1, 0); s.f = int(v.f, 0, 1, 0); s.o = int(v.o, 0, 4095, 0); s.g = GOALS.includes(v.g) ? v.g : "most";
  return s;
}
const store = { get(k: string) { try { return JSON.parse(localStorage.getItem("lp." + k)!); } catch { return null; } }, set(k: string, v: unknown) { try { localStorage.setItem("lp." + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const count = (e: string) => { if (/duckdns\.org$/.test(location.hostname)) navigator.sendBeacon("/c/" + e); }; // a bare count, never plan data

let S: State, shared = false, plan: Plan, input: Input, hols: Hol[], cls: string[] = [], best: Bridge[] = [], counted = false;
const now = today();

const base = (s: State): Hol[] => (s.l === "company" ? s.c.map(([d, n]) => ({ d, n, k: 0, m: 0 })) : lists.get(s.l)!.h);
const holidays = (s: State): Hol[] => [...base(s).filter(h => h.k || !s.r.includes(h.d)), ...s.a.map(([d, n]) => ({ d, n, k: 0, m: 0 } as Hol))].sort((a, b) => a.d - b.d);
function solve(s: State, g: G, hs = holidays(s)): [Input, Plan] {
  const own = g === "mine" || g === "value", block = [...s.x];
  if (g === "mine") block.push(...s.z);
  for (let d = 0; d < N; d++) if (d < now || (g === "value" && !s.k.includes(d))) block.push(d);
  const x = toInput(hs, { week: s.w, leaves: s.n, picks: Math.min(s.p, lists.get(s.l)?.p ?? 0), min: s.m, safe: !!s.s, plain: !!s.f, months: s.o, booked: s.b, block, must: own ? s.k : [], pick: g === "mine" ? s.q : [], add: [] }, own ? "most" : g as Goal);
  return [x, optimise(x)];
}
const longest = (p: Plan) => p.breaks.reduce((a, b) => (b.days > a.days ? b : a), p.breaks[0]);
function compare(g: G, p: Plan, most: Plan) {
  if (g === "value") return S.k.length ? "Your own picks from the list below. Add or drop any of them." : "Nothing picked yet. The list below ranks every way to join a holiday to other days off, best value first. Add the ones you like.";
  if (g === "mine") return S.k.length + S.q.length + S.z.length ? "Breaks you kept stay, breaks you removed are out, and the rest is worked out again around them." : "Press Keep or Remove on any break, and the rest is worked out again around your choice.";
  if (g === "most") return "The most days off possible with this many leaves.";
  const diff = most.days - p.days, than = diff ? `${plural(diff, "day")} fewer than Most days off` : "As many days as Most days off", L = longest(p);
  if (g === "big") return p.goalMet ? `${than}, with one long break: ${plural(L.days, "day")}, ${range(L.from, L.to)}.` : "No 7-day break fits in this many leaves. Add a few leaves to get one.";
  const q = [0, 1, 2, 3].filter(i => !p.breaks.some(b => b.from < YEAR_DAYS && Math.floor((ymd(b.from)[1] - 1) / 3) === i)).map(i => ["January–March", "April–June", "July–September", "October–December"][i]);
  return q.length ? `${than}. No break fits in ${q.join(" or ")}: no holiday there falls on a workday.` : `${than}, with a break in every quarter.`;
}

const queue: (() => void)[] = []; let run = 0;
function later(f: () => void) { if (queue.push(f) === 1) setTimeout(step); }
function step() { queue[0](); queue.shift(); if (queue.length) setTimeout(step); }
const label = (d: number) => $("d" + d).setAttribute("aria-label", dayLabel(d, cls[d], hols));
function render(first = false) {
  hols = holidays(S); [input, plan] = solve(S, S.g, hols);
  const next = dayClasses(input, plan, hols, { booked: new Set(S.b), block: new Set(S.x) });
  if (first) { cls = next; for (let d = 0; d < YEAR_DAYS; d++) { const e = $("d" + d); if (e.className !== next[d]) e.className = next[d]; } for (let m = 0; m < 12; m++) later(() => { for (let d = m * 31; d < Math.min(YEAR_DAYS, m * 31 + 31); d++) label(d); }); }
  else for (let d = 0; d < YEAR_DAYS; d++) if (next[d] !== cls[d]) { cls[d] = next[d]; $("d" + d).className = next[d]; label(d); }
  $("ans").innerHTML = answer(plan);
  $("rib").innerHTML = ribbon(plan, input);
  const nb = plan.breaks.find(b => b.to >= now), away = nb ? nb.from - now : 0;
  $("nx").textContent = nb ? `${away > 0 ? `Your next break is in ${plural(away, "day")}` : "You’re on a break now"}: ${range(nb.from, nb.to)}, ${plural(nb.days, "day")} off.` : plan.breaks.length ? "No breaks left in this plan." : "No break fits yet. Add leaves, or lower the shortest break under More options.";
  $("over").textContent = plan.over ? `You’ve marked ${plural(plan.leaveUsed, "leave")}, which is more than your ${S.n}. The plan keeps them all.` : S.s ? "Playing it safe: holidays that depend on the moon are treated as workdays, so every break holds even if they move." : S.l === "west-bengal" ? "This list includes days that only state government offices get, such as 5 and 11 October. If yours doesn’t, choose Holiday below and tap them off." : "";
  const draw = () => { if (S.g === "value") {
    best = bridges({ ...toInput(hols, { week: S.w, leaves: 0, picks: 0, min: S.m, safe: !!S.s, plain: !!S.f, months: S.o, block: [...S.x, ...Array.from({ length: Math.max(0, now) }, (_, i) => i)] }) }).slice(0, 30);
    $("bl").innerHTML = best.map(b => bridgeItem(b, hols, true, b.leave.every(d => S.k.includes(d)))).join(""); $("bt").textContent = "Best value breaks";
  } else {
    $("bl").innerHTML = plan.breaks.map(b => breakItem(b, hols, { ui: true, pinned: S.g === "mine" && [...b.leave, ...b.picks].some(d => S.k.includes(d) || S.q.includes(d)) })).join("") || "<li class=bk>No breaks yet. Add some leaves, or lower the shortest break under More options."; $("bt").textContent = "Your breaks";
  } };
  if (first) { later(draw); later(form); } else { draw(); form(); }
  if (!shared) store.set("now", S);
  // The other plans' totals can wait until this one is on screen. Each is its own short task; a newer change cancels them.
  const id = ++run, st = S, hs = hols; let most: Plan;
  for (const g of GOALS) later(() => {
    if (id !== run) return; const p = g === st.g ? plan : solve(st, g, hs)[1]; if (g === "most") most = p;
    $("t-" + g).textContent = g === "value" && !st.k.length ? "pick by hand" : `${plural(p.days, "day")}, ${plural(p.breaks.length, "break")}`; if (g === st.g) $("cmp").textContent = compare(g, p, most);
  });
}
function form() {
  const f = $<HTMLFormElement>("f"), v = (n: string, x: string | number) => ((f.elements.namedItem(n) as HTMLInputElement).value = String(x)), c = (n: string, x: any) => ((f.elements.namedItem(n) as HTMLInputElement).checked = !!x);
  const wk = [WEEKS.sat, WEEKS.sun, WEEKS.alt].includes(S.w) ? S.w : 0, max = lists.get(S.l)?.p ?? 0;
  v("list", S.l); v("week", wk); v("n", S.n); v("min", S.m); c("safe", S.s); c("plain", S.f);
  $("cw").hidden = !!wk; for (let i = 0; i < 7; i++) c("w" + i, S.w >> i & 1); for (let i = 0; i < 12; i++) c("o" + i, !S.o || S.o >> i & 1);
  $("rhl").hidden = !max; const p = f.elements.namedItem("p") as HTMLSelectElement; if (p.length !== max + 1) p.innerHTML = Array.from({ length: max + 1 }, (_, i) => `<option>${i}`).join(""); v("p", Math.min(S.p, max));
  ($("g-" + S.g) as HTMLInputElement).checked = true;
  $("co-edit").hidden = S.l !== "company"; $("undo").hidden = !(S.b.length + S.x.length + S.a.length + S.r.length + S.k.length + S.q.length + S.z.length);
}
function set(p: Partial<State>, say = "") {
  S = { ...S, ...p }; if (!counted) { counted = true; count("plan"); }
  render(); $("live").textContent = [say, plan && $("ans").textContent].filter(Boolean).join(". ");
}
const flip = (a: number[], d: number) => (a.includes(d) ? a.filter(x => x !== d) : [...a, d]);
function mark(d: number) {
  const mode = (document.querySelector("[name=mk]:checked") as HTMLInputElement).value, isH = !!holidays(S).find(h => h.d === d && !h.k), free = !input.weekly[d] && !isH, D = short(d);
  if (mode === "h") {
    if (isH) { const added = S.a.some(h => h[0] === d); return set({ a: S.a.filter(h => h[0] !== d), r: added && !base(S).some(h => h.d === d) ? S.r : [...S.r, d] }, `${D} is no longer a holiday`); }
    if (S.r.includes(d)) return set({ r: S.r.filter(x => x !== d) }, `${D} is a holiday again`);
    return set({ a: [...S.a, [d, "Holiday"]], b: S.b.filter(x => x !== d), x: S.x.filter(x => x !== d) }, `${D} is now a holiday`);
  }
  if (!free) return void ($("live").textContent = `${D} is already a day off, so it needs no leave.`);
  if (mode === "b") return set({ b: flip(S.b, d), x: S.x.filter(x => x !== d), z: S.z.filter(x => x !== d) }, S.b.includes(d) ? `${D} cleared` : `${D} marked as leave`);
  set({ x: flip(S.x, d), b: S.b.filter(x => x !== d), k: S.k.filter(x => x !== d), q: S.q.filter(x => x !== d) }, S.x.includes(d) ? `${D} cleared` : `No leave on ${D}`);
}

// ---- calendar: roving focus over one long grid ----
let focus = Math.max(0, Math.min(now, 364));
function go(d: number) { d = Math.max(0, Math.min(364, d)); $("d" + focus).tabIndex = -1; focus = d; const e = $("d" + d); e.tabIndex = 0; e.focus({ preventScroll: innerWidth < 704 }); if (innerWidth < 704) toMonth(ymd(d)[1]); }
const cal = $("cal"), phone = () => cal.scrollWidth > cal.clientWidth + 4;
const seenMonth = () => Math.round(cal.scrollLeft / cal.clientWidth) + 1;
function toMonth(m: number) { if (phone()) cal.scrollTo({ left: (Math.max(1, Math.min(12, m)) - 1) * cal.clientWidth }); }

// ---- files and sharing ----
function save(name: string, type: string, data: BlobPart) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
const enc = (s: State) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const dec = (s: string) => { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)))); } catch { return null; } };
function card(dates: boolean) {
  const c = $<HTMLCanvasElement>("cv"), g = c.getContext("2d")!, W = c.width = 1080, font = (w: number, s: number) => (g.font = `${w} ${s}px ui-rounded,"SF Pro Rounded",system-ui,sans-serif`); c.height = 1080;
  const box = (col: string, x: number, y: number, w: number, h: number) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, text = (s: string, x: number, y: number, col = "#15303d") => { g.fillStyle = col; g.fillText(s, x, y); };
  box("#fffdf7", 0, 0, W, 1080); box("#dff0f9", 0, 0, W, 300); const u = 960 / 365, X = (d: number) => 60 + d * u; box("#e6e4dc", 60, 178, 960, 24);
  // Without dates, the ribbon shows only how much of the year is off, never where the breaks are.
  if (dates) for (const b of plan.breaks) { box("#3f9fd0", X(b.from), 140, (b.days) * u, 100); for (const d of [...b.leave, ...b.picks]) box("#ffcd3a", X(d), 140, u + .5, 100); }
  else { box("#3f9fd0", 60, 140, plan.days * u, 100); box("#ffcd3a", 60, 140, plan.leaveUsed * u, 100); }
  font(700, 44); text("Leave Planner 2027", 60, 92); font(600, 58); text("I get", 60, 420); font(800, 210); text(`${plan.days} days`, 50, 610); font(600, 58); text("off in 2027", 60, 700); text(`with ${plural(plan.leaveUsed, "leave")}`, 60, 775);
  font(500, 34); if (dates) { const t = plan.breaks.filter(b => b.leave.length).slice(0, 8).map(b => range(b.from, b.to)); text(t.slice(0, 4).join("   "), 60, 860, "#50666f"); text(t.slice(4).join("   "), 60, 910, "#50666f"); }
  font(600, 40); text("leave-planner.duckdns.org", 60, 1010, "#14618c");
}

// ---- company list ----
let pv: { d: number; n: string; on: boolean }[] = [];
function preview(notes: { level: string; text: string }[] = []) {
  $("pv").innerHTML = pv.map((h, i) => `<li><label><input type=checkbox data-i=${i} ${h.on ? "checked" : ""}><span><b>${short(h.d)}</b> ${esc(h.n)}</span></label>`).join("");
  $("pn").innerHTML = notes.map(n => `<p class="${n.level === "error" ? "er" : "mut"}">${esc(n.text)}</p>`).join(""); const k = pv.filter(h => h.on).length;
  const u = $<HTMLButtonElement>("co-use"); u.disabled = !k; u.textContent = k ? `Use these ${plural(k, "holiday")}` : "Use this list";
}
const read = (t: string) => { const r = parseList(t); pv = r.found.map(f => ({ d: f.d, n: f.n.slice(0, 80), on: true })); preview(t.trim() ? r.notes : []); };
function company() { if (S.c.length) { pv = S.c.map(([d, n]) => ({ d, n, on: true })); preview(); } else preview(); $<HTMLDialogElement>("co").showModal(); }

// ---- saved plans ----
type Saved = { n: string; s: State }; const plans = (): Saved[] => { const v = store.get("plans"); return Array.isArray(v) ? v.slice(0, 50).map(p => ({ n: String(p?.n ?? "Plan").slice(0, 60), s: tidy(p?.s) })) : []; };
function drawPlans() { const p = plans(); $("sv").textContent = p.length ? `Saved plans (${p.length})` : "Saved plans"; $("svl").innerHTML = p.map((x, i) => `<li class=bk><label><span class=vh>Plan name</span><input data-name=${i} value="${esc(x.n)}" maxlength=60></label><div class=ba><button data-open=${i}>Open</button><button data-dup=${i}>Duplicate</button><button data-del=${i}>Delete</button></div>`).join("") || "<li class=mut>Nothing saved yet. Plans are kept in this browser only."; }

function start() {
  const h = location.hash; let v = store.get("now"); const back = !!v;
  if (h.startsWith("#p=")) { const p = dec(h.slice(3)); if (p) { v = p; shared = true; } }
  S = tidy(v); if (h.startsWith("#s=") && lists.has(h.slice(3))) { S.l = h.slice(3); S.r = []; S.k = []; S.q = []; S.z = []; }
  $("sh").hidden = !shared;
  // Tell returning visitors when an official date moved since they last looked.
  const list = lists.get(S.l), was = store.get("seen") ?? {}, sig = list && Object.fromEntries(list.h.filter(x => !x.k).map(x => [x.n, x.d]));
  if (sig) { const o = was[S.l]; if (o && back) { const ch = Object.keys(sig).filter(n => o[n] !== sig[n]); if (ch.length) $("chg").textContent = `${plural(ch.length, "holiday")} in your plan changed: ${ch.slice(0, 3).map(n => `${n} is ${n in o ? `now ${short(sig[n])} (was ${short(o[n])})` : `new, on ${short(sig[n])}`}`).join("; ")}.`; } if (!shared) store.set("seen", { ...was, [S.l]: sig }); }
  render(true); later(drawPlans); $("d" + focus).tabIndex = 0; later(() => { document.body.classList.add("live"); if (focus > 30) toMonth(ymd(focus)[1]); nav(); }); count("visit");
}
function nav() { const m = seenMonth(); $("mn").textContent = MONTHS[m - 1] ?? ""; $<HTMLButtonElement>("mp").disabled = m < 2; $<HTMLButtonElement>("mx").disabled = m > 11; }

$("f").addEventListener("submit", e => e.preventDefault());
$("f").addEventListener("change", e => {
  const t = e.target as HTMLInputElement, n = t.name, v = +t.value;
  if (n === "list") { if (t.value === "company" && !S.c.length) { form(); return company(); } $("chg").textContent = S.k.length + S.q.length + S.z.length ? "New list, so the breaks you kept or removed were cleared." : ""; set({ l: t.value, r: [], k: [], q: [], z: [], g: S.g === "mine" || S.g === "value" ? "most" : S.g }); if (t.value === "company") company(); }
  else if (n === "week") set({ w: v || (S.w | 0) }), v || ($("cw").hidden = false);
  else if (/^w\d/.test(n)) { const w = (S.w & 127) ^ (1 << +n[1]); if (w === 127) { t.checked = false; $("live").textContent = "Keep at least one workday."; } else { set({ w }); $("cw").hidden = false; ($("f") as any).week.value = 0; } }
  else if (n === "n") set({ n: Math.max(0, Math.min(60, Math.floor(v) || 0)) });
  else if (n === "p") set({ p: v }); else if (n === "min") set({ m: v });
  else if (n === "safe") set({ s: +t.checked }); else if (n === "plain") set({ f: +t.checked });
  else if (/^o\d/.test(n)) { const o = (S.o || 4095) ^ (1 << +n.slice(1)); if (!o) { t.checked = true; $("live").textContent = $("mo1").textContent = "Keep at least one month."; } else { $("mo1").textContent = ""; set({ o: o === 4095 ? 0 : o }); } }
  else if (n === "g") set({ g: t.value as G });
});
document.addEventListener("click", e => {
  const t = (e.target as Element).closest<HTMLElement>("button,td[id]"); if (!t) return; const q = t.dataset;
  if (t.tagName === "TD") { $("d" + focus).tabIndex = -1; focus = +t.id.slice(1); t.tabIndex = 0; return mark(focus); }
  const at = (d: string) => plan.breaks.find(b => b.from === +d)!, refocus = (sel: string) => (document.querySelector<HTMLElement>(sel) ?? $("bt")).focus();
  if (q.step) set({ n: Math.max(0, Math.min(60, S.n + +q.step)) });
  else if (q.keep) { const b = at(q.keep), on = S.g === "mine", d = [...b.leave, ...b.picks], has = on && d.some(x => S.k.includes(x) || S.q.includes(x)), k = on ? S.k : [], r = on ? S.q : []; set({ g: "mine", z: on ? S.z : [], k: has ? k.filter(x => !d.includes(x)) : [...k, ...b.leave], q: has ? r.filter(x => !d.includes(x)) : [...r, ...b.picks] }, has ? "No longer kept" : "Kept"); refocus(`[data-keep="${q.keep}"]`); }
  else if (q.cut) { const b = at(q.cut), on = S.g === "mine", d = [...b.leave, ...b.picks]; set({ g: "mine", k: on ? S.k.filter(x => !d.includes(x)) : [], q: on ? S.q.filter(x => !d.includes(x)) : [], z: [...(on ? S.z : []), ...d], b: S.b.filter(x => !d.includes(x)) }, "Removed"); $("bt").focus(); }
  else if (q.add) { const d = q.add.split(",").map(Number), has = d.every(x => S.k.includes(x)); set({ k: has ? S.k.filter(x => !d.includes(x)) : [...new Set([...S.k, ...d])] }, has ? "Dropped" : "Added"); refocus(`[data-add="${q.add}"]`); }
  else if (q.open) { shared = false; $("sh").hidden = true; S = plans()[+q.open].s; set({}, "Plan opened"); scrollTo({ top: 0 }); }
  else if (q.dup || q.del) { const p = plans(), i = +(q.dup ?? q.del)!; q.dup ? p.splice(i + 1, 0, { n: `${p[i].n} (copy)`.slice(0, 60), s: p[i].s }) : p.splice(i, 1); store.set("plans", p); drawPlans(); $("sv").focus(); }
  else if (q.close !== undefined) (t.closest("dialog") as HTMLDialogElement).close();
  else act[t.id]?.();
});
const act: Record<string, () => void> = {
  mp: () => toMonth(seenMonth() - 1), mx: () => toMonth(seenMonth() + 1), "co-edit": company, print: () => print(),
  undo: () => set({ b: [], x: [], a: [], r: [], k: [], q: [], z: [] }, "Your changes are cleared"),
  ics: () => { save("leave-plan-2027.ics", "text/calendar", toIcs(plan, hols, new Date().toISOString().replace(/[-:]|\.\d+/g, ""), $<HTMLInputElement>("rem").checked, now)); count("export"); },
  csv: () => { save("leave-plan-2027.csv", "text/csv", toCsv(plan, hols)); count("export"); },
  save: () => { const p = plans(); p.push({ n: `${S.l === "company" ? "My company" : lists.get(S.l)!.n}, ${plural(S.n, "leave")}`, s: S }); store.set("plans", p); drawPlans(); ($("sv").parentElement as HTMLDetailsElement).open = true; $("live").textContent = "Plan saved in this browser"; $("sv").scrollIntoView({ block: "center" }); },
  wipe: () => { for (const k of Object.keys(localStorage)) if (k.startsWith("lp.")) localStorage.removeItem(k); history.replaceState(null, "", location.pathname); shared = false; $("sh").hidden = true; $("chg").textContent = ""; S = fresh(); render(); store.set("now", null); drawPlans(); $("live").textContent = "Everything saved in this browser was deleted"; $("wiped").textContent = "Deleted. Nothing about your plan is left in this browser."; },
  share: () => { card(false); $<HTMLInputElement>("sd").checked = false; $("lk").textContent = ""; $<HTMLDialogElement>("shd").showModal(); },
  "sh-card": () => $<HTMLCanvasElement>("cv").toBlob(async b => { const f = new File([b!], "leave-plan-2027.png", { type: "image/png" }); count("share"); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], text: `I get ${plural(plan.days, "day")} off in 2027 with ${plural(plan.leaveUsed, "leave")}. Yours: https://leave-planner.duckdns.org/` }); } catch { /* closed */ } } else save(f.name, f.type, f); }),
  "sh-link": async () => { const u = `${location.origin}/#p=${enc(S)}`; count("share"); try { await navigator.clipboard.writeText(u); $("lk").textContent = "Link copied. Anyone who opens it sees this plan, including your dates."; } catch { $("lk").textContent = u; } },
  "sh-keep": () => { shared = false; $("sh").hidden = true; history.replaceState(null, "", "/"); set({}, "This is now your plan"); },
  "sh-back": () => { location.hash = ""; location.reload(); },
  "co-use": () => { $<HTMLDialogElement>("co").close(); set({ l: "company", c: pv.filter(h => h.on).map(h => [h.d, h.n]), a: [], r: [], k: [], q: [], z: [], g: S.g === "mine" || S.g === "value" ? "most" : S.g }, "Using your company list"); },
};
$("svl").addEventListener("change", e => { const t = e.target as HTMLInputElement, p = plans(); p[+t.dataset.name!].n = t.value.trim() || "Plan"; store.set("plans", p); });
$("sd").addEventListener("change", e => card((e.target as HTMLInputElement).checked));
$("ta").addEventListener("input", e => read((e.target as HTMLTextAreaElement).value));
$("fi").addEventListener("change", async e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) { if (f.size > 1e6) return preview([{ level: "error", text: "That file is over 1 MB. Paste the holiday rows instead." }]); const t = await f.text(); $<HTMLTextAreaElement>("ta").value = t.slice(0, 2e4); read(t); } });
$("fl").addEventListener("change", e => { const h = lists.get((e.target as HTMLSelectElement).value)?.h; if (h) { pv = h.filter(x => !x.k).map(x => ({ d: x.d, n: x.n, on: true })); preview(); } });
$("pv").addEventListener("change", e => { const t = e.target as HTMLInputElement, i = +t.dataset.i!; pv[i].on = t.checked; const y = $("pv").scrollTop; preview(); $("pv").scrollTop = y; $("pv").querySelector<HTMLElement>(`[data-i="${i}"]`)?.focus(); });
cal.addEventListener("keydown", e => {
  if (!(e.target as Element).matches("td[id]")) return; const [, m, dd] = ymd(focus), w = weekday(focus), mon = (k: number) => (k < 1 || k > 12 ? focus : dayOf(2027, k, Math.min(dd, monthLength(2027, k))));
  const to: Record<string, number> = { ArrowLeft: focus - 1, ArrowRight: focus + 1, ArrowUp: focus - 7, ArrowDown: focus + 7, Home: focus - w, End: focus + 6 - w, PageUp: mon(m - 1), PageDown: mon(m + 1) };
  if (e.key in to) { e.preventDefault(); go(to[e.key]); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mark(focus); }
});
cal.addEventListener("scroll", nav, { passive: true });
start();
addEventListener("hashchange", () => { if (/^#[ps]=/.test(location.hash)) location.reload(); });
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("/sw.js").catch(() => {});
