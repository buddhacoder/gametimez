const fs = require("node:fs");
const path = require("node:path");

const outDir = path.join(__dirname, "..", "calendars");
fs.mkdirSync(outDir, { recursive: true });

const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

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

  const isDst =
    (month > 3 && month < 11) ||
    (month === 3 && day >= 8) ||
    (month === 11 && day < 1);
  const offset = isDst ? "-04:00" : "-05:00";
  return `${date}T${pad(hour)}:${pad(minute)}:00${offset}`;
}

function escapeText(value = "") {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function foldLine(line) {
  const limit = 74;
  if (line.length <= limit) return line;

  const parts = [];
  let remaining = line;
  while (remaining.length > limit) {
    parts.push(remaining.slice(0, limit));
    remaining = ` ${remaining.slice(limit)}`;
  }
  parts.push(remaining);
  return parts.join("\r\n");
}

function slug(value) {
  return String(value)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function eventLines(event) {
  const uid = `${event.uid || slug(`${event.summary}-${event.start}`)}@gametimez.local`;
  const lines = [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${now}`,
    `SUMMARY:${escapeText(event.summary)}`,
    `DESCRIPTION:${escapeText(event.description)}`,
    `LOCATION:${escapeText(event.location)}`,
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

  if (event.url) {
    lines.push(`URL:${escapeText(event.url)}`);
  }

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

function writeCalendar(filename, name, description, events) {
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "PRODID:-//GameTimez//Sports Calendars//EN",
    `X-WR-CALNAME:${escapeText(name)}`,
    "X-WR-TIMEZONE:America/New_York",
    `X-WR-CALDESC:${escapeText(description)}`,
    ...events.map(eventLines),
    "END:VCALENDAR",
    "",
  ].join("\r\n");

  fs.writeFileSync(path.join(outDir, filename), body);
  return { filename, events: events.length };
}

function competitionInfo(event) {
  const competition = event.competitions?.[0] || {};
  const venue = competition.venue || {};
  const competitors = competition.competitors || [];
  const home = competitors.find((entry) => entry.homeAway === "home");
  const away = competitors.find((entry) => entry.homeAway === "away");
  return { competition, venue, home, away };
}

function venueText(venue) {
  const address = venue.address || {};
  const city = address.city || "";
  const state = address.state || "";
  const place = [city, state].filter(Boolean).join(", ");
  return [venue.fullName, place].filter(Boolean).join(" - ");
}

async function buildWorldCup() {
  const url = "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard?dates=20260611-20260719&limit=200";
  const data = await (await fetch(url)).json();
  const events = (data.events || []).map((event) => {
    const { competition, venue } = competitionInfo(event);
    return {
      uid: `world-cup-2026-${event.id}`,
      summary: `World Cup: ${event.name}`,
      start: competition.date || event.date,
      durationMinutes: 135,
      location: venueText(venue),
      url: "https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026",
      description: [
        `2026 FIFA World Cup match: ${event.name}.`,
        `Stage: ${event.season?.slug || "World Cup"}.`,
        "Confirm broadcast and lineup details during match week.",
        `Source feed: ${url}`,
      ].join("\n"),
      reminderMinutes: 90,
    };
  });

  return writeCalendar(
    "world-cup-2026.ics",
    "GameTimez - World Cup 2026",
    "2026 FIFA World Cup match calendar with stadiums and reminders.",
    events,
  );
}

async function buildF1() {
  const url = "https://api.jolpi.ca/ergast/f1/2026.json";
  const data = await (await fetch(url)).json();
  const sessions = [
    ["FirstPractice", "Practice 1", 60],
    ["SecondPractice", "Practice 2", 60],
    ["ThirdPractice", "Practice 3", 60],
    ["SprintQualifying", "Sprint Qualifying", 60],
    ["Sprint", "Sprint", 60],
    ["Qualifying", "Qualifying", 90],
  ];
  const events = [];

  for (const race of data.MRData.RaceTable.Races || []) {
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
        description: [
          `${label} for the ${race.raceName}.`,
          "Check your local broadcaster for live coverage and replays.",
          `Source feed: ${url}`,
        ].join("\n"),
        reminderMinutes: 60,
      });
    }

    events.push({
      uid: `f1-2026-r${race.round}-race`,
      summary: `F1 Race: ${race.raceName}`,
      start: `${race.date}T${race.time}`,
      durationMinutes: 150,
      location,
      url: race.url,
      description: [
        `${race.raceName} race day at ${race.Circuit.circuitName}.`,
        "Check ESPN/F1 TV/local listings during race week for coverage.",
        `Source feed: ${url}`,
      ].join("\n"),
      reminderMinutes: 90,
    });
  }

  return writeCalendar(
    "f1-2026.ics",
    "GameTimez - Formula 1 2026",
    "2026 Formula 1 practice, qualifying, sprint, and race sessions.",
    events,
  );
}

async function buildDolphins() {
  const url = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/mia/schedule?season=2026";
  const data = await (await fetch(url)).json();
  const events = (data.events || []).map((event) => {
    const { competition, venue } = competitionInfo(event);
    return {
      uid: `dolphins-2026-${event.id}`,
      summary: `Dolphins: ${event.shortName || event.name}`,
      start: event.date,
      durationMinutes: 210,
      location: venueText(venue),
      url: "https://www.miamidolphins.com/schedule/",
      description: [
        `${event.name}.`,
        `${event.week?.text || "NFL"} - ${event.seasonType?.name || "Regular Season"}.`,
        "Confirm TV network and kickoff changes during game week.",
        `Source feed: ${url}`,
      ].join("\n"),
      reminderMinutes: 180,
    };
  });

  return writeCalendar(
    "miami-dolphins-2026.ics",
    "GameTimez - Miami Dolphins 2026",
    "Miami Dolphins 2026 regular-season calendar with venue and reminder notes.",
    events,
  );
}

async function buildMarlins() {
  const url = "https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=146&startDate=2026-03-26&endDate=2026-10-31&hydrate=team,venue";
  const data = await (await fetch(url)).json();
  const games = (data.dates || [])
    .flatMap((date) => date.games || [])
    .filter((game) => game.gameType === "R" && game.teams?.home?.team?.id === 146);
  const events = games.map((game) => ({
    uid: `marlins-home-2026-${game.gamePk}`,
    summary: `Marlins home: ${game.teams.away.team.name}`,
    start: game.gameDate,
    durationMinutes: 190,
    location: game.venue?.name || "loanDepot park",
    url: "https://www.mlb.com/marlins/schedule",
    description: [
      `${game.teams.away.team.name} at Miami Marlins.`,
      `${game.seriesDescription || "Regular Season"} at ${game.venue?.name || "loanDepot park"}.`,
      "Home-games-only calendar. Confirm promotions, gates, and broadcast during series week.",
      `Source feed: ${url}`,
    ].join("\n"),
    reminderMinutes: 180,
  }));

  return writeCalendar(
    "miami-marlins-home-2026.ics",
    "GameTimez - Miami Marlins Home Games 2026",
    "Miami Marlins 2026 regular-season home games only.",
    events,
  );
}

async function buildInterMiami() {
  const scheduleUrl = "https://www.intermiamicf.com/schedule/";
  const imageUrl = "https://images.mlssoccer.com/image/upload/v1773693287/assets/mia/0016-IMCF_-_2026_Schedule_316x9-Mar03_1_j2qfhm.png";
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
  const events = fixtures.map(([date, time, summary, location]) => ({
    uid: `inter-miami-2026-${slug(summary)}-${date}`,
    summary: `Inter Miami: ${summary}`,
    start: easternDateTime(date, time),
    durationMinutes: 120,
    location,
    url: scheduleUrl,
    description: [
      `${summary}.`,
      `Kickoff: ${time} ET. Dates and times are subject to change.`,
      "Confirm broadcast and kickoff changes during match week.",
      `Official schedule page: ${scheduleUrl}`,
      `Official printable schedule image: ${imageUrl}`,
    ].join("\n"),
    reminderMinutes: 90,
  }));

  return writeCalendar(
    "inter-miami-2026.ics",
    "GameTimez - Inter Miami 2026",
    "Inter Miami CF 2026 match calendar from the official club schedule.",
    events,
  );
}

function buildHurricanes() {
  const source = "https://miamihurricanes.com/news/2026/01/26/hurricanes-release-2026-football-schedule/";
  const games = [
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
  ];

  const events = games.map(([date, summary, location]) => ({
    uid: `miami-hurricanes-2026-${slug(summary)}-${date}`,
    summary,
    start: date,
    allDay: true,
    location,
    url: source,
    description: [
      "Miami Hurricanes 2026 football schedule. Kickoff time and TV are TBA unless updated by the school/conference.",
      "This all-day event is a date-holder so fans can block the day now.",
      `Official source: ${source}`,
    ].join("\n"),
    reminderMinutes: 1440,
  }));

  return writeCalendar(
    "miami-hurricanes-football-2026.ics",
    "GameTimez - Miami Hurricanes Football 2026",
    "Miami Hurricanes 2026 football schedule date-holders. Kickoff times and TV TBA.",
    events,
  );
}

function buildHeatWatchlist() {
  const source = "https://www.nba.com/heat/schedule";
  const events = [
    {
      uid: "miami-heat-2026-27-schedule-watch-august",
      summary: "Check Miami Heat 2026-27 schedule release",
      start: "2026-08-14",
      allDay: true,
      location: "Miami, FL",
      url: source,
      description: [
        "The Miami Heat 2026-27 regular-season schedule has not been published in the current public schedule feeds.",
        "Use this as a reminder to add the real Heat calendar once the NBA releases the full schedule.",
        `Official schedule page: ${source}`,
      ].join("\n"),
    },
    {
      uid: "miami-heat-2026-27-preseason-watch-september",
      summary: "Check Miami Heat preseason and opening week dates",
      start: "2026-09-15",
      allDay: true,
      location: "Miami, FL",
      url: source,
      description: [
        "Check for Miami Heat preseason, opening night, and regular-season updates.",
        `Official schedule page: ${source}`,
      ].join("\n"),
    },
  ];

  return writeCalendar(
    "miami-heat-schedule-watchlist.ics",
    "GameTimez - Miami Heat Schedule Watchlist",
    "Reminder calendar for Miami Heat 2026-27 schedule publication.",
    events,
  );
}

function buildSouthFloridaBundle(summaries) {
  const files = [
    "miami-dolphins-2026.ics",
    "miami-hurricanes-football-2026.ics",
    "inter-miami-2026.ics",
    "miami-marlins-home-2026.ics",
    "miami-heat-schedule-watchlist.ics",
  ];
  const events = [];

  for (const filename of files) {
    const ics = fs.readFileSync(path.join(outDir, filename), "utf8");
    const matches = ics.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) || [];
    events.push(...matches);
  }

  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "PRODID:-//GameTimez//Sports Calendars//EN",
    "X-WR-CALNAME:GameTimez - South Florida Sports Bundle",
    "X-WR-TIMEZONE:America/New_York",
    "X-WR-CALDESC:South Florida teams and high-utility schedule watchlist calendar.",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  fs.writeFileSync(path.join(outDir, "south-florida-sports-bundle.ics"), body);
  summaries.push({ filename: "south-florida-sports-bundle.ics", events: events.length });
}

async function main() {
  const summaries = [];
  summaries.push(await buildWorldCup());
  summaries.push(await buildF1());
  summaries.push(await buildDolphins());
  summaries.push(await buildMarlins());
  summaries.push(await buildInterMiami());
  summaries.push(buildHurricanes());
  summaries.push(buildHeatWatchlist());
  buildSouthFloridaBundle(summaries);

  for (const summary of summaries) {
    console.log(`${summary.filename}: ${summary.events} events`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
