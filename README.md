# GameTimez

GameTimez is a lightweight public resource site for shareable sports calendars.
The homepage is a general sports-calendar hub with both static fallback files
and dynamic market-aware calendar generation.

## Dynamic Calendar API

The main product path is:

```text
/api/calendar?market=boston&sport=football
/api/events?market=boston&sport=all-sports
```

The generator maps a market to teams, pulls schedule data from public sports
feeds or verified official schedule pages, returns an `.ics` file, and uses a
short local/server cache plus Vercel CDN caching. If a league has not released
the next schedule yet, GameTimez returns a watchlist calendar rather than fake
dates.

Mapped markets include South Florida, Boston, New York, Los Angeles, Chicago,
Dallas, Bay Area, and Atlanta.

## Calendar Builds

Generate current static fallback `.ics` files:

```bash
npm run build:calendars
```

The generated calendars live in `calendars/`. Heat 2026-27 is intentionally a
schedule-release watchlist until the NBA publishes the real schedule.

## Deploy

This is a static site. It can be deployed directly to Vercel from this folder.

```bash
npx vercel --prod
```

## Data Notes

Current generated calendars use public schedule feeds and official announced
schedules. Re-run the build script before deployment if schedule changes matter.

## Status

Experiment. Live deployment and schedule accuracy have not been independently verified. Static calendars may be out of date; regenerate and verify schedules before use.
