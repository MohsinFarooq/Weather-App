import {
  fetchWeather, ApiKeyMissingError, ApiKeyRejectedError, CityNotFoundError, RateLimitError, ServiceError,
} from "./api.js";
import { buildDailySummaries, normalizeWeatherData } from "./forecastAggregator.js";
import { getCurrentPosition, GeoErrorType } from "./geolocation.js";
import { createSampler } from "./sampler.js";
import { createSky } from "./scene/sky.js";
import { state, ErrorType } from "./state.js";
import {
  addRecentSearch, findSavedWeather, getLastLocation, getRecentSearches, saveWeather, setLastLocation, setUnitPreference,
} from "./storage.js";
import { byId } from "./ui/dom.js";
import { initReading } from "./ui/reading.js";
import { initSearch } from "./ui/search.js";
import { initStatus } from "./ui/status.js";
import { initTimeline } from "./ui/timeline.js";
import { initUnitToggle } from "./ui/unitToggle.js";
import { formatDay, formatTemperature, formatTime } from "./units.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let retry = () => {};
let sky;
let timeline;
let reading;
let search;
let status;

// --- Moving through the forecast ------------------------------------------------------------------

let glide = 0;

function showTime(time) {
  const { sampler } = state;
  if (!sampler) return;
  state.time = Math.min(sampler.end, Math.max(sampler.start, time));
  const sample = sampler.at(state.time);
  const isNow = state.time - sampler.start < 60;
  reading.render({ weather: state.weather, unit: state.unit, isNow }, sample);
  timeline.setTime(state.time);
  sky.setWeather(sample);
}

function scrubTo(time) {
  cancelAnimationFrame(glide);
  showTime(time);
}

/** Runs the sky forward or back to a moment, so you see the weather in between. */
function jumpTo(target) {
  const from = state.time;
  const to = target === "now" ? state.sampler.start : target;
  cancelAnimationFrame(glide);
  if (reducedMotion.matches || Math.abs(to - from) < 60) {
    showTime(to);
    return;
  }
  const length = Math.min(1100, 420 + (Math.abs(to - from) / 86400) * 160);
  const begun = performance.now();
  const run = (stamp) => {
    const p = Math.min(1, Math.max(0, (stamp - begun) / length));
    showTime(from + (to - from) * (1 - (1 - p) ** 4));
    if (p < 1) glide = requestAnimationFrame(run);
  };
  glide = requestAnimationFrame(run);
}

// --- Loading --------------------------------------------------------------------------------------

// Only the latest request may touch the screen: a slow location lookup must not replace the city
// someone searched for while it was running.
let current = new AbortController();

function begin(label) {
  current.abort();
  current = new AbortController();
  status.loading(label, Boolean(state.weather));
  sky.setSeeking(true);
  sky.refresh();
  return current.signal;
}

function errorTypeOf(error) {
  if (error instanceof ApiKeyMissingError) return ErrorType.API_KEY_MISSING;
  if (error instanceof ApiKeyRejectedError) return ErrorType.API_KEY_REJECTED;
  if (error instanceof CityNotFoundError) return ErrorType.NOT_FOUND;
  if (error instanceof RateLimitError) return ErrorType.RATE_LIMIT;
  if (error instanceof ServiceError) return ErrorType.SERVICE;
  return ErrorType.NETWORK;
}

function fail(type) {
  sky.setSeeking(false);
  status.error(type, Boolean(state.weather));
  sky.refresh();
}

/** Drops the hours that have passed since a forecast was saved, so it still starts at "now". */
function fromNow(saved) {
  const now = Date.now() / 1000;
  if (now <= saved.points[0].dt) return saved;
  const points = [createSampler(saved).at(now), ...saved.points.filter((point) => point.dt > now)];
  return { ...saved, points, daily: buildDailySummaries(points, saved.location.tzOffsetSec) };
}

function showWeather(weather) {
  state.weather = weather;
  state.sampler = createSampler(weather);
  state.time = state.sampler.start;

  setLastLocation(weather.location);
  addRecentSearch(weather.location);
  search.setRecents(getRecentSearches());
  search.setValue(weather.location.name);

  sky.setSeeking(false);
  const { tempC, description } = weather.points[0];
  status.ready(`${weather.location.name}: ${formatTemperature(tempC, state.unit)}, ${description}`);
  reading.renderPlace(state);
  timeline.render(state, { reveal: true });
  cancelAnimationFrame(glide);
  showTime(state.time);
  sky.refresh();
}

async function load(query, label, signal = begin(label)) {
  retry = () => load(query, label);
  try {
    const { current: now, forecast } = await fetchWeather(query, signal);
    if (signal.aborted) return;
    const weather = normalizeWeatherData(now, forecast);
    showWeather(weather);
    saveWeather(weather);
  } catch (error) {
    if (signal.aborted) return;
    const type = errorTypeOf(error);
    const saved = type === ErrorType.NETWORK && findSavedWeather(query);
    if (saved) {
      showWeather(fromNow(saved));
      const { dt } = saved.points[0];
      const zone = -new Date().getTimezoneOffset() * 60; // when it was saved, by this device's clock
      const day = formatDay(dt, zone, Date.now() / 1000, "long");
      status.notice(`You’re offline. This forecast was saved ${day === "Today" ? "today" : `on ${day}`} at ${formatTime(dt, zone)}.`);
      return;
    }
    if (type === ErrorType.SERVICE || type === ErrorType.NETWORK) console.warn("Weather request failed:", error.message);
    fail(type);
  }
}

const loadPlace = (place) => load({ lat: place.lat, lon: place.lon }, `Getting the weather in ${place.name}`);
const loadCity = (city) => load({ q: city }, `Looking for ${city}`);

async function useLocation({ asked = true } = {}) {
  retry = () => useLocation();
  const signal = begin("Finding where you are");
  try {
    const { lat, lon } = await getCurrentPosition();
    if (signal.aborted) return;
    await load({ lat, lon }, "Getting your local weather", signal);
  } catch (error) {
    if (signal.aborted) return;
    if (!asked) {
      // Nobody pressed anything, so declining isn't an error.
      sky.setSeeking(false);
      status.empty("Search for a city to see its weather.");
      sky.refresh();
      return;
    }
    fail(error.type === GeoErrorType.PERMISSION_DENIED ? ErrorType.GEO_DENIED : ErrorType.GEO_UNAVAILABLE);
  }
}

/** First screen: local weather if that is already allowed, else the last place, else ask. */
async function start() {
  const last = getLastLocation();
  let permission = "prompt";
  try {
    permission = (await navigator.permissions.query({ name: "geolocation" })).state;
  } catch {
    // Older browsers can't say; treat it as not decided yet.
  }
  if (permission === "granted" || (permission === "prompt" && !last)) {
    await useLocation({ asked: false });
    if (!state.weather && last) loadPlace(last);
  } else if (last) {
    loadPlace(last);
  }
}

// --- Start ----------------------------------------------------------------------------------------

status = initStatus({ onRetry: () => retry(), onSearch: () => search.focus(), onUseLocation: () => useLocation() });
search = initSearch({ onSearch: loadCity, onUseLocation: () => useLocation(), onSelectRecent: loadPlace });
search.setRecents(getRecentSearches());
reading = initReading({ onJump: jumpTo });
timeline = initTimeline({ onScrub: scrubTo, onJump: jumpTo });
sky = createSky({
  canvas: byId("scene"),
  skyEl: byId("sky"),
  textEl: () => [...document.querySelectorAll(".reading > *, .message > *")],
  quietEls: () => [...document.querySelectorAll("[data-quiet]")].flatMap((node) => [...node.children]),
  onSunMove: (seconds) => scrubTo(state.time + seconds),
});
initUnitToggle(state.unit, (unit) => {
  state.unit = unit;
  setUnitPreference(unit);
  if (!state.weather) return;
  timeline.render(state);
  showTime(state.time);
});

byId("sample-note").hidden = !window.WEATHER_APP_CONFIG?.sampleData;
status.empty();
document.fonts.ready.then(() => sky.refresh());
start();
