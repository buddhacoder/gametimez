const { buildCalendar, normalizeMarket, normalizeSport } = require("../lib/gametimez-engine");

module.exports = async function handler(request, response) {
  try {
    const url = new URL(request.url, `https://${request.headers.host || "gametimez.local"}`);
    const market = normalizeMarket(url.searchParams.get("market") || "south-florida");
    const sport = normalizeSport(url.searchParams.get("sport") || "all-sports");
    const calendar = await buildCalendar({ market, sport });
    const filename = `gametimez-${market}-${sport}.ics`;

    response.setHeader("Content-Type", "text/calendar; charset=utf-8");
    response.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    response.setHeader("Cache-Control", "s-maxage=43200, stale-while-revalidate=86400");
    response.setHeader("X-GameTimez-Cache", calendar.cache || "unknown");
    response.setHeader("X-GameTimez-Event-Count", String(calendar.eventCount || "static"));
    response.status(200).send(calendar.ics);
  } catch (error) {
    response.status(500).json({
      error: "calendar_generation_failed",
      message: error.message,
    });
  }
};
