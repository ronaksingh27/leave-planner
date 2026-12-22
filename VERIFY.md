# Verification, 23 December 2026

## Summary
| Check | Result |
|---|---|
| Holiday data | 425 entries. Every weekday is right, 257 printed Saka dates recomputed (1 misprint in the Gujarat order), no duplicates, 63 moon-dependent entries marked |
| Second reading of the central order | 46 of 46 dates match by machine reading, with weekday and Saka date |
| Second reading of the states | Delhi 45 of 46, Karnataka 42 of 43, West Bengal 49 of 50, Tamil Nadu 22 of 22, Gujarat 23 of 24, Kerala 27 of 31, Haryana 36 of 40, Telangana 49 of 49. The rest were unreadable to the machine, not mismatches. Maharashtra and Uttar Pradesh are not machine-read, but every printed Saka date matches |
| Fresh-eyes reviewer | Re-read five lists from the notification images (central, Tamil Nadu, West Bengal, Maharashtra, Uttar Pradesh): no wrong dates |
| Optimiser against exhaustive search | 10,000 random calendars, all goals and tie-breaks: 0 differences |
| Property tests | 1,500 + 800 random cases pass |
| Date module | Every day from 1970 to 2100 in UTC, Asia/Kolkata and America/Los_Angeles |
| Company list reader | 70+ messy lists, plus ICS |
| Calendar file | Parsed with ical.js for three lists, dates and UIDs checked |
| Browser tests | 100 pass on GitHub: Chromium, Firefox and WebKit (Safari's engine), phone and desktop. 14 are skipped where an engine can't run them (offline and speed tests are Chromium only, WebKit's Tab key, reading the clipboard). Includes privacy, offline, keyboard and axe accessibility in light and dark |
| Screenshots | 36 baselines: 9 page types, light and dark, 360 and 1280 px |
| Site checks | 42 pages: unique titles, descriptions and canonicals, links, HTML, JSON-LD, sitemaps, and every number recomputed |
| Sizes, gzipped | Planner JS 19.9 KB (limit 20), home HTML 11.4 KB (limit 14), home total 31 KB (limit 100) |
| Lighthouse mobile | 100 in all four categories on a state, the central and a month page. Home 99 to 100 for performance, 100 for the rest. LCP 0.6 to 0.7 s, CLS 0 |
| Re-plan time | 5 to 25 ms on this machine. A tap to a redrawn calendar on a 4x slowed CPU: 15 to 39 ms |
| Server setup | `setup-nginx.sh` run on a real nginx 1.24 with a stand-in for certbot: first run, second run, and a broken config being undone, with a neighbouring site unchanged |

## Not checked
- **Safari on a real iPhone.** WebKit on Linux passes, which is close but not the same.
- **The live VM and the real certificate.** `deploy/go.sh` was dry-run with stand-ins for SSH and DNS.
- Screenshot comparison doesn't run on GitHub, because its fonts differ from the baselines.
- **The panchang engine.** Festival dates were not compared with it; it wasn't available here. The Saka check covers the date arithmetic, not the tithi.
- Kerala, Karnataka, Telangana, Haryana, Gujarat and Delhi were not in the fresh-eyes re-read.

## The central bridges, by hand
Weekly offs are Saturday and Sunday. 1 January 2027 is a Friday.

| Holiday | Falls on | Reasoning | Result |
|---|---|---|---|
| Republic Day, 26 Jan | Tuesday | Sat 23, Sun 24, **Mon 25**, Tue 26 | 4 days for 1 leave |
| Id-ul-Fitr, 10 Mar | Wednesday | Sat 6, Sun 7, **Mon 8, Tue 9**, Wed 10 | 5 for 2 |
| Holi, 23 Mar | Tuesday | Sat 20, Sun 21, **Mon 22**, Tue 23 | 4 for 1 |
| Holi and Good Friday, 26 Mar | Tuesday, Friday | Tue 23, **Wed 24, Thu 25**, Fri 26, Sat 27, Sun 28 | 6 for 2 |
| Both, from the weekend before | | Sat 20 to Sun 28 with **Mon 22, Wed 24, Thu 25** | 9 for 3 |
| Ram Navami 15 Apr, Mahavir Jayanti 19 Apr | Thursday, Monday | Thu 15, **Fri 16**, Sat 17, Sun 18, Mon 19 | **5 for 1**, the best of the year |
| Bakrid 17 May, Buddha Purnima 20 May | Monday, Thursday | Sat 15, Sun 16, Mon 17, **Tue 18, Wed 19**, Thu 20 | 6 for 2 |
| Buddha Purnima | Thursday | Thu 20, **Fri 21**, Sat 22, Sun 23 | 4 for 1 |
| Both, to the weekend after | | Sat 15 to Sun 23 with **Tue 18, Wed 19, Fri 21** | 9 for 3 |

Free long weekends: 26–28 Mar, 17–19 Apr, 15–17 May, 29–31 Oct. Four breaks, 12 days. These are the golden tests in `tests/optimise.test.ts`.

**Ten leaves, by hand.** Start from 12 free days. The cheapest gains: 23–26 Jan (+4 for 1), 20–23 Mar (+4 for 1), 20–23 May (+4 for 1), then 15–19 Apr (+2 for 1), and three Wednesday holidays at +5 for 2 each: 6–10 Mar, 12–16 Jun, 21–25 Aug. That is 4 + 6 = 10 leaves and 12 + 12 + 2 + 15 = **41 days**, in 4 + 6 = **10 breaks**. The optimiser gives the same.

## Bug bash
| Case | Result |
|---|---|
| 0 leaves | 12 days in 4 breaks |
| More leaves than workdays | One break, 1 Jan 2027 to 2 Jan 2028 (tested in the engine; the page stops at 60) |
| Every day blocked | Falls back to the free breaks |
| 6-day week | Works, only Sundays off |
| Holiday on a weekend | Shown, never used as the reason for a break |
| Two holidays on one day | Counted once, both named |
| Break across 31 December | 25 Dec to 2 Jan 2028, 9 days for 5 leaves |
| Empty or nonsense list | Explained, and the button stays off |
| Hostile holiday name or share link | Shown as text, never run |

## Found by the fresh-eyes review, all fixed
1. A pasted list with a serial-number column ("1,26 Jan 2027,Republic Day") created extra holidays on the 1st, 2nd, 3rd…
2. "Keep" on a restricted-holiday break turned it into paid leave.
3. "01/05/2027 May Day" was dropped.
4. "Good Friday" became "Good" in company lists.
5. Unticking the last month ticked all twelve again. It now stays, with a message.
6. A shared link did nothing if the planner was already open in that tab.
7. West Bengal's list includes days only state offices get. The planner now says so, and the page explains the Saturday rule.
8. In safe mode, a moon-dependent holiday was described as a workday.
9. Small wording and spacing problems.

Found earlier, while testing: certbot could start before nginx had reloaded (fixed with a short wait), and two property tests weren't being waited for, so they couldn't fail (fixed; they pass).
