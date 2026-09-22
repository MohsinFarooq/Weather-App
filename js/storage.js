const UNIT_KEY = "weather360:unit";
const RECENT_SEARCHES_KEY = "weather360:recentSearches";
const LAST_LOCATION_KEY = "weather360:lastLocation";
const MAX_RECENT_SEARCHES = 5;

export function getUnitPreference() {
  try {
    return localStorage.getItem(UNIT_KEY) || "metric";
  } catch {
    return "metric";
  }
}

export function setUnitPreference(unit) {
  try {
    localStorage.setItem(UNIT_KEY, unit);
  } catch {
    // localStorage unavailable (private browsing, etc.) — ignore
  }
}

export function getRecentSearches() {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addRecentSearch(location) {
  try {
    const existing = getRecentSearches().filter(
      (item) => !(item.lat === location.lat && item.lon === location.lon)
    );
    existing.unshift(location);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(existing.slice(0, MAX_RECENT_SEARCHES)));
  } catch {
    // ignore storage failures
  }
}

export function getLastLocation() {
  try {
    const raw = localStorage.getItem(LAST_LOCATION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setLastLocation(location) {
  try {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(location));
  } catch {
    // ignore storage failures
  }
}
