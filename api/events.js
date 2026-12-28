const { buildPreview, MARKETS, normalizeMarket, normalizeSport } = require("../lib/gametimez-engine");

module.exports = async function handler(request, response) {
  try {
    const url = new URL(request.url, `https://${request.headers.host || "gametimez.local"}`);
    const market = normalizeMarket(url.searchParams.get("market") || "south-florida");
    const sport = normalizeSport(url.searchParams.get("sport") || "all-sports");
    const limit = Number(url.searchParams.get("limit") || 8);
    const preview = await buildPreview({ market, sport, limit });

    response.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");
    response.status(200).json({
      market,
      sport,
      marketLabel: MARKETS[market].label,
      label: preview.label,
      eventCount: preview.eventCount || preview.events.length,
      cache: preview.cache,
      note: preview.note,
      events: preview.events,
    });
  } catch (error) {
    response.status(500).json({
      error: "events_preview_failed",
      message: error.message,
    });
  }
};
