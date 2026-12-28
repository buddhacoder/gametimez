const fs = require("node:fs");

const html = fs.readFileSync("index.html", "utf8");
const pickleball = fs.readFileSync("pickleball/index.html", "utf8");
const css = fs.readFileSync("styles.css", "utf8");
const js = fs.readFileSync("script.js", "utf8");
const assets = [
  "assets/pickleball.svg",
  "assets/basketball.svg",
  "assets/football.svg",
  "assets/soccer.svg",
  "assets/baseball.svg",
  "assets/hockey.svg",
  "assets/racing.svg",
  "assets/all-sports.svg",
];

const required = [
  "GameTimez",
  "I want to follow",
  "Calendar finder",
  "Your local teams",
  "Use my location",
  "Soccer",
  "Racing",
  "Basketball",
  "Football",
  "Hockey",
  "All sports",
  "This week in sports",
  "Google Calendar",
  "Apple Calendar",
  "ICS feeds",
  "Preakness Stakes",
  "PGA Championship at Aronimink",
  "Marlins at Rays",
  "Formula 1 Canadian Grand Prix weekend",
  "Subscribe in Google",
  "Apple / Outlook feed",
  "Download pickleball fan calendar",
  "Download South Florida pickleball calendar",
  "Download basketball calendar",
  "Download football calendar",
  "Download soccer calendar",
  "Download baseball calendar",
  "Download hockey calendar",
  "Download racing calendar",
  "Download all-sports calendar",
  "Built for you",
  "Market NBA Calendar",
  "Market NFL Calendar",
  "Local College Football",
  "World Cup 2026",
  "Market MLS Calendar",
  "Market MLB Home Games",
  "Market NHL Calendar",
  "F1 2026 Sessions",
  "Market Sports Bundle",
  "Local Pickleball Events",
  "Pro and Fan Calendar",
];

const pickleballRequired = [
  "GameTimez Pickleball",
  "Follow pickleball without missing matches, streams, or signups.",
  "Pickleball Fan Calendar 2026",
  "South Florida Pickleball Journey 2026",
  "USA Pickleball",
  "UPA-A",
  "Global Pickleball Federation",
  "PickleballTV"
];

for (const needle of required) {
  if (!html.includes(needle)) {
    throw new Error(`Missing expected content: ${needle}`);
  }
}

for (const removed of ["Tip jar", "South Florida teams", "Calendar formats", "You are adding a calendar feed"]) {
  if (html.includes(removed)) {
    throw new Error(`Old homepage framing should be gone: ${removed}`);
  }
}

for (const needle of pickleballRequired) {
  if (!pickleball.includes(needle)) {
    throw new Error(`Missing expected pickleball content: ${needle}`);
  }
}

if (!css.includes(".brand-mark") || !css.includes(".finder-card") || !css.includes(".sport-tab") || !css.includes(".week-board")) {
  throw new Error("Missing brand mark or calendar finder styles.");
}

if (!css.includes('body[data-active-sport="basketball"]') || !css.includes("bounce-ball") || !css.includes("flag-wave")) {
  throw new Error("Missing sport-specific themes or animations.");
}

if (!html.includes("sport-icon") || !css.includes(".sport-icon")) {
  throw new Error("Missing selected-sport icon in finder.");
}

if (!css.includes(".button.download")) {
  throw new Error("Download calendar should be styled as a primary action button.");
}

const calendarFiles = [
  "calendars/pickleball-fan.ics",
  "calendars/south-florida-pickleball.ics",
  "calendars/world-cup-2026.ics",
  "calendars/f1-2026.ics",
  "calendars/miami-dolphins-2026.ics",
  "calendars/miami-hurricanes-football-2026.ics",
  "calendars/inter-miami-2026.ics",
  "calendars/miami-marlins-home-2026.ics",
  "calendars/miami-heat-schedule-watchlist.ics",
  "calendars/south-florida-sports-bundle.ics",
];

for (const calendarFile of calendarFiles) {
  if (!fs.existsSync(calendarFile)) {
    throw new Error(`Missing downloadable calendar file: ${calendarFile}`);
  }

  const calendar = fs.readFileSync(calendarFile, "utf8");
  if (!calendar.includes("BEGIN:VCALENDAR") || !calendar.includes("BEGIN:VEVENT")) {
    throw new Error(`Calendar file is not a usable ICS calendar: ${calendarFile}`);
  }
}

for (const asset of assets) {
  if (!fs.existsSync(asset)) {
    throw new Error(`Missing sports visual asset: ${asset}`);
  }
  if (!css.includes(asset)) {
    throw new Error(`Sports visual asset is not wired in CSS: ${asset}`);
  }
}

if (!js.includes("selectSport") || !js.includes("document.body.dataset.activeSport") || !js.includes("marketFromCoordinates") || !js.includes("navigator.geolocation") || !js.includes("/api/calendar")) {
  throw new Error("Missing calendar finder or location behavior.");
}

for (const backendFile of ["lib/gametimez-engine.js", "api/calendar.js", "api/events.js"]) {
  if (!fs.existsSync(backendFile)) {
    throw new Error(`Missing dynamic calendar backend file: ${backendFile}`);
  }
}

if (!css.includes("@media (max-width: 920px)")) {
  throw new Error("Missing responsive CSS.");
}

console.log("GameTimez static smoke test passed.");
