import { test } from "node:test"; import assert from "node:assert/strict"; import { parseList } from "../src/parse.ts"; import { iso } from "../src/dates.ts";
const P = (s: string) => { const r = parseList(s); return { got: r.found.map(f => iso(f.d).replace("2027-", "") + " " + f.n), err: r.notes.filter(n => n.level === "error").length, skip: r.notes.filter(n => n.level === "skip").length, note: r.notes.filter(n => n.level === "note").length, notes: r.notes }; };
const H = "Holiday";
// input, expected, errors, skipped
const cases: [string, string[], number?, number?][] = [
  ["26 Jan", ["01-26 " + H]], ["26 Jan, 14 Mar Holi", ["01-26 " + H, "03-14 Holi"]],
  ["26 January 2027 - Republic Day", ["01-26 Republic Day"]], ["Republic Day - 26 January 2027", ["01-26 Republic Day"]],
  ["Jan 26 Republic Day", ["01-26 Republic Day"]], ["January 26, 2027: Republic Day", ["01-26 Republic Day"]],
  ["26th Jan Republic Day", ["01-26 Republic Day"]], ["26th of January", ["01-26 " + H]], ["26-Jan-27 Republic Day", ["01-26 Republic Day"]], ["26-Jan-2027,Tuesday,Republic Day", ["01-26 Republic Day"]],
  ["26/01/2027 Republic Day", ["01-26 Republic Day"]], ["26/1/27", ["01-26 " + H]], ["26.01.2027 Republic Day", ["01-26 Republic Day"]], ["26-01 Republic Day", ["01-26 Republic Day"]],
  ["2027-01-26 Republic Day", ["01-26 Republic Day"]], ["2027/3/23,Holi", ["03-23 Holi"]],
  ["01/26/2027 Republic Day\n04/15/2027 Ram Navami\n10/02/2027 Gandhi Jayanti", ["01-26 Republic Day", "04-15 Ram Navami", "10-02 Gandhi Jayanti"]],
  ["1. 26 Jan Republic Day\n2. 23 Mar Holi\n3) 15 Apr Ram Navami", ["01-26 Republic Day", "03-23 Holi", "04-15 Ram Navami"]],
  ["1,26-01-2027,Tuesday,Republic Day\n2,23-03-2027,Tuesday,Holi", ["01-26 Republic Day", "03-23 Holi"]],
  ["Sr No,Date,Day,Holiday\n1,26-01-2027,Tuesday,Republic Day", ["01-26 Republic Day"]],
  ["Republic Day\t26 Jan 2027\tTuesday", ["01-26 Republic Day"]], ["| 26 Jan | Tue | Republic Day |", ["01-26 Republic Day"]],
  ["Republic Day 26 Jan, Holi 23 Mar, Diwali 29 Oct", ["01-26 Republic Day", "03-23 Holi", "10-29 Diwali"]],
  ["26 Jan Republic Day, 23 Mar Holi, 29 Oct Diwali", ["01-26 Republic Day", "03-23 Holi", "10-29 Diwali"]],
  ["26 Jan; 23 Mar; 29 Oct", ["01-26 " + H, "03-23 " + H, "10-29 " + H]],
  ["14-17 Jan Pongal", ["01-14 Pongal", "01-15 Pongal", "01-16 Pongal", "01-17 Pongal"]], ["14 to 16 January Pongal", ["01-14 Pongal", "01-15 Pongal", "01-16 Pongal"]],
  ["15 & 16 Jan Pongal", ["01-15 Pongal", "01-16 Pongal"]], ["15, 16 and 17 Jan Pongal", ["01-15 Pongal", "01-16 Pongal", "01-17 Pongal"]], ["Oct 29-30 Diwali", ["10-29 Diwali", "10-30 Diwali"]],
  ["२६ जनवरी गणतंत्र दिवस", ["01-26 गणतंत्र दिवस"]], ["२६ जानेवारी २०२७ प्रजासत्ताक दिन", ["01-26 प्रजासत्ताक दिन"]], ["होली - 23 मार्च", ["03-23 होली"]], ["7 एप्रिल गुढीपाडवा, 1 मे महाराष्ट्र दिन", ["04-07 गुढीपाडवा", "05-01 महाराष्ट्र दिन"]],
  ["29 अक्टूबर 2027 (शुक्रवार) दीपावली", ["10-29 दीपावली"]], ["१५ ऑगस्ट स्वातंत्र्य दिन", ["08-15 स्वातंत्र्य दिन"]],
  ["26 Jan Republic Day\n26 Jan Republic Day", ["01-26 Republic Day"]], ["15 Aug Independence Day\n15/08/2027 Milad", ["08-15 Independence Day / Milad"]], ["26 Jan\n26 Jan Republic Day", ["01-26 Republic Day"]],
  ["26 Jan 2026 Republic Day\n26 Jan 2027 Republic Day", ["01-26 Republic Day"], 0, 1], ["25 Dec 2026 Christmas", [], 1, 1], ["1 Jan 2028 New Year", ["2028-01-01 New Year"]],
  ["Dear all, please note the holidays below\n26 Jan Republic Day\nRegards, HR", ["01-26 Republic Day"], 0, 2],
  ["Our office is closed on 26 January for Republic Day", ["01-26 Our office is closed on for Republic Day"]],
  ["Tuesday, 26 January 2027 Republic Day", ["01-26 Republic Day"]], ["Tue 26 Jan", ["01-26 " + H]],
  ["Monday 26 January Republic Day", [], 1], ["31 Feb Something", [], 1], ["31/04/2027", [], 1], ["45 Jan", [], 1],
  ["3/4 Saturday Offsite", ["04-03 Offsite"]], ["3/4 Thursday Offsite", ["03-04 Offsite"]], ["3/4 Offsite", ["04-03 Offsite"]],
  ["26/01 Republic Day\n04/15 Ram Navami\n03/04 Mystery", ["01-26 Republic Day", "04-15 Ram Navami"], 1], ["01/26 Republic Day\n03/04 Offsite", ["01-26 Republic Day", "03-04 Offsite"]],
  ["", [], 1], ["   \n\n", [], 1], ["asdf qwer", [], 1, 1], ["Diwali, Holi, Eid", [], 1, 1], ["🎉🎉🎉", [], 1, 1],
  ["Founders' day: 12th August", ["08-12 Founders' day"]], ["Sept 4 Ganesh Chaturthi", ["09-04 Ganesh Chaturthi"]], ["4 Sept. Ganesh Chaturthi", ["09-04 Ganesh Chaturthi"]],
  ["• 26 Jan – Republic Day\n• 2 Oct – Gandhi Jayanti", ["01-26 Republic Day", "10-02 Gandhi Jayanti"]], ["\"26 Jan 2027\",\"Republic Day, national\"", ["01-26 Republic Day, national"]],
  ["S.No,Date,Holiday\n1,26 Jan 2027,Republic Day\n2,10 Mar 2027,Eid\n3,23 Mar 2027,Holi\n4,26 Mar 2027,Good Friday", ["01-26 Republic Day", "03-10 Eid", "03-23 Holi", "03-26 Good Friday"]],
  ["1, 26-Jan-2027, Republic Day\n2, 23-Mar-2027, Holi", ["01-26 Republic Day", "03-23 Holi"]], ["1 - 26 Jan - Republic Day\n2 - 23 Mar - Holi", ["01-26 Republic Day", "03-23 Holi"]], ["1,26 Jan 2027,Republic Day", ["01-26 Republic Day"]],
  ["14, 15 Jan Pongal\n29, 30 Oct Diwali", ["01-14 Pongal", "01-15 Pongal", "10-29 Diwali", "10-30 Diwali"]], ["01/05/2027 May Day", ["05-01 May Day"]], ["01/05 May Day", ["05-01 May Day"]], ["01-05-2027 May Day", ["05-01 May Day"]],
  ["26 Mar Good Friday\n28 Mar Easter Sunday", ["03-26 Good Friday", "03-28 Easter Sunday"]], ["26-03-2027,Friday,Good Friday", ["03-26 Good Friday"]],
  ["Marathon 5 June", ["06-05 Marathon"]], ["26JAN2027 Republic Day", ["01-26 Republic Day"]], ["Maha Shivratri 6 March", ["03-06 Maha Shivratri"]],
];
test("60+ messy lists", () => {
  const c = cases.filter(x => x.length); assert(c.length >= 60, String(c.length));
  const bad = c.filter(([s, want, e = 0, k = 0]) => { const r = P(s); return JSON.stringify([r.got, r.err, r.skip]) !== JSON.stringify([want, e, k]); }).map(([s, want]) => [s, want, P(s)]);
  assert.equal(bad.length, 0, JSON.stringify(bad, null, 1));
});
test("notes explain a day/month guess", () => { assert.equal(P("3/4 Offsite").note, 1); assert.equal(P("26/1 A\n3/4 B").note, 0); assert.match(P("Monday 26 January").notes[0].text, /is a Tuesday, but the list says Monday/); });
test("ICS upload", () => {
  const r = P("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270126\r\nDTEND;VALUE=DATE:20270127\r\nSUMMARY:Republic\r\n  Day\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20271029\r\nDTEND;VALUE=DATE:20271031\r\nSUMMARY:Diwali\\, day\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20261225T000000Z\r\nSUMMARY:Old\r\nEND:VEVENT\r\nEND:VCALENDAR");
  assert.deepEqual(r.got, ["01-26 Republic Day", "10-29 Diwali, day", "10-30 Diwali, day"]); assert.equal(r.skip, 1);
});
