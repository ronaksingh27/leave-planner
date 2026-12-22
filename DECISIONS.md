# Decisions

1. **A break needs a holiday on a workday (changed from the brief).** The brief counts any run with a holiday *or leave day*. Taken literally, any Friday off is "3 days for 1 leave", so the exact best plan for 10 leaves was mostly ordinary Fridays in January and February, with the April break left out. It scored 45 days, but nobody would want it. The default now needs a workday holiday: 41 days in 10 breaks, April included. The brief's literal rule is one tick away under More options. Both are tested against brute force.
2. **Copies of notifications.** Where the government's own PDF wasn't found (Maharashtra, Karnataka, Telangana, Kerala, Haryana, Uttar Pradesh, West Bengal), the dates were read from a scan or copy of the order hosted elsewhere. Pages and the methodology label these as copies. No date came from an article's own table.
3. **State default is Saturday–Sunday off**, as most private employees have, even where state offices work some Saturdays. It is stated on each page.
4. **Festivals the order leaves out because they fall on a weekly off** are included and marked, because they matter to people who work Saturdays.
5. **Restricted holidays default to 0**, since most private employees don't get them.
6. **Regional and community-only holidays** are shown in tables, never used in plans.
7. **No `Event` structured data.** Google's event rules need a place and an event people can attend; a public holiday isn't one, and marking it up could count against the site.
8. **The calendar file uses a separate "Apply for leave" event** four weeks before a break, not an alarm. Google Calendar ignores alarms in imported files.
9. **The share card hides positions too.** With dates off, its ribbon shows only how much of the year is off, not where.
10. **Day/month dates.** "3/4" is read as 3 April and the planner says so. If a list mixes both orders, it asks for the month as a word.
11. **Counts, not analytics.** Four bare counters (visit, plan, export, share) with a time and nothing else.
12. **`dist/` is committed**, so going live needs no build step.
13. **"Budha Purnima" is shown as "Buddha Purnima"** in the central and Delhi lists. It is the only spelling changed on purpose.
14. **Bank holidays are version 2.** The site says "coming soon".
