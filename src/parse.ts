// Tolerant reader for company holiday lists: pasted text, CSV or ICS. Runs only in the browser.
import { WEEKDAYS, YEAR, dayOf, isValid, short, weekday } from "./dates.ts";
import { N } from "./calendar.ts";
export interface Found { d: number; n: string; from: string }
export interface Note { level: "error" | "skip" | "note"; text: string }
export interface Parsed { found: Found[]; notes: Note[] }

const MON = ["jan(?:uary)?|जनवरी|जानेवारी", "feb(?:ruary)?|फ़रवरी|फरवरी|फेब्रुवारी", "mar(?:ch)?|मार्च", "apr(?:il)?|अप्रैल|एप्रिल", "may|मई|मे", "june?|जून", "july?|जुलाई|जुलै", "aug(?:ust)?|अगस्त|ऑगस्ट", "sep(?:t(?:ember)?)?|सितंबर|सितम्बर|सप्टेंबर", "oct(?:ober)?|अक्टूबर|अक्तूबर|ऑक्टोबर", "nov(?:ember)?|नवंबर|नवम्बर|नोव्हेंबर", "dec(?:ember)?|दिसंबर|दिसम्बर|डिसेंबर"];
const M = MON.join("|"), L = "(?![\\p{L}\\p{M}])", ORD = "(?:st|nd|rd|th)?", JOIN = "\\s*(?:-|–|—|to|&|and|,|से|ते|और|आणि)\\s*";
const YR = `(?:[\\s,'’./-]*(20\\d\\d|(?<=['’./-])\\d\\d)(?!\\d))?`;
const DATE = new RegExp([
  "(?<!\\d)(20\\d\\d)[-/.](\\d{1,2})[-/.](\\d{1,2})(?!\\d)",                                   // 1-3  2027-01-26
  `(?<![\\d./-])(\\d{1,2})[-/.](\\d{1,2})(?:[-/.](20\\d\\d|\\d\\d))?(?![\\d/]|[.-]\\d)(?!(?<=-\\d{1,2})${ORD}[\\s.-]*(?:${M}))`,        // 4-6  26/1/27
  `(?<!\\d)((?:\\d{1,2}${ORD}${JOIN})*)(\\d{1,2})${ORD}(?:\\s+of)?[\\s.-]*(${M})${L}${YR}`,       // 7-10 14–17 Jan 2027
  `(?<!\\p{L})(${M})${L}[\\s.-]*(\\d{1,2})${ORD}(?!\\d)(?:${JOIN}(\\d{1,2})${ORD}(?!\\d|\\s*(?:${M})${L}))?${YR}`, // 11-14 Jan 26, 2027
].join("|"), "giu");
const DAYS: [RegExp, number][] = ["mon(?:day)?|सोमवार", "tue(?:s(?:day)?)?|मंगलवार|मंगळवार", "wed(?:nesday)?|बुधवार", "thu(?:rs?(?:day)?)?|गुरुवार|गुरूवार|बृहस्पतिवार", "fri(?:day)?|शुक्रवार", "sat(?:urday)?|शनिवार", "sun(?:day)?|रविवार"]
  .map((s, i) => [new RegExp(`(?<![\\p{L}\\p{M}]|(?:good|easter|maundy|holy)\\s)(?:${s})(?![\\p{L}\\p{M}])\\.?`, "giu"), i]);
const month = (s: string) => MON.findIndex(m => new RegExp(`^(?:${m})$`, "iu").test(s)) + 1;
const HEAD = /^(s\.?\s?(no|n)\b|sr\b|sl\b|date|day|holiday|name|occasion|festival|list|company|note|total)/i;

function clean(s: string) {
  for (const [re] of DAYS) s = s.replace(re, " ");
  return s.replace(/["“”|\t]+/g, " ").replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").replace(/^(?:[\s,;:.*•\-–—()]|\d+[.):,\]]?(?=\s|$|\D))+/u, "").replace(/[\s,;:.*•\-–—(]+$/u, "").trim();
}

export function parseList(text: string): Parsed {
  const notes: Note[] = [], found: Found[] = [];
  if (/BEGIN:VCALENDAR/i.test(text)) text = fromIcs(text);
  text = text.replace(/[०-९]/g, c => String(c.charCodeAt(0) - 0x966)).replace(/\u00a0/g, " ");
  // A serial-number column ("1,26 Jan 2027,Republic Day") is dropped, so it isn't read as "1 and 26 Jan".
  const NO = /^(\s*["']?)(\d{1,3})["']?\s*(?:[,|\t]|[-–—]\s)\s*(?=["']?(\d+))/, lines = text.split(/[\r\n;]+/), nums = lines.map(l => NO.exec(l)).filter(Boolean).map(m => [+m![2], +m![3]]);
  const serial = nums.length > 1 ? nums.every((n, i) => !i || n[0] === nums[i - 1][0] + 1) : nums.length === 1 && nums[0][0] === 1 && nums[0][1] !== 2;
  const items: { a: number; b: number; y: number; order: 0 | 1 | 2; raw: string; ctx: string; name: string; list?: number[]; m?: number }[] = [];
  for (let line of lines) {
    if (!line.trim()) continue; if (serial) line = line.replace(NO, "$1");
    const ms = [...line.matchAll(DATE)];
    if (!ms.length) { const t = clean(line); if (t && !HEAD.test(t)) notes.push({ level: "skip", text: `No date found in “${t.slice(0, 60)}”.` }); continue; }
    const gap = (i: number) => line.slice(i ? ms[i - 1].index! + ms[i - 1][0].length : 0, i < ms.length ? ms[i].index : undefined);
    const before = !!clean(gap(0)) && ms.length > 1; // names come before their dates
    ms.forEach((m, i) => {
      const pre = gap(i), post = gap(i + 1), one = ms.length === 1;
      const name = one ? [clean(pre), clean(post)].filter(Boolean).join(" ") : clean(before ? pre : post);
      const base = { raw: m[0].trim(), ctx: one ? line : before ? pre : post, name };
      const yr = (s?: string) => (s ? (s.length === 2 ? 2000 + +s : +s) : YEAR);
      if (m[1]) items.push({ ...base, a: +m[3], b: +m[2], y: +m[1], order: 1 });
      else if (m[4]) { const a = +m[4], b = +m[5]; items.push({ ...base, a, b, y: yr(m[6]), order: a > 12 ? 1 : b > 12 ? 2 : a === b ? 1 : 0 }); }
      else {
        const mo = month(m[9] ?? m[11]), y = yr(m[10] ?? m[14]), list: number[] = [];
        const span = m[9] ? m[7] + m[8] : m[13] ? m[0].replace(new RegExp(`^(?:${M})`, "iu"), "").replace(/[\s,'’./-]*20\d\d$/, "") : m[12];
        for (const t of span.matchAll(/(\d{1,2})\D*/g)) list.push(+t[1]);
        // "14–17 Jan" is a range; "15, 16 & 17 Jan" is a list
        if (list.length === 2 && /-|–|—|to|से|ते/.test(span.replace(/^\d+|\d+\D*$/g, "")) && list[1] > list[0]) for (let k = list[0] + 1, e = list.pop()!; k <= e; k++) list.push(k);
        items.push({ ...base, a: list[0], b: mo, y, order: 1, list });
      }
    });
  }
  const dm = items.some(i => i.order === 1 && i.a > 12 && !i.list && !/^20/.test(i.raw)), md = items.some(i => i.order === 2);
  let guessed = "";
  for (const it of items) {
    const said = DAYS.filter(([re]) => { re.lastIndex = 0; return re.test(it.ctx); }).map(x => x[1]);
    const put = (d: number, m: number, y: number) => {
      if (!isValid(y, m, d)) return void notes.push({ level: "error", text: `“${it.raw}” is not a real date.` });
      const n = dayOf(y, m, d);
      if (n < 0 || n >= N) return void notes.push({ level: "skip", text: `“${it.raw}${it.name ? " " + it.name : ""}” is not in ${YEAR}, so it was left out.` });
      if (said.length === 1 && !it.list?.[1] && said[0] !== weekday(n)) return void notes.push({ level: "error", text: `“${it.raw}” is a ${WEEKDAYS[weekday(n)]}, but the list says ${WEEKDAYS[said[0]]}. Check this one.` });
      const old = found.find(f => f.d === n);
      if (!old) found.push({ d: n, n: it.name || "Holiday", from: it.raw });
      else if (it.name && old.n === "Holiday") old.n = it.name;
      else if (it.name && !old.n.toLowerCase().includes(it.name.toLowerCase())) old.n += " / " + it.name;
    };
    if (it.list) { for (const d of it.list) put(d, it.b, it.y); continue; }
    let o = it.order;
    if (!o && said.length === 1) { // let the weekday decide
      const x = isValid(it.y, it.b, it.a) && weekday(dayOf(it.y, it.b, it.a)) === said[0], z = isValid(it.y, it.a, it.b) && weekday(dayOf(it.y, it.a, it.b)) === said[0];
      if (x !== z) o = x ? 1 : 2;
    }
    if (!o) {
      if (dm && md) { notes.push({ level: "error", text: `“${it.raw}” could be day/month or month/day, and your list uses both. Write the month as a word.` }); continue; }
      o = md ? 2 : 1; if (!dm && !md) guessed ||= it.raw;
    }
    if (o === 1) put(it.a, it.b, it.y); else put(it.b, it.a, it.y);
  }
  found.sort((p, q) => p.d - q.d);
  if (guessed) notes.push({ level: "note", text: `Dates like “${guessed}” were read as day/month.` });
  if (md && !dm && items.some(i => !i.order)) notes.push({ level: "note", text: "Your list writes the month first, so all its dates were read as month/day." });
  if (!found.length && !notes.some(n => n.level === "error")) notes.push({ level: "error", text: "No 2027 holidays found. Try one per line, like “26 Jan Republic Day”." });
  return { found, notes };
}

function fromIcs(t: string) {
  const out: string[] = []; t = t.replace(/\r?\n[ \t]/g, "");
  for (const ev of t.split(/BEGIN:VEVENT/i).slice(1)) {
    const f = (k: string) => new RegExp(`^${k}[^:\\r\\n]*:(.*)$`, "im").exec(ev)?.[1].trim() ?? "";
    const s = /^(\d{4})(\d\d)(\d\d)/.exec(f("DTSTART")), e = /^(\d{4})(\d\d)(\d\d)$/.exec(f("DTEND")); if (!s) continue;
    const a = dayOf(+s[1], +s[2], +s[3]), b = e ? dayOf(+e[1], +e[2], +e[3]) - 1 : a, name = f("SUMMARY").replace(/\\([,;\\])/g, "$1").replace(/[;\n]/g, " ").replace(/\d+/g, "");
    if (a < 0 || a >= N) out.push(`${s[1]}-${s[2]}-${s[3]} ${name}`);
    else for (let d = a; d <= Math.max(a, Math.min(b, a + 13)); d++) { const p = short(d).split(" "); out.push(`${p[1]} ${p[2]}${p[3] ? " " + p[3] : ""} ${name}`); }
  }
  return out.join("\n");
}
