const fs = require("node:fs");
const path = require("node:path");

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const CURRENT_YEAR = 2026;

const MARKETS = {
  "south-florida": {
    label: "South Florida",
    city: "Miami",
    nba: { abbr: "mia", name: "Miami Heat" },
    nfl: { abbr: "mia", name: "Miami Dolphins" },
    mlb: { id: 146, name: "Miami Marlins" },
    nhl: { abbr: "fla", name: "Florida Panthers" },
    mls: { id: 20232, name: "Inter Miami CF" },
    cfb: {
      name: "Miami Hurricanes Football",
      source: "https://miamihurricanes.com/news/2026/01/26/hurricanes-release-2026-football-schedule/",
      games: [
        ["2026-09-04", "Miami Hurricanes at Stanford", "Stanford Stadium - Stanford, CA"],
        ["2026-09-10", "Florida A&M at Miami Hurricanes", "Hard Rock Stadium - Miami Gardens, FL"],
        ["2026-09-18", "Miami Hurricanes at Wake Forest", "Allegacy Federal Credit Union Stadium - Winston-Salem, NC"],
        ["2026-09-26", "Central Michigan at Miami Hurricanes", "Hard Rock Stadium - Miami Gardens, FL"],
        ["2026-10-03", "Miami Hurricanes at Clemson", "Memorial Stadium - Clemson, SC"],
        ["2026-10-17", "Florida State at Miami Hurricanes", "Hard Rock Stadium - Miami Gardens, FL"],
        ["2026-10-24", "Pittsburgh at Miami Hurricanes", "Hard Rock Stadium - Miami Gardens, FL"],
        ["2026-10-31", "Miami Hurricanes at North Carolina", "Kenan Memorial Stadium - Chapel Hill, NC"],
        ["2026-11-07", "Miami Hurricanes at Notre Dame", "Notre Dame Stadium - Notre Dame, IN"],
        ["2026-11-14", "Duke at Miami Hurricanes", "Hard Rock Stadium - Miami Gardens, FL"],
        ["2026-11-20", "Virginia Tech at Miami Hurricanes", "Hard Rock Stadium - Miami Gardens, FL"],
        ["2026-11-28", "Boston College at Miami Hurricanes", "Hard Rock Stadium - Miami Gardens, FL"],
      ],
    },
  },
  boston: {
    label: "Boston",
    city: "Boston",
    nba: { abbr: "bos", name: "Boston Celtics" },
    nfl: { abbr: "ne", name: "New England Patriots" },
    mlb: { id: 111, name: "Boston Red Sox" },
    nhl: { abbr: "bos", name: "Boston Bruins" },
    mls: { id: 189, name: "New England Revolution" },
  },
  "new-york": {
    label: "New York",
    city: "New York",
    nba: { abbr: "ny", name: "New York Knicks" },
    nfl: { abbr: "nyj", name: "New York Jets" },
    mlb: { id: 147, name: "New York Yankees" },
    nhl: { abbr: "nyr", name: "New York Rangers" },
    mls: { id: 17606, name: "New York City FC" },
  },
  "los-angeles": {
    label: "Los Angeles",
    city: "Los Angeles",
    nba: { abbr: "lal", name: "Los Angeles Lakers" },
    nfl: { abbr: "lar", name: "Los Angeles Rams" },
    mlb: { id: 119, name: "Los Angeles Dodgers" },
    nhl: { abbr: "la", name: "Los Angeles Kings" },
    mls: { id: 187, name: "LA Galaxy" },
  },
  chicago: {
    label: "Chicago",
    city: "Chicago",
    nba: { abbr: "chi", name: "Chicago Bulls" },
    nfl: { abbr: "chi", name: "Chicago Bears" },
    mlb: { id: 112, name: "Chicago Cubs" },
    nhl: { abbr: "chi", name: "Chicago Blackhawks" },
    mls: { id: 182, name: "Chicago Fire FC" },
  },
  dallas: {
    label: "Dallas",
    city: "Dallas",
    nba: { abbr: "dal", name: "Dallas Mavericks" },
    nfl: { abbr: "dal", name: "Dallas Cowboys" },
    mlb: { id: 140, name: "Texas Rangers" },
    nhl: { abbr: "dal", name: "Dallas Stars" },
    mls: { id: 185, name: "FC Dallas" },
  },
  "bay-area": {
    label: "Bay Area",
    city: "San Francisco",
    nba: { abbr: "gs", name: "Golden State Warriors" },
    nfl: { abbr: "sf", name: "San Francisco 49ers" },
    mlb: { id: 137, name: "San Francisco Giants" },
    nhl: { abbr: "sj", name: "San Jose Sharks" },
    mls: { id: 191, name: "San Jose Earthquakes" },
  },
  atlanta: {
    label: "Atlanta",
    city: "Atlanta",
    nba: { abbr: "atl", name: "Atlanta Hawks" },
    nfl: { abbr: "atl", name: "Atlanta Falcons" },
    mlb: { id: 144, name: "Atlanta Braves" },
    nhl: null,
    mls: { id: 18418, name: "Atlanta United FC" },
  },
};

function normalizeMarket(market) {
  return MARKETS[market] ? market : "south-florida";
}

function normalizeSport(sport) {
  return ["pickleball", "basketball", "football", "soccer", "baseball", "hockey", "racing", "all-sports"].includes(sport)
    ? sport
    : "all-sports";
}

function cacheDir() {
  const dir = process.env.VERCEL ? path.join("/tmp", "gametimez-cache") : path.join(process.cwd(), ".cache", "gametimez");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function cachePath(key) {
  return path.join(cacheDir(), `${key.replace(/[^a-z0-9.-]/gi, "_")}.json`);
}

async function withCache(key, producer) {
  const file = cachePath(key);
  try {
    const cached = JSON.parse(fs.readFileSync(file, "utf8"));
    if (Date.now() - cached.createdAt < CACHE_TTL_MS) {
      return { ...cached.payload, cache: "hit" };
    }
  } catch {
    // Cache misses are normal.
  }

  const payload = await producer();
  fs.writeFileSync(file, JSON.stringify({ createdAt: Date.now(), payload }, null, 2));
  return { ...payload, cache: "miss" };
}

function pad(number) {
  return String(number).padStart(2, "0");
}

function formatDate(date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
}

function formatDateTime(date) {
  return `${formatDate(date)}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function addMinutes(value, minutes) {
  return new Date(new Date(value).getTime() + minutes * 60 * 1000);
}

function easternDateTime(date, time) {
  const [year, month, day] = date.split("-").map(Number);
  const [timePart, period] = time.toUpperCase().split(/\s+/);
  let [hour, minute] = timePart.split(":").map(Number);
  if (period === "PM" && hour !== 12) hour += 12;
  if (period === "AM" && hour === 12) hour = 0;
  const isDst = (month > 3 && month < 11) || (month === 3 && day >= 8) || (month === 11 && day < 1);
  return `${date}T${pad(hour)}:${pad(minute)}:00${isDst ? "-04:00" : "-05:00"}`;
}

function escapeText(value = "") {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function foldLine(line) {
  if (line.length <= 74) return line;
  const parts = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  parts.push(rest);
  return parts.join("\r\n");
}

function slug(value) {
  return String(value)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function venueText(venue = {}) {
  const address = venue.address || {};
  const place = [address.city, address.state].filter(Boolean).join(", ");
  return [venue.fullName, place].filter(Boolean).join(" - ");
}

function competitionInfo(event) {
  const competition = event.competitions?.[0] || {};
  const venue = competition.venue || {};
  return { competition, venue };
}

function toIcsEvent(event) {
  const lines = [
    "BEGIN:VEVENT",
    `UID:${event.uid || `${slug(event.summary)}@gametimez.local`}`,
    `DTSTAMP:${formatDateTime(new Date())}`,
    `SUMMARY:${escapeText(event.summary)}`,
    `DESCRIPTION:${escapeText(event.description || "")}`,
    `LOCATION:${escapeText(event.location || "")}`,
    "TRANSP:TRANSPARENT",
    "STATUS:CONFIRMED",
  ];

  if (event.allDay) {
    const start = new Date(`${event.start}T00:00:00Z`);
    const end = new Date(start.getTime() + (event.days || 1) * 24 * 60 * 60 * 1000);
    lines.push(`DTSTART;VALUE=DATE:${formatDate(start)}`);
    lines.push(`DTEND;VALUE=DATE:${formatDate(end)}`);
  } else {
    const start = new Date(event.start);
    const end = event.end ? new Date(event.end) : addMinutes(start, event.durationMinutes || 180);
    lines.push(`DTSTART:${formatDateTime(start)}`);
    lines.push(`DTEND:${formatDateTime(end)}`);
  }

  if (event.url) lines.push(`URL:${escapeText(event.url)}`);
  if (event.reminderMinutes) {
    lines.push("BEGIN:VALARM");
    lines.push(`TRIGGER:-PT${event.reminderMinutes}M`);
    lines.push("ACTION:DISPLAY");
    lines.push(`DESCRIPTION:${escapeText(event.summary)}`);
    lines.push("END:VALARM");
  }
  lines.push("END:VEVENT");
  return lines.map(foldLine).join("\r\n");
}

function toIcs(calendar) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "PRODID:-//GameTimez//Dynamic Sports Calendars//EN",
    `X-WR-CALNAME:${escapeText(calendar.name)}`,
    "X-WR-TIMEZONE:America/New_York",
    `X-WR-CALDESC:${escapeText(calendar.description)}`,
    ...calendar.events.map(toIcsEvent),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

async function fetchJson(url) {
  const response = await fetch(url, { headers: { "user-agent": "GameTimez/0.1" } });
  if (!response.ok) throw new Error(`Source failed ${response.status}: ${url}`);
  return response.json();
}

function espnEvents(events, options) {
  return (events || []).map((event) => {
    const { competition, venue } = competitionInfo(event);
    return {
      uid: `${options.uidPrefix}-${event.id}`,
      summary: `${options.label}: ${event.shortName || event.name}`,
      start: event.date,
      durationMinutes: options.durationMinutes || 180,
      location: venueText(venue),
      url: options.sourceUrl,
      description: [
        event.name,
        options.note,
        "Times can move. Confirm broadcast and venue details during game week.",
        `Source: ${options.sourceUrl}`,
      ].filter(Boolean).join("\n"),
      reminderMinutes: options.reminderMinutes || 120,
      source: options.sourceName || "ESPN",
    };
  });
}

async function buildEspnTeamCalendar(leaguePath, abbr, label, season, sourceUrl, options = {}) {
  const url = `https://site.api.espn.com/apis/site/v2/sports/${leaguePath}/teams/${abbr}/schedule?season=${season}`;
  const data = await fetchJson(url);
  const events = espnEvents(data.events || [], {
    uidPrefix: `${slug(label)}-${season}`,
    label,
    sourceUrl,
    sourceName: "ESPN",
    durationMinutes: options.durationMinutes,
    reminderMinutes: options.reminderMinutes,
    note: options.note,
  });
  return { events, source: url };
}

async function buildMlbHomeCalendar(team, market) {
  const url = `https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=${team.id}&startDate=${CURRENT_YEAR}-03-26&endDate=${CURRENT_YEAR}-10-31&hydrate=team,venue`;
  const data = await fetchJson(url);
  const games = (data.dates || [])
    .flatMap((date) => date.games || [])
    .filter((game) => game.gameType === "R" && game.teams?.home?.team?.id === team.id);

  return games.map((game) => ({
    uid: `mlb-home-${team.id}-${game.gamePk}`,
    summary: `${team.name} home: ${game.teams.away.team.name}`,
    start: game.gameDate,
    durationMinutes: 190,
    location: game.venue?.name || market.city,
    url: "https://www.mlb.com/schedule",
    description: [
      `${game.teams.away.team.name} at ${team.name}.`,
      "Home-games-only calendar.",
      "Confirm promotions, gates, postponements, and broadcast during series week.",
      `Source: ${url}`,
    ].join("\n"),
    reminderMinutes: 180,
    source: "MLB Stats API",
  }));
}

function buildHeatLikeWatchlist(teamName, marketLabel, leagueName) {
  return [
    {
      uid: `watch-${slug(teamName)}-${CURRENT_YEAR}-schedule`,
      summary: `Check ${teamName} schedule release`,
      start: `${CURRENT_YEAR}-08-15`,
      allDay: true,
      location: marketLabel,
      url: "https://www.espn.com/",
      description: `${leagueName} schedule is not public in the current feeds yet. This reminder exists so GameTimez does not fake dates.`,
      source: "GameTimez watchlist",
    },
  ];
}

function buildCollegeFootball(market) {
  if (!market.cfb) return [];
  return market.cfb.games.map(([date, summary, location]) => ({
    uid: `${slug(market.cfb.name)}-${slug(summary)}-${date}`,
    summary,
    start: date,
    allDay: true,
    location,
    url: market.cfb.source,
    description: [
      `${market.cfb.name} date-holder.`,
      "Kickoff time and TV are TBA unless updated by the school/conference.",
      `Official source: ${market.cfb.source}`,
    ].join("\n"),
    reminderMinutes: 1440,
    source: "Official school schedule",
  }));
}

async function buildWorldCupEvents() {
  const url = "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard?dates=20260611-20260719&limit=200";
  const data = await fetchJson(url);
  return espnEvents(data.events || [], {
    uidPrefix: "world-cup-2026",
    label: "World Cup",
    sourceUrl: "https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026",
    durationMinutes: 135,
    reminderMinutes: 90,
    note: "2026 FIFA World Cup match.",
  });
}

async function buildF1Events() {
  const url = "https://api.jolpi.ca/ergast/f1/2026.json";
  const data = await fetchJson(url);
  const races = data.MRData?.RaceTable?.Races || [];
  const sessions = [
    ["FirstPractice", "Practice 1", 60],
    ["SecondPractice", "Practice 2", 60],
    ["ThirdPractice", "Practice 3", 60],
    ["SprintQualifying", "Sprint Qualifying", 60],
    ["Sprint", "Sprint", 60],
    ["Qualifying", "Qualifying", 90],
  ];
  const events = [];

  for (const race of races) {
    const location = `${race.Circuit.circuitName} - ${race.Circuit.Location.locality}, ${race.Circuit.Location.country}`;
    for (const [key, label, durationMinutes] of sessions) {
      if (!race[key]?.date || !race[key]?.time) continue;
      events.push({
        uid: `f1-2026-r${race.round}-${slug(label)}`,
        summary: `F1 ${race.raceName}: ${label}`,
        start: `${race[key].date}T${race[key].time}`,
        durationMinutes,
        location,
        url: race.url,
        description: `${label} for the ${race.raceName}.\nCheck F1 TV/ESPN/local listings during race week.\nSource: ${url}`,
        reminderMinutes: 60,
        source: "Jolpica/Ergast",
      });
    }
    events.push({
      uid: `f1-2026-r${race.round}-race`,
      summary: `F1 Race: ${race.raceName}`,
      start: `${race.date}T${race.time}`,
      durationMinutes: 150,
      location,
      url: race.url,
      description: `${race.raceName} race day.\nCheck F1 TV/ESPN/local listings during race week.\nSource: ${url}`,
      reminderMinutes: 90,
      source: "Jolpica/Ergast",
    });
  }

  return events;
}

function buildInterMiamiOfficialEvents() {
  const scheduleUrl = "https://www.intermiamicf.com/schedule/";
  const fixtures = [
    ["2026-02-21", "9:30 PM", "Inter Miami CF at LAFC", "Away"],
    ["2026-03-01", "7:00 PM", "Inter Miami CF at Orlando City SC", "Away"],
    ["2026-03-07", "4:30 PM", "Inter Miami CF at D.C. United", "Away"],
    ["2026-03-14", "7:30 PM", "Inter Miami CF at Charlotte FC", "Away"],
    ["2026-03-22", "1:00 PM", "Inter Miami CF at New York City FC", "Away"],
    ["2026-04-04", "7:30 PM", "Austin FC at Inter Miami CF", "Nu Stadium"],
    ["2026-04-11", "7:30 PM", "Red Bull New York at Inter Miami CF", "Nu Stadium"],
    ["2026-04-18", "4:30 PM", "Inter Miami CF at Colorado Rapids", "Away"],
    ["2026-04-22", "9:30 PM", "Inter Miami CF at Real Salt Lake", "Away"],
    ["2026-04-25", "7:30 PM", "New England Revolution at Inter Miami CF", "Nu Stadium"],
    ["2026-05-02", "7:00 PM", "Orlando City SC at Inter Miami CF", "Nu Stadium"],
    ["2026-05-09", "1:00 PM", "Inter Miami CF at Toronto FC", "Away"],
    ["2026-05-13", "7:30 PM", "Inter Miami CF at FC Cincinnati", "Away"],
    ["2026-05-17", "6:00 PM", "Portland Timbers at Inter Miami CF", "Nu Stadium"],
    ["2026-05-24", "7:00 PM", "Philadelphia Union at Inter Miami CF", "Nu Stadium"],
    ["2026-07-22", "7:30 PM", "Chicago Fire FC at Inter Miami CF", "Nu Stadium"],
    ["2026-07-25", "7:30 PM", "Inter Miami CF at CF Montreal", "Away"],
    ["2026-08-01", "7:30 PM", "Columbus Crew at Inter Miami CF", "Nu Stadium"],
    ["2026-08-15", "8:30 PM", "Inter Miami CF at Nashville SC", "Away"],
    ["2026-08-19", "7:30 PM", "Inter Miami CF at Philadelphia Union", "Away"],
    ["2026-08-22", "7:30 PM", "Toronto FC at Inter Miami CF", "Nu Stadium"],
    ["2026-08-29", "7:30 PM", "CF Montreal at Inter Miami CF", "Nu Stadium"],
    ["2026-09-05", "7:30 PM", "Atlanta United FC at Inter Miami CF", "Nu Stadium"],
    ["2026-09-09", "8:30 PM", "Inter Miami CF at Chicago Fire FC", "Away"],
    ["2026-09-12", "7:30 PM", "Nashville SC at Inter Miami CF", "Nu Stadium"],
    ["2026-09-20", "7:00 PM", "San Diego FC at Inter Miami CF", "Nu Stadium"],
    ["2026-09-27", "7:00 PM", "Inter Miami CF at Columbus Crew", "Away"],
    ["2026-10-10", "7:30 PM", "D.C. United at Inter Miami CF", "Nu Stadium"],
    ["2026-10-14", "7:30 PM", "New York City FC at Inter Miami CF", "Nu Stadium"],
    ["2026-10-17", "7:30 PM", "Inter Miami CF at Atlanta United FC", "Away"],
    ["2026-10-24", "4:30 PM", "Inter Miami CF at Red Bull New York", "Away"],
    ["2026-10-28", "7:30 PM", "FC Cincinnati at Inter Miami CF", "Nu Stadium"],
    ["2026-11-01", "7:00 PM", "Inter Miami CF at New England Revolution", "Away"],
    ["2026-11-07", "4:00 PM", "Charlotte FC at Inter Miami CF", "Nu Stadium"],
  ];
  return fixtures.map(([date, time, summary, location]) => ({
    uid: `inter-miami-2026-${slug(summary)}-${date}`,
    summary: `Inter Miami: ${summary}`,
    start: easternDateTime(date, time),
    durationMinutes: 120,
    location,
    url: scheduleUrl,
    description: `${summary}.\nKickoff: ${time} ET. Dates and times are subject to change.\nOfficial source: ${scheduleUrl}`,
    reminderMinutes: 90,
    source: "Inter Miami official schedule",
  }));
}

async function buildSportEvents(marketKey, sportKey) {
  const market = MARKETS[marketKey];
  if (sportKey === "pickleball") {
    const staticPath = path.join(process.cwd(), "calendars", marketKey === "south-florida" ? "south-florida-pickleball.ics" : "pickleball-fan.ics");
    const ics = fs.existsSync(staticPath) ? fs.readFileSync(staticPath, "utf8") : "";
    return {
      staticIcs: ics,
      events: [],
      note: marketKey === "south-florida" ? "South Florida pickleball calendar served from the curated static feed." : "Generic pickleball calendar served from the curated static feed.",
    };
  }

  if (sportKey === "basketball") {
    const { events } = await buildEspnTeamCalendar("basketball/nba", market.nba.abbr, market.nba.name, 2027, "https://www.nba.com/schedule", {
      durationMinutes: 150,
      note: "NBA team schedule.",
    });
    return { events: events.length ? events : buildHeatLikeWatchlist(market.nba.name, market.label, "NBA"), note: events.length ? "Generated from current NBA schedule feed." : "NBA 2026-27 schedule is not public yet; using release watchlist." };
  }

  if (sportKey === "football") {
    const { events } = await buildEspnTeamCalendar("football/nfl", market.nfl.abbr, market.nfl.name, 2026, "https://www.nfl.com/schedules/", {
      durationMinutes: 210,
      reminderMinutes: 180,
      note: "NFL team schedule.",
    });
    return { events: [...events, ...buildCollegeFootball(market)], note: "Generated from current NFL feed plus official college schedule when available." };
  }

  if (sportKey === "soccer") {
    let mlsEvents = [];
    if (marketKey === "south-florida") {
      mlsEvents = buildInterMiamiOfficialEvents();
    } else if (market.mls) {
      const { events } = await buildEspnTeamCalendar("soccer/usa.1", market.mls.id, market.mls.name, 2026, "https://www.mlssoccer.com/schedule/", {
        durationMinutes: 120,
        reminderMinutes: 90,
        note: "MLS team schedule.",
      });
      mlsEvents = events;
    }
    return { events: [...mlsEvents, ...(await buildWorldCupEvents())], note: "Generated from MLS and World Cup schedule sources." };
  }

  if (sportKey === "baseball") {
    return { events: await buildMlbHomeCalendar(market.mlb, market), note: "Generated from MLB home-game schedule feed." };
  }

  if (sportKey === "hockey") {
    if (!market.nhl) return { events: [], note: "No NHL team mapped for this market yet." };
    const { events } = await buildEspnTeamCalendar("hockey/nhl", market.nhl.abbr, market.nhl.name, 2027, "https://www.nhl.com/schedule", {
      durationMinutes: 150,
      note: "NHL team schedule.",
    });
    return { events: events.length ? events : buildHeatLikeWatchlist(market.nhl.name, market.label, "NHL"), note: events.length ? "Generated from current NHL schedule feed." : "NHL 2026-27 schedule is not public yet; using release watchlist." };
  }

  if (sportKey === "racing") {
    return { events: await buildF1Events(), note: "Generated from current F1 session feed." };
  }

  const parts = await Promise.all([
    buildSportEvents(marketKey, "basketball"),
    buildSportEvents(marketKey, "football"),
    buildSportEvents(marketKey, "soccer"),
    buildSportEvents(marketKey, "baseball"),
    buildSportEvents(marketKey, "hockey"),
  ]);
  return {
    events: parts.flatMap((part) => part.events || []).sort((a, b) => new Date(a.start) - new Date(b.start)),
    note: `Generated ${market.label} all-sports calendar from mapped team feeds.`,
  };
}

async function buildCalendar({ market = "south-florida", sport = "all-sports" } = {}) {
  const marketKey = normalizeMarket(market);
  const sportKey = normalizeSport(sport);
  const cacheKey = `calendar-${marketKey}-${sportKey}-v3`;
  return withCache(cacheKey, async () => {
    const marketData = MARKETS[marketKey];
    const built = await buildSportEvents(marketKey, sportKey);
    if (built.staticIcs) {
      return {
        kind: "static",
        market: marketKey,
        sport: sportKey,
        label: `${marketData.label} ${sportKey}`,
        ics: built.staticIcs,
        events: [],
        note: built.note,
      };
    }
    const events = (built.events || []).sort((a, b) => new Date(a.start) - new Date(b.start));
    const calendar = {
      name: `GameTimez - ${marketData.label} ${sportKey.replace("-", " ")}`,
      description: `${marketData.label} ${sportKey} calendar generated by GameTimez from public schedule sources.`,
      events,
    };
    return {
      kind: "generated",
      market: marketKey,
      sport: sportKey,
      label: calendar.name,
      events,
      eventCount: events.length,
      note: built.note,
      ics: toIcs(calendar),
    };
  });
}

async function buildPreview({ market = "south-florida", sport = "all-sports", limit = 8 } = {}) {
  const calendar = await buildCalendar({ market, sport });
  const now = new Date();
  const events = (calendar.events || [])
    .filter((event) => !event.allDay && new Date(event.start) >= now)
    .slice(0, Number(limit) || 8)
    .map((event) => ({
      summary: event.summary,
      start: event.start,
      location: event.location,
      source: event.source,
    }));
  return { ...calendar, ics: undefined, events };
}

module.exports = {
  MARKETS,
  normalizeMarket,
  normalizeSport,
  buildCalendar,
  buildPreview,
};
