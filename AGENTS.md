# AGENTS.md

GameTimez is a static site plus two Vercel functions that serve sports schedules
as `.ics` calendars. Plain HTML, CSS and CommonJS JavaScript: no framework, no
bundler, no dependencies.

## Commands

| Task | Command | Notes |
| --- | --- | --- |
| Install | `npm ci` | Installs nothing today; keeps the lockfile honest. |
| Dev, static | `npm run dev` | `npx serve .`; `/api/*` returns 404 here. |
| Dev, with API | `npm run dev:vercel` | Port 4173; needs a Vercel login. |
| Check | `npm run check` | Syntax, smoke test, then a live-feed test. Needs network. |
| Build calendars | `npm run build:calendars` | Rewrites `calendars/*.ics` from live feeds. |

There is no site build step, linter or unit test runner. CI runs `npm ci` and
`npm run check` on Node 24.

## Layout

- `index.html`, `pickleball/index.html`, `styles.css`, `script.js`: the site.
- `api/calendar.js` (`.ics`) and `api/events.js` (JSON preview): thin handlers.
- `lib/gametimez-engine.js`: markets, feed fetching, caching and ICS output.
- `scripts/build-calendars.js`: static fallback generator, separate from the engine.
- `smoke-test.js`, `scripts/test-dynamic-calendar.js`: what `check` runs.

## Conventions

- Never invent dates. If a league has not published a schedule, ship a watchlist.
- Don't hand-edit `calendars/*.ics`; change the generator and rebuild.
- `build:calendars` ignores HTTP errors, so a failed feed can write an empty
  calendar. Read the printed event counts and the diff before committing.
- The engine and the build script duplicate feed URLs, fixtures and ICS helpers.
  Change both.
- Markets live in both `script.js` (labels) and the engine (`MARKETS`). Keep the
  keys in sync.
- `smoke-test.js` asserts exact page copy, so update it along with copy changes.
- Engine results are cached for 12 hours in `.cache/`. Run `rm -rf .cache` before
  `npm run check` to test the feeds for real.
- Seasons and years are hardcoded (2026, and 2027 for NBA/NHL).
- Deploys (`npx vercel --prod`) are a human decision. Never commit `.env*` files.

## Glossary

- **Market**: a metro area key such as `boston`; unknown keys become `south-florida`.
- **Sport**: a key such as `football`; unknown keys become `all-sports`.
- **Feed**: an upstream schedule source (ESPN, MLB Stats API, Jolpica F1).
- **Static fallback**: a committed file in `calendars/`.
- **Watchlist**: a reminder calendar used until the real schedule is published.
- **Date-holder**: an all-day event whose start time is still TBA.
- **Bundle**: the combined South Florida teams calendar.
