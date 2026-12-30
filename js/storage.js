// Key names predate the Weatherly360 name; changing them would drop people's saved places.
const UNIT_KEY = "weather360:unit";
const RECENT_KEY = "weather360:recentSearches";
const LAST_LOCATION_KEY = "weather360:lastLocation";
const SAVED_WEATHER_KEY = "weather360:savedWeather";
const MAX_RECENT = 5;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is blocked or full. The app works without it.
  }
}

const isPlace = (p) => p && typeof p.name === "string" && Number.isFinite(p.lat) && Number.isFinite(p.lon);
const samePlace = (a, b) =>
  a.name === b.name ? a.country === b.country : Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;

export function getUnitPreference() {
  try {
    return localStorage.getItem(UNIT_KEY) === "imperial" ? "imperial" : "metric";
  } catch {
    return "metric";
  }
}

export function setUnitPreference(unit) {
  try {
    localStorage.setItem(UNIT_KEY, unit);
  } catch {
    // See write().
  }
}

export function getRecentSearches() {
  const saved = read(RECENT_KEY, []);
  return Array.isArray(saved) ? saved.filter(isPlace) : [];
}

export function addRecentSearch(location) {
  const others = getRecentSearches().filter((item) => !samePlace(item, location));
  write(RECENT_KEY, [location, ...others].slice(0, MAX_RECENT));
}

export function getLastLocation() {
  const saved = read(LAST_LOCATION_KEY, null);
  return isPlace(saved) ? saved : null;
}

export function setLastLocation(location) {
  write(LAST_LOCATION_KEY, location);
}

/** Keeps the latest forecast for each recent place, so those still open without a connection. */
export function saveWeather(data) {
  const others = getSavedWeather().filter((item) => !samePlace(item.location, data.location));
  write(SAVED_WEATHER_KEY, [data, ...others].slice(0, MAX_RECENT));
}

function getSavedWeather() {
  const saved = read(SAVED_WEATHER_KEY, []);
  return Array.isArray(saved) ? saved.filter((item) => isPlace(item?.location) && item.points?.length) : [];
}

/** `query` is { q } or { lat, lon }. Returns null unless some of the saved forecast is still ahead. */
export function findSavedWeather(query) {
  const match = getSavedWeather().find(({ location }) =>
    query.q
      ? location.name.toLowerCase() === query.q.split(",")[0].trim().toLowerCase()
      : Math.abs(location.lat - query.lat) < 0.05 && Math.abs(location.lon - query.lon) < 0.05
  );
  return match && match.points.at(-1).dt > Date.now() / 1000 ? match : null;
}
