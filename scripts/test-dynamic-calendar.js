const { buildCalendar, buildPreview } = require("../lib/gametimez-engine");

async function main() {
  const bostonFootball = await buildCalendar({ market: "boston", sport: "football" });
  if (!bostonFootball.ics.includes("BEGIN:VCALENDAR") || !bostonFootball.ics.includes("New England Patriots")) {
    throw new Error("Boston football calendar did not generate expected Patriots events.");
  }
  if ((bostonFootball.eventCount || 0) < 10) {
    throw new Error("Boston football calendar has too few events.");
  }

  const bostonPreview = await buildPreview({ market: "boston", sport: "all-sports", limit: 3 });
  if (!bostonPreview.events.length) {
    throw new Error("Boston all-sports preview returned no upcoming events.");
  }

  const southFloridaBundle = await buildCalendar({ market: "south-florida", sport: "all-sports" });
  if ((southFloridaBundle.eventCount || 0) < 100) {
    throw new Error("South Florida all-sports calendar has too few events.");
  }

  console.log("GameTimez dynamic calendar test passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
