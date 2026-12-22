// The only date code in the project. A day is a plain integer (days since 1 Jan 2027),
// or a YYYY-MM-DD string at the edges. No Date arithmetic, so no timezone can shift a day.
export const YEAR = 2027;
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const monthLength = (y: number, m: number) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

// Days since 1970-01-01 for a proleptic Gregorian date (Howard Hinnant's algorithm).
function civil(y: number, m: number, d: number) {
  y -= m <= 2 ? 1 : 0;
  const era = Math.floor(y / 400), yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
}
const BASE = civil(YEAR, 1, 1);

export const dayOf = (y: number, m: number, d: number) => civil(y, m, d) - BASE;
export const isValid = (y: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= monthLength(y, m);

export function ymd(n: number): [number, number, number] {
  const z = n + BASE + 719468, era = Math.floor(z / 146097), doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100)), mp = Math.floor((5 * doy + 2) / 153);
  const m = mp < 10 ? mp + 3 : mp - 9;
  return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, doy - Math.floor((153 * mp + 2) / 5) + 1];
}
const p2 = (n: number) => String(n).padStart(2, "0");
export const iso = (n: number) => { const [y, m, d] = ymd(n); return `${y}-${p2(m)}-${p2(d)}`; };
export function parseIso(s: string): number {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s);
  if (!m || !isValid(+m[1], +m[2], +m[3])) throw new Error(`Not a date: ${s}`);
  return dayOf(+m[1], +m[2], +m[3]);
}
/** 0 = Monday … 6 = Sunday */
export const weekday = (n: number) => (((n + BASE + 3) % 7) + 7) % 7;
export function isoWeek(n: number): [number, number] {
  const thu = n - weekday(n) + 3, y = ymd(thu)[0];
  return [y, Math.floor((thu - dayOf(y, 1, 1)) / 7) + 1];
}
const wd3 = (n: number) => WEEKDAYS[weekday(n)].slice(0, 3);
const mon = (m: number) => (m === 9 ? "Sept" : MONTHS[m - 1].slice(0, 3));
/** "Thu 15 Apr" */
export const short = (n: number) => { const [y, m, d] = ymd(n); return `${wd3(n)} ${d} ${mon(m)}${y === YEAR ? "" : " " + y}`; };
/** "Thursday 15 April 2027" */
export const long = (n: number) => { const [y, m, d] = ymd(n); return `${WEEKDAYS[weekday(n)]} ${d} ${MONTHS[m - 1]} ${y}`; };
/** "15–19 Apr", "30 Oct – 2 Nov" */
export function range(a: number, b: number) {
  const [y1, m1, d1] = ymd(a), [y2, m2, d2] = ymd(b), t = y2 === YEAR ? "" : " " + y2;
  if (a === b) return `${d1} ${mon(m1)}${t}`;
  return m1 === m2 && y1 === y2 ? `${d1}–${d2} ${mon(m1)}${t}` : `${d1} ${mon(m1)} – ${d2} ${mon(m2)}${t}`;
}
/** Today in the visitor's own calendar. The one place a real clock is read. */
export const today = (now = new Date()) => dayOf(now.getFullYear(), now.getMonth() + 1, now.getDate());

/** Indian national (Saka) calendar date for a Gregorian day, used to check notifications. */
const SAKA = ["Chaitra", "Vaisakha", "Jyaishtha", "Ashadha", "Sravana", "Bhadra", "Asvina", "Kartika", "Agrahayana", "Pausha", "Magha", "Phalguna"];
export function saka(n: number): [number, string, number] {
  let y = ymd(n)[0];
  const start = (g: number) => dayOf(g, 3, isLeap(g) ? 21 : 22);
  if (n < start(y)) y--;
  let k = n - start(y), i = 0;
  for (; ; i++) { const len = i === 0 ? (isLeap(y) ? 31 : 30) : i <= 5 ? 31 : 30; if (k < len) break; k -= len; }
  return [y - 78, SAKA[i], k + 1];
}
