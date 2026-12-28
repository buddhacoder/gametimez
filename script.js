const sportLabels = {
  pickleball: "pickleball",
  basketball: "basketball",
  football: "football",
  soccer: "soccer",
  baseball: "baseball",
  hockey: "hockey",
  racing: "racing",
  "all-sports": "everything this week",
};

const markets = {
  none: {
    label: "your area",
    teams: "your nearby teams",
    status: "Choose an area or let the browser detect it. South Florida is shown until you choose.",
  },
  "south-florida": {
    label: "South Florida",
    teams: "Heat, Dolphins, Hurricanes, Inter Miami, and Marlins",
    status: "Showing Miami / South Florida teams.",
  },
  "new-york": {
    label: "New York",
    teams: "Knicks, Nets, Giants, Jets, Yankees, Mets, Rangers, Islanders, and NYCFC",
    status: "Showing New York teams.",
  },
  "los-angeles": {
    label: "Los Angeles",
    teams: "Lakers, Clippers, Rams, Chargers, Dodgers, Angels, Kings, Galaxy, and LAFC",
    status: "Showing Los Angeles teams.",
  },
  chicago: {
    label: "Chicago",
    teams: "Bulls, Bears, Cubs, White Sox, Blackhawks, Fire, and major nearby events",
    status: "Showing Chicago teams.",
  },
  dallas: {
    label: "Dallas",
    teams: "Mavericks, Cowboys, Rangers, Stars, FC Dallas, and major nearby events",
    status: "Showing Dallas teams.",
  },
  "bay-area": {
    label: "Bay Area",
    teams: "Warriors, 49ers, Giants, Athletics, Sharks, Earthquakes, and major nearby events",
    status: "Showing Bay Area teams.",
  },
  atlanta: {
    label: "Atlanta",
    teams: "Hawks, Falcons, Braves, Atlanta United, Georgia football, and major nearby events",
    status: "Showing Atlanta teams.",
  },
  boston: {
    label: "Boston",
    teams: "Celtics, Patriots, Red Sox, Bruins, Revolution, and major nearby events",
    status: "Showing Boston teams.",
  },
};

const tabs = document.querySelectorAll("[data-sport-target]");
const panels = document.querySelectorAll("[data-sport-panel]");
const heroSport = document.querySelector("#hero-sport");
const regionSelect = document.querySelector("#region-select");
const regionStatus = document.querySelector("#region-status");
const detectLocationButton = document.querySelector("#detect-location");
const regionNameTargets = document.querySelectorAll("[data-region-name]");
const marketTeamTargets = document.querySelectorAll("[data-market-teams]");
const dynamicTitle = document.querySelector("#dynamic-title");
const dynamicCopy = document.querySelector("#dynamic-copy");
const dynamicDownload = document.querySelector("#dynamic-download");
const dynamicFeed = document.querySelector("#dynamic-feed");
const dynamicStatus = document.querySelector("#dynamic-status");
const dynamicEvents = document.querySelector("#dynamic-events");

let activeSportKey = "pickleball";
let activeMarketKey = "south-florida";

function displaySport(sport) {
  return sportLabels[sport] || sport.replace("-", " ");
}

function calendarUrl(marketKey, sportKey) {
  const base = window.location.protocol === "file:" ? "https://gametimez-ochre.vercel.app" : "";
  return `${base}/api/calendar?market=${encodeURIComponent(marketKey)}&sport=${encodeURIComponent(sportKey)}`;
}

function eventsUrl(marketKey, sportKey) {
  const base = window.location.protocol === "file:" ? "https://gametimez-ochre.vercel.app" : "";
  return `${base}/api/events?market=${encodeURIComponent(marketKey)}&sport=${encodeURIComponent(sportKey)}&limit=4`;
}

function updateDynamicCalendar() {
  const market = markets[activeMarketKey] || markets["south-florida"];
  const sportName = displaySport(activeSportKey);
  const title = `Download ${market.label} ${sportName} calendar`;
  const url = calendarUrl(activeMarketKey, activeSportKey);

  if (dynamicTitle) dynamicTitle.textContent = title;
  if (dynamicCopy) {
    dynamicCopy.textContent =
      activeMarketKey === "none"
        ? "Choose a market first. The calendar is generated from trusted schedule sources and cached for the next fan."
        : `${market.teams}. Generated on demand from schedule sources, then cached for the next ${market.label} fan.`;
  }
  if (dynamicDownload) {
    dynamicDownload.href = url;
    dynamicDownload.textContent = title;
    dynamicDownload.setAttribute("download", `gametimez-${activeMarketKey}-${activeSportKey}.ics`);
  }
  if (dynamicFeed) {
    dynamicFeed.href = url;
  }

  refreshPreview();
}

let previewController;

async function refreshPreview() {
  if (!dynamicStatus || !dynamicEvents || activeMarketKey === "none") {
    if (dynamicStatus) dynamicStatus.textContent = "Choose a market to generate a local calendar.";
    return;
  }

  if (previewController) previewController.abort();
  previewController = new AbortController();
  dynamicStatus.textContent = "Checking generated calendar...";
  dynamicEvents.innerHTML = "<li>Loading upcoming events.</li>";

  try {
    const response = await fetch(eventsUrl(activeMarketKey, activeSportKey), {
      signal: previewController.signal,
    });
    if (!response.ok) throw new Error("Preview failed");
    const data = await response.json();
    dynamicStatus.textContent = `${data.marketLabel} ${displaySport(data.sport)}: ${data.eventCount || 0} events (${data.cache === "hit" ? "from cache" : "fresh build"})`;
    const events = data.events || [];
    dynamicEvents.innerHTML = events.length
      ? events.map((event) => {
          const when = new Date(event.start).toLocaleString([], {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          });
          return `<li><strong>${when}</strong> - ${event.summary}</li>`;
        }).join("")
      : `<li>${data.note || "Calendar ready. Events may be date-holders until the league releases exact times."}</li>`;
  } catch (error) {
    if (error.name === "AbortError") return;
    dynamicStatus.textContent = "Could not load preview yet.";
    dynamicEvents.innerHTML = "<li>The calendar download link can still generate the feed.</li>";
  }
}

function selectSport(sport) {
  activeSportKey = sport;
  document.body.dataset.activeSport = sport;

  tabs.forEach((tab) => {
    const isActive = tab.dataset.sportTarget === sport;
    tab.classList.toggle("is-active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });

  panels.forEach((panel) => {
    const isActive = panel.dataset.sportPanel === sport;
    panel.classList.toggle("is-active", isActive);
    panel.hidden = !isActive;
  });

  if (heroSport) {
    heroSport.textContent = sportLabels[sport] || sport;
  }

  updateDynamicCalendar();
}

function setMarket(marketKey) {
  activeMarketKey = marketKey === "none" ? "south-florida" : marketKey;
  const market = markets[marketKey] || markets.none;

  regionNameTargets.forEach((target) => {
    target.textContent = market.label;
  });

  marketTeamTargets.forEach((target) => {
    target.textContent = market.teams;
  });

  if (regionStatus) {
    regionStatus.textContent = market.status;
  }

  if (regionSelect && regionSelect.value !== marketKey) {
    regionSelect.value = marketKey;
  }

  updateDynamicCalendar();
}

function marketFromCoordinates(latitude, longitude) {
  if (latitude >= 25 && latitude <= 27.8 && longitude >= -81.6 && longitude <= -79.8) {
    return "south-florida";
  }

  if (latitude >= 40 && latitude <= 41.2 && longitude >= -74.6 && longitude <= -73.2) {
    return "new-york";
  }

  if (latitude >= 33.4 && latitude <= 34.5 && longitude >= -118.8 && longitude <= -117.5) {
    return "los-angeles";
  }

  if (latitude >= 41.4 && latitude <= 42.2 && longitude >= -88.1 && longitude <= -87.2) {
    return "chicago";
  }

  if (latitude >= 32.4 && latitude <= 33.3 && longitude >= -97.3 && longitude <= -96.4) {
    return "dallas";
  }

  if (latitude >= 37.1 && latitude <= 38.2 && longitude >= -123 && longitude <= -121.5) {
    return "bay-area";
  }

  if (latitude >= 33.3 && latitude <= 34.2 && longitude >= -84.9 && longitude <= -83.8) {
    return "atlanta";
  }

  if (latitude >= 42 && latitude <= 42.7 && longitude >= -71.4 && longitude <= -70.8) {
    return "boston";
  }

  return "none";
}

tabs.forEach((tab) => {
  tab.setAttribute("aria-selected", String(tab.classList.contains("is-active")));
  tab.addEventListener("click", () => selectSport(tab.dataset.sportTarget));
});

const activeTab = document.querySelector("[data-sport-target].is-active");
const requestedSport = new URLSearchParams(window.location.search).get("sport");
const requestedTab = requestedSport
  ? document.querySelector(`[data-sport-target="${requestedSport}"]`)
  : null;

if (requestedTab) {
  selectSport(requestedTab.dataset.sportTarget);
} else if (activeTab) {
  selectSport(activeTab.dataset.sportTarget);
}

if (regionSelect) {
  regionSelect.addEventListener("change", () => setMarket(regionSelect.value));
}

if (detectLocationButton) {
  detectLocationButton.addEventListener("click", () => {
    if (!navigator.geolocation) {
      setMarket("none");
      if (regionStatus) {
        regionStatus.textContent = "Your browser does not support location detection. Choose an area manually.";
      }
      return;
    }

    if (regionStatus) {
      regionStatus.textContent = "Asking your browser for location permission...";
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const marketKey = marketFromCoordinates(position.coords.latitude, position.coords.longitude);
        setMarket(marketKey);
        if (marketKey === "none" && regionStatus) {
          regionStatus.textContent = "Location detected, but this market is not mapped yet. Choose the closest area.";
        }
      },
      () => {
        setMarket("none");
        if (regionStatus) {
          regionStatus.textContent = "Location permission was not granted. Choose an area manually.";
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    );
  });
}

setMarket("none");
