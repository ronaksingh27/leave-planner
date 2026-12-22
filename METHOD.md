# How plans are worked out

**Break.** A run of days off in a row, at least the minimum length (3 by default), built around a holiday that falls on one of your workdays, a restricted holiday you use, or leave you marked yourself.

**With "Also count long weekends that have no holiday on a workday" on**, any run that contains any holiday or leave day counts. This is the literal definition in the original brief. DECISIONS.md explains why it isn't the default.

**Cost.** Leave days used. Weekly offs and holidays are free.

## Plans
| Plan | Goal, in order |
|---|---|
| Most days off | total days in breaks, then fewer leaves, then more breaks, then fewer restricted holidays |
| One big trip | at least one break of 7 days or more, then as above |
| Spread out | breaks in as many quarters as possible (a break belongs to the quarter it starts in), then as above |
| Best value | not one plan: every way to fill the workday gaps between off days with up to 5 leaves, sorted by days off per leave |
| My own mix | kept breaks must stay off, removed ones can't come back, then as "Most days off" |

## Algorithm
Dynamic programming over days. The state is: leave used, restricted holidays used, one goal bit, and the current run (its length up to the minimum, whether it has been anchored by a holiday, and whether it is being counted). When a run starts, the program branches on whether it will be counted. A counted run may only end once it is a real break. So every total it reaches can be achieved, and the largest one is the true best.

Leave you have marked is always kept, even over budget. The page then says so.

## Edges
- The calendar is 1 January 2027 to 7 January 2028. January 2028 is there only so a year-end break can run on. No leave is suggested in it.
- Once 2027 starts, no leave is suggested on past days.
- "Safe" mode treats holidays that depend on the moon as workdays and never spends leave on them.
- Two holidays on one day count once. A holiday on a weekly off adds nothing, and there is no substitute day.
