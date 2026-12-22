# Leave Planner 2027

Tells Indian employees which days to take off in 2027 to get the most time off, for their own holiday list. Static site, no framework, no tracking. Live address: https://leave-planner.duckdns.org

## Run it
Needs Node 22 or newer, and Python 3 for one data check.

    npm ci
    npm run dev      # builds dist/ and serves http://localhost:4173
    npm run check    # every check: types, data, unit, build, site, browser, Lighthouse

To test with one installed Chrome instead of Playwright's three browsers: `CHROME=/path/to/chrome npm run check`.

## Put it live
    bash deploy/go.sh

Run it on your Mac. It checks DNS (and waits if it isn't ready), finds your SSH key, uploads the built `dist/`, and sets up nginx and a certificate for this site only. If your key has an unusual name: `KEY=~/path/to/key bash deploy/go.sh`. The first run prints the password for `/stats/` once.

## Update a holiday
1. Edit `data/holidays/<list>.json`. Keep the date, the weekday printed in the notification, and `may_shift` for holidays that depend on the moon. Update `as_of`, plus `notification` and `source` if a new order caused the change.
2. Add a line to `data/changelog.json` and set `updated` in `src/config.ts`.
3. `npm run og` redraws the share images. Then `npm run check`, commit, and `bash deploy/go.sh`.

People who already have a plan see "1 holiday in your plan changed" on their next visit.

## Add a state
1. Find the state's own 2027 notification. News and blog lists don't count.
2. Copy an existing file in `data/holidays/` to `<state-slug>.json` and fill it in. `kind` is `gazetted`, `restricted`, `regional` or `community`; only the first two are used in plans. `source_host` is `official` for a government site and `copy` for a scan hosted elsewhere.
3. Remove the state from `data/pending.json`, then follow step 3 above. Pages, sitemap, share image and the planner's list all come from the file.

## Where things are
| Path | What |
|---|---|
| `src/dates.ts` | The only date code. Days are whole numbers, so timezones can't shift them |
| `src/optimise.ts` | The exact optimiser |
| `src/calendar.ts` | Turns a holiday list and settings into optimiser input |
| `src/parse.ts` | Reads pasted, CSV and ICS company lists |
| `src/app.ts`, `src/view.ts` | The planner, and HTML shared with the build |
| `src/build.ts` | Generates every page |
| `data/raw/` | Machine-read text of the notifications, for the second check |
| `deploy/` | Going live, nginx, private stats |

Ads and travel links are built in but off: see `src/config.ts`. Before turning ads on, copy `deploy/ads.txt.template` to `public/ads.txt` with your publisher ID, and widen `deploy/csp.txt` for Google's domains.

MIT licence.
